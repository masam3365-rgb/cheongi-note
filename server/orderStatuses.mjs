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

/** 확인된 래피드 상품 페이지. 옵션별 별도 주소는 확인되지 않았다. */
export const LATPEED_CHECKOUT_URL = "https://www.latpeed.com/products/pf7iN";

export const PAYMENT_NOTICE =
  "결제 및 신청정보 확인 후 24시간 이내에 맞춤 운세 PDF를 이메일로 보내드립니다.";

/** 이메일·출생정보·고민의 기본 보유. 법정 보존 기록은 이 기간으로 지우지 않는다. */
export const PERSONAL_RETENTION_DAYS = 90;

const PRODUCTS = {
  single: { label: "1가지 개별", amount: 8000, latpeedOption: "기본 사주운세" },
  triple: { label: "맞춤 운세 3종 패키지", amount: 19000, latpeedOption: "맞춤 운세 3종 패키지" },
  full: { label: "전체운·평생운 풀 패키지", amount: 29000, latpeedOption: "프리미엄 평생 종합운세" },
  dual: { label: "2인 종합운세 및 궁합", amount: 55000, latpeedOption: "2인 종합운세 및 궁합" },
};

/** 래피드에서 옵션명을 바꾼 뒤에도 이미 결제된 영수증은 이전 이름으로 확인한다. */
const LEGACY_LATPEED_OPTIONS = {
  triple: ["종합사주운세"],
};

export function normalizeLatpeedOption(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 80);
}

export function acceptedLatpeedOptions(productId, storedOption = "") {
  const current = PRODUCTS[productId]?.latpeedOption || "";
  const legacy = LEGACY_LATPEED_OPTIONS[productId] || [];
  const accepted = [];
  const seen = new Set();
  for (const name of [current, storedOption, ...legacy]) {
    const normalized = normalizeLatpeedOption(name);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    accepted.push(normalized);
  }
  return accepted;
}

export function productPriceLabel(productId) {
  const item = PRODUCTS[productId];
  return item ? { ...item } : null;
}
