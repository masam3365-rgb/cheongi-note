/** 주문 진행 상태 — 관리자·고객 조회 공통 */

export const ORDER_STATUSES = [
  { id: "received", label: "신청 접수" },
  { id: "awaiting_payment", label: "입금 확인 대기" },
  { id: "payment_confirmed", label: "입금 확인 완료" },
  { id: "analyzing", label: "운세 분석 중" },
  { id: "pdf_ready", label: "PDF 제작 완료" },
  { id: "delivered", label: "고객 전달 완료" },
  { id: "cancelled_refund", label: "취소 및 환불" },
];

const BY_ID = Object.fromEntries(ORDER_STATUSES.map((item) => [item.id, item]));

export function isValidOrderStatus(id) {
  return Boolean(BY_ID[String(id || "").trim()]);
}

export function statusLabel(id) {
  return BY_ID[String(id || "").trim()]?.label || "알 수 없음";
}

export function productPriceLabel(productId) {
  // productId 고정 · 금액은 PLANS와 동일 (single/triple/full/dual)
  const map = {
    single: { label: "1가지 개별", amount: 8000 },
    triple: { label: "3가지 맞춤", amount: 19000 },
    full: { label: "전체운·평생운 풀 패키지", amount: 29000 },
    dual: { label: "2인 종합운세 및 궁합", amount: 55000 },
  };
  return map[productId] || null;
}
