import { useCallback, useEffect, useState } from "react";
import { REPORT_EMAIL_SUBJECT, reportEmailBody } from "../lib/reportEmailCopy.js";
import { PUBLIC_BUSINESS } from "../lib/publicBusiness.js";
import { BIRTH_PLACES } from "../lib/birthPlaces.js";
import { ROLE_OPTIONS, STATUS_OPTIONS } from "../lib/profile.js";

const EMPTY_PERSON = {
  surname: "",
  given: "",
  surnameHanja: "",
  givenHanja: "",
  year: "",
  month: "",
  day: "",
  hour: "",
  minute: "",
  unknownTime: false,
  yaja: true,
  gender: "",
  calendar: "solar",
  leap: false,
  status: "single",
  role: "",
  birthPlaceId: "",
};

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
  orderType: "homepage",
  paymentMethod: "latpeed",
  cashReceiptStatus: "none",
  cashReceiptNote: "",
  cashReceiptIdentity: "",
  contactEmail: "",
  note: "",
  concern: "",
  person: { ...EMPTY_PERSON },
  partner: { ...EMPTY_PERSON },
};

const PRODUCT_PRESETS = [
  { id: "single", label: "1가지 개별(8,000원)", amount: 8000 },
  { id: "triple", label: "맞춤 운세 3종 패키지(19,000원)", amount: 19000 },
  { id: "full", label: "전체운·평생운 풀 패키지(29,000원)", amount: 29000 },
  { id: "dual", label: "2인 종합운세 및 궁합(55,000원)", amount: 55000 },
];

const ORDER_TYPE_FALLBACK = [
  { id: "homepage", label: "홈페이지 결제", paymentKind: "latpeed" },
  { id: "daangn", label: "당근 결제", paymentKind: "channel" },
  { id: "kmong", label: "크몽 결제", paymentKind: "channel" },
  { id: "threads", label: "스레드 신청", paymentKind: "channel" },
  { id: "instagram", label: "인스타그램 신청", paymentKind: "channel" },
  { id: "phone", label: "전화 신청", paymentKind: "channel" },
  { id: "other", label: "기타 결제", paymentKind: "channel" },
  { id: "free_trial", label: "무료 체험", paymentKind: "none" },
  { id: "admin_test", label: "관리자 테스트", paymentKind: "none" },
];

const PAYMENT_METHOD_OPTIONS = [
  { id: "latpeed", label: "카드결제(래피드)" },
  { id: "channel", label: "해당 채널 결제" },
  { id: "bank_transfer", label: "현금·계좌이체(무통장 입금)" },
  { id: "none", label: "결제 없음" },
];

function defaultPaymentMethod(orderType) {
  if (orderType === "free_trial" || orderType === "admin_test") return "none";
  if (orderType === "homepage") return "latpeed";
  return "channel";
}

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

function personFromProfile(person) {
  if (!person) return { ...EMPTY_PERSON };
  return {
    ...EMPTY_PERSON,
    surname: person.surname || "",
    given: person.given || "",
    surnameHanja: person.surnameHanja || "",
    givenHanja: person.givenHanja || "",
    year: person.year ?? "",
    month: person.month ?? "",
    day: person.day ?? "",
    hour: person.unknownTime ? "" : person.hour ?? "",
    minute: person.unknownTime ? "" : person.minute ?? "",
    unknownTime: Boolean(person.unknownTime),
    yaja: Boolean(person.yaja),
    gender: person.gender || "",
    calendar: person.calendar === "lunar" ? "lunar" : "solar",
    leap: Boolean(person.leap),
    status: person.status || "single",
    role: person.role || "",
    birthPlaceId: person.birthPlaceId || "",
  };
}

function personPayload(person) {
  if (!person?.surname || !person?.given || !person?.year || !person?.month || !person?.day || !person?.gender) {
    return null;
  }
  return {
    surname: person.surname,
    given: person.given,
    surnameHanja: person.surnameHanja,
    givenHanja: person.givenHanja,
    year: Number(person.year),
    month: Number(person.month),
    day: Number(person.day),
    hour: person.unknownTime ? "" : person.hour,
    minute: person.unknownTime ? "" : person.minute || 0,
    unknownTime: Boolean(person.unknownTime),
    yaja: Boolean(person.yaja),
    gender: person.gender,
    calendar: person.calendar,
    leap: person.calendar === "lunar" && Boolean(person.leap),
    status: person.status,
    role: person.role,
    birthPlaceId: person.birthPlaceId,
  };
}

function acceptedPaymentNames(item) {
  const names = Array.isArray(item?.acceptedPaymentProducts)
    ? item.acceptedPaymentProducts
    : Array.isArray(item?.expectedPaymentProducts)
      ? item.expectedPaymentProducts
      : [];
  const fallback = [item?.expectedPaymentProduct, item?.latpeedOption, item?.productLabel].filter(Boolean);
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

function canFulfill(item) {
  return Boolean(item?.canGeneratePaidReport ?? item?.paymentConfirmed);
}

function paymentCopy(item) {
  if (item?.paymentKind === "bank_transfer" || item?.paymentMethod === "bank_transfer") {
    return {
      number: "입금 확인번호",
      product: "입금 대조 상품",
      confirm: "입금 확인",
      hint: "실제 입금 내역의 확인번호, 입금 금액, 상품, 입금자를 대조한 뒤에만 결제 확인으로 바꾸세요. 입금액과 주문금액이 같아야 합니다.",
    };
  }
  if (item?.paymentKind === "channel") {
    const label = item.orderTypeLabel || "채널";
    return {
      number: `${label} 확인번호`,
      product: `${label} 상품`,
      confirm: "결제 확인",
      hint: `${label} 내역의 확인번호, 결제 금액, 상품, 결제자를 대조한 뒤에만 결제 확인으로 바꾸세요.`,
    };
  }
  return {
    number: "래피드 결제번호",
    product: "래피드에서 선택한 상품",
    confirm: "결제 확인",
    hint: "래피드 결제번호, 결제 금액, 선택 상품, 결제자를 이 주문의 금액·옵션과 대조한 뒤에만 결제 확인으로 바꾸세요.",
  };
}

function BirthFields({ title, value, onChange }) {
  function patch(field, next) {
    onChange({ ...value, [field]: next });
  }
  return (
    <div className="rounded-2xl border border-white/10 bg-night/30 p-3 sm:col-span-2">
      <p className="text-xs tracking-[0.16em] text-gold">{title}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs text-mist">
          성
          <input
            value={value.surname}
            onChange={(e) => patch("surname", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          />
        </label>
        <label className="text-xs text-mist">
          이름
          <input
            value={value.given}
            onChange={(e) => patch("given", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          />
        </label>
        <label className="text-xs text-mist">
          성별
          <select
            value={value.gender}
            onChange={(e) => patch("gender", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          >
            <option value="">선택</option>
            <option value="female">여성</option>
            <option value="male">남성</option>
          </select>
        </label>
        <label className="text-xs text-mist">
          력
          <select
            value={value.calendar}
            onChange={(e) => patch("calendar", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          >
            <option value="solar">양력</option>
            <option value="lunar">음력</option>
          </select>
        </label>
        <label className="text-xs text-mist">
          연
          <input
            type="number"
            value={value.year}
            onChange={(e) => patch("year", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          />
        </label>
        <label className="text-xs text-mist">
          월
          <input
            type="number"
            value={value.month}
            onChange={(e) => patch("month", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          />
        </label>
        <label className="text-xs text-mist">
          일
          <input
            type="number"
            value={value.day}
            onChange={(e) => patch("day", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          />
        </label>
        <label className="flex items-end gap-2 pb-1 text-xs text-mist">
          <input
            type="checkbox"
            checked={Boolean(value.unknownTime)}
            onChange={(e) => patch("unknownTime", e.target.checked)}
          />
          출생 시각 모름
        </label>
        {!value.unknownTime ? (
          <>
            <label className="text-xs text-mist">
              시
              <input
                type="number"
                min={0}
                max={23}
                value={value.hour}
                onChange={(e) => patch("hour", e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
              />
            </label>
            <label className="text-xs text-mist">
              분
              <input
                type="number"
                min={0}
                max={59}
                value={value.minute}
                onChange={(e) => patch("minute", e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
              />
            </label>
          </>
        ) : null}
        <label className="text-xs text-mist">
          혼인
          <select
            value={value.status}
            onChange={(e) => patch("status", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          >
            {STATUS_OPTIONS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist">
          역할
          <select
            value={value.role}
            onChange={(e) => patch("role", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          >
            {ROLE_OPTIONS.map(([id, label]) => (
              <option key={id || "none"} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist">
          출생지
          <select
            value={value.birthPlaceId}
            onChange={(e) => patch("birthPlaceId", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
          >
            <option value="">미선택</option>
            {BIRTH_PLACES.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

/**
 * 관리자 주문 목록·상태·사주풀이 불러오기. 로그인 세션 필요.
 */
export default function AdminOrdersPanel({ authed, onGenerateFromOrder, variant = "orders", onOpenDirect }) {
  const [orders, setOrders] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [orderTypes, setOrderTypes] = useState(ORDER_TYPE_FALLBACK);
  const [salesSummary, setSalesSummary] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailId, setDetailId] = useState("");
  const [message, setMessage] = useState("");
  const [persistHint, setPersistHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentDrafts, setPaymentDrafts] = useState({});
  const [filterType, setFilterType] = useState("");
  const [filterProduct, setFilterProduct] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [filterPaid, setFilterPaid] = useState("");
  const [filterMethod, setFilterMethod] = useState("");
  const [filterSource, setFilterSource] = useState("");
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankTransferEnabled: false,
    bankName: "",
    accountNumber: "",
    accountHolder: "",
  });
  const [bankHint, setBankHint] = useState("");

  const refresh = useCallback(async () => {
    if (!authed) return;
    const data = await api("/api/admin/orders");
    if (!data.ok) {
      setMessage(data.error || "주문 목록을 불러오지 못했습니다.");
      return;
    }
    setOrders(Array.isArray(data.orders) ? data.orders : []);
    setStatuses(Array.isArray(data.statuses) ? data.statuses : []);
    if (Array.isArray(data.orderTypes) && data.orderTypes.length) setOrderTypes(data.orderTypes);
    setSalesSummary(data.salesSummary || null);
    if (data.persistence?.message) setPersistHint(data.persistence.message);
    const settingsData = await api("/api/admin/settings");
    if (settingsData.ok && settingsData.settings) {
      setBankForm({
        bankTransferEnabled: Boolean(settingsData.settings.bankTransferEnabled),
        bankName: settingsData.settings.bankName || "",
        accountNumber: settingsData.settings.accountNumber || "",
        accountHolder: settingsData.settings.accountHolder || "",
      });
    }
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
      amount: prev.orderType === "free_trial" ? 0 : preset?.amount ?? prev.amount,
    }));
  }

  function applyOrderType(orderType) {
    const preset = PRODUCT_PRESETS.find((item) => item.id === form.productId);
    setForm((prev) => ({
      ...prev,
      orderType,
      paymentMethod: defaultPaymentMethod(orderType),
      amount: orderType === "free_trial" ? 0 : preset?.amount ?? prev.amount,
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
      orderType: item.orderType || "homepage",
      paymentMethod: item.paymentMethod || defaultPaymentMethod(item.orderType || "homepage"),
      cashReceiptStatus: item.cashReceiptStatus || "none",
      cashReceiptNote: item.cashReceiptNote || "",
      cashReceiptIdentity: item.cashReceiptIdentity || "",
      contactEmail: item.contactEmail || "",
      note: item.note || "",
      concern: item.reportProfile?.concern || "",
      person: personFromProfile(item.reportProfile?.person),
      partner: personFromProfile(item.reportProfile?.partner),
    });
    setDetailId(item.id);
    setMessage("수정 모드입니다. 주문 유형, 이메일, 출생정보를 바꿀 수 있습니다. 본인 확인 정보는 바꿀 때만 입력하세요.");
  }

  function resetForm() {
    setForm({ ...EMPTY_FORM, person: { ...EMPTY_PERSON }, partner: { ...EMPTY_PERSON } });
    setMessage("");
  }

  function formProfilePayload() {
    const person = personPayload(form.person);
    if (!person) return {};
    const payload = {
      person,
      concern: form.concern,
    };
    if (form.productId === "dual") {
      const partner = personPayload(form.partner);
      if (partner) payload.partner = partner;
    }
    return payload;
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
        orderType: form.orderType,
        paymentMethod: form.paymentMethod,
        cashReceiptStatus: form.cashReceiptStatus,
        cashReceiptNote: form.cashReceiptNote,
        cashReceiptIdentity: form.cashReceiptIdentity,
        contactEmail: form.contactEmail,
        note: form.note,
        ...formProfilePayload(),
      };
      if (form.orderType === "free_trial") payload.amount = 0;
      if (form.orderNumber) payload.orderNumber = form.orderNumber;
      if (form.identity) payload.identity = form.identity;
      const paidStatuses = new Set(["payment_confirmed", "analyzing", "pdf_ready", "delivered"]);
      const current = orders.find((row) => row.id === form.id);
      const complimentary = form.orderType === "free_trial" || form.orderType === "admin_test";
      if (paidStatuses.has(form.status) && !canFulfill(current) && !complimentary) {
        setMessage("결제 확인은 목록에서 해당 채널의 결제 정보를 입력한 뒤 진행해 주세요.");
        setBusy(false);
        return;
      }
      if (paidStatuses.has(form.status) && complimentary && !current?.fulfillmentApproved) {
        setMessage("무료 체험·관리자 테스트는 목록에서 승인한 뒤 진행 상태를 바꿔 주세요.");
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

  async function changeOrderType(id, orderType) {
    setBusy(true);
    setMessage("");
    try {
      const data = await api("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ id, orderType }),
      });
      if (!data.ok) {
        setMessage(data.error || "주문 유형을 바꾸지 못했습니다.");
        return;
      }
      setMessage(`주문 유형을 「${data.order?.orderTypeLabel || orderType}」로 변경했습니다.`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id, status) {
    const paidStatuses = new Set(["payment_confirmed", "analyzing", "pdf_ready", "delivered"]);
    const item = orders.find((row) => row.id === id);
    if (paidStatuses.has(status) && item && !canFulfill(item)) {
      const complimentary = item.paymentKind === "none";
      const ok = window.confirm(
        complimentary
          ? "무료 체험·관리자 테스트 주문을 승인한 뒤에만 사주풀이와 PDF를 진행합니다. 지금 승인할까요?"
          : `${paymentCopy(item).hint} 같은 결제번호는 한 번만 사용할 수 있습니다. 신청만으로는 결제 완료가 되지 않습니다.`,
      );
      if (!ok) return;
    }
    setBusy(true);
    setMessage("");
    try {
      const complimentary = item?.paymentKind === "none";
      const data = await api("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({
          id,
          status,
          ...(paidStatuses.has(status) && item && !canFulfill(item)
            ? complimentary
              ? { fulfillmentApproved: true }
              : paymentBody(item)
            : {}),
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
    const item = orders.find((row) => row.id === id);
    if (body.status === "payment_confirmed") {
      const ok = window.confirm(`${paymentCopy(item).hint} 신청만으로는 결제 완료가 되지 않습니다.`);
      if (!ok) return;
    }
    if (body.fulfillmentApproved === true) {
      const ok = window.confirm("이 주문을 승인하면 선택한 상품의 전체 사주풀이와 PDF를 만들 수 있습니다. 승인할까요?");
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
    if (!canFulfill(item)) {
      setMessage(
        item?.paymentKind === "none"
          ? "무료 체험·관리자 테스트는 승인 후에 사주풀이를 만들 수 있습니다."
          : "결제 확인 전에는 유료 PDF를 만들지 않습니다.",
      );
      setDetailId(item.id);
      return;
    }
    if (!item?.hasReportProfile && !item?.reportProfile?.person) {
      setMessage("이 주문에는 보고서용 출생정보가 없습니다. 수정에서 출생정보와 이메일을 입력한 뒤 다시 생성해 주세요.");
      setDetailId(item.id);
      startEdit(item);
      return;
    }
    onOpenDirect?.();
    onGenerateFromOrder?.(item);
    setMessage(`주문 ${item.orderNumber} 정보를 바로 제작 화면에 불러왔습니다.`);
    setDetailId(item.id);
  }

  const detail = orders.find((o) => o.id === detailId) || null;
  const typeOptions = orderTypes.length ? orderTypes : ORDER_TYPE_FALLBACK;
  const visibleOrders = orders.filter((item) => {
    if (filterType && (item.orderType || "homepage") !== filterType) return false;
    if (filterProduct && item.productId !== filterProduct) return false;
    if (filterStatus && item.status !== filterStatus) return false;
    if (filterDate && String(item.appliedAt || "").slice(0, 10) !== filterDate) return false;
    if (filterPaid === "paid" && !item.paymentConfirmed && item.paymentKind !== "none") return false;
    if (filterPaid === "unpaid" && (item.paymentConfirmed || item.paymentKind === "none")) return false;
    if (filterMethod && (item.paymentMethod || "") !== filterMethod) return false;
    const isDirect = item.source === "admin_direct" || item.source === "admin";
    if (filterSource === "direct" && !isDirect) return false;
    if (filterSource === "homepage" && isDirect) return false;
    if (variant === "pdfs" && !item.pdfPrepared && !isDirect) return false;
    return true;
  });

  async function saveBankSettings(event) {
    event.preventDefault();
    setBusy(true);
    setBankHint("");
    try {
      const data = await api("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify(bankForm),
      });
      if (!data.ok) {
        setBankHint(data.error || "계좌 정보를 저장하지 못했습니다.");
        return;
      }
      setBankForm({
        bankTransferEnabled: Boolean(data.settings?.bankTransferEnabled),
        bankName: data.settings?.bankName || "",
        accountNumber: data.settings?.accountNumber || "",
        accountHolder: data.settings?.accountHolder || "",
      });
      setBankHint("계좌 정보를 저장했습니다. 재배포 후에도 이 저장소를 사용합니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.22em] text-gold/90">
            {variant === "settings" ? "결제·계좌" : variant === "pdfs" ? "PDF 기록" : "주문 관리"}
          </p>
          <h3 className="mt-1 font-serif text-xl text-cream">
            {variant === "settings"
              ? "결제 및 환경설정"
              : variant === "pdfs"
                ? "PDF 제작 내역"
                : "고객 주문 관리"}
          </h3>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-mist hover:text-cream"
        >
          새로고침
        </button>
      </div>
      {variant === "settings" ? (
        <button
          type="button"
          onClick={() => setShowTechDetails((v) => !v)}
          className="mt-2 text-xs text-mist/70 underline"
        >
          {showTechDetails ? "저장 방식 설명 숨기기" : "저장 방식 자세히"}
        </button>
      ) : null}
      {variant === "settings" && showTechDetails && persistHint ? (
        <p className="mt-2 text-xs leading-5 text-mist/80">{persistHint}</p>
      ) : null}
      {variant === "settings" ? (
      <>
      <form onSubmit={saveBankSettings} className="mt-4 rounded-2xl border border-gold/20 bg-night/30 p-4">
        <p className="text-xs tracking-[0.2em] text-gold/80">계좌이체 안내</p>
        <h4 className="mt-1 font-serif text-lg text-cream">입금 계좌 등록</h4>
        <p className="mt-1 text-xs leading-5 text-mist/80">
          은행명, 계좌번호, 예금주를 저장하면 고객 신청 화면에 현금·계좌이체가 열립니다. 이 정보는 주문·후기와 같은 영구
          저장소에 보관되며, 재배포 후에도 유지됩니다. 법령상 발급 의무가 있는 현금영수증은 고객 요청과 관계없이
          처리합니다.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-mist sm:col-span-2">
            <input
              type="checkbox"
              className="mr-2"
              checked={bankForm.bankTransferEnabled}
              onChange={(e) => setBankForm((prev) => ({ ...prev, bankTransferEnabled: e.target.checked }))}
            />
            현금·계좌이체 사용
          </label>
          <label className="text-sm text-mist">
            은행명
            <input
              value={bankForm.bankName}
              onChange={(e) => setBankForm((prev) => ({ ...prev, bankName: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
              placeholder="예: 테스트은행"
            />
          </label>
          <label className="text-sm text-mist">
            예금주
            <input
              value={bankForm.accountHolder}
              onChange={(e) => setBankForm((prev) => ({ ...prev, accountHolder: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
              placeholder="예금주"
            />
          </label>
          <label className="text-sm text-mist sm:col-span-2">
            계좌번호
            <input
              value={bankForm.accountNumber}
              onChange={(e) => setBankForm((prev) => ({ ...prev, accountNumber: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
              placeholder="숫자와 하이픈만"
              inputMode="numeric"
              autoComplete="off"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs text-gold disabled:opacity-50"
          >
            계좌 정보 저장
          </button>
          {bankHint ? <p className="text-xs text-mist">{bankHint}</p> : null}
        </div>
      </form>
      <p className="mt-2 text-xs leading-5 text-mist/70">
        사이트 신청은 결제 완료가 아닙니다. 홈페이지 주문은 래피드 결제 정보를, 당근·크몽·스레드·인스타그램·전화·기타
        주문은 해당 채널 결제 확인을 마친 뒤에만 유료 PDF를 만듭니다. 계좌이체는 관리자가 실제 입금을 확인한 뒤에만
        결제 확인으로 바꿉니다. 당근 고객에게 계좌번호나 외부 결제 링크를 자동 안내하지 않습니다. 무료 체험과 관리자
        테스트는 결제 없이 승인하면 선택한 상품의 전체 사주풀이와 PDF를 만들 수 있습니다. 무료 체험은 0원이며 정상
        매출에 넣지 않습니다.
      </p>
      {salesSummary ? (
        <p className="mt-2 text-xs leading-5 text-cream">
          정상 매출 {formatAmount(salesSummary.salesAmount)} · {salesSummary.salesCount}건
          {salesSummary.excludedFreeTrial ? ` · 무료 체험 ${salesSummary.excludedFreeTrial}건 제외` : ""}
          {salesSummary.excludedAdminTest ? ` · 관리자 테스트 ${salesSummary.excludedAdminTest}건 제외` : ""}
        </p>
      ) : null}
      </>
      ) : null}

      {variant === "orders" ? (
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
          신청 경로
          <select
            value={form.orderType}
            onChange={(e) => applyOrderType(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            {typeOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-mist">
          결제방법
          <select
            value={form.paymentMethod}
            onChange={(e) => patch("paymentMethod", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            {PAYMENT_METHOD_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-mist">
          현금영수증
          <select
            value={form.cashReceiptStatus}
            onChange={(e) => patch("cashReceiptStatus", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            <option value="none">해당 없음</option>
            <option value="requested">발급 요청</option>
            <option value="issued">발급 완료</option>
          </select>
        </label>
        <label className="text-sm text-mist">
          현금영수증 메모
          <input
            value={form.cashReceiptNote}
            onChange={(e) => patch("cashReceiptNote", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
            placeholder="발급 여부·확인 메모"
          />
        </label>
        <label className="text-sm text-mist">
          현금영수증 번호(관리자 전용)
          <input
            value={form.cashReceiptIdentity}
            onChange={(e) => patch("cashReceiptIdentity", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
            placeholder="요청 시에만 보관"
            autoComplete="off"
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
            disabled={form.orderType === "free_trial"}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream disabled:opacity-60"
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
        <label className="text-sm text-mist">
          이메일
          <input
            type="email"
            value={form.contactEmail}
            onChange={(e) => patch("contactEmail", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
            placeholder="보고서 발송 주소"
          />
        </label>
        <label className="text-sm text-mist sm:col-span-2">
          채널·메모
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input
              value={form.channel}
              onChange={(e) => patch("channel", e.target.value)}
              placeholder="site / daangn / kmong"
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
        <BirthFields title="본인 출생정보" value={form.person} onChange={(person) => patch("person", person)} />
        {form.productId === "dual" ? (
          <BirthFields title="상대 출생정보" value={form.partner} onChange={(partner) => patch("partner", partner)} />
        ) : null}
        <label className="text-sm text-mist sm:col-span-2">
          가장 궁금한 한 가지
          <input
            value={form.concern}
            onChange={(e) => patch("concern", e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" disabled={busy} className="rounded-full bg-gold px-4 py-2 text-sm text-night disabled:opacity-60">
            {form.id ? "주문 저장" : "직접 신청 고객 등록"}
          </button>
          {form.id ? (
            <button type="button" onClick={resetForm} className="rounded-full border border-white/25 px-4 py-2 text-sm text-mist">
              신규로 초기화
            </button>
          ) : null}
        </div>
      </form>
      ) : null}

      {variant !== "settings" && message ? <p className="mt-3 text-sm text-gold/90">{message}</p> : null}

      {variant !== "settings" ? (
      <>

      <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs text-mist">
          신청 경로
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            <option value="">전체</option>
            {typeOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist">
          상품
          <select
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            <option value="">전체</option>
            {PRODUCT_PRESETS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist">
          진행 상태
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            <option value="">전체</option>
            {(statuses.length ? statuses : []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist">
          주문일자
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          />
        </label>
        <label className="text-xs text-mist">
          결제 상태
          <select
            value={filterPaid}
            onChange={(e) => setFilterPaid(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            <option value="">전체</option>
            <option value="paid">결제 확인</option>
            <option value="unpaid">결제 대기</option>
          </select>
        </label>
        <label className="text-xs text-mist">
          기록 구분
          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            <option value="">전체</option>
            <option value="homepage">홈페이지·고객 신청</option>
            <option value="direct">직접 제작</option>
          </select>
        </label>
        <label className="text-xs text-mist">
          결제 방식
          <select
            value={filterMethod}
            onChange={(e) => setFilterMethod(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2 text-cream"
          >
            <option value="">전체</option>
            {PAYMENT_METHOD_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ul className="mt-5 space-y-3">
        {visibleOrders.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-mist">
            조건에 맞는 주문이 없습니다.
          </li>
        ) : (
          visibleOrders.map((item) => {
            const copy = paymentCopy(item);
            const complimentary = item.paymentKind === "none";
            return (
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
                    {item.productLabel} · {formatAmount(item.amount)} · {item.paymentMethodLabel || "결제방식 미지정"} ·{" "}
                    {item.statusLabel}
                    {item.hasReportProfile ? (
                      <span className="ml-2 text-xs text-gold">보고서용 정보 있음</span>
                    ) : (
                      <span className="ml-2 text-xs text-mist/70">보고서용 정보 없음</span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-mist/70">
                    신청 {String(item.appliedAt || "").slice(0, 16).replace("T", " ")}
                    {item.source === "admin_direct"
                      ? " · 직접 제작"
                      : item.source === "customer"
                        ? " · 사이트신청"
                        : item.source
                          ? ` · ${item.source}`
                          : ""}
                    {` · ${item.orderTypeLabel || "홈페이지 결제"}`}
                    {item.countsTowardSales ? "" : " · 매출 제외"}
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
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="block text-xs text-mist/80">
                  주문 유형 변경
                  <select
                    value={item.orderType || "homepage"}
                    disabled={busy}
                    onChange={(e) => changeOrderType(item.id, e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                  >
                    {typeOptions.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-mist/80">
                  상태 빠른 변경
                  <select
                    value={item.status}
                    disabled={busy}
                    onChange={(e) => changeStatus(item.id, e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                  >
                    {statuses.map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mt-3 grid gap-2 rounded-2xl border border-white/10 bg-night/40 p-3 text-xs leading-5">
                <p>
                  {complimentary ? "승인" : "결제 확인"}: {canFulfill(item) ? "완료" : "미완료"}
                  {item.paymentConfirmedAt ? ` · ${String(item.paymentConfirmedAt).slice(0, 16).replace("T", " ")}` : ""}
                  {item.fulfillmentApprovedAt
                    ? ` · ${String(item.fulfillmentApprovedAt).slice(0, 16).replace("T", " ")}`
                    : ""}
                </p>
                <p>PDF 제작: {item.pdfPrepared ? "제작 완료" : "제작 전"}</p>
                <p>이메일 발송: {item.emailSent ? "발송 완료" : "미발송"}</p>
                {item.followUpQuestion ? (
                  <div className="rounded-xl border border-gold/25 bg-gold/5 p-2">
                    <p className="text-cream">구매 고객 추가 질문</p>
                    <p className="mt-1">접수일: {String(item.followUpQuestion.submittedAt || "").slice(0, 16).replace("T", " ")}</p>
                    <p>답변 상태: {item.followUpQuestion.statusLabel}</p>
                    <p className="mt-1 whitespace-pre-wrap text-cream">{item.followUpQuestion.body || "질문 내용 없음"}</p>
                    {item.followUpQuestion.status !== "answered" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => patchFulfillment(item.id, { followUpAnswered: true })}
                        className="mt-2 rounded-full border border-gold/40 px-3 py-1 text-gold disabled:opacity-50"
                      >
                        답변 완료 표시
                      </button>
                    ) : (
                      <p className="mt-1">
                        답변 완료
                        {item.followUpQuestion.answeredAt
                          ? ` · ${String(item.followUpQuestion.answeredAt).slice(0, 16).replace("T", " ")}`
                          : ""}
                      </p>
                    )}
                    <p className="mt-1 text-mist/80">이 화면에서 이메일을 보내지 않습니다. 관리자가 직접 답변한 뒤 완료로 표시합니다.</p>
                  </div>
                ) : null}
                {complimentary ? (
                  <p>
                    {item.orderType === "free_trial" ? "무료 체험 0원 · 정상 매출 제외" : "관리자 테스트 · 정상 매출 제외"}
                    . 승인 후 선택한 상품의 전체 사주풀이와 PDF를 만들 수 있습니다.
                  </p>
                ) : (
                  <p>
                    신청 금액 {formatAmount(item.amount)} · 대조할 상품 {paymentOptionText(item)}
                  </p>
                )}
                {item.paymentConfirmed ? (
                  <p className="text-cream">
                    저장된 대조: {item.paymentNumber || "—"} · {formatAmount(item.paymentAmount)} · {item.paymentProduct || "—"} ·{" "}
                    {item.payerName || "—"}
                    {item.paymentAmountMatches === false ? " · 금액 불일치" : ""}
                    {item.paymentProductMatches === false ? " · 상품 불일치" : ""}
                  </p>
                ) : null}
                {!complimentary ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block">
                    {copy.number}
                    <input
                      value={draftFor(item).paymentNumber}
                      onChange={(e) => patchDraft(item.id, "paymentNumber", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                      placeholder="결제 내역의 확인번호"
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
                    {copy.product}
                    <input
                      value={draftFor(item).paymentProduct}
                      onChange={(e) => patchDraft(item.id, "paymentProduct", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-night/50 px-2 py-1.5 text-cream"
                      placeholder={item.expectedPaymentProduct || item.productLabel || "결제 화면의 상품명"}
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
                ) : null}
                {!complimentary
                  ? (() => {
                      const draft = draftFor(item);
                      const typedAmount = String(draft.paymentAmount ?? "").replace(/[^\d]/g, "");
                      const typedProduct = String(draft.paymentProduct || "").trim().replace(/\s+/g, " ");
                      const acceptedProducts = acceptedPaymentNames(item);
                      const amountOff = typedAmount && Number(typedAmount) !== Number(item.amount);
                      const productOff =
                        typedProduct && acceptedProducts.length > 0 && !acceptedProducts.includes(typedProduct);
                      if (!amountOff && !productOff) return null;
                      return (
                        <p className="text-rose">
                          {amountOff ? "입력한 결제 금액이 신청 금액과 다릅니다. " : ""}
                          {productOff ? "입력한 상품명이 이 주문 상품과 다릅니다." : ""}
                        </p>
                      );
                    })()
                  : null}
                <div className="flex flex-wrap gap-2">
                  {complimentary ? (
                    <button
                      type="button"
                      disabled={busy || item.fulfillmentApproved}
                      onClick={() => patchFulfillment(item.id, { fulfillmentApproved: true })}
                      className="rounded-full border border-gold/40 px-3 py-1 text-gold disabled:opacity-50"
                    >
                      {item.orderType === "admin_test" ? "테스트 승인" : "체험 승인"}
                    </button>
                  ) : (
                    <>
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
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busy || !canFulfill(item) || item.pdfPrepared}
                    onClick={() => patchFulfillment(item.id, { pdfPrepared: true })}
                    className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                  >
                    PDF 생성 완료
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.pdfPrepared || (item.emailSent && !item.emailRetryNeeded)}
                    onClick={() => patchFulfillment(item.id, { emailSent: true })}
                    className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                  >
                    이메일 발송 완료
                  </button>
                  <button
                    type="button"
                    disabled={busy || !canFulfill(item)}
                    onClick={() => patchFulfillment(item.id, { pdfRetry: true })}
                    className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                  >
                    PDF 재처리
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.pdfPrepared}
                    onClick={() => patchFulfillment(item.id, { emailRetry: true })}
                    className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                  >
                    이메일 재처리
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
                  <p className="mt-1">
                    결제방법: {item.paymentMethodLabel || "미지정"} · 현금영수증: {item.cashReceiptStatus || "none"}
                    {item.cashReceiptIdentity ? ` · ${item.cashReceiptIdentity}` : ""}
                    {item.cashReceiptNote ? ` · ${item.cashReceiptNote}` : ""}
                  </p>
                  <p className="mt-1">
                    결제 확인 일시: {item.paymentConfirmedAt ? String(item.paymentConfirmedAt).slice(0, 16).replace("T", " ") : "미확인"}
                  </p>
                  <div className="mt-2">
                    <p className="text-gold">변경 이력</p>
                    {(item.auditLog || []).length ? (
                      <ul className="mt-1 space-y-1">
                        {item.auditLog
                          .slice()
                          .reverse()
                          .slice(0, 12)
                          .map((entry, index) => (
                            <li key={`${entry.at}-${index}`}>
                              {String(entry.at || "").slice(0, 16).replace("T", " ")} · {entry.action}
                              {entry.detail ? ` · ${entry.detail}` : ""}
                            </li>
                          ))}
                      </ul>
                    ) : (
                      <p className="mt-1">기록된 변경 이력이 없습니다.</p>
                    )}
                  </div>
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
            );
          })
        )}
      </ul>
      </>
      ) : null}
    </div>
  );
}
