import { useEffect, useState } from "react";

function Stars({ value }) {
  const n = Math.min(5, Math.max(1, Number(value) || 0));
  return (
    <span className="text-gold" aria-label={`${n}점`}>
      {"★".repeat(n)}
      <span className="text-mist/40">{"★".repeat(5 - n)}</span>
    </span>
  );
}

function formatDate(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric" }).format(
      new Date(iso),
    );
  } catch {
    return String(iso).slice(0, 10);
  }
}

/**
 * 공개 후기 — 등록된 공개 후기만 표시. 없으면 준비 중.
 */
export default function ReviewsSection() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/reviews", { credentials: "same-origin" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || "후기를 불러오지 못했습니다.");
        if (!cancelled) setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "후기 조회 실패");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      id="reviews"
      className="scroll-mt-28 rounded-3xl border border-gold/25 bg-white/5 p-5 sm:p-7"
      aria-label="이용후기"
    >
      <p className="text-xs tracking-[0.28em] text-gold">실제 이용 후기</p>
      <h2 className="mt-2 font-serif text-2xl text-cream sm:text-3xl">이용후기</h2>
      <p className="section-copy mt-3 max-w-3xl text-sm leading-7 text-mist sm:text-base sm:leading-8">
        가짜 후기·허위 만족도는 사용하지 않습니다. 관리자가 공개한 실제 고객 후기만 표시합니다.
      </p>

      {loading ? (
        <p className="mt-5 text-sm text-mist">후기를 불러오는 중…</p>
      ) : error ? (
        <p className="mt-5 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm text-rose">{error}</p>
      ) : reviews.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-gold/35 bg-night/40 px-4 py-8 text-center">
          <p className="font-serif text-lg text-gold">후기 준비 중</p>
          <p className="mt-2 text-sm leading-7 text-mist">등록된 공개 후기가 아직 없습니다.</p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 lg:grid-cols-2">
          {reviews.map((item) => (
            <li key={item.id} className="rounded-2xl border border-white/10 bg-night/40 px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-serif text-lg text-cream">{item.displayName}</p>
                <Stars value={item.stars} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-mist">
                <span className="rounded-full border border-gold/30 px-2.5 py-1 text-gold">
                  {item.productLabel}
                </span>
                {item.isFreeTrial ? (
                  <span className="rounded-full border border-white/20 px-2.5 py-1 text-mist">무료 체험</span>
                ) : null}
                <span>{formatDate(item.createdAt)}</span>
              </div>
              <p className="mt-3 text-sm leading-7 text-cream/90 break-keep">{item.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
