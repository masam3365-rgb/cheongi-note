/** 확인된 래피드 상품 페이지. 구매자 정보 자동입력용 공식 쿼리는 확인되지 않았다. */
export const LATPEED_CHECKOUT_URL = "https://www.latpeed.com/products/pf7iN";

/** 래피드 상품 페이지의 구매하기 버튼이 실제로 여는 옵션 결제 주소. */
export const LATPEED_OPTION_IDS = {
  single: "6b1ea2254a69c225d54a2e6a",
  triple: "6b1ea2254a69c225d54a2e6b",
  full: "6b1ea2254a69c225d54a2e6c",
  dual: "6b1ea2254a69c225d54a2e6d",
};

const PENDING_KEY = "cheongi-pending-payment-v1";
const ALLOWED_HOSTS = new Set(["www.latpeed.com", "latpeed.com"]);
const OPTION_ID_SET = new Set(Object.values(LATPEED_OPTION_IDS));

export function latpeedPayUrl(productId) {
  const optionId = LATPEED_OPTION_IDS[String(productId || "").trim()];
  if (!optionId) return LATPEED_CHECKOUT_URL;
  return `https://www.latpeed.com/products/pf7iN/pay?option_id=${optionId}`;
}

export function safeLatpeedCheckoutUrl(raw, productId = "") {
  const fallback = productId ? latpeedPayUrl(productId) : LATPEED_CHECKOUT_URL;
  try {
    const url = new URL(String(raw || fallback), LATPEED_CHECKOUT_URL);
    if (!ALLOWED_HOSTS.has(url.hostname)) return fallback;
    const productMatch = url.pathname.match(/^\/products\/([A-Za-z0-9_-]+)\/?$/);
    if (productMatch?.[1] === "pf7iN") return LATPEED_CHECKOUT_URL;
    const payMatch = url.pathname.match(/^\/products\/([A-Za-z0-9_-]+)\/pay\/?$/);
    if (payMatch?.[1] === "pf7iN") {
      const optionId = url.searchParams.get("option_id") || "";
      if (OPTION_ID_SET.has(optionId)) {
        return `https://www.latpeed.com/products/pf7iN/pay?option_id=${optionId}`;
      }
      return fallback;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function pendingStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function savePendingPayment(order) {
  const storage = pendingStorage();
  if (!storage || !order?.orderNumber) return;
  const productId = String(order.productId || "");
  const payload = {
    orderNumber: String(order.orderNumber),
    productId,
    productLabel: String(order.productLabel || ""),
    amount: Number(order.amount),
    email: String(order.email || "").trim().toLowerCase(),
    paymentMethod: String(order.paymentMethod || "latpeed"),
    status: String(order.status || ""),
    statusLabel: String(order.statusLabel || ""),
    depositorName: String(order.depositorName || ""),
    bankTransfer: order.bankTransfer && typeof order.bankTransfer === "object" ? order.bankTransfer : null,
    latpeedOption: String(order.latpeedOption || ""),
    latpeedUrl: latpeedPayUrl(productId),
    duplicate: Boolean(order.duplicate),
    savedAt: new Date().toISOString(),
  };
  storage.setItem(PENDING_KEY, JSON.stringify(payload));
}

export function loadPendingPayment(productId = "") {
  const storage = pendingStorage();
  if (!storage) return null;
  try {
    const parsed = JSON.parse(storage.getItem(PENDING_KEY) || "null");
    if (!parsed?.orderNumber) return null;
    if (productId && parsed.productId && parsed.productId !== productId) return null;
    return {
      ...parsed,
      paymentMethod: String(parsed.paymentMethod || "latpeed"),
      latpeedUrl: latpeedPayUrl(parsed.productId),
    };
  } catch {
    return null;
  }
}

export function clearPendingPayment() {
  pendingStorage()?.removeItem(PENDING_KEY);
}
