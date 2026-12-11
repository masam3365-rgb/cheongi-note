import { useCallback, useEffect, useState } from "react";

const EMPTY_FORM = {
  id: "",
  displayName: "",
  stars: 5,
  productId: "full",
  productLabel: "",
  isFreeTrial: false,
  published: false,
  body: "",
};

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, ...data };
}

/**
 * 관리자 후기 CRUD — 로그인 세션 필요. 가짜 후기 자동 생성 없음.
 */
export default function AdminReviewsPanel({ authed }) {
  const [reviews, setReviews] = useState([]);
  const [labels, setLabels] = useState({});
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState("");
  const [persistHint, setPersistHint] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!authed) return;
    const data = await api("/api/admin/reviews");
    if (!data.ok) {
      setMessage(data.error || "후기 목록을 불러오지 못했습니다.");
      return;
    }
    setReviews(Array.isArray(data.reviews) ? data.reviews : []);
    setLabels(data.productLabels || {});
    if (data.persistence?.message) setPersistHint(data.persistence.message);
  }, [authed]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!authed) return null;

  function patch(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function startEdit(item) {
    setForm({
      id: item.id,
      displayName: item.displayName || "",
      stars: item.stars || 5,
      productId: item.productId || "full",
      productLabel: item.productLabel || "",
      isFreeTrial: Boolean(item.isFreeTrial),
      published: Boolean(item.published),
      body: item.body || "",
    });
    setMessage("수정 모드입니다. 저장하면 반영됩니다.");
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setMessage("");
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const payload = {
        displayName: form.displayName,
        stars: Number(form.stars),
        productId: form.isFreeTrial ? "free" : form.productId,
        productLabel: form.productLabel || undefined,
        isFreeTrial: form.isFreeTrial,
        published: form.published,
        body: form.body,
      };
      const data = form.id
        ? await api("/api/admin/reviews", { method: "PUT", body: JSON.stringify({ id: form.id, ...payload }) })
        : await api("/api/admin/reviews", { method: "POST", body: JSON.stringify(payload) });
      if (!data.ok) throw new Error(data.error || "저장 실패");
      setMessage(
        data.persist?.warning
          ? `저장했습니다. (${data.persist.warning})`
          : form.id
            ? "후기를 수정했습니다."
            : "후기를 등록했습니다.",
      );
      resetForm();
      await refresh();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "저장 실패");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("이 후기를 삭제할까요?")) return;
    setBusy(true);
    try {
      const data = await api("/api/admin/reviews", { method: "DELETE", body: JSON.stringify({ id }) });
      if (!data.ok) throw new Error(data.error || "삭제 실패");
      setMessage("후기를 삭제했습니다.");
      if (form.id === id) resetForm();
      await refresh();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "삭제 실패");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(item) {
    setBusy(true);
    try {
      const data = await api("/api/admin/reviews", {
        method: "PUT",
        body: JSON.stringify({ id: item.id, ...item, published: !item.published }),
      });
      if (!data.ok) throw new Error(data.error || "공개 상태 변경 실패");
      setMessage(item.published ? "비공개로 전환했습니다." : "공개로 전환했습니다.");
      await refresh();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "공개 상태 변경 실패");
    } finally {
      setBusy(false);
    }
  }

  const productOptions = Object.entries(labels).length
    ? Object.entries(labels)
    : [
        ["single", "기본운세(8,000원)"],
        ["triple", "종합운세(19,000원)"],
        ["full", "프리미엄 평생 종합운세(29,000원)"],
        ["dual", "2인 종합운세 및 궁합(55,000원)"],
        ["free", "무료 체험"],
      ];

  return (
    <section
      className="mt-6 rounded-3xl border border-gold/30 bg-night/50 p-5 sm:p-6"
      aria-label="후기 관리"
    >
      <p className="text-xs tracking-[0.22em] text-gold">관리자 · 이용후기</p>
      <h3 className="mt-2 font-serif text-2xl text-cream">실제 고객 후기 등록</h3>
      <p className="mt-2 text-sm leading-7 text-mist">
        가짜 후기는 만들지 마세요. 공개 체크를 켠 항목만 홈 이용후기에 표시됩니다. 무료 체험은 별도 표시됩니다.
      </p>
      {persistHint ? <p className="mt-2 text-xs leading-5 text-mist/80">{persistHint}</p> : null}

      <form onSubmit={save} className="mt-5 grid gap-3">
        <label className="grid gap-1 text-sm text-mist">
          표시명(익명 가능)
          <input
            className="touch-target rounded-xl border border-white/15 bg-night px-3 py-2 text-cream"
            value={form.displayName}
            onChange={(e) => patch("displayName", e.target.value)}
            placeholder="예: 김○○ 님"
            maxLength={40}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm text-mist">
            별점
            <select
              className="touch-target rounded-xl border border-white/15 bg-night px-3 py-2 text-cream"
              value={form.stars}
              onChange={(e) => patch("stars", Number(e.target.value))}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n}점
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm text-mist">
            이용 상품
            <select
              className="touch-target rounded-xl border border-white/15 bg-night px-3 py-2 text-cream"
              value={form.isFreeTrial ? "free" : form.productId}
              onChange={(e) => {
                const value = e.target.value;
                patch("productId", value);
                patch("isFreeTrial", value === "free");
              }}
            >
              {productOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-mist">
          <input
            type="checkbox"
            checked={form.isFreeTrial}
            onChange={(e) => {
              const on = e.target.checked;
              patch("isFreeTrial", on);
              if (on) patch("productId", "free");
            }}
          />
          무료 체험 후기
        </label>
        <label className="flex items-center gap-2 text-sm text-mist">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => patch("published", e.target.checked)}
          />
          홈페이지에 공개
        </label>
        <label className="grid gap-1 text-sm text-mist">
          이용 후기
          <textarea
            className="min-h-28 rounded-xl border border-white/15 bg-night px-3 py-2 text-cream"
            value={form.body}
            onChange={(e) => patch("body", e.target.value)}
            maxLength={1200}
            required
            placeholder="고객이 남긴 실제 후기만 입력하세요."
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="touch-target rounded-full bg-gold px-5 py-2 text-sm font-medium text-night disabled:opacity-60"
          >
            {form.id ? "수정 저장" : "후기 등록"}
          </button>
          {form.id ? (
            <button
              type="button"
              onClick={resetForm}
              className="touch-target rounded-full border border-white/20 px-5 py-2 text-sm text-mist"
            >
              새 작성으로
            </button>
          ) : null}
        </div>
      </form>

      {message ? <p className="mt-3 text-sm text-gold break-keep">{message}</p> : null}

      <ul className="mt-6 space-y-3">
        {reviews.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-gold/30 px-4 py-6 text-center text-sm text-mist">
            등록된 후기가 없습니다.
          </li>
        ) : (
          reviews.map((item) => (
            <li key={item.id} className="rounded-2xl border border-white/10 bg-night/40 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-serif text-cream">
                    {item.displayName} · {item.stars}점
                  </p>
                  <p className="mt-1 text-xs text-mist">
                    {item.productLabel}
                    {item.isFreeTrial ? " · 무료 체험" : ""}
                    {item.published ? " · 공개" : " · 비공개"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => togglePublish(item)}
                    className="rounded-full border border-gold/40 px-3 py-1.5 text-xs text-gold"
                  >
                    {item.published ? "비공개" : "공개"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startEdit(item)}
                    className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-mist"
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(item.id)}
                    className="rounded-full border border-rose/40 px-3 py-1.5 text-xs text-rose"
                  >
                    삭제
                  </button>
                </div>
              </div>
              <p className="mt-2 text-sm leading-6 text-cream/90 break-keep">{item.body}</p>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
