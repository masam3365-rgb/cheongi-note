import { COMPARE_PLANS, COMPARE_ROWS, cellDisplay } from "../lib/planCompare.js";

/**
 * 상품 비교표 — 8/19/29/55천 실제 제공 범위.
 */
export default function ProductCompareTable() {
  return (
    <section
      id="compare"
      className="scroll-mt-28 rounded-3xl border border-gold/30 bg-white/5 p-5 sm:p-7"
      aria-label="상품 비교표"
    >
      <p className="text-xs tracking-[0.28em] text-gold">요금 · 구성 비교</p>
      <h2 className="mt-2 font-serif text-2xl text-cream sm:text-3xl">상품별 제공 내용 비교</h2>
      <p className="section-copy mt-3 max-w-3xl text-sm leading-7 text-mist sm:text-base sm:leading-8">
        기본 8,000원 · 종합 19,000원 · 프리미엄 29,000원 · 2인 궁합 55,000원. 사이트에서 즉시 결제되지 않으며,
        마켓 주문 후 심층 PDF로 전달됩니다. 특정 결과·수익을 보장하지 않습니다.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {COMPARE_PLANS.map((plan) => (
          <article key={plan.id} className="rounded-2xl border border-gold/25 bg-night/40 px-4 py-4">
            <p className="text-xs tracking-wide text-gold/90">{plan.badge}</p>
            <h3 className="mt-1 font-serif text-lg text-cream">{plan.name}</h3>
            <p className="mt-2 text-base font-medium text-gold">{plan.priceLabel}</p>
            <p className="mt-2 text-xs leading-5 text-mist">{plan.pages}</p>
          </article>
        ))}
      </div>

      <div className="table-scroll mt-6 rounded-2xl border border-white/10 bg-night/50">
        <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-gold/25 bg-gold/10">
              <th scope="col" className="sticky left-0 z-[1] bg-[#12182e] px-3 py-3 font-medium text-cream sm:bg-transparent">
                제공 항목
              </th>
              {COMPARE_PLANS.map((plan) => (
                <th key={plan.id} scope="col" className="px-3 py-3 font-medium text-gold">
                  <span className="block">{plan.name}</span>
                  <span className="mt-0.5 block text-xs font-normal text-mist">{plan.priceLabel}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARE_ROWS.map((row) => (
              <tr key={row.key} className="border-b border-white/10 last:border-0">
                <th
                  scope="row"
                  className="sticky left-0 z-[1] bg-[#12182e] px-3 py-3 font-normal text-cream sm:bg-[#0a0d1c]"
                >
                  {row.label}
                </th>
                {COMPARE_PLANS.map((plan) => {
                  const raw = row.values[plan.id];
                  const text = cellDisplay(raw);
                  const strong = raw === true;
                  return (
                    <td
                      key={plan.id}
                      className={`px-3 py-3 leading-6 ${strong ? "text-gold" : "text-mist"}`}
                    >
                      {text}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs leading-6 text-mist/85 break-keep">
        결제 전 선택한 상품·최종 금액은 마켓(크몽·당근) 주문 화면과 판매자 안내를 기준으로 확인하세요. 분량은 명식·구성에
        따라 달라질 수 있습니다.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href="#samples"
          className="touch-target inline-flex items-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold"
        >
          풀이 견본 미리보기
        </a>
        <a
          href="#reading"
          className="touch-target inline-flex items-center rounded-full bg-gold px-4 py-2 text-sm font-medium text-night"
        >
          맞춤운세 신청하기
        </a>
      </div>
    </section>
  );
}
