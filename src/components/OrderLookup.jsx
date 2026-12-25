import { useState } from "react";
import { latpeedPayUrl } from "../lib/latpeedCheckout.js";

function formatAmount(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "-";
  return `${n.toLocaleString("ko-KR")}원`;
}

function formatDate(iso) {
  if (!iso) return "-";
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Seoul",
    }).format(new Date(iso));
  } catch {
    return String(iso).slice(0, 16);
  }
}

/**
 * 고객 주문조회 — /api/orders/lookup. 주문번호 + 본인확인만. PDF 미공개.
 */
export default function OrderLookup() {
  const [orderNumber, setOrderNumber] = useState("");
  const [identity, setIdentity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stars, setStars] = useState(5);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpBody, setFollowUpBody] = useState("");
  const [followUpMessage, setFollowUpMessage] = useState("");

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setOrder(null);
    setReviewOpen(false);
    setFollowUpOpen(false);
    setFollowUpBody("");
    setFollowUpMessage("");
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, identity }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error || "주문을 조회하지 못했습니다.");
        return;
      }
      setOrder(data.order);
      setReviewOpen(false);
      setStars(data.order?.review?.stars || 5);
      setReviewBody(data.order?.review?.body || "");
      setReviewMessage("");
      setFollowUpOpen(false);
      setFollowUpBody("");
      setFollowUpMessage("");
    } catch {
      setError("네트워크 오류로 조회에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function sendReview(method) {
    setBusy(true);
    setReviewMessage("");
    try {
      const res = await fetch("/api/orders/review", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          identity,
          stars,
          body: reviewBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setReviewMessage(data.error || "후기를 저장하지 못했습니다.");
        return;
      }
      if (method === "DELETE") {
        setOrder((prev) => (prev ? { ...prev, review: null } : prev));
        setReviewBody("");
        setStars(5);
        setReviewOpen(false);
        setReviewMessage("후기를 삭제했습니다.");
        window.dispatchEvent(new Event("cheongi-reviews-changed"));
        return;
      }
      setOrder((prev) => (prev ? { ...prev, review: data.review } : prev));
      setReviewOpen(false);
      setReviewMessage(method === "PATCH" ? "후기를 수정했습니다." : "후기를 등록했습니다. 고객 후기에 구매 인증과 함께 표시됩니다.");
      window.dispatchEvent(new Event("cheongi-reviews-changed"));
    } catch {
      setReviewMessage("네트워크 오류로 후기를 저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function sendFollowUp(event) {
    event.preventDefault();
    setBusy(true);
    setFollowUpMessage("");
    try {
      const res = await fetch("/api/orders/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          identity,
          question: followUpBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setFollowUpMessage(data.error || "추가 질문을 접수하지 못했습니다.");
        return;
      }
      setOrder((prev) => (prev ? { ...prev, ...data.order, review: prev.review } : data.order));
      setFollowUpOpen(false);
      setFollowUpBody("");
      setFollowUpMessage(data.message || "추가 질문을 접수했습니다. 48시간 이내에 이메일로 답변해 드립니다.");
    } catch {
      setFollowUpMessage("네트워크 오류로 추가 질문을 접수하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="orders"
      className="scroll-mt-28 rounded-3xl border border-gold/25 bg-white/5 p-5 sm:p-7"
      aria-label="내 신청 내역 확인"
    >
      <p className="text-xs tracking-[0.28em] text-gold">신청·주문 상태</p>
      <h2 className="mt-2 font-serif text-2xl text-cream sm:text-3xl">내 신청 내역 확인</h2>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-mist sm:text-base sm:leading-8">
        주문번호와 신청 시 입력한 본인 확인 정보로 <strong className="text-cream">본인 주문만</strong> 조회합니다.
        다른 고객 정보는 표시되지 않으며, 유료 PDF는 결제 확인 전 이 화면에서 제공하지 않습니다.
      </p>
      <div className="mt-4 rounded-2xl border border-gold/20 bg-gold/5 px-4 py-3 text-sm leading-7 text-mist">
        <p className="font-medium text-cream">구매 고객 무료 추가 질문 1회</p>
        <p className="mt-2">천기노트는 운세 리포트를 전달하는 것으로 끝나지 않습니다.</p>
        <p className="mt-2">
          리포트를 읽으신 후 이해하기 어려운 부분이나 추가로 궁금한 사항이 있으시면 무료로 한 번 더 질문하실 수 있습니다.
        </p>
        <p className="mt-2">
          PDF 수령 후 7일 이내에 구매하신 운세 풀이와 관련된 질문을 남겨주세요. 접수 후 48시간 이내에 이메일로 답변해 드립니다.
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block text-left text-sm text-mist">
          주문번호
          <input
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            autoComplete="off"
            required
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream outline-none focus:border-gold/50"
            placeholder="예: CG20261211AB12CD"
          />
        </label>
        <label className="block text-left text-sm text-mist">
          본인 확인 정보
          <input
            value={identity}
            onChange={(e) => setIdentity(e.target.value)}
            autoComplete="off"
            required
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream outline-none focus:border-gold/50"
            placeholder="연락처 끝자리·생년월일 등"
          />
        </label>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="touch-target inline-flex w-full items-center justify-center rounded-full bg-gold px-5 py-2.5 text-sm font-medium text-night disabled:opacity-60 sm:w-auto"
          >
            {busy ? "조회 중…" : "내 신청 조회"}
          </button>
        </div>
      </form>

      {error ? (
        <p className="mt-4 rounded-2xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose" role="alert">
          {error}
        </p>
      ) : null}

      {order ? (
        <div className="mt-5 rounded-2xl border border-gold/30 bg-night/40 px-4 py-4 text-left">
          <p className="text-xs tracking-[0.2em] text-gold/80">조회 결과</p>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-mist/80">주문번호</dt>
              <dd className="mt-0.5 font-medium text-cream">{order.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-mist/80">신청일</dt>
              <dd className="mt-0.5 text-cream">{formatDate(order.appliedAt)}</dd>
            </div>
            <div>
              <dt className="text-mist/80">신청 상품</dt>
              <dd className="mt-0.5 text-cream">{order.productLabel}</dd>
            </div>
            <div>
              <dt className="text-mist/80">금액</dt>
              <dd className="mt-0.5 text-cream">{formatAmount(order.amount)}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-mist/80">진행 상태</dt>
              <dd className="mt-1 inline-flex rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-gold">
                {order.statusLabel}
              </dd>
            </div>
            {order.paymentMethodLabel ? (
              <div>
                <dt className="text-mist/80">결제 방식</dt>
                <dd className="mt-0.5 text-cream">{order.paymentMethodLabel}</dd>
              </div>
            ) : null}
            {order.paymentMethod === "bank_transfer" ? (
              <div>
                <dt className="text-mist/80">입금자명</dt>
                <dd className="mt-0.5 text-cream">{order.depositorName || "-"}</dd>
              </div>
            ) : null}
            {order.cashReceiptStatus === "requested" || order.cashReceiptStatus === "issued" ? (
              <div className="sm:col-span-2">
                <dt className="text-mist/80">현금영수증</dt>
                <dd className="mt-0.5 text-cream">
                  {order.cashReceiptStatus === "issued" ? "관리자 발급 처리 완료" : "요청됨 · 관리자가 발급합니다"}
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-4 text-xs leading-6 text-mist/80">
            상태 예: 신청 접수 → 결제 대기 → 결제 확인 → 분석 진행 중 → PDF 생성 완료 → 이메일 발송 완료.
            PDF 본문은 이 조회 화면에 표시되지 않으며, 결제 확인 후 판매자가 전달합니다.
          </p>
          {order.status === "received" || order.status === "awaiting_payment" ? (
            <div className="mt-4 rounded-2xl border border-gold/25 bg-gold/5 px-4 py-3">
              <p className="text-sm leading-7 text-cream">
                아직 결제 확인 전입니다. 기존 주문번호 {order.orderNumber} 로 {order.productLabel} ·{" "}
                {formatAmount(order.amount)} 결제를 이어가면 됩니다. 새 주문을 만들지 마세요.
              </p>
              {order.paymentMethod === "bank_transfer" ? (
                <>
                  {order.bankTransfer ? (
                    <p className="mt-2 text-sm text-gold">
                      입금 계좌 · {order.bankTransfer.bankName} {order.bankTransfer.accountNumber}{" "}
                      {order.bankTransfer.accountHolder}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-mist">입금 대기 중입니다. 관리자 확인 후 상태가 바뀝니다.</p>
                  )}
                </>
              ) : (
                <>
                  {order.latpeedOption ? (
                    <p className="mt-1 text-sm text-gold">래피드에서 확인할 옵션 · {order.latpeedOption}</p>
                  ) : null}
                  <a
                    href={latpeedPayUrl(order.productId)}
                    className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gold px-4 py-3 text-sm font-medium text-night sm:w-auto"
                  >
                    기존 주문으로 래피드 결제하기
                  </a>
                </>
              )}
            </div>
          ) : null}
          {order.reviewEligible || order.review ? (
            <div className="mt-4 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setReviewOpen((open) => !open)}
                className="touch-target inline-flex w-full items-center justify-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold sm:w-auto"
              >
                {order.review ? "구매 후기 수정" : "구매 후기 작성"}
              </button>
              {order.review && !reviewOpen ? (
                <p className="mt-3 text-sm leading-6 text-mist">
                  등록된 후기 {order.review.stars}점 · {order.review.visible ? "공개 중" : "비공개"}
                </p>
              ) : null}
              {reviewOpen ? (
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    sendReview(order.review ? "PATCH" : "POST");
                  }}
                >
                  <div>
                    <p className="text-xs text-mist">별점</p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {[1, 2, 3, 4, 5].map((score) => (
                        <button
                          key={score}
                          type="button"
                          aria-pressed={stars === score}
                          onClick={() => setStars(score)}
                          className={`touch-target rounded-full px-3 py-2 text-sm ${stars === score ? "bg-gold text-night" : "border border-white/15 text-mist"}`}
                        >
                          {score}점
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block text-sm text-mist">
                    후기 내용
                    <textarea
                      value={reviewBody}
                      onChange={(event) => setReviewBody(event.target.value.slice(0, 1000))}
                      rows={4}
                      required
                      minLength={10}
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
                      placeholder="받으신 보고서를 기준으로 적어 주세요."
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="touch-target rounded-full bg-gold px-4 py-2 text-sm font-medium text-night disabled:opacity-60"
                    >
                      {order.review ? "후기 수정" : "후기 등록"}
                    </button>
                    {order.review ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm("이 주문의 후기를 삭제할까요?")) return;
                          sendReview("DELETE");
                        }}
                        className="touch-target rounded-full border border-rose/40 px-4 py-2 text-sm text-rose"
                      >
                        후기 삭제
                      </button>
                    ) : null}
                  </div>
                </form>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-mist">
              결제 확인과 PDF 발송이 끝나면 이 화면에서 구매 후기를 작성할 수 있습니다.
            </p>
          )}
          {reviewMessage ? <p className="mt-3 text-sm text-gold">{reviewMessage}</p> : null}
          {order.followUpQuestion || order.followUpEligible ? (
            <div className="mt-4 border-t border-white/10 pt-4">
              <p className="text-sm font-medium text-cream">구매 고객 무료 추가 질문 1회</p>
              {order.followUpQuestion ? (
                <div className="mt-3 space-y-2 text-sm leading-6 text-mist">
                  <p>
                    상태: <span className="text-gold">{order.followUpQuestion.statusLabel}</span>
                    {order.followUpQuestion.submittedAt
                      ? ` · 접수 ${formatDate(order.followUpQuestion.submittedAt)}`
                      : ""}
                  </p>
                  {order.followUpQuestion.body ? (
                    <p className="whitespace-pre-wrap text-cream">{order.followUpQuestion.body}</p>
                  ) : null}
                  {order.followUpQuestion.status === "answered" ? (
                    <p>답변이 완료되었습니다. 신청하신 이메일에서 답변을 확인해 주세요.</p>
                  ) : (
                    <p>질문을 접수했습니다. 48시간 이내에 이메일로 답변해 드립니다.</p>
                  )}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setFollowUpOpen((open) => !open)}
                    className="touch-target mt-3 inline-flex w-full items-center justify-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold sm:w-auto"
                  >
                    추가 질문하기
                  </button>
                  {followUpOpen ? (
                    <form className="mt-3 space-y-3" onSubmit={sendFollowUp}>
                      <label className="block text-sm text-mist">
                        질문 내용 (최대 500자)
                        <textarea
                          value={followUpBody}
                          onChange={(event) => setFollowUpBody(event.target.value.slice(0, 500))}
                          rows={4}
                          required
                          maxLength={500}
                          className="mt-1.5 w-full rounded-xl border border-white/15 bg-night/50 px-3 py-2.5 text-cream"
                          placeholder="구매하신 운세 풀이와 관련해 궁금한 점을 적어 주세요."
                        />
                      </label>
                      <p className="text-xs text-mist/80">{followUpBody.length}/500</p>
                      <button
                        type="submit"
                        disabled={busy}
                        className="touch-target rounded-full bg-gold px-4 py-2 text-sm font-medium text-night disabled:opacity-60"
                      >
                        질문 접수하기
                      </button>
                    </form>
                  ) : null}
                </>
              )}
            </div>
          ) : order.reviewEligible ? (
            <p className="mt-4 text-sm leading-6 text-mist">
              PDF 발송 후 7일이 지나 추가 질문을 접수할 수 없습니다.
            </p>
          ) : null}
          {followUpMessage ? <p className="mt-3 text-sm text-gold">{followUpMessage}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
