/**
 * 주문 저장 — data/orders.json + 선택적 Vercel Blob.
 * 고객 조회는 주문번호 + 본인확인 정보가 모두 일치할 때만 공개 필드를 반환.
 */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import {
  loadJsonDocument,
  mutateJsonDocument,
  persistenceHint,
  sanitizePersistMeta,
  sanitizePersistenceHint,
} from "./jsonBlobStore.mjs";
import { isValidOrderStatus, productPriceLabel, statusLabel } from "./orderStatuses.mjs";

const STORE_NAME = "orders";

function emptyStore() {
  return { version: 1, revision: 0, updatedAt: null, orders: [] };
}

function normalizeStore(raw) {
  if (!raw || !Array.isArray(raw.orders)) return null;
  return {
    version: 1,
    revision: Number(raw.revision || 0),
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

/** 중복 신청 판별용 — 주문번호와 무관한 본인+상품 키(원문 신원 저장 안 함) */
function hashDedupe(identity, productId) {
  const day = new Date().toISOString().slice(0, 10);
  const material = `${normalizeIdentity(identity)}|${String(productId || "").trim()}|${day}`;
  return createHash("sha256").update(material, "utf8").digest("hex");
}

function mutateOrders(mutator) {
  return mutateJsonDocument(STORE_NAME, emptyStore, normalizeStore, mutator, { itemKey: "orders" });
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

/** 신청 시 명시 동의한 보고서용 출생·질문만 보관(관리자 전용). 공개 lookup에는 절대 포함하지 않음. */
function sanitizePersonProfile(raw) {
  if (!raw || typeof raw !== "object") return null;
  const gender = raw.gender === "female" || raw.gender === "male" ? raw.gender : "";
  const calendar = raw.calendar === "lunar" ? "lunar" : "solar";
  const year = Number(raw.year);
  const month = Number(raw.month);
  const day = Number(raw.day);
  if (!gender || !Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  const surname = String(raw.surname || "").trim().slice(0, 5);
  const given = String(raw.given || "").trim().slice(0, 5);
  if (!surname || !given) return null;
  const unknownTime = Boolean(raw.unknownTime || raw.hour === "" || raw.hour == null);
  return {
    surname,
    given,
    surnameHanja: String(raw.surnameHanja || "")
      .replace(/[^\u4e00-\u9fff\u3400-\u4dbf]/g, "")
      .slice(0, 6),
    givenHanja: String(raw.givenHanja || "")
      .replace(/[^\u4e00-\u9fff\u3400-\u4dbf]/g, "")
      .slice(0, 6),
    year,
    month,
    day,
    hour: unknownTime ? "" : String(Number(raw.hour)),
    minute: unknownTime ? "" : String(Number(raw.minute === "" || raw.minute == null ? 0 : raw.minute)),
    unknownTime,
    yaja: Boolean(raw.yaja),
    gender,
    calendar,
    leap: calendar === "lunar" ? Boolean(raw.leap) : false,
    status: String(raw.status || "").trim().slice(0, 24),
    role: String(raw.role || "").trim().slice(0, 24),
    birthPlaceId: String(raw.birthPlaceId || "").trim().slice(0, 40),
  };
}

function sanitizeReportProfile(body) {
  if (!body || (body.consentStoreProfile !== true && body.consentStoreProfile !== "1")) return null;
  const person = sanitizePersonProfile(body.person || body.profile || body.reportPerson);
  if (!person) return null;
  const partner = sanitizePersonProfile(body.partner || body.reportPartner);
  const selected = Array.isArray(body.selected)
    ? body.selected.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
    : [];
  return {
    consentAt: new Date().toISOString(),
    person,
    partner: partner || null,
    concern: String(body.concern || "").trim().slice(0, 500),
    selected,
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
    source: order.source || "",
    // 관리자 인증 응답에만 포함 — publicOrderView에는 없음
    reportProfile: order.reportProfile || null,
    hasReportProfile: Boolean(order.reportProfile?.person),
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

export function orderPersistenceInfo() {
  return sanitizePersistenceHint(persistenceHint());
}

export async function listOrdersAdmin() {
  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  return data.orders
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

  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  const order = data.orders.find((item) => normalizeOrderNumber(item.orderNumber) === number);
  if (!order || !safeEqualHex(order.identityHash, hashIdentity(number, idRaw))) {
    const err = new Error("일치하는 주문을 찾을 수 없습니다. 주문번호와 본인 확인 정보를 다시 확인해 주세요.");
    err.status = 404;
    throw err;
  }
  return publicOrderView(order);
}

export async function createOrder(body) {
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

  const { result, persist } = await mutateOrders((store) => {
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
      dedupeHash: hashDedupe(identity, productId),
      productId,
      productLabel,
      amount: Number.isFinite(amount) ? amount : 0,
      status,
      appliedAt: body.appliedAt ? new Date(body.appliedAt).toISOString() : now,
      updatedAt: now,
      note: String(body.note || "").trim().slice(0, 500),
      channel: String(body.channel || "manual").trim().slice(0, 40),
      source: String(body.source || "admin").trim().slice(0, 20),
    };
    store.orders.unshift(order);
    return adminOrderView(order);
  });

  return { order: result, persist: sanitizePersistMeta(persist) };
}

/**
 * 홈페이지 고객 신청 — 주문번호 자동 발급 + 관리자 목록 등록.
 * 본인확인 원문은 저장하지 않고 해시만 보관. 당일 동일 본인+상품 중복 신청 거부.
 */
export async function createCustomerApplication(body) {
  const customerName = String(body.customerName || "").trim().slice(0, 40);
  const identity = String(body.identity || body.identitySecret || "").trim();
  const productId = String(body.productId || "full").trim();
  if (!customerName) {
    const err = new Error("신청자 이름을 입력해 주세요.");
    err.status = 400;
    throw err;
  }
  if (!identity || normalizeIdentity(identity).length < 4) {
    const err = new Error("본인 확인 정보(연락처 끝자리·생년월일 등)를 4자 이상 입력해 주세요. 주문조회에 사용됩니다.");
    err.status = 400;
    throw err;
  }
  if (!productPriceLabel(productId) && !["single", "triple", "full", "dual"].includes(productId)) {
    const err = new Error("상품을 선택해 주세요.");
    err.status = 400;
    throw err;
  }

  const dedupe = hashDedupe(identity, productId);
  const { result, persist } = await mutateOrders((store) => {
    const dup = store.orders.find(
      (item) =>
        item.dedupeHash === dedupe &&
        item.status !== "cancelled_refund" &&
        String(item.appliedAt || "").slice(0, 10) === new Date().toISOString().slice(0, 10),
    );
    if (dup) {
      const err = new Error(
        `오늘 이미 같은 상품으로 신청된 주문이 있습니다. 주문번호 ${dup.orderNumber} 로 주문조회해 주세요.`,
      );
      err.status = 409;
      err.existingOrderNumber = dup.orderNumber;
      throw err;
    }

    const orderNumber = generateOrderNumber();
    const priced = productPriceLabel(productId);
    const productLabel =
      String(body.productLabel || "").trim() ||
      (priced ? `${priced.label}(${priced.amount.toLocaleString("ko-KR")}원)` : productId);
    const amount = Number(body.amount ?? priced?.amount ?? 0);
    const now = new Date().toISOString();
    const topics = Array.isArray(body.selected)
      ? body.selected.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [];
    const reportProfile = sanitizeReportProfile(body);

    const order = {
      id: randomUUID(),
      orderNumber,
      customerName,
      identityHash: hashIdentity(orderNumber, identity),
      dedupeHash: dedupe,
      productId,
      productLabel,
      amount: Number.isFinite(amount) ? amount : 0,
      status: "received",
      appliedAt: now,
      updatedAt: now,
      note: topics.length ? `선택주제: ${topics.join(",")}` : String(body.note || "").trim().slice(0, 500),
      channel: "site",
      source: "customer",
      ...(reportProfile ? { reportProfile } : {}),
    };
    store.orders.unshift(order);
    return {
      ...publicOrderView(order),
      // 신청 직후에만 본인확인 안내 — 이후 조회 API에는 없음
      identityHint: "신청 시 입력한 본인 확인 정보로 주문조회하세요. 확인 값은 서버에 저장되지 않습니다.",
    };
  });

  return { order: result, persist: sanitizePersistMeta(persist) };
}

export async function updateOrder(id, body) {
  const { result, persist } = await mutateOrders((store) => {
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
    return adminOrderView(next);
  });

  return { order: result, persist: sanitizePersistMeta(persist) };
}

export async function deleteOrder(id) {
  const { persist } = await mutateOrders((store) => {
    const before = store.orders.length;
    store.orders = store.orders.filter((item) => item.id !== id);
    if (store.orders.length === before) {
      const err = new Error("주문을 찾을 수 없습니다.");
      err.status = 404;
      throw err;
    }
    return true;
  });
  return { ok: true, persist: sanitizePersistMeta(persist) };
}

export function resetOrdersMemoryCache() {
  /* mutate/load always re-reads durable store — no long-lived cache */
}
