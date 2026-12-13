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
  { id: "single", label: "1가지 개별(8,000원)", amount: 8000 },
  { id: "triple", label: "3가지 맞춤(19,000원)", amount: 19000 },
  { id: "full", label: "전체운·평생운 풀 패키지(29,000원)", amount: 29000 },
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

function personSummary(person) {
  if (!person) return "미저장(신청 시 보고서용 정보 동의 없음)";
  const cal = person.calendar === "lunar" ? "음력" : "양력";
  const time = person.unknownTime
    ? "시각 미상"
    : `${person.hour}:${String(person.minute ?? "0").padStart(2, "0")}`;
  const hanja =
    person.surnameHanja || person.givenHanja
      ? ` · 한자 ${person.surnameHanja || ""}${person.givenHanja || ""}`
      : "";
  return `${person.surname}${person.given}${hanja} · ${cal} ${person.year}-${person.month}-${person.day} ${time} · ${
    person.gender === "female" ? "여" : "남"
  } · ${person.status || "-"}/${person.role || "-"} · 출생지 ${person.birthPlaceId || "미선택"}`;
}

/**
 * 관리자 주문 목록·상태·사주풀이 불러오기. 로그인 세션 필요.
 */
export default function AdminOrdersPanel({ authed, onGenerateFromOrder }) {
  const [orders, setOrders] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailId, setDetailId] = useState("");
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
    setDetailId(item.id);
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
      setMessage(form.id ? "주문을 수정했습니다." : `주문을 등록했습니다. 번호: ${data.order?.orderNumber || ""}`);
      resetForm();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id, status) {
    if (status === "payment_confirmed") {
      const ok = window.confirm(
        "실제 크몽·당근 입금/결제를 확인한 뒤에만 「입금 확인 완료」로 바꾸세요. 계속할까요?",
      );
      if (!ok) return;
    }
    setBusy(true);
    setMessage("");
    try {
      const data = await api("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ id, status }),
      });
      if (!data.ok) {
        setMessage(
          data.error ||
            (data.status === 504 || data.code === "STORAGE_ETAG_UNPAIRED"
              ? "상태 변경 실패(저장소 충돌/타임아웃). 임의 재시도·덮어쓰기 없이 원인을 확인하세요."
              : "상태 변경에 실패했습니다."),
        );
        return;
      }
      setMessage(`상태를 「${data.order?.statusLabel || status}」로 변경했습니다.`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("이 주문을 삭제할까요? (운영 고객 데이터는 별도 승인 없이 삭제하지 마세요)")) return;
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
      if (detailId === id) setDetailId("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function generateFrom(item) {
    if (!item?.hasReportProfile && !item?.reportProfile?.person) {
      setMessage(
        "이 주문에는 신청 시 동의한 보고서용 출생정보가 없습니다. 아래에서 명식을 직접 입력하거나, 고객이 동의하여 다시 신청해야 합니다.",
      );
      setDetailId(item.id);
      return;
    }
    onGenerateFromOrder?.(item);
    setMessage(`주문 ${item.orderNumber} 정보를 보고서 폼에 불러왔습니다. 아래에서 생성·인쇄하세요.`);
    setDetailId(item.id);
    document.getElementById("admin-report-compose")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const detail = orders.find((o) => o.id === detailId) || null;

  return (
    <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.22em] text-gold/90">주문·진행 상태</p>
          <h3 className="mt-1 font-serif text-xl text-cream">신청 목록 · 사주풀이</h3>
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
        사이트 고객 신청은 자동 등록됩니다. 「입금 확인 완료」는 실제 결제 확인 후에만 사용하세요. 신청 접수만으로 결제
        완료 처리하지 않습니다.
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
          <button type="submit" disabled={busy} className="rounded-full bg-gold px-4 py-2 text-sm text-night disabled:opacity-60">
            {form.id ? "주문 저장" : "수동 주문 등록"}
          </button>
          {form.id ? (
            <button type="button" onClick={resetForm} className="rounded-full border border-white/25 px-4 py-2 text-sm text-mist">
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
            <li key={item.id} className="rounded-2xl border border-white/10 bg-night/30 px-4 py-3 text-sm text-mist">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-cream">
                    {item.orderNumber} · {item.customerName}
                  </p>
                  <p className="mt-1">
                    {item.productLabel} · {formatAmount(item.amount)} · {item.statusLabel}
                    {item.hasReportProfile ? (
                      <span className="ml-2 text-xs text-gold">보고서용 정보 있음</span>
                    ) : (
                      <span className="ml-2 text-xs text-mist/70">보고서용 정보 없음</span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-mist/70">
                    신청 {String(item.appliedAt || "").slice(0, 16).replace("T", " ")}
                    {item.source === "customer" ? " · 사이트신청" : item.source ? ` · ${item.source}` : ""}
                    {item.channel ? ` · ${item.channel}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailId(detailId === item.id ? "" : item.id)}
                    className="rounded-full border border-white/25 px-3 py-1 text-xs text-mist"
                  >
                    {detailId === item.id ? "상세 닫기" : "상세"}
                  </button>
                  <button
                    type="button"
                    onClick={() => generateFrom(item)}
                    className="rounded-full border border-gold/35 bg-gold/10 px-3 py-1 text-xs text-gold"
                  >
                    사주풀이 생성
                  </button>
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

              {detail?.id === item.id ? (
                <div className="mt-4 rounded-2xl border border-gold/25 bg-night/50 px-3 py-3 text-xs leading-6 text-mist">
                  <p className="text-gold">신청 상세 (관리자 전용 · 외부 미노출)</p>
                  <p className="mt-2 text-cream">본인: {personSummary(item.reportProfile?.person)}</p>
                  {item.productId === "dual" ? (
                    <p className="mt-1 text-cream">상대: {personSummary(item.reportProfile?.partner)}</p>
                  ) : null}
                  <p className="mt-1">
                    선택 주제: {(item.reportProfile?.selected || []).join(", ") || item.note || "—"}
                  </p>
                  <p className="mt-1">
                    가장 궁금한 한 가지: {item.reportProfile?.concern || "없음"}
                  </p>
                  <p className="mt-1 text-mist/70">
                    동의 시각: {item.reportProfile?.consentAt || "—"}
                  </p>
                  <button
                    type="button"
                    onClick={() => generateFrom(item)}
                    className="mt-3 rounded-full bg-gold px-4 py-2 text-sm text-night"
                  >
                    이 정보로 사주풀이 생성
                  </button>
                </div>
              ) : null}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
