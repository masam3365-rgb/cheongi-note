import { PLAN_DETAILS, PLANS, customerPlanName, formatWon } from "../lib/customFortune.js";
import { HOMEPAGE_PAYMENT_NOTICE } from "../lib/paymentPolicy.js";
import { PDF_DELIVERY_NOTICE } from "../lib/publicBusiness.js";
import CustomerReviews from "./CustomerReviews";
import YeonhwaGuideVideo from "./YeonhwaGuideVideo";

/**
 * 공개 무료 요약 하단 — 유료 맞춤 PDF 신청.
 * 유료 PDF는 이 화면에서 만들지 않는다.
 */
export default function PaidPdfCta({ context = "detail", onApply }) {
  const lead =
    context === "year"
      ? "월별 재물·직장·대인 풀이, 주의일·개운법 등 상세 분석은 유료 맞춤 PDF에 담깁니다."
      : context === "ten"
        ? "연도별 재물·직장·애정 상세와 생활 흐름 전문은 유료 맞춤 PDF에 담깁니다."
        : context === "free"
          ? "화면의 무료 요약 밖의 심층 분석은 아래 상품으로 신청할 수 있습니다."
          : "화면의 무료 요약 밖의 심층 분석은 유료 맞춤 PDF로 신청할 수 있습니다.";

  const allPlans = [PLANS.single, PLANS.triple, PLANS.full, PLANS.dual];

  return (
    <article className="rounded-2xl border border-gold/35 bg-gold/10 p-5 sm:p-6" aria-label="유료 맞춤 PDF 안내">
      <p className="text-xs tracking-[0.22em] text-gold">유료 · 맞춤 PDF</p>
      <h3 className="mt-2 font-serif text-2xl text-cream">상세 분석은 홈페이지에서 신청하세요</h3>
      <p className="mt-3 text-sm leading-7 text-mist">{lead}</p>
      <p className="mt-2 text-sm leading-7 text-mist">
        신청 및 결제하기를 누르면 출생정보와 PDF 수신 이메일을 확인한 뒤 주문번호가 발급됩니다. {HOMEPAGE_PAYMENT_NOTICE}{" "}
        {PDF_DELIVERY_NOTICE}
      </p>

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {allPlans.map((plan) => {
          const detail = PLAN_DETAILS[plan.id];
          return (
            <li key={plan.id} className="rounded-2xl border border-white/10 bg-night/40 px-4 py-4">
              <p className="font-serif text-lg text-cream">{customerPlanName(plan)}</p>
              <p className="mt-1 text-sm text-gold">{formatWon(plan.price)}</p>
              <p className="mt-2 text-xs leading-5 text-mist">{plan.desc}</p>
              {detail?.pages ? <p className="mt-2 text-xs leading-5 text-cream/90">{detail.pages}</p> : null}
              <button
                type="button"
                onClick={() => {
                  onApply?.(plan.id);
                  window.dispatchEvent(new CustomEvent("cheongi-open-apply", { detail: plan.id }));
                }}
                className="touch-target mt-3 inline-flex w-full items-center justify-center rounded-full bg-gold px-3 py-2 text-sm font-medium text-night"
              >
                신청 및 결제하기
              </button>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-sm leading-7 text-mist">
        <a
          href="/samples/paid-report-sample.html"
          target="_blank"
          rel="noopener noreferrer"
          className="text-gold underline-offset-2 hover:underline"
        >
          유료 보고서 샘플 미리보기
        </a>
        <span className="text-mist"> (가상 인물 · 표지에 샘플 표시 · 실제 고객 명식 아님)</span>
      </p>
      <div className="mt-4">
        <YeonhwaGuideVideo videoId="payment" />
      </div>
      <CustomerReviews variant="recent" />
    </article>
  );
}
