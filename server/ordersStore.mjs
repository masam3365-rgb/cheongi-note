/**
 * 주문 저장 — data/orders.json + 선택적 Vercel Blob.
 * 고객 조회는 주문번호 + 본인확인 정보가 모두 일치할 때만 공개 필드를 반환.
 */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { loadJsonDocument, persistenceHint, saveJsonDocument } from "./jsonBlobStore.mjs";
import { isValidOrderStatus, productPriceLabel, statusLabel } from "./orderStatuses.mjs";

const STORE_NAME = "orders";

/** @type {{ orders: object[] } | null} */
let memoryCache = null;

function emptyStore() {
  return { version: 1, updatedAt: null, orders: [] };
}

function normalizeStore(raw) {
  if (!raw || !Array.isArray(raw.orders)) return null;
  return {
    version: 1,
    updatedAt: raw.updatedAt || null,
    orders: raw.orders,
  };
}

function normalizeOrderNumber(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function normalizeIdentity(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s\-_.]/g, "");
}

function hashIdentity(orderNumber, identity) {
  const material = `${normalizeOrderNumber(orderNumber)}|${normalizeIdentity(identity)}`;
  return createHash("sha256").update(material, "utf8").digest("hex");
}

function safeEqualHex(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  if (left.length !== right.length) return false;
  try {
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

function publicOrderView(order) {
  return {
    orderNumber: order.orderNumber,
    appliedAt: order.appliedAt,
    productId: order.productId,
    productLabel: order.productLabel,
    amount: order.amount,
    status: order.status,
    statusLabel: statusLabel(order.status),
    customerDisplayName: maskName(order.customerName),
  };
}

function adminOrderView(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    appliedAt: order.appliedAt,
    updatedAt: order.updatedAt,
    productId: order.productId,
    productLabel: order.productLabel,
    amount: order.amount,
    status: order.status,
    statusLabel: statusLabel(order.status),
    customerName: order.customerName,
    note: order.note || "",
    channel: order.channel || "",
  };
}

function maskName(name) {
  const raw = String(name || "").trim();
  if (!raw) return "고객";
  if (raw.length === 1) return "*";
  if (raw.length === 2) return `${raw[0]}*`;
  return `${raw[0]}${"*".repeat(Math.min(raw.length - 2, 4))}${raw[raw.length - 1]}`;
}

function generateOrderNumber() {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `CG${stamp}${suffix}`;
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
  const saved = await saveJsonDocument(STORE_NAME, store);
  return saved;
}

export function orderPersistenceInfo() {
  return persistenceHint();
}

export async function listOrdersAdmin() {
  const store = await loadStore();
  return store.orders
    .slice()
    .sort((a, b) => String(b.appliedAt).localeCompare(String(a.appliedAt)))
    .map(adminOrderView);
}

export async function lookupOrder({ orderNumber, identity }) {
  const number = normalizeOrderNumber(orderNumber);
  const idRaw = String(identity || "").trim();
  if (!number || !idRaw) {
    const err = new Error("주문번호와 본인 확인 정보를 모두 입력해 주세요.");
    err.status = 400;
    throw err;
  }

  const store = await loadStore();
  const order = store.orders.find((item) => normalizeOrderNumber(item.orderNumber) === number);
  // 존재 여부·해시 불일치를 동일 메시지로 처리 (열거·타 고객 정보 노출 방지)
  if (!order || !safeEqualHex(order.identityHash, hashIdentity(number, idRaw))) {
    const err = new Error("일치하는 주문을 찾을 수 없습니다. 주문번호와 본인 확인 정보를 다시 확인해 주세요.");
    err.status = 404;
    throw err;
  }
  return publicOrderView(order);
}

export async function createOrder(body) {
  const store = await loadStore();
  const customerName = String(body.customerName || "").trim().slice(0, 40);
  const identity = String(body.identity || body.identitySecret || "").trim();
  if (!customerName) {
    const err = new Error("신청자 이름을 입력해 주세요.");
    err.status = 400;
    throw err;
  }
  if (!identity || normalizeIdentity(identity).length < 4) {
    const err = new Error("본인 확인 정보(연락처 끝자리·생년월일 등)를 4자 이상 입력해 주세요.");
    err.status = 400;
    throw err;
  }

  let orderNumber = normalizeOrderNumber(body.orderNumber) || generateOrderNumber();
  if (store.orders.some((item) => normalizeOrderNumber(item.orderNumber) === orderNumber)) {
    const err = new Error("이미 사용 중인 주문번호입니다.");
    err.status = 409;
    throw err;
  }

  const productId = String(body.productId || "full").trim();
  const priced = productPriceLabel(productId);
  const productLabel =
    String(body.productLabel || "").trim() ||
    (priced ? `${priced.label}(${priced.amount.toLocaleString("ko-KR")}원)` : productId);
  const amount = Number(body.amount ?? priced?.amount ?? 0);
  const status = isValidOrderStatus(body.status) ? body.status : "received";
  const now = new Date().toISOString();

  const order = {
    id: randomUUID(),
    orderNumber,
    customerName,
    identityHash: hashIdentity(orderNumber, identity),
    productId,
    productLabel,
    amount: Number.isFinite(amount) ? amount : 0,
    status,
    appliedAt: body.appliedAt ? new Date(body.appliedAt).toISOString() : now,
    updatedAt: now,
    note: String(body.note || "").trim().slice(0, 500),
    channel: String(body.channel || "").trim().slice(0, 40),
  };

  store.orders.unshift(order);
  const saved = await persistStore(store);
  if (!saved.ok) {
    store.orders = store.orders.filter((item) => item.id !== order.id);
    const err = new Error(saved.error || "주문 저장 실패");
    err.status = 500;
    throw err;
  }
  return { order: adminOrderView(order), persist: saved };
}

export async function updateOrder(id, body) {
  const store = await loadStore();
  const idx = store.orders.findIndex((item) => item.id === id);
  if (idx < 0) {
    const err = new Error("주문을 찾을 수 없습니다.");
    err.status = 404;
    throw err;
  }
  const current = store.orders[idx];
  const next = { ...current };

  if (body.status != null) {
    if (!isValidOrderStatus(body.status)) {
      const err = new Error("허용되지 않은 진행 상태입니다.");
      err.status = 400;
      throw err;
    }
    next.status = body.status;
  }
  if (body.customerName != null) {
    const name = String(body.customerName).trim().slice(0, 40);
    if (!name) {
      const err = new Error("신청자 이름을 입력해 주세요.");
      err.status = 400;
      throw err;
    }
    next.customerName = name;
  }
  if (body.productId != null) {
    next.productId = String(body.productId).trim();
    const priced = productPriceLabel(next.productId);
    if (!body.productLabel && priced) {
      next.productLabel = `${priced.label}(${priced.amount.toLocaleString("ko-KR")}원)`;
    }
    if (body.amount == null && priced) next.amount = priced.amount;
  }
  if (body.productLabel != null) next.productLabel = String(body.productLabel).trim().slice(0, 80);
  if (body.amount != null) {
    const amount = Number(body.amount);
    next.amount = Number.isFinite(amount) ? amount : next.amount;
  }
  if (body.note != null) next.note = String(body.note).trim().slice(0, 500);
  if (body.channel != null) next.channel = String(body.channel).trim().slice(0, 40);
  if (body.identity || body.identitySecret) {
    const identity = String(body.identity || body.identitySecret).trim();
    if (normalizeIdentity(identity).length < 4) {
      const err = new Error("본인 확인 정보는 4자 이상이어야 합니다.");
      err.status = 400;
      throw err;
    }
    next.identityHash = hashIdentity(next.orderNumber, identity);
  }
  next.updatedAt = new Date().toISOString();
  store.orders[idx] = next;
  const saved = await persistStore(store);
  if (!saved.ok) {
    const err = new Error(saved.error || "주문 저장 실패");
    err.status = 500;
    throw err;
  }
  return { order: adminOrderView(next), persist: saved };
}

export async function deleteOrder(id) {
  const store = await loadStore();
  const before = store.orders.length;
  store.orders = store.orders.filter((item) => item.id !== id);
  if (store.orders.length === before) {
    const err = new Error("주문을 찾을 수 없습니다.");
    err.status = 404;
    throw err;
  }
  const saved = await persistStore(store);
  if (!saved.ok) {
    const err = new Error(saved.error || "주문 삭제 실패");
    err.status = 500;
    throw err;
  }
  return { ok: true, persist: saved };
}

/** 테스트·스크립트용: 인메모리 캐시 비우기 */
export function resetOrdersMemoryCache() {
  memoryCache = null;
}
