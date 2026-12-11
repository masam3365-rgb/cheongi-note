import { useMemo, useState } from "react";
import { PLANS, formatWon } from "../lib/customFortune.js";

/**
 * 홈페이지 고객 신청 → 주문번호 자동 발급 + 관리자 목록 등록.
 * 사이트 결제는 하지 않음. 크몽·당근 외부 주문은 관리자 수동 등록 유지.
 */
export default function OrderApplyForm({ defaultProductId = "full", selectedTopics = [] }) {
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
          selected: selectedTopics,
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
      setResult(data.order);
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
      aria-label="맞춤운세 신청"
    >
      <p className="text-xs tracking-[0.22em] text-gold">신청 · 주문번호 발급</p>
      <h3 className="mt-2 font-serif text-2xl text-cream">사이트에서 신청하기</h3>
      <p className="mt-3 text-sm leading-7 text-mist">
        신청하면 <strong className="text-cream">주문번호가 자동 발급</strong>되고 관리자 주문 목록에 등록됩니다.
        본인 확인 정보는 주문조회에만 쓰이며 원문은 저장하지 않습니다. 결제는 사이트에서 하지 않으며, 크몽·당근
        안내에 따라 진행할 수 있습니다.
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
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="touch-target inline-flex w-full items-center justify-center rounded-full bg-gold px-5 py-2.5 text-sm font-medium text-night disabled:opacity-60 sm:w-auto"
          >
            {busy ? "접수 중…" : "신청하고 주문번호 받기"}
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
            {result.duplicate ? "기존 신청" : "신청 완료"}
          </p>
          <p className="mt-2 font-medium text-cream">주문번호: {result.orderNumber}</p>
          {result.statusLabel ? <p className="mt-1">진행 상태: {result.statusLabel}</p> : null}
          {result.productLabel ? <p className="mt-1">상품: {result.productLabel}</p> : null}
          <p className="mt-3 text-xs leading-6">
            주문번호와 본인 확인 정보를 메모해 두세요.{" "}
            <a href="#orders" className="text-gold underline-offset-2 hover:underline">
              주문조회
            </a>
            에서 상태를 확인할 수 있습니다. 입금(결제) 확인 후 통상 24시간 이내 PDF를 전달합니다.
          </p>
        </div>
      ) : null}
    </section>
  );
}
