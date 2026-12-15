import { useEffect, useState } from "react";
import { customerPlanName, PLANS } from "../lib/customFortune.js";

export const EMPTY_REVIEW_MESSAGE = "아직 등록된 후기가 없습니다. 천기노트의 첫 이용 후기를 남겨주세요.";

const PRODUCTS = [PLANS.single, PLANS.triple, PLANS.full, PLANS.dual];

function formatDate(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" }).format(new Date(iso));
  } catch {
    return String(iso).slice(0, 10);
  }
}

function Stars({ value }) {
  const score = Number(value) || 0;
  return (
    <span className="text-gold" aria-label={`별점 ${score}점`}>
      {"★★★★★".slice(0, score)}
      <span className="text-white/25">{"★★★★★".slice(score)}</span>
    </span>
  );
}

function ReviewCard({ item }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-night/40 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-cream">
          <Stars value={item.stars} />
          <span className="ml-2">{item.displayName}</span>
        </p>
        {item.verifiedPurchase ? (
          <span className="rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1 text-[11px] text-gold">구매 인증</span>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-mist/80">
        {item.productLabel || "구매 상품"} · {formatDate(item.createdAt)}
      </p>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-cream/95">{item.body}</p>
    </article>
  );
}

export default function CustomerReviews({ variant = "full" }) {
  const [productId, setProductId] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const recent = variant === "recent";

  useEffect(() => {
    let cancel = false;
    const query = !recent && productId ? `?product=${encodeURIComponent(productId)}` : "";
    function load() {
      fetch(`/api/reviews${query}`)
        .then((res) => res.json())
        .then((body) => {
          if (cancel) return;
          if (!body?.ok) {
            setError(body?.error || "후기를 불러오지 못했습니다.");
            return;
          }
          setError("");
          setData(body);
        })
        .catch(() => {
          if (!cancel) setError("후기를 불러오지 못했습니다.");
        });
    }
    load();
    window.addEventListener("cheongi-reviews-changed", load);
    return () => {
      cancel = true;
      window.removeEventListener("cheongi-reviews-changed", load);
    };
  }, [productId, recent]);

  const reviews = recent ? (data?.reviews || []).slice(0, 3) : data?.reviews || [];
  const summary = data?.summary;

  return (
    <section
      id={recent ? undefined : "reviews"}
      className={
        recent
          ? "mt-5 rounded-2xl border border-white/10 bg-night/30 p-4"
          : "scroll-mt-28 rounded-3xl border border-gold/25 bg-white/5 p-5 sm:p-7"
      }
      aria-label="고객 후기"
    >
      <p className="text-xs tracking-[0.28em] text-gold">고객 후기</p>
      <h2 className={`font-serif text-cream ${recent ? "mt-1 text-xl" : "mt-2 text-2xl sm:text-3xl"}`}>
        {recent ? "최근 이용 후기" : "구매 고객의 이용 후기"}
      </h2>
      {summary ? (
        <p className="mt-3 text-sm text-mist">
          전체 {summary.count}건
          {summary.averageStars != null ? ` · 평균 ${summary.averageStars.toFixed(1)}점` : ""}
        </p>
      ) : null}

      {recent ? null : (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setProductId("")}
            className={`touch-target shrink-0 rounded-full px-4 py-2 text-sm ${productId === "" ? "bg-gold text-night" : "border border-white/15 text-mist"}`}
          >
            전체 보기
          </button>
          <button
            type="button"
            onClick={() => setProductId("")}
            className="touch-target shrink-0 rounded-full border border-white/15 px-4 py-2 text-sm text-mist"
          >
            최신순 보기
          </button>
          {PRODUCTS.map((plan) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => setProductId(plan.id)}
              className={`touch-target shrink-0 rounded-full px-4 py-2 text-sm ${productId === plan.id ? "bg-gold text-night" : "border border-white/15 text-mist"}`}
            >
              {customerPlanName(plan)}
            </button>
          ))}
        </div>
      )}

      {error ? <p className="mt-4 text-sm text-rose">{error}</p> : null}
      {!data && !error ? <p className="mt-4 text-sm text-mist">후기를 불러오는 중입니다.</p> : null}
      {data && reviews.length === 0 ? (
        <p className="mt-4 text-sm leading-7 text-mist">
          {summary?.count ? "이 상품의 후기가 아직 없습니다." : EMPTY_REVIEW_MESSAGE}
        </p>
      ) : null}
      {reviews.length > 0 ? (
        <div className="mt-4 grid gap-3">
          {reviews.map((item) => (
            <ReviewCard key={item.id} item={item} />
          ))}
        </div>
      ) : null}
      {recent ? (
        <a href="#reviews" className="mt-4 inline-flex text-sm text-gold">
          고객 후기 전체 보기
        </a>
      ) : (
        <p className="mt-4 text-xs leading-6 text-mist/80">
          후기는 결제 확인과 PDF 발송이 끝난 주문만 작성할 수 있습니다.{" "}
          <a href="#orders" className="text-gold">
            내 신청 내역 확인
          </a>
          에서 주문번호와 본인 확인 정보를 입력해 주세요.
        </p>
      )}
    </section>
  );
}
