/** 주문 진행 상태 — 관리자·고객 조회 공통 */

export const ORDER_STATUSES = [
  { id: "received", label: "신청 접수" },
  { id: "awaiting_payment", label: "결제 대기" },
  { id: "payment_confirmed", label: "결제 확인" },
  { id: "analyzing", label: "분석 진행 중" },
  { id: "pdf_ready", label: "PDF 생성 완료" },
  { id: "delivered", label: "이메일 발송 완료" },
  { id: "cancelled_refund", label: "취소 및 환불" },
  { id: "needs_retry", label: "오류 및 재처리 필요" },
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

/** 관리자 수동 주문 유형. 기존 주문에 값이 없으면 홈페이지(래피드) 규칙을 유지한다. */
export const ORDER_TYPES = [
  { id: "homepage", label: "홈페이지 결제", channel: "site", paymentKind: "latpeed" },
  { id: "daangn", label: "당근 결제", channel: "daangn", paymentKind: "channel" },
  { id: "kmong", label: "크몽 결제", channel: "kmong", paymentKind: "channel" },
  { id: "threads", label: "스레드 신청", channel: "threads", paymentKind: "channel" },
  { id: "instagram", label: "인스타그램 신청", channel: "instagram", paymentKind: "channel" },
  { id: "phone", label: "전화 신청", channel: "phone", paymentKind: "channel" },
  { id: "other", label: "기타 결제", channel: "other", paymentKind: "channel" },
  { id: "free_trial", label: "무료 체험", channel: "free_trial", paymentKind: "none" },
  { id: "admin_test", label: "관리자 테스트", channel: "admin_test", paymentKind: "none" },
];

/** 계좌이체는 정책 확인 전까지 고객 화면에 계좌번호를 노출하지 않는다. */
export const BANK_TRANSFER_PUBLIC_ENABLED = false;

export const PAYMENT_METHODS = [
  { id: "latpeed", label: "래피드 카드결제" },
  { id: "channel", label: "해당 채널 결제" },
  { id: "bank_transfer", label: "계좌이체(관리자 확인)" },
  { id: "none", label: "결제 없음" },
];

export function isValidPaymentMethod(id) {
  return PAYMENT_METHODS.some((item) => item.id === String(id || "").trim());
}

export function paymentMethodLabel(id) {
  return PAYMENT_METHODS.find((item) => item.id === String(id || "").trim())?.label || "미지정";
}

export function defaultPaymentMethod(orderType) {
  const kind = orderTypeMeta(orderType).paymentKind;
  if (kind === "none") return "none";
  if (kind === "channel") return "channel";
  return "latpeed";
}

const ORDER_TYPE_BY_ID = Object.fromEntries(ORDER_TYPES.map((item) => [item.id, item]));

export function isValidOrderType(id) {
  return Boolean(ORDER_TYPE_BY_ID[String(id || "").trim()]);
}

export function orderTypeMeta(id) {
  return ORDER_TYPE_BY_ID[String(id || "").trim()] || ORDER_TYPE_BY_ID.homepage;
}

export function orderTypeLabel(id) {
  return orderTypeMeta(id).label;
}

export function isComplimentaryOrderType(id) {
  const type = String(id || "").trim();
  return type === "free_trial" || type === "admin_test";
}

export function isChannelPaymentType(id) {
  return orderTypeMeta(id).paymentKind === "channel";
}
