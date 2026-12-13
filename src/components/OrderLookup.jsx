import { useState } from "react";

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

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setOrder(null);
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
    } catch {
      setError("네트워크 오류로 조회에 실패했습니다. 잠시 후 다시 시도해 주세요.");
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
          </dl>
          <p className="mt-4 text-xs leading-6 text-mist/80">
            상태 예: 신청 접수 → 입금 확인 대기 → 입금 확인 완료 → 운세 분석 중 → PDF 제작 완료 → 고객 전달 완료.
            PDF 본문은 이 조회 화면에 표시되지 않으며, 결제 확인 후 판매자가 전달합니다.
          </p>
        </div>
      ) : null}
    </section>
  );
}
