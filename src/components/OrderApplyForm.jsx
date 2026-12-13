import { useEffect, useMemo, useState } from "react";
import { PLANS, formatWon } from "../lib/customFortune.js";
import { adminFormFromReading } from "../lib/adminFormFromReading.js";

/**
 * 홈페이지 고객 신청 → /api/orders/apply (기존 API).
 * 사이트 결제 없음. 크몽·당근 외부 결제 유지. 신청≠결제완료.
 * 보고서용 출생정보는 명시 동의 시에만 함께 전송·저장.
 */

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

function resolveSelfProfile(profileForm, reading) {
  return toPersonPayload(profileForm) || toPersonPayload(adminFormFromReading(reading));
}

export default function OrderApplyForm({
  defaultProductId = "full",
  selectedTopics = [],
  note = "",
  profileForm = null,
  reading = null,
  partnerForm = null,
}) {
  const [customerName, setCustomerName] = useState("");
  const [identity, setIdentity] = useState("");
  const [productId, setProductId] = useState(defaultProductId);
  const [consentStoreProfile, setConsentStoreProfile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const plans = useMemo(
    () => [PLANS.single, PLANS.triple, PLANS.full, PLANS.dual].filter(Boolean),
    [],
  );

  useEffect(() => {
    if (defaultProductId && plans.some((p) => p.id === defaultProductId)) {
      setProductId(defaultProductId);
    }
  }, [defaultProductId, plans]);

  const selectedPlan = plans.find((p) => p.id === productId) || PLANS.full;
  const selfProfile = useMemo(
    () => resolveSelfProfile(profileForm, reading),
    [profileForm, reading],
  );
  const partnerProfile = useMemo(() => toPersonPayload(partnerForm), [partnerForm]);
  const concern = String(profileForm?.concern || reading?.concern || "").trim().slice(0, 500);
  const canConsent = Boolean(selfProfile);

  useEffect(() => {
    if (!canConsent && consentStoreProfile) setConsentStoreProfile(false);
  }, [canConsent, consentStoreProfile]);

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const body = {
        customerName,
        identity,
        productId,
        amount: selectedPlan.price,
        productLabel: `${selectedPlan.label}(${formatWon(selectedPlan.price)})`,
        selected: productId === "dual" ? [] : selectedTopics,
        note: String(note || "").trim().slice(0, 500),
      };

      if (consentStoreProfile && selfProfile) {
        body.consentStoreProfile = true;
        body.person = selfProfile;
        body.concern = concern;
        body.selected = productId === "dual" ? [] : selectedTopics;
        if (productId === "dual" && partnerProfile) {
          body.partner = partnerProfile;
        }
      }

      const res = await fetch("/api/orders/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error || "신청에 실패했습니다.");
        if (data.existingOrderNumber) {
          setResult({ orderNumber: data.existingOrderNumber, duplicate: true });
        }
        return;
      }
      setResult({ ...data.order, message: data.message || "" });
      setIdentity("");
      setConsentStoreProfile(false);
    } catch {
      setError("네트워크 오류로 신청하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="order-apply"
      className="scroll-mt-28 rounded-3xl border border-gold/30 bg-gold/5 p-5 sm:p-6"
      aria-label="운세 신청하기"
    >
      <p className="text-xs tracking-[0.22em] text-gold">신청 · 주문번호 발급</p>
      <h3 className="mt-2 font-serif text-2xl text-cream">운세 신청하기</h3>
      <p className="mt-3 text-sm leading-7 text-mist">
        선택하신 <strong className="text-cream">{selectedPlan.label}</strong>(
        <strong className="text-gold">{formatWon(selectedPlan.price)}</strong>)으로 신청하면{" "}
        <strong className="text-cream">주문번호가 자동 발급</strong>되고 관리자 목록에 접수됩니다. 이 신청은 결제
        완료가 아니며, 결제는 기존처럼 <strong className="text-cream">크몽·당근</strong>에서 진행합니다. PDF는 입금
        확인 후 판매자가 전달합니다.
      </p>

      <form onSubmit={onSubmit} className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-mist">
          신청자 이름
          <input
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
            autoComplete="name"
          />
        </label>
        <label className="block text-sm text-mist">
          본인 확인 정보
          <input
            required
            value={identity}
            onChange={(e) => setIdentity(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
            placeholder="연락처 끝자리 또는 생년월일 6~8자리"
            autoComplete="off"
          />
        </label>
        <label className="block text-sm text-mist sm:col-span-2">
          신청 상품
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
          >
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.label} · {formatWon(plan.price)}
              </option>
            ))}
          </select>
        </label>
        {productId === "dual" ? (
          <p className="sm:col-span-2 text-xs leading-6 text-mist">
            2인 상품은 위 상대 출생정보를 입력·미리보기한 뒤, 아래에서 보고서용 정보 저장에 동의하면 관리자가 바로
            불러올 수 있습니다. 사이트 신청만으로 결제가 끝나지 않습니다.
          </p>
        ) : null}

        <div className="sm:col-span-2 rounded-2xl border border-white/10 bg-night/30 px-4 py-3">
          <label className="flex items-start gap-3 text-sm text-mist">
            <input
              type="checkbox"
              className="mt-1"
              checked={consentStoreProfile}
              disabled={!canConsent}
              onChange={(e) => setConsentStoreProfile(e.target.checked)}
            />
            <span>
              <strong className="text-cream">보고서 생성용 출생정보 저장에 동의합니다.</strong>
              <span className="mt-1 block text-xs leading-5 text-mist/80">
                동의 시에만 성명·한자·생년월일시·양력·음력·성별·출생지·혼인·직업·궁금한 질문이 서버에 저장되며,{" "}
                <strong className="text-cream">관리자 인증 화면에서만</strong> 조회됩니다. 공개 신청 내역 조회에는
                포함되지 않습니다. 동의하지 않아도 주문번호는 발급됩니다.
              </span>
              {!canConsent ? (
                <span className="mt-1 block text-xs text-rose/90">
                  위에서 무료 요약을 먼저 풀어 본인 출생정보를 입력해야 동의·저장할 수 있습니다.
                  {productId === "dual" ? " 2인 상품은 상대 정보도 입력해 주세요." : ""}
                </span>
              ) : null}
              {canConsent && consentStoreProfile ? (
                <span className="mt-1 block text-xs text-gold/90">
                  저장 예정: {selfProfile.surname}
                  {selfProfile.given}
                  {productId === "dual"
                    ? partnerProfile
                      ? ` · 상대 ${partnerProfile.surname}${partnerProfile.given}`
                      : " · 상대 정보 미입력(관리자 수동 입력 필요)"
                    : ""}
                  {concern ? ` · 질문 「${concern.slice(0, 40)}${concern.length > 40 ? "…" : ""}」` : ""}
                </span>
              ) : null}
            </span>
          </label>
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="touch-target inline-flex w-full items-center justify-center rounded-full bg-gold px-5 py-3 text-sm font-medium text-night disabled:opacity-60 sm:w-auto"
          >
            {busy
              ? "접수 중…"
              : `운세 신청하기 · ${selectedPlan.label} · ${formatWon(selectedPlan.price)}`}
          </button>
        </div>
      </form>

      {error ? (
        <p className="mt-4 rounded-2xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose" role="alert">
          {error}
        </p>
      ) : null}

      {result?.orderNumber ? (
        <div className="mt-4 rounded-2xl border border-gold/35 bg-night/40 px-4 py-4 text-sm text-mist">
          <p className="text-xs tracking-[0.2em] text-gold/80">
            {result.duplicate ? "기존 신청" : "신청 접수 완료"}
          </p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-mist/80">주문번호</dt>
              <dd className="mt-0.5 font-medium text-cream">{result.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-mist/80">접수 상태</dt>
              <dd className="mt-0.5 text-gold">{result.statusLabel || "신청 접수"}</dd>
            </div>
            <div>
              <dt className="text-mist/80">상품명</dt>
              <dd className="mt-0.5 text-cream">{result.productLabel || selectedPlan.label}</dd>
            </div>
            <div>
              <dt className="text-mist/80">금액</dt>
              <dd className="mt-0.5 text-cream">
                {Number.isFinite(Number(result.amount))
                  ? `${Number(result.amount).toLocaleString("ko-KR")}원`
                  : formatWon(selectedPlan.price)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-6">
            이 접수는 결제 완료가 아닙니다. 크몽·당근에서 결제하신 뒤, 판매자가 입금을 확인하면 PDF를 제작·전달합니다.
            유료 PDF는 결제 확인 전에는 공개되지 않습니다. 주문번호와 본인 확인 정보를 보관하고{" "}
            <a href="#orders" className="text-gold underline-offset-2 hover:underline">
              내 신청 내역 확인
            </a>
            에서 상태를 조회하세요.
          </p>
        </div>
      ) : null}
    </section>
  );
}
