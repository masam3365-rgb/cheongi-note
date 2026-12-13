import { useEffect, useMemo, useState } from "react";
import { PLANS, formatWon } from "../lib/customFortune.js";

/**
 * 홈페이지 고객 신청 → /api/orders/apply (기존 API).
 * 사이트 결제 없음. 크몽·당근 외부 결제 유지. 신청≠결제완료.
 */
export default function OrderApplyForm({
  defaultProductId = "full",
  selectedTopics = [],
  note = "",
}) {
  const [customerName, setCustomerName] = useState("");
  const [identity, setIdentity] = useState("");
  const [productId, setProductId] = useState(defaultProductId);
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

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/orders/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          identity,
          productId,
          amount: selectedPlan.price,
          productLabel: `${selectedPlan.label}(${formatWon(selectedPlan.price)})`,
          selected: productId === "dual" ? [] : selectedTopics,
          note: String(note || "").trim().slice(0, 500),
        }),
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
            2인 상품은 주문 메시지·채팅에 <strong className="text-cream">두 사람 출생정보</strong>를 각각 남겨 주세요.
            사이트 신청만으로 결제가 끝나지 않습니다.
          </p>
        ) : null}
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
