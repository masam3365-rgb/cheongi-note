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
import {
  acceptedLatpeedOptions,
  isValidOrderStatus,
  LATPEED_CHECKOUT_URL,
  normalizeLatpeedOption,
  PAYMENT_NOTICE,
  PERSONAL_RETENTION_DAYS,
  productPriceLabel,
  statusLabel,
} from "./orderStatuses.mjs";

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

const PAID_STATUSES = new Set(["payment_confirmed", "analyzing", "pdf_ready", "delivered"]);
const PERSONAL_RETENTION_MS = PERSONAL_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function isEmailAddress(value) {
  const email = String(value || "").trim().toLowerCase();
  return email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isPaymentConfirmed(order) {
  return Boolean(order?.paymentConfirmedAt) || PAID_STATUSES.has(order?.status);
}

function throwStatus(message, status, code) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  throw err;
}

/** 래피드 결제번호 비교 키. 공백·하이픈 차이는 같은 번호로 본다. */
export function paymentNumberKey(value) {
  const key = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "");
  if (!/^[A-Z0-9_]{4,40}$/.test(key)) return "";
  return key;
}

function parsePaymentAmount(value) {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : NaN;
  const digits = String(value ?? "").replace(/[^\d]/g, "");
  if (!digits) return NaN;
  return Number(digits);
}

function normalizeProductName(value) {
  return normalizeLatpeedOption(value);
}

function acceptedPaymentProducts(order) {
  return acceptedLatpeedOptions(order?.productId, order?.latpeedOption);
}

/**
 * 결제 확인에 필요한 네 가지. 필드가 하나도 없으면 null.
 * 일부만 있으면 거절해서 메모 한 줄로 결제 완료 처리되지 않게 한다.
 */
export function parsePaymentRecord(body) {
  if (!body || typeof body !== "object") return null;
  const touched = ["paymentNumber", "paymentAmount", "paymentProduct", "payerName"].some((key) => key in body);
  if (!touched) return null;
  const paymentNumber = paymentNumberKey(body.paymentNumber);
  if (!paymentNumber) {
    throwStatus("래피드 결제번호는 영문 또는 숫자 4자 이상으로 입력해 주세요.", 400, "PAYMENT_NUMBER");
  }
  const paymentAmount = parsePaymentAmount(body.paymentAmount);
  if (!Number.isFinite(paymentAmount)) {
    throwStatus("래피드 결제 금액을 입력해 주세요.", 400, "PAYMENT_AMOUNT");
  }
  const paymentProduct = normalizeProductName(body.paymentProduct);
  if (!paymentProduct) {
    throwStatus("래피드에서 선택한 상품명을 입력해 주세요.", 400, "PAYMENT_PRODUCT");
  }
  const payerName = String(body.payerName || "").trim().slice(0, 40);
  if (payerName.length < 2) {
    throwStatus("결제자 정보를 2자 이상 입력해 주세요.", 400, "PAYER_NAME");
  }
  return { paymentNumber, paymentAmount, paymentProduct, payerName };
}

export function assertPaymentRecord(store, order, record) {
  if (Number(record.paymentAmount) !== Number(order.amount)) {
    throwStatus(
      `결제 금액 ${Number(record.paymentAmount).toLocaleString("ko-KR")}원이 신청 금액 ${Number(order.amount).toLocaleString("ko-KR")}원과 다릅니다. 결제 확인으로 처리하지 않았습니다.`,
      409,
      "PAYMENT_AMOUNT_MISMATCH",
    );
  }
  const accepted = acceptedPaymentProducts(order);
  if (!accepted.includes(record.paymentProduct)) {
    throwStatus(
      `래피드 선택 상품이 이 주문 옵션(${accepted.join(" 또는 ") || "없음"})과 다릅니다. 결제 확인으로 처리하지 않았습니다.`,
      409,
      "PAYMENT_PRODUCT_MISMATCH",
    );
  }
  const owner = (store?.orders || []).find(
    (item) => item.id !== order.id && paymentNumberKey(item.paymentNumber) === record.paymentNumber,
  );
  if (owner) {
    throwStatus(
      `이 결제번호는 이미 주문 ${owner.orderNumber}에 연결되어 있습니다. 같은 결제번호를 다른 주문에 사용할 수 없습니다.`,
      409,
      "DUPLICATE_PAYMENT_NUMBER",
    );
  }
}

function applyPaymentRecord(order, record) {
  order.paymentNumber = record.paymentNumber;
  order.paymentAmount = record.paymentAmount;
  order.paymentProduct = record.paymentProduct;
  order.payerName = record.payerName;
  order.paymentMatchNote = record.paymentNumber;
}

const REQUEST_PURGE_NOTE =
  "고객의 삭제 요청이 있으면 90일이 지나기 전에도 이메일·출생정보·고민을 지울 수 있습니다. 주문번호·상품·금액·결제번호·결제 금액·선택 상품·결제자는 법정 보존 기록으로 남습니다.";

function retentionHold(reason, message, extra = {}) {
  return {
    eligible: false,
    requestEligible: true,
    reason,
    message: `${message} ${REQUEST_PURGE_NOTE}`,
    ...extra,
  };
}

export function personalRetention(order, now = Date.now()) {
  if (!order) return { eligible: false, requestEligible: false, reason: "missing", message: "주문을 찾을 수 없습니다." };
  if (order.personalDataPurgedAt) {
    return {
      eligible: false,
      requestEligible: false,
      reason: "already_purged",
      message: "이미 개인정보를 삭제한 주문입니다.",
    };
  }
  if (!order.emailSentAt) {
    return retentionHold("not_sent", "기본 삭제는 맞춤 PDF 이메일을 보낸 뒤 90일이 지나야 합니다.");
  }
  if (order.inquiryOpen) {
    return retentionHold("inquiry_open", "기본 삭제는 문의 처리가 끝난 뒤에 진행합니다.");
  }
  const sent = Date.parse(order.emailSentAt);
  const closed = order.inquiryClosedAt ? Date.parse(order.inquiryClosedAt) : 0;
  const start = Math.max(Number.isFinite(sent) ? sent : 0, Number.isFinite(closed) ? closed : 0);
  const due = start + PERSONAL_RETENTION_MS;
  if (!start || now < due) {
    return retentionHold("within_90_days", "기본 삭제는 PDF 전달과 문의 처리가 끝난 뒤 90일이 지나야 합니다.", {
      dueAt: start ? new Date(due).toISOString() : null,
    });
  }
  return {
    eligible: true,
    requestEligible: true,
    dueAt: new Date(due).toISOString(),
    message: REQUEST_PURGE_NOTE,
  };
}

export function applyPersonalPurge(order, now = Date.now(), options = {}) {
  const request = options.request === true;
  if (order?.personalDataPurgedAt) {
    throwStatus("이미 개인정보를 삭제한 주문입니다.", 409, "RETENTION_HOLD");
  }
  if (!request) {
    const decision = personalRetention(order, now);
    if (!decision.eligible) {
      throwStatus(decision.message, 409, "RETENTION_HOLD");
    }
  }
  return {
    ...order,
    contactEmail: "",
    reportProfile: null,
    note: "",
    personalDataPurgedAt: new Date(now).toISOString(),
    deletionRequestedAt: request ? new Date(now).toISOString() : order.deletionRequestedAt || null,
    updatedAt: new Date(now).toISOString(),
  };
}

function latpeedFields(order) {
  const priced = productPriceLabel(order?.productId);
  return {
    latpeedOption: order?.latpeedOption || priced?.latpeedOption || "",
    latpeedUrl: LATPEED_CHECKOUT_URL,
    paymentNotice: PAYMENT_NOTICE,
  };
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
    reviewEligible: isPaymentConfirmed(order) && Boolean(order.emailSentAt),
    ...latpeedFields(order),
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
    contactEmail: order.contactEmail || "",
    paymentConfirmed: isPaymentConfirmed(order),
    paymentConfirmedAt: order.paymentConfirmedAt || null,
    paymentMatchNote: order.paymentMatchNote || "",
    paymentNumber: order.paymentNumber || "",
    paymentAmount: order.paymentAmount ?? null,
    paymentProduct: order.paymentProduct || "",
    payerName: order.payerName || "",
    expectedPaymentAmount: Number(order.amount) || 0,
    expectedPaymentProduct: acceptedPaymentProducts(order)[0] || "",
    acceptedPaymentProducts: acceptedPaymentProducts(order),
    paymentAmountMatches:
      order.paymentAmount == null ? null : Number(order.paymentAmount) === Number(order.amount),
    paymentProductMatches: order.paymentProduct
      ? acceptedPaymentProducts(order).includes(normalizeProductName(order.paymentProduct))
      : null,
    pdfPrepared: Boolean(order.pdfPreparedAt) || order.status === "pdf_ready" || order.status === "delivered",
    pdfPreparedAt: order.pdfPreparedAt || null,
    emailSent: Boolean(order.emailSentAt),
    emailSentAt: order.emailSentAt || null,
    inquiryOpen: Boolean(order.inquiryOpen),
    personalDataPurgedAt: order.personalDataPurgedAt || null,
    deletionRequestedAt: order.deletionRequestedAt || null,
    personalRetention: personalRetention(order),
    ...latpeedFields(order),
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

async function findOwnedOrder({ orderNumber, identity }) {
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
  return order;
}

export async function lookupOrder({ orderNumber, identity }) {
  return publicOrderView(await findOwnedOrder({ orderNumber, identity }));
}

/** 후기 작성 자격 확인. 이메일·출생정보·고민은 반환하지 않는다. */
export async function getOrderForReview({ orderNumber, identity }) {
  const order = await findOwnedOrder({ orderNumber, identity });
  return {
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    productId: order.productId,
    productLabel: order.productLabel,
    paymentConfirmed: isPaymentConfirmed(order),
    emailSent: Boolean(order.emailSentAt),
  };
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
    const amountValue = Number.isFinite(amount) ? amount : 0;
    const paymentRecord = parsePaymentRecord(body);
    const draft = {
      id: "",
      amount: amountValue,
      productId,
      latpeedOption: priced?.latpeedOption || "",
    };
    if (PAID_STATUSES.has(status)) {
      if (!paymentRecord) {
        throwStatus(
          "래피드 결제번호, 결제 금액, 선택 상품, 결제자 정보를 모두 입력해야 결제 확인 상태로 등록할 수 있습니다.",
          409,
          "PAYMENT_RECORD_REQUIRED",
        );
      }
      assertPaymentRecord(store, draft, paymentRecord);
    }

    const order = {
      id: randomUUID(),
      orderNumber,
      customerName,
      identityHash: hashIdentity(orderNumber, identity),
      dedupeHash: hashDedupe(identity, productId),
      productId,
      productLabel,
      amount: amountValue,
      status,
      appliedAt: body.appliedAt ? new Date(body.appliedAt).toISOString() : now,
      updatedAt: now,
      note: String(body.note || "").trim().slice(0, 500),
      channel: String(body.channel || "manual").trim().slice(0, 40),
      source: String(body.source || "admin").trim().slice(0, 20),
      latpeedOption: priced?.latpeedOption || "",
      paymentNumber: "",
      paymentAmount: null,
      paymentProduct: "",
      payerName: "",
      paymentMatchNote: "",
      paymentConfirmedAt: null,
    };
    if (PAID_STATUSES.has(status) && paymentRecord) {
      applyPaymentRecord(order, paymentRecord);
      order.paymentConfirmedAt = now;
    }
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
  const priced = productPriceLabel(productId);
  if (!priced) {
    const err = new Error("상품을 선택해 주세요.");
    err.status = 400;
    throw err;
  }
  const email = String(body.email || body.contactEmail || "").trim().toLowerCase();
  const emailConfirm = String(body.emailConfirm || "").trim().toLowerCase();
  if (!isEmailAddress(email) || email !== emailConfirm) {
    const err = new Error("이메일과 이메일 확인이 같은 주소인지 확인해 주세요.");
    err.status = 400;
    throw err;
  }
  if (body.consentStoreProfile !== true && body.consentStoreProfile !== "1") {
    const err = new Error("보고서 제작을 위한 출생정보 저장에 동의해 주세요.");
    err.status = 400;
    throw err;
  }
  const reportProfile = sanitizeReportProfile(body);
  if (!reportProfile?.person) {
    const err = new Error("성명, 생년월일, 성별을 입력해 주세요.");
    err.status = 400;
    throw err;
  }
  if (productId === "dual" && !reportProfile.partner) {
    const err = new Error("2인 상품은 두 사람의 성명, 생년월일, 성별이 모두 필요합니다.");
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
    const productLabel = `${priced.label}(${priced.amount.toLocaleString("ko-KR")}원)`;
    const now = new Date().toISOString();
    const topics = Array.isArray(body.selected)
      ? body.selected.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [];

    const order = {
      id: randomUUID(),
      orderNumber,
      customerName,
      identityHash: hashIdentity(orderNumber, identity),
      dedupeHash: dedupe,
      productId,
      productLabel,
      amount: priced.amount,
      status: "received",
      appliedAt: now,
      updatedAt: now,
      note: topics.length ? `선택주제: ${topics.join(",")}` : String(body.note || "").trim().slice(0, 500),
      channel: "site",
      source: "customer",
      contactEmail: email,
      latpeedOption: priced.latpeedOption,
      latpeedUrl: LATPEED_CHECKOUT_URL,
      paymentConfirmedAt: null,
      paymentNumber: "",
      paymentAmount: null,
      paymentProduct: "",
      payerName: "",
      paymentMatchNote: "",
      pdfPreparedAt: null,
      emailSentAt: null,
      inquiryOpen: false,
      reportProfile,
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
    if (body.purgePersonal === true) {
      const next = applyPersonalPurge(current, Date.now(), { request: body.deletionRequest === true });
      store.orders[idx] = next;
      return adminOrderView(next);
    }
    const next = { ...current };
    const now = new Date().toISOString();

    if (body.inquiryOpen === true) next.inquiryOpen = true;
    if (body.inquiryOpen === false) {
      if (next.inquiryOpen) next.inquiryClosedAt = now;
      next.inquiryOpen = false;
    }
    if (body.status != null) {
      if (!isValidOrderStatus(body.status)) {
        throwStatus("허용되지 않은 진행 상태입니다.", 400);
      }
      next.status = body.status;
    }
    if (body.customerName != null) {
      const name = String(body.customerName).trim().slice(0, 40);
      if (!name) {
        throwStatus("신청자 이름을 입력해 주세요.", 400);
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
      if (priced?.latpeedOption && !isPaymentConfirmed(current)) next.latpeedOption = priced.latpeedOption;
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
        throwStatus("본인 확인 정보는 4자 이상이어야 합니다.", 400);
      }
      next.identityHash = hashIdentity(next.orderNumber, identity);
    }

    const paymentRecord = parsePaymentRecord(body);
    const becomingPaid = PAID_STATUSES.has(next.status) && !isPaymentConfirmed(current);
    if (becomingPaid) {
      if (!paymentRecord) {
        throwStatus(
          "래피드 결제번호, 결제 금액, 선택 상품, 결제자 정보를 모두 대조해야 결제 확인으로 바꿀 수 있습니다. 신청만으로 결제 완료 처리되지 않습니다.",
          409,
          "PAYMENT_RECORD_REQUIRED",
        );
      }
      assertPaymentRecord(store, next, paymentRecord);
      applyPaymentRecord(next, paymentRecord);
      next.paymentConfirmedAt = next.paymentConfirmedAt || now;
    } else if (paymentRecord && isPaymentConfirmed(current)) {
      assertPaymentRecord(store, next, paymentRecord);
      applyPaymentRecord(next, paymentRecord);
    } else if (paymentRecord) {
      throwStatus("결제 확인으로 바꾸기 전에는 결제번호를 주문에 연결하지 않습니다.", 409, "PAYMENT_RECORD_BEFORE_CONFIRM");
    }

    if (body.pdfPrepared === true) {
      if (!isPaymentConfirmed(next)) {
        throwStatus("결제 확인 전에는 PDF 제작 완료로 표시할 수 없습니다.", 409, "PDF_BEFORE_PAYMENT");
      }
      next.pdfPreparedAt = next.pdfPreparedAt || now;
      if (next.status === "payment_confirmed" || next.status === "analyzing") next.status = "pdf_ready";
    }
    if (body.emailSent === true) {
      if (!next.pdfPreparedAt && next.status !== "pdf_ready" && next.status !== "delivered") {
        throwStatus("PDF 제작 완료 표시 후에 이메일 발송을 기록할 수 있습니다.", 409, "EMAIL_BEFORE_PDF");
      }
      next.emailSentAt = next.emailSentAt || now;
      next.status = "delivered";
    }
    next.updatedAt = new Date().toISOString();
    store.orders[idx] = next;
    return adminOrderView(next);
  });

  return { order: result, persist: sanitizePersistMeta(persist) };
}

export async function deleteOrder(id) {
  const { persist } = await mutateOrders((store) => {
    const current = store.orders.find((item) => item.id === id);
    if (!current) {
      const err = new Error("주문을 찾을 수 없습니다.");
      err.status = 404;
      throw err;
    }
    if (isPaymentConfirmed(current)) {
      const err = new Error(
        "결제 확인된 주문은 통째로 지우지 않습니다. 이메일·출생정보·고민은 삭제 요청 시 바로, 또는 PDF 전달과 문의 종료 90일 후에 지울 수 있습니다. 주문번호·상품·금액·결제 기록은 법정 보존 대상으로 남깁니다.",
      );
      err.status = 409;
      throw err;
    }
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
