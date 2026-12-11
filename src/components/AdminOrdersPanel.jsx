import { useCallback, useEffect, useState } from "react";

const EMPTY_FORM = {
  id: "",
  orderNumber: "",
  customerName: "",
  identity: "",
  productId: "full",
  productLabel: "",
  amount: 29000,
  status: "received",
  channel: "크몽",
  note: "",
};

const PRODUCT_PRESETS = [
  { id: "single", label: "기본운세(8,000원)", amount: 8000 },
  { id: "triple", label: "종합운세(19,000원)", amount: 19000 },
  { id: "full", label: "프리미엄 평생 종합운세(29,000원)", amount: 29000 },
  { id: "dual", label: "2인 종합운세 및 궁합(55,000원)", amount: 55000 },
];

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, ...data };
}

function formatAmount(amount) {
  return `${Number(amount || 0).toLocaleString("ko-KR")}원`;
}

/**
 * 관리자 주문 등록·상태 변경. 로그인 세션 필요.
 */
export default function AdminOrdersPanel({ authed }) {
  const [orders, setOrders] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState("");
  const [persistHint, setPersistHint] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!authed) return;
    const data = await api("/api/admin/orders");
    if (!data.ok) {
      setMessage(data.error || "주문 목록을 불러오지 못했습니다.");
      return;
    }
    setOrders(Array.isArray(data.orders) ? data.orders : []);
    setStatuses(Array.isArray(data.statuses) ? data.statuses : []);
    if (data.persistence?.message) setPersistHint(data.persistence.message);
  }, [authed]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!authed) return null;

  function patch(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function applyProduct(productId) {
    const preset = PRODUCT_PRESETS.find((item) => item.id === productId);
    setForm((prev) => ({
      ...prev,
      productId,
      productLabel: preset?.label || prev.productLabel,
      amount: preset?.amount ?? prev.amount,
    }));
  }

  function startEdit(item) {
    setForm({
      id: item.id,
      orderNumber: item.orderNumber || "",
      customerName: item.customerName || "",
      identity: "",
      productId: item.productId || "full",
      productLabel: item.productLabel || "",
      amount: item.amount ?? 0,
      status: item.status || "received",
      channel: item.channel || "",
      note: item.note || "",
    });
    setMessage("수정 모드입니다. 본인 확인 정보는 바꿀 때만 입력하세요.");
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setMessage("");
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const payload = {
        customerName: form.customerName,
        productId: form.productId,
        productLabel: form.productLabel,
        amount: Number(form.amount),
        status: form.status,
        channel: form.channel,
        note: form.note,
      };
      if (form.orderNumber) payload.orderNumber = form.orderNumber;
      if (form.identity) payload.identity = form.identity;

      let data;
      if (form.id) {
        data = await api("/api/admin/orders", {
          method: "PUT",
          body: JSON.stringify({ id: form.id, ...payload }),
        });
      } else {
        if (!form.identity) {
          setMessage("신규 주문은 본인 확인 정보가 필요합니다(고객 조회용).");
          setBusy(false);
          return;
        }
        data = await api("/api/admin/orders", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      if (!data.ok) {
        setMessage(data.error || "저장에 실패했습니다.");
        return;
      }
      setMessage(
        form.id
          ? `주문을 수정했습니다.${data.persist?.warning ? ` (${data.persist.warning})` : ""}`
          : `주문을 등록했습니다. 번호: ${data.order?.orderNumber || ""}${
              data.persist?.warning ? ` · ${data.persist.warning}` : ""
            }`,
      );
      resetForm();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id, status) {
    setBusy(true);
    setMessage("");
    try {
      const data = await api("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ id, status }),
      });
      if (!data.ok) {
        setMessage(data.error || "상태 변경에 실패했습니다.");
        return;
      }
      setMessage(`상태를 「${data.order?.statusLabel || status}」로 변경했습니다.`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("이 주문을 삭제할까요?")) return;
    setBusy(true);
    try {
      const data = await api("/api/admin/orders", {
        method: "DELETE",
        body: JSON.stringify({ id }),
      });
      if (!data.ok) {
        setMessage(data.error || "삭제에 실패했습니다.");
        return;
      }
      setMessage("주문을 삭제했습니다.");
      if (form.id === id) resetForm();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.22em] text-gold/90">주문·진행 상태</p>
          <h3 className="mt-1 font-serif text-xl text-cream">주문 관리</h3>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-mist hover:text-cream"
        >
          새로고침
        </button>
      </div>
      {persistHint ? <p className="mt-2 text-xs leading-5 text-mist/80">{persistHint}</p> : null}
      <p className="mt-2 text-xs leading-5 text-mist/70">
        홈페이지 고객 신청은 주문번호가 자동 발급되어 이 목록에 등록됩니다. 크몽·당근 등 외부 주문은 아래에서 수동
        등록하세요. 영구 저장소(Blob)가 없는 운영 환경에서는 접수가 거부됩니다.
      </p>

      <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-mist">
          신청자 이름
          <input
            value={form.customerName}
            onChange={(e) => patch("customerName", e.target.value)}
            required
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          />
        </label>
        <label className="text-sm text-mist">
          본인 확인 정보{form.id ? " (변경 시에만)" : ""}
          <input
            value={form.identity}
            onChange={(e) => patch("identity", e.target.value)}
            required={!form.id}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
            placeholder="고객에게 안내할 확인값"
          />
        </label>
        <label className="text-sm text-mist">
          주문번호 (비우면 자동)
          <input
            value={form.orderNumber}
            onChange={(e) => patch("orderNumber", e.target.value)}
            disabled={Boolean(form.id)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream disabled:opacity-60"
          />
        </label>
        <label className="text-sm text-mist">
          상품
          <select
            value={form.productId}
            onChange={(e) => applyProduct(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            {PRODUCT_PRESETS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-mist">
          결제금액
          <input
            type="number"
            value={form.amount}
            onChange={(e) => patch("amount", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          />
        </label>
        <label className="text-sm text-mist">
          진행 상태
          <select
            value={form.status}
            onChange={(e) => patch("status", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            {(statuses.length ? statuses : [{ id: "received", label: "신청 접수" }]).map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-mist sm:col-span-2">
          채널·메모
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input
              value={form.channel}
              onChange={(e) => patch("channel", e.target.value)}
              placeholder="크몽 / 당근"
              className="w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream sm:max-w-[10rem]"
            />
            <input
              value={form.note}
              onChange={(e) => patch("note", e.target.value)}
              placeholder="내부 메모"
              className="w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
            />
          </div>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-gold px-4 py-2 text-sm text-night disabled:opacity-60"
          >
            {form.id ? "주문 저장" : "주문 등록"}
          </button>
          {form.id ? (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full border border-white/25 px-4 py-2 text-sm text-mist"
            >
              신규로 초기화
            </button>
          ) : null}
        </div>
      </form>

      {message ? <p className="mt-3 text-sm text-gold/90">{message}</p> : null}

      <ul className="mt-5 space-y-3">
        {orders.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-mist">
            등록된 주문이 없습니다.
          </li>
        ) : (
          orders.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl border border-white/10 bg-night/30 px-4 py-3 text-sm text-mist"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-cream">
                    {item.orderNumber} · {item.customerName}
                  </p>
                  <p className="mt-1">
                    {item.productLabel} · {formatAmount(item.amount)} · {item.statusLabel}
                  </p>
                  <p className="mt-1 text-xs text-mist/70">
                    신청 {String(item.appliedAt || "").slice(0, 16).replace("T", " ")}
                    {item.source ? ` · ${item.source === "customer" ? "사이트신청" : "수동"}` : ""}
                    {item.channel ? ` · ${item.channel}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="rounded-full border border-gold/35 px-3 py-1 text-xs text-gold"
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="rounded-full border border-rose/35 px-3 py-1 text-xs text-rose"
                  >
                    삭제
                  </button>
                </div>
              </div>
              <label className="mt-3 block text-xs text-mist/80">
                상태 빠른 변경
                <select
                  value={item.status}
                  disabled={busy}
                  onChange={(e) => changeStatus(item.id, e.target.value)}
                  className="mt-1 w-full max-w-xs rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                >
                  {statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
