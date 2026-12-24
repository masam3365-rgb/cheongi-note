import { useMemo, useState } from "react";
import { CUSTOM_CATALOG, HOME_PLAN_CARDS, PLANS, formatWon, homePlanName } from "../lib/customFortune.js";
import { loadPendingPayment } from "../lib/latpeedCheckout.js";
import { HOMEPAGE_PAYMENT_NOTICE } from "../lib/paymentPolicy.js";
import { PDF_DELIVERY_NOTICE } from "../lib/publicBusiness.js";
import OrderApplyForm from "./OrderApplyForm";

function defaultTopics(planId) {
  if (planId === "single") return [CUSTOM_CATALOG[0].id];
  if (planId === "triple") return CUSTOM_CATALOG.slice(0, 3).map((item) => item.id);
  if (planId === "full") return CUSTOM_CATALOG.map((item) => item.id);
  return [];
}

function pendingPlanId() {
  const pending = loadPendingPayment();
  return pending?.productId && PLANS[pending.productId] ? pending.productId : "";
}

export default function HomePaidShop({ profileForm = null, partnerForm = null, reading = null }) {
  const restoredPlanId = pendingPlanId();
  const [planId, setPlanId] = useState(restoredPlanId);
  const [selected, setSelected] = useState(() => defaultTopics(restoredPlanId));
  const [showApply, setShowApply] = useState(Boolean(restoredPlanId));
  const [notice, setNotice] = useState("");

  const plan = planId ? PLANS[planId] : null;
  const needsTopics = planId === "single" || planId === "triple";
  const topicLimit = planId === "single" ? 1 : planId === "triple" ? 3 : CUSTOM_CATALOG.length;
  const pendingOrder = planId ? loadPendingPayment(planId) : null;

  function openApply(nextId) {
    if (!PLANS[nextId]) return;
    setPlanId(nextId);
    setSelected(defaultTopics(nextId));
    setShowApply(true);
    setNotice("");
    window.setTimeout(() => {
      document.getElementById("order-apply")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }

  function toggleTopic(id) {
    if (!needsTopics) return;
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= topicLimit) {
        setNotice(
          planId === "single"
            ? "기본 운세는 주제 1가지만 고를 수 있습니다."
            : "종합 운세는 주제 3가지까지 고를 수 있습니다.",
        );
        return [...current.slice(1), id];
      }
      setNotice("");
      return [...current, id];
    });
  }

  const selectedTopics = useMemo(() => {
    if (planId === "full") return CUSTOM_CATALOG.map((item) => item.id);
    if (planId === "dual") return [];
    return selected;
  }, [planId, selected]);

  return (
    <section id="shop" className="scroll-mt-24 min-w-0 rounded-3xl border border-gold/30 bg-white/5 p-4 sm:p-7">
      <p className="text-xs tracking-[0.22em] text-gold">맞춤 운세 PDF</p>
      <h2 className="mt-2 break-keep font-serif text-2xl text-cream sm:text-3xl">상품을 고르고 바로 신청하세요</h2>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-mist break-keep">
        동양 10대 역학과 서양 점성술을 바탕으로 어렵고 복잡한 운세를 쉬운 생활 언어로 풀어드립니다. 나의 인생을
        이해하고 앞으로의 삶을 준비하는 맞춤 운세 지침서입니다. 무료운세를 먼저 보지 않아도 됩니다. 상품을 고른 뒤
        신청정보를 입력하면 주문번호가 발급됩니다. {HOMEPAGE_PAYMENT_NOTICE}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-gold break-keep">{PDF_DELIVERY_NOTICE}</p>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-mist break-keep">
        구매 전 구성은{" "}
        <a href="/samples/paid-report-sample.html" className="text-gold underline-offset-2 hover:underline">
          가상 인물 샘플 보고서
        </a>
        로 확인할 수 있습니다. 실제 고객의 개인정보와 사주 내용은 공개하지 않습니다.
      </p>

      <div className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {HOME_PLAN_CARDS.map((item) => {
          const active = showApply && planId === item.id;
          return (
            <article
              key={item.id}
              className={`flex min-w-0 flex-col rounded-2xl border p-4 ${
                active ? "border-gold bg-gold/15 ring-1 ring-gold/40" : "border-white/10 bg-night/40"
              }`}
            >
              <h3 className="break-keep font-serif text-lg leading-7 text-cream">{item.name}</h3>
              <p className="mt-1 text-base text-gold">{formatWon(item.price)}</p>
              <p className="mt-2 text-sm leading-6 text-mist break-keep">{item.desc}</p>
              <p className="mt-2 text-xs leading-5 text-cream/90 break-keep">{item.items}</p>
              <p className="mt-1 text-xs leading-5 text-mist break-keep">{item.pages}</p>
              <p className="mt-1 flex-1 text-xs leading-5 text-mist break-keep">{item.delivery}</p>
              <button
                type="button"
                onClick={() => openApply(item.id)}
                className="touch-target mt-4 inline-flex w-full items-center justify-center rounded-full bg-gold px-3 py-2.5 text-sm font-medium text-night"
              >
                간편 신청
              </button>
            </article>
          );
        })}
      </div>

      {showApply && plan ? (
        <div className="mt-6 min-w-0 space-y-4">
          {pendingOrder?.orderNumber ? (
            <p className="rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm leading-7 text-cream break-keep">
              기존 주문 {pendingOrder.orderNumber} 의 결제를 이어서 진행할 수 있습니다. 새 주문을 만들지 않습니다.
            </p>
          ) : null}
          <p className="text-sm text-cream break-keep">
            선택한 상품은 <strong className="text-gold">{homePlanName(planId)}</strong>{" "}
            <strong className="text-gold">{formatWon(plan.price)}</strong>입니다.
            {planId === "dual" ? " 본인과 상대의 출생정보를 입력해 주세요." : " 본인 신청정보를 입력해 주세요."}
          </p>

          {needsTopics ? (
            <div className="rounded-2xl border border-white/10 bg-night/30 p-4">
              <p className="text-sm text-gold break-keep">
                {planId === "single" ? "보고 싶은 주제 1가지를 골라 주세요." : "보고 싶은 주제 3가지를 골라 주세요."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {CUSTOM_CATALOG.map((item) => {
                  const on = selected.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleTopic(item.id)}
                      className={`touch-target min-h-12 max-w-full rounded-full px-3 py-2.5 text-left text-sm break-keep ${
                        on ? "bg-gold text-night" : "border border-white/15 text-mist"
                      }`}
                    >
                      {item.title}
                    </button>
                  );
                })}
              </div>
              {notice ? <p className="mt-3 text-xs leading-5 text-gold break-keep">{notice}</p> : null}
            </div>
          ) : null}

          <OrderApplyForm
            key={planId}
            defaultProductId={planId}
            selectedTopics={selectedTopics}
            profileForm={profileForm}
            reading={reading}
            partnerForm={planId === "dual" ? partnerForm : null}
            displayPlanName={homePlanName}
            reuseHint
            requireTopics={needsTopics ? topicLimit : 0}
            lockProduct
          />
        </div>
      ) : (
        <p className="mt-5 text-sm leading-7 text-mist break-keep">원하는 상품의 간편 신청을 누르면 신청정보 입력으로 이어집니다.</p>
      )}
    </section>
  );
}
