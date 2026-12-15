/**
 * 고객 후기 저장 — data/reviews.json + 선택적 Vercel Blob.
 * 가짜 후기 시드 없음. 실제/무료체험 구분 유지.
 */
import { randomUUID } from "node:crypto";
import {
  loadJsonDocument,
  mutateJsonDocument,
  persistenceHint,
  sanitizePersistMeta,
  sanitizePersistenceHint,
} from "./jsonBlobStore.mjs";
import { getOrderForReview } from "./ordersStore.mjs";

const STORE_NAME = "reviews";

const PRODUCT_LABELS = {
  single: "기본운세(8,000원)",
  triple: "종합운세(19,000원)",
  full: "프리미엄 평생 종합운세(29,000원)",
  dual: "2인 종합운세 및 궁합(55,000원)",
  free: "무료 체험",
};

function emptyStore() {
  return { version: 1, revision: 0, updatedAt: null, reviews: [] };
}

function normalizeStore(raw) {
  if (!raw || !Array.isArray(raw.reviews)) return null;
  return {
    version: 1,
    revision: Number(raw.revision || 0),
    updatedAt: raw.updatedAt || null,
    reviews: raw.reviews,
  };
}

const HIDE_REASONS = new Set(["personal_info", "profanity", "advertisement"]);

function sanitizeDisplayName(name) {
  const raw = String(name || "").trim().slice(0, 40);
  if (!raw) return "익명";
  if (/01[016789]-?\d{3,4}-?\d{4}/.test(raw)) return "익명";
  return raw;
}

function maskCustomerName(name) {
  const raw = String(name || "").trim();
  if (!raw) return "고객";
  if (raw.length === 1) return "*";
  if (raw.length === 2) return `${raw[0]}*`;
  return `${raw[0]}${"*".repeat(Math.min(raw.length - 2, 4))}${raw[raw.length - 1]}`;
}

function normalizeOrderNumber(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function parseStars(value) {
  const stars = Number(value);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    const err = new Error("별점은 1점부터 5점까지 선택해 주세요.");
    err.status = 400;
    throw err;
  }
  return stars;
}

function parseReviewBody(value) {
  const body = String(value || "").trim().slice(0, 1000);
  if (body.length < 10) {
    const err = new Error("후기 내용은 10자 이상 적어 주세요.");
    err.status = 400;
    throw err;
  }
  return body;
}

export function redactContactDetails(value) {
  return String(value || "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[연락처 비공개]")
    .replace(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g, "[연락처 비공개]");
}

function isPublicReview(item) {
  return Boolean(item?.verifiedPurchase) && item.published !== false && !item.hiddenReason;
}

function publicReviewView(item) {
  return {
    id: item.id,
    displayName: item.displayName || "고객",
    stars: item.stars,
    productId: item.productId || "",
    productLabel: item.productLabel || "",
    body: item.body,
    createdAt: item.createdAt,
    verifiedPurchase: true,
  };
}

function ownerReviewView(item) {
  return {
    ...publicReviewView(item),
    updatedAt: item.updatedAt || item.createdAt,
    hiddenReason: item.hiddenReason || null,
    visible: isPublicReview(item),
  };
}

function adminReviewView(item) {
  return {
    id: item.id,
    displayName: item.displayName || "",
    stars: item.stars,
    productId: item.productId || "",
    productLabel: item.productLabel || "",
    isFreeTrial: Boolean(item.isFreeTrial),
    body: item.body,
    published: item.published !== false && !item.hiddenReason,
    verifiedPurchase: Boolean(item.verifiedPurchase),
    hiddenReason: item.hiddenReason || null,
    orderNumber: item.orderNumber || "",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt || item.createdAt,
  };
}

async function requireEligibleOrder(body) {
  const order = await getOrderForReview({
    orderNumber: body.orderNumber,
    identity: body.identity || body.identitySecret,
  });
  if (!order.paymentConfirmed || !order.emailSent) {
    const err = new Error("결제 확인과 PDF 이메일 발송이 끝난 주문만 후기를 작성할 수 있습니다.");
    err.status = 403;
    err.code = "REVIEW_NOT_ELIGIBLE";
    throw err;
  }
  return order;
}

function normalizeReviewInput(body, existing = null) {
  const stars = Math.min(5, Math.max(1, Number(body.stars) || existing?.stars || 5));
  const productId = String(body.productId || existing?.productId || "full").trim();
  const isFreeTrial =
    body.isFreeTrial != null
      ? Boolean(body.isFreeTrial)
      : productId === "free" || Boolean(existing?.isFreeTrial);
  const published = Boolean(body.published ?? existing?.published ?? false);
  const displayName = sanitizeDisplayName(body.displayName ?? existing?.displayName);
  const bodyText = String(body.body || existing?.body || "")
    .trim()
    .slice(0, 1200);
  if (!bodyText) {
    const err = new Error("후기 본문을 입력해 주세요.");
    err.status = 400;
    throw err;
  }
  const productLabel =
    body.productLabel ||
    existing?.productLabel ||
    PRODUCT_LABELS[isFreeTrial ? "free" : productId] ||
    PRODUCT_LABELS.full;
  const createdAt = existing?.createdAt || new Date().toISOString();
  const updatedAt = new Date().toISOString();
  return {
    id: existing?.id || randomUUID(),
    displayName,
    stars,
    productId: isFreeTrial ? "free" : productId,
    productLabel,
    isFreeTrial,
    body: bodyText,
    published,
    createdAt,
    updatedAt,
  };
}

export function productLabels() {
  return PRODUCT_LABELS;
}

export function reviewPersistenceInfo() {
  return sanitizePersistenceHint(persistenceHint());
}

function sortNewest(reviews) {
  return reviews.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function listPublishedReviews() {
  const { reviews } = await listPublicReviews();
  return reviews;
}

export async function listPublicReviews({ productId = "" } = {}) {
  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  const visible = sortNewest(data.reviews.filter(isPublicReview));
  const count = visible.length;
  const averageStars = count
    ? Math.round((visible.reduce((sum, item) => sum + Number(item.stars || 0), 0) / count) * 10) / 10
    : null;
  const filter = String(productId || "").trim();
  const reviews = (filter ? visible.filter((item) => item.productId === filter) : visible).map(publicReviewView);
  return {
    reviews,
    summary: { count, averageStars },
  };
}

export async function findOwnReview(orderNumber) {
  const number = normalizeOrderNumber(orderNumber);
  if (!number) return null;
  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  const found = data.reviews.find((item) => normalizeOrderNumber(item.orderNumber) === number && item.verifiedPurchase);
  return found ? ownerReviewView(found) : null;
}

export async function listAllReviews() {
  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  return sortNewest(data.reviews).map(adminReviewView);
}

function mutateReviews(mutator) {
  return mutateJsonDocument(STORE_NAME, emptyStore, normalizeStore, mutator, { itemKey: "reviews" });
}

export async function createReview(body) {
  const { result, persist } = await mutateReviews((store) => {
    const review = normalizeReviewInput(body);
    store.reviews.unshift(review);
    return review;
  });
  return { review: result, persist: sanitizePersistMeta(persist) };
}

export async function updateReview(id, body) {
  const { result, persist } = await mutateReviews((store) => {
    const idx = store.reviews.findIndex((item) => item.id === id);
    if (idx < 0) {
      const err = new Error("후기를 찾을 수 없습니다.");
      err.status = 404;
      throw err;
    }
    const current = store.reviews[idx];
    const now = new Date().toISOString();
    if (body.action === "hide") {
      if (!HIDE_REASONS.has(body.reason)) {
        const err = new Error("숨김 사유는 개인정보, 욕설, 광고 중에서 선택해 주세요.");
        err.status = 400;
        throw err;
      }
      const next = { ...current, hiddenReason: body.reason, published: false, updatedAt: now };
      store.reviews[idx] = next;
      return adminReviewView(next);
    }
    if (body.action === "restore") {
      if (!current.verifiedPurchase) {
        const err = new Error("구매 인증이 없는 글은 고객 후기로 공개하지 않습니다.");
        err.status = 409;
        throw err;
      }
      const next = { ...current, hiddenReason: null, published: true, updatedAt: now };
      store.reviews[idx] = next;
      return adminReviewView(next);
    }
    if (body.action === "redact_contacts") {
      const next = { ...current, body: redactContactDetails(current.body), updatedAt: now };
      store.reviews[idx] = next;
      return adminReviewView(next);
    }
    if (
      current.verifiedPurchase &&
      (body.stars != null || body.body != null || body.displayName != null || body.productLabel != null)
    ) {
      const err = new Error(
        "구매 후기의 별점과 내용은 고객만 수정할 수 있습니다. 낮은 별점만으로 고치거나 지우지 않습니다.",
      );
      err.status = 409;
      throw err;
    }
    const review = normalizeReviewInput(body, current);
    if (current.verifiedPurchase) {
      review.stars = current.stars;
      review.body = current.body;
      review.displayName = current.displayName;
      review.productLabel = current.productLabel;
      review.verifiedPurchase = true;
      review.orderNumber = current.orderNumber;
      review.hiddenReason = current.hiddenReason || null;
    }
    store.reviews[idx] = review;
    return current.verifiedPurchase ? adminReviewView(review) : review;
  });
  return { review: result, persist: sanitizePersistMeta(persist) };
}

export async function deleteReview(id, body = {}) {
  const { persist } = await mutateReviews((store) => {
    const current = store.reviews.find((item) => item.id === id);
    if (!current) {
      const err = new Error("후기를 찾을 수 없습니다.");
      err.status = 404;
      throw err;
    }
    if (current.verifiedPurchase && !HIDE_REASONS.has(body.reason)) {
      const err = new Error(
        "구매 인증 후기는 개인정보, 욕설, 광고 사유가 있을 때만 삭제할 수 있습니다. 별점이 낮다는 이유로는 지우지 않습니다.",
      );
      err.status = 409;
      err.code = "REVIEW_DELETE_REASON_REQUIRED";
      throw err;
    }
    const before = store.reviews.length;
    store.reviews = store.reviews.filter((item) => item.id !== id);
    if (store.reviews.length === before) {
      const err = new Error("후기를 찾을 수 없습니다.");
      err.status = 404;
      throw err;
    }
    return true;
  });
  return { ok: true, persist: sanitizePersistMeta(persist) };
}

export async function createCustomerReview(body) {
  const order = await requireEligibleOrder(body);
  const stars = parseStars(body.stars);
  const text = parseReviewBody(body.body);
  const { result, persist } = await mutateReviews((store) => {
    const number = normalizeOrderNumber(order.orderNumber);
    if (store.reviews.some((item) => normalizeOrderNumber(item.orderNumber) === number)) {
      const err = new Error("이 주문번호에는 이미 후기가 있습니다. 본인 확인 후 수정하거나 삭제할 수 있습니다.");
      err.status = 409;
      err.code = "REVIEW_EXISTS";
      throw err;
    }
    const now = new Date().toISOString();
    const review = {
      id: randomUUID(),
      orderNumber: order.orderNumber,
      displayName: maskCustomerName(order.customerName),
      stars,
      productId: order.productId,
      productLabel: order.productLabel,
      isFreeTrial: false,
      body: text,
      published: true,
      verifiedPurchase: true,
      hiddenReason: null,
      createdAt: now,
      updatedAt: now,
    };
    store.reviews.unshift(review);
    return ownerReviewView(review);
  });
  return { review: result, persist: sanitizePersistMeta(persist) };
}

export async function updateCustomerReview(body) {
  const order = await requireEligibleOrder(body);
  const stars = parseStars(body.stars);
  const text = parseReviewBody(body.body);
  const { result, persist } = await mutateReviews((store) => {
    const number = normalizeOrderNumber(order.orderNumber);
    const idx = store.reviews.findIndex((item) => normalizeOrderNumber(item.orderNumber) === number);
    if (idx < 0) {
      const err = new Error("수정할 후기가 없습니다.");
      err.status = 404;
      throw err;
    }
    const current = store.reviews[idx];
    const next = {
      ...current,
      displayName: maskCustomerName(order.customerName),
      stars,
      body: text,
      productId: order.productId,
      productLabel: order.productLabel,
      published: true,
      verifiedPurchase: true,
      hiddenReason: null,
      updatedAt: new Date().toISOString(),
    };
    store.reviews[idx] = next;
    return ownerReviewView(next);
  });
  return { review: result, persist: sanitizePersistMeta(persist) };
}

export async function deleteCustomerReview(body) {
  const order = await requireEligibleOrder(body);
  const { persist } = await mutateReviews((store) => {
    const number = normalizeOrderNumber(order.orderNumber);
    const before = store.reviews.length;
    store.reviews = store.reviews.filter((item) => normalizeOrderNumber(item.orderNumber) !== number);
    if (store.reviews.length === before) {
      const err = new Error("삭제할 후기가 없습니다.");
      err.status = 404;
      throw err;
    }
    return true;
  });
  return { ok: true, persist: sanitizePersistMeta(persist) };
}

export function resetReviewsMemoryCache() {
  /* load/mutate always re-reads durable store */
}
