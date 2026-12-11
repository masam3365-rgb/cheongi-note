/**
 * 고객 후기 저장 — data/reviews.json + 선택적 Vercel Blob.
 * 가짜 후기 시드 없음. 실제/무료체험 구분 유지.
 */
import { randomUUID } from "node:crypto";
import { loadJsonDocument, persistenceHint, saveJsonDocument } from "./jsonBlobStore.mjs";

const STORE_NAME = "reviews";

/** @type {{ reviews: object[] } | null} */
let memoryCache = null;

const PRODUCT_LABELS = {
  single: "기본운세(8,000원)",
  triple: "종합운세(19,000원)",
  full: "프리미엄 평생 종합운세(29,000원)",
  dual: "2인 종합운세 및 궁합(55,000원)",
  free: "무료 체험",
};

function emptyStore() {
  return { version: 1, updatedAt: null, reviews: [] };
}

function normalizeStore(raw) {
  if (!raw || !Array.isArray(raw.reviews)) return null;
  return {
    version: 1,
    updatedAt: raw.updatedAt || null,
    reviews: raw.reviews,
  };
}

async function loadStore() {
  if (memoryCache) return memoryCache;
  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  memoryCache = data;
  return memoryCache;
}

async function persistStore(store) {
  store.updatedAt = new Date().toISOString();
  memoryCache = store;
  return saveJsonDocument(STORE_NAME, store);
}

function sanitizeDisplayName(name) {
  const raw = String(name || "").trim().slice(0, 40);
  if (!raw) return "익명";
  if (/01[016789]-?\d{3,4}-?\d{4}/.test(raw)) return "익명";
  return raw;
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
  return persistenceHint();
}

export async function listPublishedReviews() {
  const store = await loadStore();
  return store.reviews
    .filter((item) => item.published)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((item) => ({
      id: item.id,
      displayName: item.displayName,
      stars: item.stars,
      productLabel: item.productLabel,
      isFreeTrial: Boolean(item.isFreeTrial),
      body: item.body,
      createdAt: item.createdAt,
    }));
}

export async function listAllReviews() {
  const store = await loadStore();
  return store.reviews.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function createReview(body) {
  const store = await loadStore();
  const review = normalizeReviewInput(body);
  store.reviews.unshift(review);
  const saved = await persistStore(store);
  if (!saved.ok) {
    store.reviews = store.reviews.filter((item) => item.id !== review.id);
    const err = new Error(saved.error || "저장 실패");
    err.status = 500;
    throw err;
  }
  return { review, persist: saved };
}

export async function updateReview(id, body) {
  const store = await loadStore();
  const idx = store.reviews.findIndex((item) => item.id === id);
  if (idx < 0) {
    const err = new Error("후기를 찾을 수 없습니다.");
    err.status = 404;
    throw err;
  }
  const review = normalizeReviewInput(body, store.reviews[idx]);
  store.reviews[idx] = review;
  const saved = await persistStore(store);
  if (!saved.ok) {
    const err = new Error(saved.error || "저장 실패");
    err.status = 500;
    throw err;
  }
  return { review, persist: saved };
}

export async function deleteReview(id) {
  const store = await loadStore();
  const before = store.reviews.length;
  store.reviews = store.reviews.filter((item) => item.id !== id);
  if (store.reviews.length === before) {
    const err = new Error("후기를 찾을 수 없습니다.");
    err.status = 404;
    throw err;
  }
  const saved = await persistStore(store);
  if (!saved.ok) {
    const err = new Error(saved.error || "저장 실패");
    err.status = 500;
    throw err;
  }
  return { ok: true, persist: saved };
}

export function resetReviewsMemoryCache() {
  memoryCache = null;
}
