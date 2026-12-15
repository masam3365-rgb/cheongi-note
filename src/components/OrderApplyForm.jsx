import { useEffect, useMemo, useState } from "react";
import { customerPlanName, formatWon, PLANS } from "../lib/customFortune.js";
import { PDF_DELIVERY_NOTICE } from "../lib/publicBusiness.js";
import { emptyPerson } from "./ReadingForm";
import PersonFields from "./PersonFields";
import { adminFormFromReading } from "../lib/adminFormFromReading.js";

/**
 * 홈페이지 신청이 주된 구매 절차다.
 * 결제는 확인된 래피드 상품 페이지에서 하고, 신청만으로 결제 완료가 되지 않는다.
 */

const LATPEED_URL = "https://www.latpeed.com/products/pf7iN";
const PAYMENT_NOTICE = PDF_DELIVERY_NOTICE;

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
  };
}

function seedPerson(profileForm, reading) {
  return draftPerson(profileForm) || draftPerson(adminFormFromReading(reading));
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
  const unknownTime = Boolean(raw.unknownTime || raw.hour === "" || raw.hour == null);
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
}) {
  const plans = useMemo(() => [PLANS.single, PLANS.triple, PLANS.full, PLANS.dual].filter(Boolean), []);
  const [productId, setProductId] = useState(defaultProductId);
  const [person, setPerson] = useState(() => seedPerson(profileForm, reading) || emptyPerson());
  const [partner, setPartner] = useState(() => draftPerson(partnerForm) || emptyPerson());
  const [email, setEmail] = useState("");
  const [emailConfirm, setEmailConfirm] = useState("");
  const [concern, setConcern] = useState(() => String(profileForm?.concern || reading?.concern || "").slice(0, 500));
  const [identity, setIdentity] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [seeded, setSeeded] = useState(() => Boolean(seedPerson(profileForm, reading)));

  useEffect(() => {
    if (defaultProductId && plans.some((plan) => plan.id === defaultProductId)) {
      setProductId(defaultProductId);
    }
  }, [defaultProductId, plans]);

  useEffect(() => {
    if (seeded) return;
    const next = seedPerson(profileForm, reading);
    if (!next) return;
    setPerson(next);
    if (!concern) setConcern(String(profileForm?.concern || reading?.concern || "").slice(0, 500));
    setSeeded(true);
  }, [profileForm, reading, seeded, concern]);

  useEffect(() => {
    const next = draftPerson(partnerForm);
    if (!next) return;
    setPartner((current) => (current.surname || current.year ? current : next));
  }, [partnerForm]);

  const selectedPlan = plans.find((plan) => plan.id === productId) || PLANS.full;
  const planTitle = customerPlanName(selectedPlan);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setResult(null);
    const self = toPersonPayload(person);
    if (!self) {
      setError("본인 성명, 생년월일, 성별을 확인해 주세요.");
      return;
    }
    const partnerPayload = productId === "dual" ? toPersonPayload(partner) : null;
    if (productId === "dual" && !partnerPayload) {
      setError("2인 상품은 상대의 성명, 생년월일, 성별도 입력해 주세요.");
      return;
    }
    if (email.trim().toLowerCase() !== emailConfirm.trim().toLowerCase() || !email.includes("@")) {
      setError("이메일과 이메일 확인이 같은 주소인지 확인해 주세요.");
      return;
    }
    if (!consent) {
      setError("맞춤 PDF 제작을 위한 정보 저장에 동의해 주세요.");
      return;
    }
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
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error || "신청에 실패했습니다.");
        if (data.existingOrderNumber) setResult({ orderNumber: data.existingOrderNumber, duplicate: true });
        return;
      }
      setResult({ ...data.order, message: data.message || PAYMENT_NOTICE });
      setIdentity("");
      setConsent(false);
    } catch {
      setError("네트워크 오류로 신청하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="order-apply" className="scroll-mt-28 rounded-3xl border border-gold/30 bg-gold/5 p-5 sm:p-6" aria-label="신청 및 결제하기">
      <p className="text-xs tracking-[0.22em] text-gold">신청 · 래피드 결제</p>
      <h3 className="mt-2 font-serif text-2xl text-cream">신청 및 결제하기</h3>
      <p className="mt-3 text-sm leading-7 text-mist">
        선택 상품은 <strong className="text-cream">{planTitle}</strong>{" "}
        <strong className="text-gold">{formatWon(selectedPlan.price)}</strong>입니다. 신청이 끝나면 주문번호가 발급되고,
        결제는 래피드에서 같은 금액의 옵션을 골라 진행합니다. {PAYMENT_NOTICE}
      </p>

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <label className="block text-sm text-mist">
          신청 상품
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
          >
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {customerPlanName(plan)} · {formatWon(plan.price)}
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-2xl border border-white/10 bg-night/30 p-4">
          <PersonFields title="본인" value={person} onChange={setPerson} />
          <p className="mt-3 text-xs leading-5 text-mist">무료운세에 입력한 출생정보가 있으면 여기에 채워 둡니다. 신청 전에 고칠 수 있습니다.</p>
        </div>

        {productId === "dual" ? (
          <div className="rounded-2xl border border-white/10 bg-night/30 p-4">
            <PersonFields title="상대" value={partner} onChange={setPartner} />
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-mist">
            이메일
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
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
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
            />
          </label>
        </div>

        <label className="block text-sm text-mist">
          고민 내용
          <textarea
            value={concern}
            onChange={(e) => setConcern(e.target.value.slice(0, 500))}
            rows={3}
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
            placeholder="가장 궁금한 내용을 적어 주세요. 비워 두셔도 신청할 수 있습니다."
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
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
          />
        </label>

        <label className="flex items-start gap-3 text-sm text-mist">
          <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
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

        <button
          type="submit"
          disabled={busy}
          className="touch-target inline-flex w-full items-center justify-center rounded-full bg-gold px-5 py-3 text-sm font-medium text-night disabled:opacity-60 sm:w-auto"
        >
          {busy ? "접수 중…" : `신청 및 결제하기 · ${planTitle} · ${formatWon(selectedPlan.price)}`}
        </button>
      </form>

      {error ? (
        <p className="mt-4 rounded-2xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose" role="alert">
          {error}
        </p>
      ) : null}

      {result?.orderNumber ? (
        <div className="mt-4 rounded-2xl border border-gold/35 bg-night/40 px-4 py-4 text-sm text-mist">
          <p className="text-xs tracking-[0.2em] text-gold/80">{result.duplicate ? "기존 신청" : "신청 접수"}</p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-mist/80">주문번호</dt>
              <dd className="mt-0.5 font-medium text-cream">{result.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-mist/80">선택 상품</dt>
              <dd className="mt-0.5 text-cream">{result.productLabel || planTitle}</dd>
            </div>
            <div>
              <dt className="text-mist/80">결제 금액</dt>
              <dd className="mt-0.5 text-cream">
                {Number.isFinite(Number(result.amount))
                  ? `${Number(result.amount).toLocaleString("ko-KR")}원`
                  : formatWon(selectedPlan.price)}
              </dd>
            </div>
            <div>
              <dt className="text-mist/80">래피드에서 선택할 옵션</dt>
              <dd className="mt-0.5 text-gold">{result.latpeedOption || "상품 페이지에서 같은 금액을 선택"}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm leading-7 text-cream">{result.message || result.paymentNotice || PAYMENT_NOTICE}</p>
          <p className="mt-2 text-xs leading-6">
            이 신청은 결제 완료가 아닙니다. 아래 페이지에서 위 옵션과 금액을 고르고, 요청사항이 있으면 주문번호를 그대로
            입력해 주세요. 관리자가 래피드 결제 내역과 이 주문번호를 대조한 뒤에만 결제를 확인합니다.
          </p>
          <a
            href={result.latpeedUrl || LATPEED_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex rounded-full bg-gold px-4 py-2 text-sm font-medium text-night"
          >
            래피드에서 결제하기
          </a>
        </div>
      ) : null}
    </section>
  );
}
