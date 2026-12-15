import { useCallback, useEffect, useState } from "react";
import { REPORT_EMAIL_SUBJECT, reportEmailBody } from "../lib/reportEmailCopy.js";
import { PUBLIC_BUSINESS } from "../lib/publicBusiness.js";

const EMPTY_FORM = {
  id: "",
  orderNumber: "",
  customerName: "",
  identity: "",
  productId: "full",
  productLabel: "",
  amount: 29000,
  status: "received",
  channel: "site",
  note: "",
};

const PRODUCT_PRESETS = [
  { id: "single", label: "1가지 개별(8,000원)", amount: 8000 },
  { id: "triple", label: "맞춤 운세 3종 패키지(19,000원)", amount: 19000 },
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

function acceptedPaymentNames(item) {
  const names = Array.isArray(item?.acceptedPaymentProducts) ? item.acceptedPaymentProducts : [];
  const fallback = [item?.expectedPaymentProduct, item?.latpeedOption].filter(Boolean);
  return [...new Set((names.length ? names : fallback).map((name) => String(name).trim()).filter(Boolean))];
}

function paymentOptionText(item) {
  const names = acceptedPaymentNames(item);
  const primary = item?.expectedPaymentProduct || names[0] || "—";
  const previous = names.filter((name) => name !== primary);
  if (!previous.length) return primary;
  return `${primary} · 이전 옵션 ${previous.join(", ")}도 확인`;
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
  const [paymentDrafts, setPaymentDrafts] = useState({});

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
      const paidStatuses = new Set(["payment_confirmed", "analyzing", "pdf_ready", "delivered"]);
      const current = orders.find((row) => row.id === form.id);
      if (paidStatuses.has(form.status) && !current?.paymentConfirmed) {
        setMessage("결제 확인은 목록에서 래피드 결제번호, 결제 금액, 선택 상품, 결제자를 입력한 뒤 진행해 주세요.");
        setBusy(false);
        return;
      }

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

  function draftFor(item) {
    return (
      paymentDrafts[item.id] || {
        paymentNumber: item.paymentNumber || "",
        paymentAmount: item.paymentAmount ?? "",
        paymentProduct: item.paymentProduct || "",
        payerName: item.payerName || "",
      }
    );
  }

  function patchDraft(id, field, value) {
    setPaymentDrafts((prev) => {
      const item = orders.find((row) => row.id === id);
      const base = prev[id] || {
        paymentNumber: item?.paymentNumber || "",
        paymentAmount: item?.paymentAmount ?? "",
        paymentProduct: item?.paymentProduct || "",
        payerName: item?.payerName || "",
      };
      return { ...prev, [id]: { ...base, [field]: value } };
    });
  }

  function paymentBody(item) {
    const draft = draftFor(item);
    return {
      paymentNumber: draft.paymentNumber,
      paymentAmount: draft.paymentAmount,
      paymentProduct: draft.paymentProduct,
      payerName: draft.payerName,
    };
  }

  async function copyText(text, label) {
    const value = String(text || "");
    if (!value.trim()) {
      setMessage(`${label}: 복사할 내용이 없습니다.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setMessage(`${label} 복사 완료`);
      return;
    } catch {
      /* 브라우저가 클립보드 API를 막으면 아래 선택 복사로 이어간다. */
    }
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      setMessage(ok ? `${label} 복사 완료` : `${label} 복사에 실패했습니다. 화면의 문구를 직접 선택해 주세요.`);
    } catch {
      setMessage(`${label} 복사에 실패했습니다. 화면의 문구를 직접 선택해 주세요.`);
    }
  }

  async function changeStatus(id, status) {
    const paidStatuses = new Set(["payment_confirmed", "analyzing", "pdf_ready", "delivered"]);
    const item = orders.find((row) => row.id === id);
    if (paidStatuses.has(status) && item && !item.paymentConfirmed) {
      const ok = window.confirm(
        "래피드 결제 내역의 결제번호, 결제 금액, 선택 상품, 결제자가 이 주문과 일치할 때만 진행하세요. 같은 결제번호는 한 번만 사용할 수 있습니다. 신청만으로는 결제 완료가 되지 않습니다.",
      );
      if (!ok) return;
    }
    setBusy(true);
    setMessage("");
    try {
      const data = await api("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({
          id,
          status,
          ...(paidStatuses.has(status) && item && !item.paymentConfirmed ? paymentBody(item) : {}),
        }),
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
      setPaymentDrafts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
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

  async function patchFulfillment(id, body) {
    if (body.status === "payment_confirmed") {
      const ok = window.confirm(
        "래피드 결제 내역의 결제번호, 결제 금액, 선택 상품, 결제자가 이 주문과 일치합니까? 신청만으로는 결제 완료가 되지 않습니다.",
      );
      if (!ok) return;
    }
    setBusy(true);
    setMessage("");
    try {
      const data = await api("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ id, ...body }),
      });
      if (!data.ok) {
        setMessage(data.error || "주문 상태를 바꾸지 못했습니다.");
        return;
      }
      setMessage("주문 관리 정보를 저장했습니다.");
      setPaymentDrafts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function generateFrom(item) {
    if (!item?.paymentConfirmed) {
      setMessage("결제 확인 전에는 유료 PDF를 만들지 않습니다.");
      setDetailId(item.id);
      return;
    }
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
        사이트 신청은 결제 완료가 아닙니다. 래피드 결제번호, 결제 금액, 선택 상품, 결제자를 이 주문의 금액·옵션과
        대조한 뒤에만 결제 확인으로 바꾸세요. 같은 결제번호는 다른 주문에 다시 쓸 수 없습니다. 결제 확인 전에는 유료
        PDF를 만들지 않습니다.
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
              placeholder="site / latpeed"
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
                    {item.contactEmail ? <span className="text-cream">{item.contactEmail}</span> : "이메일 없음"}
                    {item.contactEmail ? (
                      <button
                        type="button"
                        onClick={() => copyText(item.contactEmail, "이메일")}
                        className="ml-2 rounded-full border border-white/20 px-2 py-0.5 text-[11px] text-gold"
                      >
                        이메일 복사
                      </button>
                    ) : null}
                    {" · "}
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
              <div className="mt-3 grid gap-2 rounded-2xl border border-white/10 bg-night/40 p-3 text-xs leading-5">
                <p>
                  결제 확인: {item.paymentConfirmed ? "확인됨" : "미확인"}
                  {item.paymentConfirmedAt ? ` · ${String(item.paymentConfirmedAt).slice(0, 16).replace("T", " ")}` : ""}
                </p>
                <p>PDF 제작: {item.pdfPrepared ? "제작 완료" : "제작 전"}</p>
                <p>이메일 발송: {item.emailSent ? "발송 완료" : "미발송"}</p>
                <p>
                  신청 금액 {formatAmount(item.amount)} · 대조할 래피드 옵션 {paymentOptionText(item)}
                </p>
                {item.paymentConfirmed ? (
                  <p className="text-cream">
                    저장된 대조: {item.paymentNumber || "—"} · {formatAmount(item.paymentAmount)} · {item.paymentProduct || "—"} ·{" "}
                    {item.payerName || "—"}
                    {item.paymentAmountMatches === false ? " · 금액 불일치" : ""}
                    {item.paymentProductMatches === false ? " · 상품 불일치" : ""}
                  </p>
                ) : null}
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block">
                    래피드 결제번호
                    <input
                      value={draftFor(item).paymentNumber}
                      onChange={(e) => patchDraft(item.id, "paymentNumber", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                      placeholder="결제 내역의 결제번호"
                      autoComplete="off"
                    />
                  </label>
                  <label className="block">
                    결제 금액
                    <input
                      value={draftFor(item).paymentAmount}
                      onChange={(e) => patchDraft(item.id, "paymentAmount", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                      placeholder={String(item.amount || "")}
                      inputMode="numeric"
                    />
                  </label>
                  <label className="block">
                    래피드에서 선택한 상품
                    <input
                      value={draftFor(item).paymentProduct}
                      onChange={(e) => patchDraft(item.id, "paymentProduct", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                      placeholder={item.expectedPaymentProduct || item.latpeedOption || "결제 화면의 옵션명"}
                    />
                  </label>
                  <label className="block">
                    결제자
                    <input
                      value={draftFor(item).payerName}
                      onChange={(e) => patchDraft(item.id, "payerName", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                      placeholder="결제 내역의 결제자"
                    />
                  </label>
                </div>
                {(() => {
                  const draft = draftFor(item);
                  const typedAmount = String(draft.paymentAmount ?? "").replace(/[^\d]/g, "");
                  const typedProduct = String(draft.paymentProduct || "").trim().replace(/\s+/g, " ");
                  const acceptedProducts = acceptedPaymentNames(item);
                  const amountOff = typedAmount && Number(typedAmount) !== Number(item.amount);
                  const productOff = typedProduct && acceptedProducts.length > 0 && !acceptedProducts.includes(typedProduct);
                  if (!amountOff && !productOff) return null;
                  return (
                    <p className="text-rose">
                      {amountOff ? "입력한 결제 금액이 신청 금액과 다릅니다. " : ""}
                      {productOff ? "입력한 상품명이 래피드 옵션과 다릅니다." : ""}
                    </p>
                  );
                })()}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || item.paymentConfirmed}
                    onClick={() =>
                      patchFulfillment(item.id, {
                        status: "payment_confirmed",
                        ...paymentBody(item),
                      })
                    }
                    className="rounded-full border border-gold/40 px-3 py-1 text-gold disabled:opacity-50"
                  >
                    결제 확인
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.paymentConfirmed}
                    onClick={() => patchFulfillment(item.id, paymentBody(item))}
                    className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                  >
                    대조 내용 수정
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.paymentConfirmed || item.pdfPrepared}
                    onClick={() => patchFulfillment(item.id, { pdfPrepared: true })}
                    className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                  >
                    PDF 제작 완료
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.pdfPrepared || item.emailSent}
                    onClick={() => patchFulfillment(item.id, { emailSent: true })}
                    className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                  >
                    이메일 발송 완료
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => patchFulfillment(item.id, { inquiryOpen: !item.inquiryOpen })}
                    className="rounded-full border border-white/20 px-3 py-1"
                  >
                    {item.inquiryOpen ? "문의 종료" : "문의 진행"}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.personalRetention?.requestEligible}
                    onClick={() => {
                      if (
                        !window.confirm(
                          "삭제 요청으로 이메일, 출생정보, 고민을 지금 지웁니다. 주문번호, 상품, 금액, 결제번호, 결제 금액, 선택 상품, 결제자, 진행 상태는 법정 보존 기록으로 남습니다.",
                        )
                      ) {
                        return;
                      }
                      patchFulfillment(item.id, { purgePersonal: true, deletionRequest: true });
                    }}
                    className="rounded-full border border-rose/35 px-3 py-1 text-rose disabled:opacity-50"
                  >
                    삭제 요청 처리
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.personalRetention?.eligible}
                    onClick={() => {
                      if (!window.confirm("보유기간이 지난 이메일, 출생정보, 고민을 삭제합니다. 주문번호와 결제 기록은 남습니다.")) {
                        return;
                      }
                      patchFulfillment(item.id, { purgePersonal: true });
                    }}
                    className="rounded-full border border-rose/35 px-3 py-1 text-rose disabled:opacity-50"
                  >
                    90일 경과 삭제
                  </button>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/20 p-2">
                  <p className="text-cream">PDF 발송용 메일 (이 화면에서 발송하지 않습니다)</p>
                  <p className="mt-1">
                    발송 주소 {PUBLIC_BUSINESS.pdfFromEmail} 에서 관리자가 직접 보냅니다. 자동 발송은 하지 않습니다.
                  </p>
                  <p className="mt-1 break-all">제목: {REPORT_EMAIL_SUBJECT}</p>
                  <pre className="mt-1 whitespace-pre-wrap font-sans text-mist/90">
                    {reportEmailBody({
                      customerName: item.customerName,
                      orderNumber: item.orderNumber,
                      productLabel: item.productLabel,
                    })}
                  </pre>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!item.contactEmail}
                      onClick={() => copyText(item.contactEmail, "이메일")}
                      className="rounded-full border border-gold/40 px-3 py-1 text-gold disabled:opacity-50"
                    >
                      이메일 복사
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(REPORT_EMAIL_SUBJECT, "제목")}
                      className="rounded-full border border-white/20 px-3 py-1"
                    >
                      제목 복사
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          reportEmailBody({
                            customerName: item.customerName,
                            orderNumber: item.orderNumber,
                            productLabel: item.productLabel,
                          }),
                          "안내 문구",
                        )
                      }
                      className="rounded-full border border-white/20 px-3 py-1"
                    >
                      안내 문구 복사
                    </button>
                  </div>
                </div>
                <p className="text-mist/70">
                  {item.personalDataPurgedAt
                    ? "법정 보존 대상이 아닌 개인정보를 삭제했습니다. 주문번호·상품·금액·결제 기록은 남아 있습니다."
                    : item.personalRetention?.message ||
                      "기본 삭제는 PDF 전달과 문의 종료 후 90일입니다. 삭제 요청이 있으면 그 전에 이메일·출생정보·고민을 지울 수 있습니다."}
                </p>
              </div>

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
