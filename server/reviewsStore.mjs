/**
 * 고객 후기 저장 — data/reviews.json (가짜 후기 시드 없음).
 * 로컬·쓰기 가능 환경에서 영속. 서버리스는 메모리+시드 파일 병합.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "reviews.json");
const TMP_FILE = path.join("/tmp", "cheongi-reviews.json");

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

async function readJsonFile(filePath) {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.reviews)) return emptyStore();
    return { version: 1, updatedAt: parsed.updatedAt || null, reviews: parsed.reviews };
  } catch {
    return null;
  }
}

async function loadStore() {
  if (memoryCache) return memoryCache;
  const fromData = await readJsonFile(DATA_FILE);
  if (fromData) {
    memoryCache = fromData;
    return memoryCache;
  }
  const fromTmp = await readJsonFile(TMP_FILE);
  if (fromTmp) {
    memoryCache = fromTmp;
    return memoryCache;
  }
  memoryCache = emptyStore();
  return memoryCache;
}

async function persistStore(store) {
  memoryCache = store;
  store.updatedAt = new Date().toISOString();
  const payload = `${JSON.stringify(store, null, 2)}\n`;
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, "utf8");
    return { ok: true, path: "data" };
  } catch {
    try {
      await writeFile(TMP_FILE, payload, "utf8");
      return { ok: true, path: "tmp", warning: "임시 저장소에 기록했습니다. 인스턴스 재시작 시 유실될 수 있습니다." };
    } catch (cause) {
      return {
        ok: false,
        error: cause instanceof Error ? cause.message : "후기 저장 실패",
      };
    }
  }
}

function sanitizeDisplayName(name) {
  const raw = String(name || "").trim().slice(0, 40);
  if (!raw) return "익명";
  // 개인정보 최소화: 너무 긴 실명·연락처 형태 완화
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
