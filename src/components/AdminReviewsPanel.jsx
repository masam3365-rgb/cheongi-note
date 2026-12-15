import { useCallback, useEffect, useState } from "react";

const REASONS = [
  ["personal_info", "개인정보로 숨김"],
  ["profanity", "욕설로 숨김"],
  ["advertisement", "광고로 숨김"],
];

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, ...data };
}

function formatDate(iso) {
  if (!iso) return "";
  return String(iso).slice(0, 16).replace("T", " ");
}

export default function AdminReviewsPanel({ authed }) {
  const [reviews, setReviews] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!authed) return;
    const data = await api("/api/admin/reviews");
    if (!data.ok) {
      setMessage(data.error || "후기 목록을 불러오지 못했습니다.");
      return;
    }
    setReviews(Array.isArray(data.reviews) ? data.reviews : []);
  }, [authed]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!authed) return null;

  async function moderate(id, body) {
    setBusy(true);
    setMessage("");
    try {
      const data = await api("/api/admin/reviews", {
        method: "PATCH",
        body: JSON.stringify({ id, ...body }),
      });
      if (!data.ok) {
        setMessage(data.error || "후기를 관리하지 못했습니다.");
        return;
      }
      setMessage("후기 공개 상태를 저장했습니다. 별점과 불만 내용은 바꾸지 않습니다.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.22em] text-gold/90">고객 후기</p>
          <h3 className="mt-1 font-serif text-xl text-cream">후기 관리</h3>
        </div>
        <button type="button" onClick={refresh} className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-mist">
          새로고침
        </button>
      </div>
      <p className="mt-2 text-xs leading-5 text-mist/80">
        개인정보, 욕설, 광고만 숨기거나 연락처를 가립니다. 별점이 낮거나 불만이 담겼다는 이유만으로 후기를 고치거나 지우지
        않습니다.
      </p>
      {message ? <p className="mt-3 text-sm text-gold/90">{message}</p> : null}
      <ul className="mt-4 space-y-3">
        {reviews.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-mist">
            등록된 후기가 없습니다.
          </li>
        ) : (
          reviews.map((item) => (
            <li key={item.id} className="rounded-2xl border border-white/10 bg-night/30 px-4 py-3 text-sm text-mist">
              <p className="text-cream">
                {"★".repeat(Number(item.stars) || 0)} {item.displayName} · {item.productLabel}
              </p>
              <p className="mt-1 text-xs">
                {item.verifiedPurchase ? "구매 인증" : "구매 인증 없음"} · {item.orderNumber || "주문번호 없음"} ·{" "}
                {formatDate(item.createdAt)} · {item.hiddenReason ? `숨김(${item.hiddenReason})` : item.published ? "공개" : "비공개"}
              </p>
              <p className="mt-2 whitespace-pre-wrap leading-6 text-cream/95">{item.body}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {REASONS.map(([reason, label]) => (
                  <button
                    key={reason}
                    type="button"
                    disabled={busy}
                    onClick={() => moderate(item.id, { action: "hide", reason })}
                    className="rounded-full border border-white/20 px-3 py-1 text-xs"
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={busy || !item.verifiedPurchase}
                  onClick={() => moderate(item.id, { action: "restore" })}
                  className="rounded-full border border-gold/40 px-3 py-1 text-xs text-gold disabled:opacity-50"
                >
                  다시 공개
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => moderate(item.id, { action: "redact_contacts" })}
                  className="rounded-full border border-white/20 px-3 py-1 text-xs"
                >
                  연락처 가리기
                </button>
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
