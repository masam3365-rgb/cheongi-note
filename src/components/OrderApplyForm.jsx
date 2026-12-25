import { useEffect, useMemo, useRef, useState } from "react";
import { CUSTOM_CATALOG, customerPlanName, formatWon, homePlanName, PLANS } from "../lib/customFortune.js";
import { PDF_DELIVERY_NOTICE } from "../lib/publicBusiness.js";
import { latpeedPayUrl, loadPendingPayment, savePendingPayment } from "../lib/latpeedCheckout.js";
import { emptyPerson } from "./ReadingForm";
import ApplyPersonFields from "./ApplyPersonFields";
import { adminFormFromReading } from "../lib/adminFormFromReading.js";

/**
 * 홈페이지 신청이 주된 구매 절차다.
 * 결제는 확인된 래피드 상품 페이지에서 하고, 신청만으로 결제 완료가 되지 않는다.
 */

const PAYMENT_NOTICE = PDF_DELIVERY_NOTICE;

function paymentResultFromOrder(order, extras = {}) {
  if (!order?.orderNumber) return null;
  return {
    ...order,
    email: extras.email || order.email || "",
    duplicate: Boolean(extras.duplicate || order.duplicate),
    latpeedUrl: latpeedPayUrl(order.productId || extras.productId),
    message: extras.message || order.message || order.paymentNotice || PAYMENT_NOTICE,
  };
}

function draftPerson(raw) {
  if (!raw || typeof raw !== "object") return null;
  const has =
    raw.surname || raw.given || raw.year || raw.month || raw.day || raw.gender || raw.hour || raw.minute;
  if (!has) return null;
  return {
    ...emptyPerson(),
    ...raw,
    surname: raw.surname || "",
    given: raw.given || "",
    year: raw.year ?? "",
    month: raw.month ?? "",
    day: raw.day ?? "",
    hour: raw.hour ?? "",
    minute: raw.minute ?? "",
    gender: raw.gender || "",
    unknownTime: Boolean(raw.unknownTime || raw.hour === "" || raw.hour == null),
  };
}

function topicsForProduct(productId, selectedTopics) {
  if (productId === "full" || productId === "dual") return CUSTOM_CATALOG.map((item) => item.id);
  return Array.isArray(selectedTopics) ? selectedTopics : [];
}

function optionalFieldsFor(productId, selectedTopics) {
  const topics = topicsForProduct(productId, selectedTopics);
  return {
    hanja: topics.includes("nameology"),
    birthPlace: true,
    status: topics.some((id) => ["marriage", "family", "compatibility", "children"].includes(id)),
    role: topics.some((id) => ["career", "business", "wealth"].includes(id)),
  };
}

function calendarLabel(person) {
  if (person?.calendar === "lunar") return person.leap ? "음력 윤달" : "음력";
  return "양력";
}

function timeLabel(person) {
  if (person?.unknownTime) return "출생시간 모름";
  if (person?.hour === "" || person?.hour == null) return "미입력";
  return `${person.hour}시 ${person.minute === "" || person.minute == null ? "0" : person.minute}분`;
}

function seedPerson(profileForm, reading) {
  return draftPerson(profileForm) || draftPerson(adminFormFromReading(reading));
}

function fillEmptyPerson(current, incoming) {
  if (!incoming) return current;
  const next = { ...current };
  let changed = false;
  for (const [key, value] of Object.entries(incoming)) {
    if (key === "unknownTime") {
      if (value && !next.unknownTime && (next.hour === "" || next.hour == null)) {
        next.unknownTime = true;
        changed = true;
      }
      continue;
    }
    if (value === "" || value == null || value === false) continue;
    if (next[key] === "" || next[key] == null) {
      next[key] = value;
      changed = true;
    }
  }
  return changed ? next : current;
}

function toPersonPayload(raw) {
  if (!raw || typeof raw !== "object") return null;
  const gender = raw.gender === "female" || raw.gender === "male" ? raw.gender : "";
  const year = Number(raw.year);
  const month = Number(raw.month);
  const day = Number(raw.day);
  const surname = String(raw.surname || "").trim();
  const given = String(raw.given || "").trim();
  if (!gender || !surname || !given || !Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }
  const unknownTime = Boolean(raw.unknownTime);
  if (!unknownTime && (raw.hour === "" || raw.hour == null)) return null;
  return {
    surname,
    given,
    surnameHanja: String(raw.surnameHanja || ""),
    givenHanja: String(raw.givenHanja || ""),
    year,
    month,
    day,
    hour: unknownTime ? "" : String(raw.hour),
    minute: unknownTime ? "" : String(raw.minute === "" || raw.minute == null ? 0 : raw.minute),
    unknownTime,
    yaja: Boolean(raw.yaja),
    gender,
    calendar: raw.calendar === "lunar" ? "lunar" : "solar",
    leap: raw.calendar === "lunar" ? Boolean(raw.leap) : false,
    status: String(raw.status || "").trim(),
    role: String(raw.role || "").trim(),
    birthPlaceId: String(raw.birthPlaceId || "").trim(),
  };
}

export default function OrderApplyForm({
  defaultProductId = "full",
  selectedTopics = [],
  note = "",
  profileForm = null,
  reading = null,
  partnerForm = null,
  displayPlanName = customerPlanName,
  reuseHint = false,
  requireTopics = 0,
  lockProduct = false,
}) {
  const plans = useMemo(() => [PLANS.single, PLANS.triple, PLANS.full, PLANS.dual].filter(Boolean), []);
  const [productId, setProductId] = useState(defaultProductId);
  const [person, setPerson] = useState(() => ({ ...emptyPerson(), unknownTime: false }));
  const [partner, setPartner] = useState(() => ({ ...emptyPerson(), unknownTime: false }));
  const [email, setEmail] = useState("");
  const [emailConfirm, setEmailConfirm] = useState("");
  const [concern, setConcern] = useState("");
  const [reuseConsent, setReuseConsent] = useState(false);
  const [identity, setIdentity] = useState("");
  const [consent, setConsent] = useState(false);
  const [confirmedRequired, setConfirmedRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(() => paymentResultFromOrder(loadPendingPayment(defaultProductId)));
  const [confirmedPayment, setConfirmedPayment] = useState(false);
  const [copyNotice, setCopyNotice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("latpeed");
  const [depositorName, setDepositorName] = useState("");
  const [cashReceiptRequested, setCashReceiptRequested] = useState(false);
  const [cashReceiptIdentity, setCashReceiptIdentity] = useState("");
  const [bankAvailable, setBankAvailable] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/orders/payment-options")
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (cancelled) return;
        setBankAvailable(Boolean(data?.bankTransfer?.available));
      })
      .catch(() => {
        if (!cancelled) setBankAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (defaultProductId && plans.some((plan) => plan.id === defaultProductId)) {
      setProductId(defaultProductId);
    }
  }, [defaultProductId, plans]);

  useEffect(() => {
    if (!reuseConsent) return;
    const next = seedPerson(profileForm, reading);
    if (next) setPerson((current) => fillEmptyPerson(current, next));
    const nextConcern = String(profileForm?.concern || reading?.concern || "").slice(0, 500);
    if (nextConcern) setConcern((current) => current || nextConcern);
    const nextPartner = draftPerson(partnerForm);
    if (nextPartner) setPartner((current) => fillEmptyPerson(current, nextPartner));
  }, [reuseConsent, profileForm, reading, partnerForm]);

  const selectedPlan = plans.find((plan) => plan.id === productId) || PLANS.full;
  const planTitle = displayPlanName(selectedPlan);
  const reusedProfile = Boolean(seedPerson(profileForm, reading));
  const optionalFields = optionalFieldsFor(productId, selectedTopics);
  const alreadySubmitted = Boolean(result?.orderNumber);
  const resultMethod = String(result?.paymentMethod || paymentMethod || "latpeed");
  const isBankResult = resultMethod === "bank_transfer";
  const checkoutUrl = latpeedPayUrl(result?.productId || productId);
  const paymentEmail = String(result?.email || email || "").trim();
  const paymentAmount = Number.isFinite(Number(result?.amount))
    ? `${Number(result.amount).toLocaleString("ko-KR")}원`
    : formatWon(selectedPlan.price);
  const paymentProduct = result?.productId ? homePlanName(result.productId) : planTitle;

  useEffect(() => {
    const pending = loadPendingPayment(productId);
    if (pending) {
      setResult((current) => current || paymentResultFromOrder(pending));
    }
  }, [productId]);

  async function copyText(label, value) {
    const text = String(value || "").trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopyNotice(`${label}를 복사했습니다.`);
    } catch {
      setCopyNotice(`${label} 복사에 실패했습니다. 직접 선택해 복사해 주세요.`);
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (submitLock.current || busy || alreadySubmitted) return;
    setError("");
    setResult(null);
    const self = toPersonPayload(person);
    if (!self) {
      setError("필수정보인 성명, 생년월일, 양력·음력, 출생시간 또는 모름, 성별을 확인해 주세요.");
      return;
    }
    const partnerPayload = productId === "dual" ? toPersonPayload(partner) : null;
    if (productId === "dual" && !partnerPayload) {
      setError("2인 상품은 상대의 성명, 생년월일, 출생시간 또는 모름, 성별도 입력해 주세요.");
      return;
    }
    if (requireTopics > 0 && selectedTopics.length < requireTopics) {
      setError(
        requireTopics === 1
          ? "기본 운세는 주제 1가지를 골라 주세요."
          : `이 상품은 주제 ${requireTopics}가지를 골라 주세요.`,
      );
      return;
    }
    if (email.trim().toLowerCase() !== emailConfirm.trim().toLowerCase() || !email.includes("@")) {
      setError("PDF 수령 이메일과 이메일 확인이 같은 주소인지 확인해 주세요.");
      return;
    }
    if (!confirmedRequired) {
      setError("결제 전에 필수정보를 확인해 주세요.");
      return;
    }
    if (!consent) {
      setError("맞춤 PDF 제작을 위한 정보 저장에 동의해 주세요.");
      return;
    }
    if (paymentMethod === "bank_transfer") {
      if (!bankAvailable) {
        setError("현금·계좌이체가 현재 열려 있지 않습니다. 카드결제(래피드)를 선택해 주세요.");
        return;
      }
      if (depositorName.trim().length < 2) {
        setError("입금자명을 2자 이상 입력해 주세요.");
        return;
      }
    }
    if (paymentMethod === "bank_transfer" && cashReceiptRequested) {
      const digits = cashReceiptIdentity.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 13) {
        setError("현금영수증용 휴대폰 번호 또는 사업자등록번호를 입력해 주세요.");
        return;
      }
    }
    submitLock.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/orders/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: `${self.surname}${self.given}`,
          identity,
          productId,
          email,
          emailConfirm,
          consentStoreProfile: true,
          person: self,
          partner: partnerPayload,
          concern: concern.trim().slice(0, 500),
          selected: productId === "dual" ? [] : selectedTopics,
          note: String(note || "").trim().slice(0, 500),
          paymentMethod,
          depositorName: paymentMethod === "bank_transfer" ? depositorName.trim() : "",
          cashReceiptRequested: paymentMethod === "bank_transfer" && cashReceiptRequested,
          cashReceiptIdentity:
            paymentMethod === "bank_transfer" && cashReceiptRequested ? cashReceiptIdentity : "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error || "신청에 실패했습니다.");
        if (data.existingOrder?.orderNumber || data.existingOrderNumber) {
          const existing = paymentResultFromOrder(
            data.existingOrder || {
              orderNumber: data.existingOrderNumber,
              productId,
              productLabel: planTitle,
              amount: selectedPlan.price,
            },
            { email: email.trim(), duplicate: true, message: data.error },
          );
          setResult(existing);
          savePendingPayment(existing);
          setConfirmedPayment(false);
        }
        return;
      }
      const nextResult = paymentResultFromOrder(data.order, {
        email: email.trim(),
        message: data.message || PAYMENT_NOTICE,
      });
      setResult(nextResult);
      savePendingPayment(nextResult);
      setConfirmedPayment(false);
      setIdentity("");
      setConsent(false);
    } catch {
      setError("네트워크 오류로 신청하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }

  return (
    <section id="order-apply" className="scroll-mt-28 min-w-0 rounded-3xl border border-gold/30 bg-gold/5 p-4 sm:p-6" aria-label="신청 및 결제하기">
      <p className="text-xs tracking-[0.22em] text-gold">신청 · 결제</p>
      <h3 className="mt-2 font-serif text-2xl text-cream">신청 및 결제하기</h3>
      <p className="mt-3 text-sm leading-7 text-mist">
        선택 상품은 <strong className="text-cream">{planTitle}</strong>{" "}
        <strong className="text-gold">{formatWon(selectedPlan.price)}</strong>입니다. 신청이 끝나면 주문번호가 발급되고,
        카드결제(래피드) 또는 현금·계좌이체(무통장 입금) 중 고른 방식으로 결제합니다. {PAYMENT_NOTICE}
      </p>

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        {lockProduct ? (
          <p className="rounded-2xl border border-white/10 bg-night/30 px-4 py-3 text-sm text-cream break-keep">
            신청 상품 · {planTitle} · {formatWon(selectedPlan.price)}
          </p>
        ) : (
          <label className="block text-sm text-mist">
            신청 상품
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream"
            >
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {displayPlanName(plan)} · {formatWon(plan.price)}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset className="rounded-2xl border border-white/10 bg-night/30 px-4 py-3">
          <legend className="text-sm text-cream">결제 방식</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="flex min-h-12 items-center gap-3 rounded-xl border border-white/15 bg-night/40 px-3 py-2 text-sm text-mist">
              <input
                type="radio"
                name="payment-method"
                checked={paymentMethod === "latpeed"}
                onChange={() => setPaymentMethod("latpeed")}
              />
              <span className="text-cream">카드결제(래피드)</span>
            </label>
            <label className="flex min-h-12 items-center gap-3 rounded-xl border border-white/15 bg-night/40 px-3 py-2 text-sm text-mist">
              <input
                type="radio"
                name="payment-method"
                checked={paymentMethod === "bank_transfer"}
                onChange={() => setPaymentMethod("bank_transfer")}
              />
              <span className="text-cream">현금·계좌이체(무통장 입금)</span>
            </label>
          </div>
          {paymentMethod === "bank_transfer" ? (
            <div className="mt-3 space-y-3">
              {bankAvailable ? (
                <p className="text-xs leading-6 text-mist">
                  신청 후 주문번호와 입금 안내가 표시됩니다. 관리자가 실제 입금을 확인한 뒤에만 결제가 완료됩니다.
                </p>
              ) : (
                <p className="text-sm text-rose">
                  현금·계좌이체가 현재 열려 있지 않습니다. 카드결제(래피드)를 선택해 주세요.
                </p>
              )}
              <label className="block text-sm text-mist">
                입금자명
                <input
                  value={depositorName}
                  onChange={(e) => setDepositorName(e.target.value)}
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream"
                  placeholder="통장에 표시될 이름"
                  autoComplete="name"
                />
              </label>
              <label className="flex min-h-12 items-start gap-3 text-sm text-mist">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  checked={cashReceiptRequested}
                  onChange={(e) => setCashReceiptRequested(e.target.checked)}
                />
                <span>
                  <strong className="text-cream">현금영수증을 요청합니다.</strong>
                  <span className="mt-1 block text-xs leading-5 text-mist/80">
                    요청 시에만 휴대폰 번호 또는 사업자등록번호를 받습니다. 실제 발급은 관리자가 처리하며, 공개 주문조회에는
                    나오지 않습니다. 법령상 발급 의무가 있는 거래는 요청과 관계없이 관련 법령을 따릅니다.
                  </span>
                </span>
              </label>
              {cashReceiptRequested ? (
                <label className="block text-sm text-mist">
                  현금영수증 발급 번호
                  <input
                    value={cashReceiptIdentity}
                    onChange={(e) => setCashReceiptIdentity(e.target.value)}
                    className="mt-1.5 min-h-12 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream"
                    placeholder="휴대폰 번호 또는 사업자등록번호"
                    inputMode="numeric"
                    autoComplete="off"
                  />
                </label>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-xs leading-6 text-mist">
              신청이 끝나면 같은 금액의 래피드 결제 화면으로 이동합니다. 기존 래피드 결제 링크와 상품 가격은 그대로입니다.
            </p>
          )}
        </fieldset>

        {reusedProfile ? (
          <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-night/30 px-4 py-3 text-sm text-mist">
            <input
              type="checkbox"
              checked={reuseConsent}
              onChange={(e) => setReuseConsent(e.target.checked)}
              className="mt-1"
            />
            <span className="break-keep">
              무료운세에서 이미 입력한 출생정보를 신청정보에 사용합니다. 동의하지 않으면 아래에 다시 입력합니다.
            </span>
          </label>
        ) : null}

        <div className="rounded-2xl border border-white/10 bg-night/30 p-4">
          <ApplyPersonFields
            title="본인"
            value={person}
            onChange={setPerson}
            showHanja={optionalFields.hanja}
            showBirthPlace={optionalFields.birthPlace}
            showStatus={optionalFields.status}
            showRole={optionalFields.role}
          />
          <p className="mt-3 text-xs leading-5 text-mist break-keep">
            {reuseConsent
              ? "동의한 출생정보를 불러왔습니다. 신청 전에 고칠 수 있습니다."
              : "성명, 생년월일, 양력·음력, 출생시간, 성별을 입력해 주세요. 출생시간을 모르면 모름을 선택하세요."}
          </p>
        </div>

        {productId === "dual" ? (
          <div className="rounded-2xl border border-white/10 bg-night/30 p-4">
            <ApplyPersonFields
              title="상대"
              value={partner}
              onChange={setPartner}
              showHanja={optionalFields.hanja}
              showBirthPlace={optionalFields.birthPlace}
              showStatus={optionalFields.status}
              showRole={optionalFields.role}
            />
          </div>
        ) : null}

        <div className="space-y-3">
          <p className="text-xs tracking-[0.18em] text-gold">필수정보</p>
          <label className="block text-sm text-mist">
            PDF 수령 이메일
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream"
            />
          </label>
          <label className="block text-sm text-mist">
            이메일 확인
            <input
              required
              type="email"
              value={emailConfirm}
              onChange={(e) => setEmailConfirm(e.target.value)}
              autoComplete="email"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream"
            />
          </label>
          <label className="block text-sm text-mist">
            주문조회용 본인 확인 정보
            <input
              required
              value={identity}
              onChange={(e) => setIdentity(e.target.value)}
              autoComplete="off"
              placeholder="연락처 끝자리 또는 생년월일 6~8자리"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream"
            />
          </label>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs tracking-[0.18em] text-gold">선택정보</p>
          <label className="block text-sm text-mist">
            개인적인 고민
            <textarea
              value={concern}
              onChange={(e) => setConcern(e.target.value.slice(0, 500))}
              rows={3}
              className="mt-1.5 min-h-24 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream"
              placeholder="가장 궁금한 내용을 적어 주세요. 비워 두셔도 신청할 수 있습니다."
            />
          </label>
        </div>

        <div className="rounded-2xl border border-gold/25 bg-gold/5 px-4 py-3 text-sm text-mist">
          <p className="text-xs tracking-[0.18em] text-gold">필수정보 확인</p>
          <ul className="mt-2 space-y-1 break-keep">
            <li>성명: {`${person.surname || ""}${person.given || ""}` || "미입력"}</li>
            <li>
              생년월일: {person.year || "—"}-{person.month || "—"}-{person.day || "—"} · {calendarLabel(person)}
            </li>
            <li>출생시간: {timeLabel(person)}</li>
            <li>성별: {person.gender === "female" ? "여성" : person.gender === "male" ? "남성" : "미입력"}</li>
            <li>PDF 수령 이메일: {email || "미입력"}</li>
            {productId === "dual" ? (
              <li>
                상대: {`${partner.surname || ""}${partner.given || ""}` || "미입력"} · {partner.year || "—"}-
                {partner.month || "—"}-{partner.day || "—"}
              </li>
            ) : null}
          </ul>
        </div>

        <label className="flex min-h-12 items-start gap-3 text-sm text-mist">
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            checked={confirmedRequired}
            onChange={(e) => setConfirmedRequired(e.target.checked)}
          />
          <span className="text-cream">위 필수정보가 맞는지 확인했습니다.</span>
        </label>

        <label className="flex min-h-12 items-start gap-3 text-sm text-mist">
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            <strong className="text-cream">맞춤 PDF 제작을 위해 위 정보를 저장하는 데 동의합니다.</strong>
            <span className="mt-1 block text-xs leading-5 text-mist/80">
              성명, 생년월일시, 성별, 이메일, 고민 내용은 관리자 화면에서만 보고, 공개 주문조회에는 나오지 않습니다.
              이메일·출생정보·고민의 기본 보유기간은 PDF 전달과 문의 처리가 끝난 뒤 90일입니다. 그 전에도
              maeum25@naver.com 으로 삭제를 요청하면 그 정보를 지울 수 있습니다. 주문번호·상품·금액·결제 기록은 법정
              보존 대상으로 따로 남습니다.
            </span>
          </span>
        </label>

        <div className="apply-submit-bar safe-pb sticky bottom-0 z-10 -mx-4 border-t border-gold/30 bg-night/95 px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs text-gold">선택 상품</p>
              <p className="break-keep text-sm text-cream">
                {alreadySubmitted ? `${paymentProduct} · ${paymentAmount}` : `${planTitle} · ${formatWon(selectedPlan.price)}`}
              </p>
            </div>
            {alreadySubmitted ? (
              isBankResult ? (
                <p className="text-sm text-gold break-keep">아래 입금 안내를 확인한 뒤 주문번호로 입금해 주세요.</p>
              ) : confirmedPayment ? (
                <a
                  href={checkoutUrl}
                  className="touch-target inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gold px-4 py-3 text-center text-sm font-medium text-night break-keep sm:w-auto sm:px-6"
                >
                  래피드 결제 화면으로 이동
                </a>
              ) : (
                <p className="text-sm text-gold break-keep">아래에서 상품명, 금액, 이메일을 확인한 뒤 결제 화면으로 이동해 주세요.</p>
              )
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="touch-target inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gold px-4 py-3 text-center text-sm font-medium text-night break-keep disabled:opacity-60 sm:w-auto sm:px-6"
              >
                {busy ? "접수 중…" : "신청 및 결제하기"}
              </button>
            )}
          </div>
        </div>
      </form>

      {error ? (
        <p className="mt-4 rounded-2xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose" role="alert">
          {error}
        </p>
      ) : null}

      {result?.orderNumber ? (
        <div className="mt-4 rounded-2xl border border-gold/35 bg-night/40 px-4 py-4 text-sm text-mist">
          <p className="text-xs tracking-[0.2em] text-gold/80">{result.duplicate ? "기존 신청" : "신청 접수"}</p>
          <p className="mt-2 text-sm leading-7 text-cream">
            {isBankResult
              ? "아래 주문번호와 입금 금액을 확인한 뒤 안내된 계좌로 입금해 주세요. 관리자가 입금을 확인한 뒤에만 결제가 완료됩니다."
              : "결제 화면으로 이동하기 전에 아래 상품명, 결제금액, PDF 수령 이메일을 확인해 주세요. 출생정보와 고민 내용은 래피드로 보내지 않습니다."}
          </p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-mist/80">주문번호</dt>
              <dd className="mt-0.5 font-medium text-cream">{result.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-mist/80">선택 상품</dt>
              <dd className="mt-0.5 text-cream">{paymentProduct}</dd>
            </div>
            <div>
              <dt className="text-mist/80">{isBankResult ? "입금 금액" : "결제 금액"}</dt>
              <dd className="mt-0.5 text-cream">{paymentAmount}</dd>
            </div>
            <div>
              <dt className="text-mist/80">PDF 수령 이메일</dt>
              <dd className="mt-0.5 text-cream break-all">{paymentEmail || "신청 시 입력한 이메일"}</dd>
            </div>
            {isBankResult ? (
              <>
                <div>
                  <dt className="text-mist/80">입금자명</dt>
                  <dd className="mt-0.5 text-cream">{result.depositorName || depositorName || "신청 시 입력한 이름"}</dd>
                </div>
                <div>
                  <dt className="text-mist/80">진행 상태</dt>
                  <dd className="mt-0.5 text-gold">{result.statusLabel || "입금 대기"}</dd>
                </div>
                {result.bankTransfer ? (
                  <div className="sm:col-span-2">
                    <dt className="text-mist/80">입금 계좌</dt>
                    <dd className="mt-0.5 text-cream">
                      {result.bankTransfer.bankName} {result.bankTransfer.accountNumber} {result.bankTransfer.accountHolder}
                    </dd>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="sm:col-span-2">
                <dt className="text-mist/80">래피드에서 확인할 옵션</dt>
                <dd className="mt-0.5 text-gold">{result.latpeedOption || "상품 페이지에서 같은 금액을 선택"}</dd>
              </div>
            )}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyText("주문번호", result.orderNumber)}
              className="touch-target inline-flex min-h-12 items-center justify-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold"
            >
              주문번호 복사
            </button>
            {isBankResult && result.bankTransfer?.accountNumber ? (
              <button
                type="button"
                onClick={() => copyText("계좌번호", result.bankTransfer.accountNumber)}
                className="touch-target inline-flex min-h-12 items-center justify-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold"
              >
                계좌번호 복사
              </button>
            ) : null}
            {!isBankResult ? (
              <button
                type="button"
                onClick={() => copyText("옵션명", result.latpeedOption)}
                className="touch-target inline-flex min-h-12 items-center justify-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold"
              >
                옵션명 복사
              </button>
            ) : null}
            {paymentEmail ? (
              <button
                type="button"
                onClick={() => copyText("이메일", paymentEmail)}
                className="touch-target inline-flex min-h-12 items-center justify-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold"
              >
                이메일 복사
              </button>
            ) : null}
          </div>
          {copyNotice ? <p className="mt-2 text-xs text-gold">{copyNotice}</p> : null}
          <p className="mt-3 text-sm leading-7 text-cream">{result.message || result.paymentNotice || PAYMENT_NOTICE}</p>
          {isBankResult ? (
            <p className="mt-2 text-xs leading-6">
              이 신청은 결제 완료가 아닙니다. 입금 대기 상태이며, 관리자가 실제 입금을 확인한 뒤에만 PDF를 만듭니다.
              주문조회에서 진행 상태를 확인할 수 있습니다.
            </p>
          ) : (
            <>
              <p className="mt-2 text-xs leading-6">
                이 신청은 결제 완료가 아닙니다. 래피드에서는 휴대전화 본인 확인, 이름, 이메일, 약관 동의를 그대로 진행합니다.
                요청란이 있으면 주문번호를 붙여 넣어 주세요. 결제에 실패하거나 뒤로 가면 이 주문번호로 다시 결제할 수 있습니다.
                관리자가 래피드 결제 내역과 이 주문번호를 대조한 뒤에만 결제를 확인합니다.
              </p>
              <label className="mt-3 flex min-h-12 items-start gap-3 text-sm text-mist">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  checked={confirmedPayment}
                  onChange={(e) => setConfirmedPayment(e.target.checked)}
                />
                <span className="text-cream">위 상품명, 결제금액, PDF 수령 이메일을 확인했습니다.</span>
              </label>
              {confirmedPayment ? (
                <a
                  href={checkoutUrl}
                  className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gold px-4 py-3 text-sm font-medium text-night sm:w-auto"
                >
                  래피드 결제 화면으로 이동
                </a>
              ) : (
                <p className="mt-3 text-sm text-gold">확인에 체크하면 해당 상품의 래피드 결제 화면으로 이동할 수 있습니다.</p>
              )}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
