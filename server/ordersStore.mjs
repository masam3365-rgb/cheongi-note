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
  defaultPaymentMethod,
  isChannelPaymentType,
  isComplimentaryOrderType,
  isValidOrderStatus,
  isValidOrderType,
  isValidPaymentMethod,
  LATPEED_CHECKOUT_URL,
  normalizeLatpeedOption,
  ORDER_TYPES,
  orderTypeLabel,
  orderTypeMeta,
  PAYMENT_NOTICE,
  paymentMethodLabel,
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

/** 저장된 유형이 없으면 기존 주문은 홈페이지(래피드)로 본다. 조회만으로 기록을 바꾸지 않는다. */
export function resolveOrderType(order) {
  const stored = String(order?.orderType || "").trim();
  if (isValidOrderType(stored)) return stored;
  return "homepage";
}

export function isComplimentaryOrder(order) {
  return isComplimentaryOrderType(resolveOrderType(order));
}

export function isPaymentConfirmed(order) {
  if (isComplimentaryOrder(order)) return false;
  return Boolean(order?.paymentConfirmedAt) || PAID_STATUSES.has(order?.status);
}

export function isFulfillmentApproved(order) {
  return Boolean(order?.fulfillmentApprovedAt);
}

/** 유료 PDF·주문 연결 풀이: 결제 확인, 또는 무료 체험·관리자 테스트 승인. */
export function canGeneratePaidReport(order) {
  if (!order) return false;
  if (isComplimentaryOrder(order)) return isFulfillmentApproved(order);
  return isPaymentConfirmed(order);
}

export function countsTowardSales(order) {
  if (!order || order.status === "cancelled_refund") return false;
  if (isComplimentaryOrder(order)) return false;
  if (order.countsTowardSales === false) return false;
  return isPaymentConfirmed(order);
}

export function salesAmountOf(order) {
  return countsTowardSales(order) ? Number(order.amount) || 0 : 0;
}

export { ORDER_TYPES };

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

/** 당근·크몽·기타 채널 확인번호. 래피드 번호 형식을 강제하지 않는다. */
export function channelPaymentKey(value) {
  const key = String(value || "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
  if (key.length < 4 || key.length > 40) return "";
  if (!/^[\p{L}\p{N}_-]+$/u.test(key)) return "";
  return key;
}

export function resolvePaymentMethod(order) {
  const stored = String(order?.paymentMethod || "").trim();
  if (isValidPaymentMethod(stored)) return stored;
  return defaultPaymentMethod(resolveOrderType(order));
}

function usesLoosePaymentKey(orderType, paymentMethod) {
  return paymentMethod === "bank_transfer" || paymentMethod === "channel" || isChannelPaymentType(orderType);
}

function storedPaymentKey(order) {
  const type = resolveOrderType(order);
  const method = resolvePaymentMethod(order);
  if (usesLoosePaymentKey(type, method)) return channelPaymentKey(order?.paymentNumber);
  return paymentNumberKey(order?.paymentNumber);
}

function recordPaymentKey(orderType, value, paymentMethod = "") {
  if (usesLoosePaymentKey(orderType, paymentMethod)) return channelPaymentKey(value);
  return paymentNumberKey(value);
}

function appendAudit(order, action, detail = "") {
  const log = Array.isArray(order.auditLog) ? order.auditLog.slice() : [];
  log.push({
    at: new Date().toISOString(),
    action: String(action || "update").slice(0, 40),
    detail: String(detail || "").slice(0, 200),
  });
  order.auditLog = log.slice(-40);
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
  const type = resolveOrderType(order);
  const method = resolvePaymentMethod(order);
  if (isChannelPaymentType(type) || isComplimentaryOrder(order) || method === "bank_transfer") {
    const priced = productPriceLabel(order?.productId);
    const names = [
      order?.productLabel,
      priced?.label,
      priced ? `${priced.label}(${priced.amount.toLocaleString("ko-KR")}원)` : "",
      priced?.latpeedOption,
      order?.latpeedOption,
      ...acceptedLatpeedOptions(order?.productId, order?.latpeedOption),
    ];
    return [...new Set(names.map((name) => normalizeProductName(name)).filter(Boolean))];
  }
  return acceptedLatpeedOptions(order?.productId, order?.latpeedOption);
}

function paymentFieldCopy(orderType, paymentMethod = "") {
  if (paymentMethod === "bank_transfer") {
    return {
      number: "입금 확인번호는 4자 이상으로 입력해 주세요.",
      amount: "입금 금액을 입력해 주세요.",
      product: "입금과 대조한 상품명을 입력해 주세요.",
      payer: "입금자 정보를 2자 이상 입력해 주세요.",
      required: "입금 확인번호, 입금 금액, 상품, 입금자 정보를 모두 입력해야 결제 확인으로 처리할 수 있습니다.",
    };
  }
  if (isChannelPaymentType(orderType) || paymentMethod === "channel") {
    const label = orderTypeLabel(orderType);
    return {
      number: `${label} 확인번호는 4자 이상으로 입력해 주세요.`,
      amount: `${label} 결제 금액을 입력해 주세요.`,
      product: `${label}에서 확인한 상품명을 입력해 주세요.`,
      payer: "결제자 정보를 2자 이상 입력해 주세요.",
      required: `${label} 확인번호, 결제 금액, 상품, 결제자 정보를 모두 입력해야 결제 확인으로 처리할 수 있습니다.`,
    };
  }
  return {
    number: "래피드 결제번호는 영문 또는 숫자 4자 이상으로 입력해 주세요.",
    amount: "래피드 결제 금액을 입력해 주세요.",
    product: "래피드에서 선택한 상품명을 입력해 주세요.",
    payer: "결제자 정보를 2자 이상 입력해 주세요.",
    required:
      "래피드 결제번호, 결제 금액, 선택 상품, 결제자 정보를 모두 입력해야 결제 확인 상태로 등록할 수 있습니다.",
  };
}

/**
 * 결제 확인에 필요한 네 가지. 필드가 하나도 없으면 null.
 * 일부만 있으면 거절해서 메모 한 줄로 결제 완료 처리되지 않게 한다.
 * 홈페이지는 래피드 번호, 당근·크몽·기타는 해당 채널 확인번호를 받는다.
 */
export function parsePaymentRecord(body, orderType = "homepage", paymentMethod = "") {
  if (!body || typeof body !== "object") return null;
  if (isComplimentaryOrderType(orderType) || paymentMethod === "none") return null;
  const touched = ["paymentNumber", "paymentAmount", "paymentProduct", "payerName"].some((key) => key in body);
  if (!touched) return null;
  const copy = paymentFieldCopy(orderType, paymentMethod);
  const paymentNumber = recordPaymentKey(orderType, body.paymentNumber, paymentMethod);
  if (!paymentNumber) {
    throwStatus(copy.number, 400, "PAYMENT_NUMBER");
  }
  const paymentAmount = parsePaymentAmount(body.paymentAmount);
  if (!Number.isFinite(paymentAmount)) {
    throwStatus(copy.amount, 400, "PAYMENT_AMOUNT");
  }
  const paymentProduct = normalizeProductName(body.paymentProduct);
  if (!paymentProduct) {
    throwStatus(copy.product, 400, "PAYMENT_PRODUCT");
  }
  const payerName = String(body.payerName || "").trim().slice(0, 40);
  if (payerName.length < 2) {
    throwStatus(copy.payer, 400, "PAYER_NAME");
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
    const type = resolveOrderType(order);
    const method = resolvePaymentMethod(order);
    const kind =
      method === "bank_transfer"
        ? "입금 대조 상품"
        : isChannelPaymentType(type)
          ? `${orderTypeLabel(type)} 상품`
          : "래피드 선택 상품";
    throwStatus(
      `${kind}이 이 주문 옵션(${accepted.join(" 또는 ") || "없음"})과 다릅니다. 결제 확인으로 처리하지 않았습니다.`,
      409,
      "PAYMENT_PRODUCT_MISMATCH",
    );
  }
  const recordKey = record.paymentNumber;
  const owner = (store?.orders || []).find((item) => {
    if (item.id === order.id) return false;
    const stored = storedPaymentKey(item) || paymentNumberKey(item.paymentNumber) || channelPaymentKey(item.paymentNumber);
    return Boolean(stored) && stored === recordKey;
  });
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
    cashReceiptIdentity: "",
    personalDataPurgedAt: new Date(now).toISOString(),
    deletionRequestedAt: request ? new Date(now).toISOString() : order.deletionRequestedAt || null,
    followUpQuestion: order.followUpQuestion
      ? { ...order.followUpQuestion, body: "" }
      : order.followUpQuestion,
    updatedAt: new Date(now).toISOString(),
  };
}

const FOLLOW_UP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const FOLLOW_UP_MAX_CHARS = 500;

function readFollowUpQuestion(order) {
  const raw = order?.followUpQuestion;
  if (!raw || typeof raw !== "object") return null;
  const submittedAt = String(raw.submittedAt || "").trim();
  if (!submittedAt) return null;
  const answered = raw.status === "answered" || Boolean(raw.answeredAt);
  return {
    body: String(raw.body || "").trim().slice(0, FOLLOW_UP_MAX_CHARS),
    submittedAt,
    status: answered ? "answered" : "received",
    statusLabel: answered ? "답변 완료" : "질문 접수",
    answeredAt: answered ? raw.answeredAt || null : null,
  };
}

export function followUpEligibility(order, now = Date.now()) {
  if (!order) return { eligible: false, reason: "missing" };
  if (order.status === "cancelled_refund") return { eligible: false, reason: "cancelled" };
  if (readFollowUpQuestion(order)) return { eligible: false, reason: "already_submitted" };
  if (!isPaymentConfirmed(order) || !order.emailSentAt) return { eligible: false, reason: "not_ready" };
  const sent = Date.parse(order.emailSentAt);
  if (!Number.isFinite(sent)) return { eligible: false, reason: "not_ready" };
  const ends = sent + FOLLOW_UP_WINDOW_MS;
  if (now > ends) return { eligible: false, reason: "expired", windowEndsAt: new Date(ends).toISOString() };
  return { eligible: true, reason: "ok", windowEndsAt: new Date(ends).toISOString() };
}

function publicFollowUpView(order) {
  const question = readFollowUpQuestion(order);
  const eligibility = followUpEligibility(order);
  return {
    followUpEligible: eligibility.eligible,
    followUpWindowEndsAt: eligibility.windowEndsAt || null,
    followUpQuestion: question
      ? {
          body: question.body,
          submittedAt: question.submittedAt,
          status: question.status,
          statusLabel: question.statusLabel,
          answeredAt: question.answeredAt,
        }
      : null,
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

function publicCashReceiptStatus(order) {
  const status = String(order?.cashReceiptStatus || "none").trim();
  if (status === "requested" || status === "issued") return status;
  return "none";
}

function publicOrderView(order, bankTransfer = null) {
  const method = resolvePaymentMethod(order);
  const view = {
    orderNumber: order.orderNumber,
    appliedAt: order.appliedAt,
    productId: order.productId,
    productLabel: order.productLabel,
    amount: order.amount,
    status: order.status,
    statusLabel:
      method === "bank_transfer" && order.status === "awaiting_payment"
        ? "입금 대기"
        : statusLabel(order.status),
    paymentMethod: method,
    paymentMethodLabel: paymentMethodLabel(method),
    customerDisplayName: maskName(order.customerName),
    reviewEligible: isPaymentConfirmed(order) && Boolean(order.emailSentAt),
    cashReceiptStatus: publicCashReceiptStatus(order),
    ...publicFollowUpView(order),
  };
  if (method === "latpeed") {
    Object.assign(view, latpeedFields(order));
  }
  if (method === "bank_transfer") {
    view.depositorName = order.payerName || "";
    view.bankTransfer =
      bankTransfer && bankTransfer.available
        ? {
            bankName: bankTransfer.bankName,
            accountNumber: bankTransfer.accountNumber,
            accountHolder: bankTransfer.accountHolder,
          }
        : null;
  }
  return view;
}

function sanitizeCashReceiptIdentity(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) return "";
  return digits;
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

function sameText(left, right) {
  return String(left || "").trim() === String(right || "").trim();
}

function samePersonApply(left, right) {
  if (!left && !right) return true;
  if (!left || !right) return false;
  return (
    sameText(left.surname, right.surname) &&
    sameText(left.given, right.given) &&
    sameText(left.surnameHanja, right.surnameHanja) &&
    sameText(left.givenHanja, right.givenHanja) &&
    Number(left.year) === Number(right.year) &&
    Number(left.month) === Number(right.month) &&
    Number(left.day) === Number(right.day) &&
    Boolean(left.unknownTime) === Boolean(right.unknownTime) &&
    sameText(left.hour, right.hour) &&
    sameText(left.minute, right.minute) &&
    Boolean(left.yaja) === Boolean(right.yaja) &&
    sameText(left.gender, right.gender) &&
    sameText(left.calendar || "solar", right.calendar || "solar") &&
    Boolean(left.leap) === Boolean(right.leap) &&
    sameText(left.status, right.status) &&
    sameText(left.role, right.role) &&
    sameText(left.birthPlaceId, right.birthPlaceId)
  );
}

function sameSelected(left, right) {
  const a = Array.isArray(left) ? left.map((item) => String(item).trim()).filter(Boolean).sort() : [];
  const b = Array.isArray(right) ? right.map((item) => String(item).trim()).filter(Boolean).sort() : [];
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

/** 미결제 주문 재사용은 같은 고객·같은 신청정보일 때만 허용한다. */
function sameCustomerApplication(order, { customerName, email, reportProfile }) {
  if (!order?.reportProfile?.person || !reportProfile?.person) return false;
  if (!sameText(order.customerName, customerName)) return false;
  if (String(order.contactEmail || "").trim().toLowerCase() !== String(email || "").trim().toLowerCase()) return false;
  if (!samePersonApply(order.reportProfile.person, reportProfile.person)) return false;
  if (!samePersonApply(order.reportProfile.partner, reportProfile.partner)) return false;
  if (!sameSelected(order.reportProfile.selected, reportProfile.selected)) return false;
  return sameText(order.reportProfile.concern, reportProfile.concern);
}

function profileTouched(body) {
  if (!body || typeof body !== "object") return false;
  if (body.reportProfile && typeof body.reportProfile === "object") return true;
  return ["person", "partner", "surname", "given", "year", "month", "day", "gender", "concern", "selected"].some(
    (key) => key in body,
  );
}

/** 관리자가 직접 입력·수정한 보고서용 출생정보. 고객 동의 체크와 분리한다. */
function sanitizeAdminReportProfile(body) {
  if (!body || typeof body !== "object") return null;
  const raw = body.reportProfile && typeof body.reportProfile === "object" ? body.reportProfile : body;
  const person = sanitizePersonProfile(raw.person || raw.profile || raw.reportPerson || raw);
  if (!person) return null;
  const partner = sanitizePersonProfile(raw.partner || raw.reportPartner || body.partner);
  const selected = Array.isArray(raw.selected)
    ? raw.selected.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
    : Array.isArray(body.selected)
      ? body.selected.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [];
  return {
    consentAt: new Date().toISOString(),
    enteredBy: "admin",
    person,
    partner: partner || null,
    concern: String(raw.concern || body.concern || "").trim().slice(0, 500),
    selected,
  };
}

function applyAdminContactAndProfile(order, body) {
  if (order.personalDataPurgedAt && (body.contactEmail != null || body.email != null || profileTouched(body))) {
    throwStatus("개인정보를 삭제한 주문에는 이메일·출생정보를 다시 넣을 수 없습니다.", 409, "RETENTION_HOLD");
  }
  if (body.contactEmail != null || body.email != null) {
    const email = String(body.contactEmail || body.email || "")
      .trim()
      .toLowerCase();
    if (email && !isEmailAddress(email)) {
      throwStatus("이메일 주소를 확인해 주세요.", 400, "EMAIL");
    }
    order.contactEmail = email;
  }
  if (profileTouched(body)) {
    const profile = sanitizeAdminReportProfile(body);
    if (!profile?.person) {
      throwStatus("성명, 생년월일, 성별을 입력해 주세요.", 400, "REPORT_PROFILE");
    }
    if (order.productId === "dual" && !profile.partner) {
      throwStatus("2인 상품은 두 사람의 성명, 생년월일, 성별이 모두 필요합니다.", 400, "REPORT_PARTNER");
    }
    order.reportProfile = profile;
  }
}

function applyOrderTypeFields(order, orderType, { resetAmount = false } = {}) {
  const type = isValidOrderType(orderType) ? orderType : "homepage";
  const meta = orderTypeMeta(type);
  const priced = productPriceLabel(order.productId);
  order.orderType = type;
  order.channel = meta.channel;
  if (type === "free_trial") {
    order.amount = 0;
    order.countsTowardSales = false;
  } else if (type === "admin_test") {
    if (priced) order.amount = priced.amount;
    order.countsTowardSales = false;
  } else {
    order.countsTowardSales = true;
    if (resetAmount && priced) order.amount = priced.amount;
  }
}

function complimentaryApprovalRequested(body) {
  return body?.fulfillmentApproved === true || body?.fulfillmentApproved === "1";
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
    orderType: resolveOrderType(order),
    orderTypeLabel: orderTypeLabel(resolveOrderType(order)),
    orderTypeStored: Boolean(order.orderType),
    paymentKind:
      resolvePaymentMethod(order) === "bank_transfer"
        ? "bank_transfer"
        : orderTypeMeta(resolveOrderType(order)).paymentKind,
    paymentMethod: resolvePaymentMethod(order),
    paymentMethodLabel: paymentMethodLabel(resolvePaymentMethod(order)),
    cashReceiptStatus: order.cashReceiptStatus || "none",
    cashReceiptNote: order.cashReceiptNote || "",
    cashReceiptIdentity: order.cashReceiptIdentity || "",
    auditLog: Array.isArray(order.auditLog) ? order.auditLog : [],
    contactEmail: order.contactEmail || "",
    paymentConfirmed: isPaymentConfirmed(order),
    fulfillmentApproved: isFulfillmentApproved(order),
    fulfillmentApprovedAt: order.fulfillmentApprovedAt || null,
    canGeneratePaidReport: canGeneratePaidReport(order),
    countsTowardSales: countsTowardSales(order),
    salesAmount: salesAmountOf(order),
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
    expectedPaymentProducts: acceptedPaymentProducts(order),
    pdfPrepared: Boolean(order.pdfPreparedAt) || order.status === "pdf_ready" || order.status === "delivered",
    pdfPreparedAt: order.pdfPreparedAt || null,
    emailSent: Boolean(order.emailSentAt),
    emailSentAt: order.emailSentAt || null,
    emailRetryNeeded: Boolean(order.emailRetryNeeded),
    inquiryOpen: Boolean(order.inquiryOpen),
    followUpQuestion: readFollowUpQuestion(order),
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

export async function salesSummaryAdmin() {
  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  const counted = data.orders.filter((order) => countsTowardSales(order));
  const excluded = data.orders.filter((order) => !countsTowardSales(order));
  return {
    salesCount: counted.length,
    salesAmount: counted.reduce((sum, order) => sum + (Number(order.amount) || 0), 0),
    excludedCount: excluded.length,
    excludedFreeTrial: data.orders.filter((order) => resolveOrderType(order) === "free_trial").length,
    excludedAdminTest: data.orders.filter((order) => resolveOrderType(order) === "admin_test").length,
  };
}

export async function getAdminOrder(id) {
  const { data } = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  const order = data.orders.find((item) => item.id === id);
  if (!order) {
    throwStatus("주문을 찾을 수 없습니다.", 404);
  }
  return adminOrderView(order);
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
  const order = await findOwnedOrder({ orderNumber, identity });
  let bankTransfer = null;
  if (resolvePaymentMethod(order) === "bank_transfer") {
    const { getPublicBankTransfer } = await import("./settingsStore.mjs");
    bankTransfer = await getPublicBankTransfer();
  }
  return publicOrderView(order, bankTransfer);
}

export async function submitFollowUpQuestion(body) {
  const question = String(body?.question || body?.body || "").trim();
  if (!question) {
    throwStatus("질문 내용을 입력해 주세요.", 400);
  }
  if (question.length > FOLLOW_UP_MAX_CHARS) {
    throwStatus("질문은 최대 500자까지 입력할 수 있습니다.", 400);
  }

  const owned = await findOwnedOrder({
    orderNumber: body.orderNumber,
    identity: body.identity || body.identitySecret || body.confirm,
  });
  const eligibility = followUpEligibility(owned);
  if (eligibility.reason === "already_submitted") {
    throwStatus("이 주문에는 이미 추가 질문이 접수되어 있습니다.", 409, "FOLLOW_UP_ALREADY_SUBMITTED");
  }
  if (eligibility.reason === "expired") {
    throwStatus("PDF 발송 후 7일이 지나 추가 질문을 접수할 수 없습니다.", 403, "FOLLOW_UP_EXPIRED");
  }
  if (!eligibility.eligible) {
    throwStatus("결제 확인과 PDF 이메일 발송이 끝난 주문만 추가 질문을 남길 수 있습니다.", 403, "FOLLOW_UP_NOT_ELIGIBLE");
  }

  const { result, persist } = await mutateOrders((store) => {
    const idx = store.orders.findIndex(
      (item) => normalizeOrderNumber(item.orderNumber) === normalizeOrderNumber(owned.orderNumber),
    );
    if (idx < 0) throwStatus("일치하는 주문을 찾을 수 없습니다. 주문번호와 본인 확인 정보를 다시 확인해 주세요.", 404);
    const current = store.orders[idx];
    if (!safeEqualHex(current.identityHash, owned.identityHash)) {
      throwStatus("일치하는 주문을 찾을 수 없습니다. 주문번호와 본인 확인 정보를 다시 확인해 주세요.", 404);
    }
    const again = followUpEligibility(current);
    if (again.reason === "already_submitted") {
      throwStatus("이 주문에는 이미 추가 질문이 접수되어 있습니다.", 409, "FOLLOW_UP_ALREADY_SUBMITTED");
    }
    if (again.reason === "expired") {
      throwStatus("PDF 발송 후 7일이 지나 추가 질문을 접수할 수 없습니다.", 403, "FOLLOW_UP_EXPIRED");
    }
    if (!again.eligible) {
      throwStatus("결제 확인과 PDF 이메일 발송이 끝난 주문만 추가 질문을 남길 수 있습니다.", 403, "FOLLOW_UP_NOT_ELIGIBLE");
    }
    const now = new Date().toISOString();
    const next = {
      ...current,
      followUpQuestion: {
        body: question,
        submittedAt: now,
        status: "received",
        answeredAt: null,
      },
      updatedAt: now,
    };
    appendAudit(next, "follow_up_received", "구매 고객 추가 질문 접수");
    store.orders[idx] = next;
    return publicOrderView(next);
  });

  return { order: result, persist: sanitizePersistMeta(persist) };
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
    const orderType = isValidOrderType(body.orderType) ? String(body.orderType).trim() : "homepage";
    const complimentary = isComplimentaryOrderType(orderType);
    const amount = Number(body.amount ?? priced?.amount ?? 0);
    const status = isValidOrderStatus(body.status) ? body.status : "received";
    const now = new Date().toISOString();
    let amountValue = Number.isFinite(amount) ? amount : 0;
    if (orderType === "free_trial") amountValue = 0;
    if (orderType === "admin_test" && priced) amountValue = priced.amount;
    const paymentMethod = isValidPaymentMethod(body.paymentMethod)
      ? String(body.paymentMethod).trim()
      : defaultPaymentMethod(orderType);
    const paymentRecord = parsePaymentRecord(body, orderType, paymentMethod);
    const draft = {
      id: "",
      amount: amountValue,
      productId,
      productLabel,
      latpeedOption: priced?.latpeedOption || "",
      orderType,
      paymentMethod,
    };
    if (complimentary) {
      if (PAID_STATUSES.has(status) && !complimentaryApprovalRequested(body)) {
        throwStatus(
          `${orderTypeLabel(orderType)} 주문은 결제 없이 승인해야 사주풀이와 PDF를 진행할 수 있습니다.`,
          409,
          "FULFILLMENT_APPROVAL_REQUIRED",
        );
      }
    } else if (PAID_STATUSES.has(status)) {
      if (!paymentRecord) {
        throwStatus(paymentFieldCopy(orderType, paymentMethod).required, 409, "PAYMENT_RECORD_REQUIRED");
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
      channel: String(body.channel || orderTypeMeta(orderType).channel).trim().slice(0, 40),
      source: String(body.source || "admin").trim().slice(0, 20),
      orderType,
      paymentMethod,
      cashReceiptStatus: String(body.cashReceiptStatus || "none").trim().slice(0, 20) || "none",
      cashReceiptNote: String(body.cashReceiptNote || "").trim().slice(0, 200),
      cashReceiptIdentity: sanitizeCashReceiptIdentity(body.cashReceiptIdentity),
      countsTowardSales: !complimentary,
      latpeedOption: priced?.latpeedOption || "",
      paymentNumber: "",
      paymentAmount: null,
      paymentProduct: "",
      payerName: "",
      paymentMatchNote: "",
      paymentConfirmedAt: null,
      fulfillmentApprovedAt: null,
      contactEmail: "",
      reportProfile: null,
      auditLog: [],
    };
    applyOrderTypeFields(order, orderType);
    appendAudit(order, "created", `${orderTypeLabel(orderType)} · ${statusLabel(status)}`);
    if (!complimentary && body.amount != null && orderType !== "free_trial") {
      order.amount = amountValue;
    }
    applyAdminContactAndProfile(order, body);
    if (complimentary && complimentaryApprovalRequested(body)) {
      order.fulfillmentApprovedAt = now;
      if (order.status === "received" || order.status === "awaiting_payment") order.status = "analyzing";
    }
    if (!complimentary && PAID_STATUSES.has(status) && paymentRecord) {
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
 * 본인확인 원문은 저장하지 않고 해시만 보관. 당일 동일 고객·동일 신청정보·동일 상품만 기존 주문을 재사용한다.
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

  const paymentMethod = String(body.paymentMethod || "latpeed").trim() || "latpeed";
  if (paymentMethod !== "latpeed" && paymentMethod !== "bank_transfer") {
    throwStatus("결제 방식은 카드결제(래피드) 또는 현금·계좌이체만 선택할 수 있습니다.", 400, "PAYMENT_METHOD");
  }

  let bankTransfer = { available: false };
  if (paymentMethod === "bank_transfer") {
    const { getPublicBankTransfer } = await import("./settingsStore.mjs");
    bankTransfer = await getPublicBankTransfer();
    if (!bankTransfer.available) {
      throwStatus(
        "현금·계좌이체가 현재 열려 있지 않습니다. 카드결제(래피드)로 신청해 주세요.",
        409,
        "BANK_TRANSFER_UNAVAILABLE",
      );
    }
  }

  const depositorName = String(body.depositorName || body.payerName || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40);
  if (paymentMethod === "bank_transfer" && depositorName.length < 2) {
    throwStatus("입금자명을 2자 이상 입력해 주세요.", 400, "DEPOSITOR_NAME");
  }

  const cashReceiptRequested = body.cashReceiptRequested === true || body.cashReceiptRequested === "1";
  let cashReceiptIdentity = "";
  if (cashReceiptRequested) {
    cashReceiptIdentity = sanitizeCashReceiptIdentity(body.cashReceiptIdentity);
    if (!cashReceiptIdentity) {
      throwStatus("현금영수증을 요청하면 휴대폰 번호 또는 사업자등록번호를 입력해 주세요.", 400, "CASH_RECEIPT");
    }
  }

  const dedupe = hashDedupe(identity, productId);
  const { result, persist } = await mutateOrders((store) => {
    const dup = store.orders.find(
      (item) =>
        item.dedupeHash === dedupe &&
        item.status !== "cancelled_refund" &&
        String(item.appliedAt || "").slice(0, 10) === new Date().toISOString().slice(0, 10) &&
        sameCustomerApplication(item, { customerName, email, reportProfile }),
    );
    if (dup) {
      const err = new Error(
        `오늘 이미 같은 상품으로 신청된 주문이 있습니다. 주문번호 ${dup.orderNumber} 로 기존 주문의 결제를 이어갈 수 있습니다.`,
      );
      err.status = 409;
      err.existingOrderNumber = dup.orderNumber;
      err.existingOrder = publicOrderView(
        dup,
        resolvePaymentMethod(dup) === "bank_transfer" ? bankTransfer : null,
      );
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
      status: paymentMethod === "bank_transfer" ? "awaiting_payment" : "received",
      appliedAt: now,
      updatedAt: now,
      note: topics.length ? `선택주제: ${topics.join(",")}` : String(body.note || "").trim().slice(0, 500),
      channel: "site",
      source: "customer",
      orderType: "homepage",
      countsTowardSales: true,
      contactEmail: email,
      paymentMethod,
      cashReceiptStatus: cashReceiptRequested ? "requested" : "none",
      cashReceiptNote: "",
      cashReceiptIdentity,
      latpeedOption: priced.latpeedOption,
      latpeedUrl: LATPEED_CHECKOUT_URL,
      paymentConfirmedAt: null,
      paymentNumber: "",
      paymentAmount: null,
      paymentProduct: "",
      payerName: paymentMethod === "bank_transfer" ? depositorName : "",
      paymentMatchNote: "",
      pdfPreparedAt: null,
      emailSentAt: null,
      inquiryOpen: false,
      reportProfile,
      auditLog: [],
    };
    appendAudit(
      order,
      "created",
      paymentMethod === "bank_transfer" ? "홈페이지 계좌이체 신청" : "홈페이지 신청",
    );
    store.orders.unshift(order);
    return {
      ...publicOrderView(order, paymentMethod === "bank_transfer" ? bankTransfer : null),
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
    if (body.followUpAnswered === true) {
      const existing = readFollowUpQuestion(next);
      if (!existing) {
        throwStatus("접수된 추가 질문이 없습니다.", 409, "FOLLOW_UP_MISSING");
      }
      if (existing.status === "answered") {
        throwStatus("이미 답변 완료로 표시된 질문입니다.", 409, "FOLLOW_UP_ALREADY_ANSWERED");
      }
      next.followUpQuestion = {
        body: existing.body,
        submittedAt: existing.submittedAt,
        status: "answered",
        answeredAt: now,
      };
      appendAudit(next, "follow_up_answered", "추가 질문 답변 완료");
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

    const previousType = resolveOrderType(current);
    if (body.orderType != null) {
      if (!isValidOrderType(body.orderType)) {
        throwStatus("허용되지 않은 주문 유형입니다.", 400, "ORDER_TYPE");
      }
      const nextType = String(body.orderType).trim();
      if (nextType !== previousType || !current.orderType) {
        applyOrderTypeFields(next, nextType, {
          resetAmount: previousType === "free_trial" && nextType !== "free_trial" && body.amount == null,
        });
        if (nextType !== previousType) {
          next.fulfillmentApprovedAt = null;
          if (isComplimentaryOrderType(nextType)) {
            next.paymentConfirmedAt = null;
            if (!complimentaryApprovalRequested(body) && PAID_STATUSES.has(next.status)) {
              next.status = "received";
            }
          } else if (isComplimentaryOrderType(previousType) && PAID_STATUSES.has(next.status)) {
            next.status = "received";
          }
        }
      }
    } else if (resolveOrderType(next) === "free_trial") {
      next.amount = 0;
      next.countsTowardSales = false;
    }

    applyAdminContactAndProfile(next, body);

    if (body.paymentMethod != null) {
      if (!isValidPaymentMethod(body.paymentMethod)) {
        throwStatus("허용되지 않은 결제방법입니다.", 400, "PAYMENT_METHOD");
      }
      next.paymentMethod = String(body.paymentMethod).trim();
    } else if (!next.paymentMethod) {
      next.paymentMethod = defaultPaymentMethod(resolveOrderType(next));
    }
    if (body.cashReceiptStatus != null) {
      next.cashReceiptStatus = String(body.cashReceiptStatus || "none").trim().slice(0, 20) || "none";
      if (next.cashReceiptStatus === "none") next.cashReceiptIdentity = "";
    }
    if (body.cashReceiptIdentity != null) {
      next.cashReceiptIdentity = sanitizeCashReceiptIdentity(body.cashReceiptIdentity);
    }
    if (body.cashReceiptNote != null) {
      next.cashReceiptNote = String(body.cashReceiptNote || "").trim().slice(0, 200);
    }

    const orderType = resolveOrderType(next);
    const complimentary = isComplimentaryOrderType(orderType);
    const paymentMethod = resolvePaymentMethod(next);
    if (complimentary) {
      next.paymentConfirmedAt = null;
      if (complimentaryApprovalRequested(body)) {
        next.fulfillmentApprovedAt = next.fulfillmentApprovedAt || now;
        if (next.status === "received" || next.status === "awaiting_payment" || next.status === "payment_confirmed") {
          next.status = "analyzing";
        }
      }
      if (PAID_STATUSES.has(next.status) && !isFulfillmentApproved(next)) {
        throwStatus(
          `${orderTypeLabel(orderType)} 주문은 승인 후에만 사주풀이·PDF 진행 상태로 바꿀 수 있습니다.`,
          409,
          "FULFILLMENT_APPROVAL_REQUIRED",
        );
      }
    }

    const paymentRecord = complimentary ? null : parsePaymentRecord(body, orderType, paymentMethod);
    const becomingPaid = !complimentary && PAID_STATUSES.has(next.status) && !isPaymentConfirmed(current);
    if (becomingPaid) {
      if (!paymentRecord) {
        throwStatus(
          `${paymentFieldCopy(orderType, paymentMethod).required} 신청만으로 결제 완료 처리되지 않습니다.`,
          409,
          "PAYMENT_RECORD_REQUIRED",
        );
      }
      assertPaymentRecord(store, next, paymentRecord);
      applyPaymentRecord(next, paymentRecord);
      next.paymentConfirmedAt = next.paymentConfirmedAt || now;
      appendAudit(next, "payment_confirmed", paymentMethodLabel(paymentMethod));
    } else if (paymentRecord && isPaymentConfirmed(current) && !complimentary) {
      assertPaymentRecord(store, next, paymentRecord);
      applyPaymentRecord(next, paymentRecord);
      appendAudit(next, "payment_record_updated", paymentMethodLabel(paymentMethod));
    } else if (paymentRecord) {
      throwStatus("결제 확인으로 바꾸기 전에는 결제번호를 주문에 연결하지 않습니다.", 409, "PAYMENT_RECORD_BEFORE_CONFIRM");
    }

    if (body.pdfPrepared === true) {
      if (!canGeneratePaidReport(next)) {
        throwStatus(
          complimentary
            ? "승인 전에는 PDF 생성 완료로 표시할 수 없습니다."
            : "결제 확인 전에는 PDF 생성 완료로 표시할 수 없습니다.",
          409,
          "PDF_BEFORE_PAYMENT",
        );
      }
      next.pdfPreparedAt = next.pdfPreparedAt || now;
      if (
        next.status === "payment_confirmed" ||
        next.status === "analyzing" ||
        next.status === "needs_retry"
      ) {
        next.status = "pdf_ready";
      }
      appendAudit(next, "pdf_prepared", "PDF 생성 완료");
    }
    if (body.pdfRetry === true) {
      if (!canGeneratePaidReport(next)) {
        throwStatus("결제 확인 전에는 PDF를 다시 만들 수 없습니다.", 409, "PDF_BEFORE_PAYMENT");
      }
      next.status = "needs_retry";
      appendAudit(next, "pdf_retry", "기존 주문을 유지하고 PDF를 다시 준비");
    }
    if (body.emailSent === true) {
      if (!next.pdfPreparedAt && next.status !== "pdf_ready" && next.status !== "delivered") {
        throwStatus("PDF 생성 완료 표시 후에 이메일 발송을 기록할 수 있습니다.", 409, "EMAIL_BEFORE_PDF");
      }
      if (next.emailSentAt && !next.emailRetryNeeded && body.emailRetry !== true) {
        throwStatus("이미 이메일 발송이 기록된 주문입니다. 재발송이 필요하면 재처리를 먼저 선택해 주세요.", 409, "EMAIL_ALREADY_SENT");
      }
      next.emailSentAt = now;
      next.emailRetryNeeded = false;
      next.status = "delivered";
      appendAudit(next, "email_sent", "이메일 발송 완료");
    }
    if (body.emailRetry === true) {
      next.emailRetryNeeded = true;
      next.status = "needs_retry";
      appendAudit(next, "email_retry", "기존 주문을 유지하고 이메일 재처리");
    }
    if (body.status != null && body.status !== current.status) {
      appendAudit(next, "status", `${statusLabel(current.status)} → ${statusLabel(next.status)}`);
    }
    if (body.orderType != null && resolveOrderType(current) !== resolveOrderType(next)) {
      appendAudit(next, "order_type", `${orderTypeLabel(resolveOrderType(current))} → ${orderTypeLabel(resolveOrderType(next))}`);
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
