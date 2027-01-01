/**
 * /api/admin/* 핸들러 — Vercel·Vite 미들웨어 공통
 */
import {
  createSessionToken,
  readSessionFromRequest,
  sessionCookieHeader,
  verifyAdminPassword,
} from "./adminAuth.mjs";
import { buildPaidReport, renderReportPdfBuffer } from "./buildPaidReport.mjs";
import { refreshAdminEnvFromDotenv } from "./loadLocalEnv.mjs";
import { checkLoginRateLimit, clearLoginFailures, recordLoginFailure } from "./loginRateLimit.mjs";
import { sanitizePersistMeta } from "./jsonBlobStore.mjs";
import {
  createOrder,
  deleteOrder,
  getAdminOrder,
  listOrdersAdmin,
  orderPersistenceInfo,
  salesSummaryAdmin,
  updateOrder,
} from "./ordersStore.mjs";
import { isComplimentaryOrderType, ORDER_STATUSES, ORDER_TYPES } from "./orderStatuses.mjs";
import {
  getAdminBankSettings,
  getPublicBankTransfer,
  settingsPersistenceInfo,
  updateAdminBankSettings,
} from "./settingsStore.mjs";
import {
  createCustomerReview,
  createReview,
  deleteCustomerReview,
  deleteReview,
  findOwnReview,
  listAllReviews,
  listPublicReviews,
  productLabels,
  reviewPersistenceInfo,
  updateCustomerReview,
  updateReview,
} from "./reviewsStore.mjs";

/** API 응답에 전체 store·내부 해시가 실리지 않도록 persist 재정제 */
function clientPersist(persist) {
  return sanitizePersistMeta(persist);
}

/** Vite/Vercel에서는 브라우저 인쇄·PDF 저장이 기본. 서버 Puppeteer는 명시적 옵트인만 */
function serverPdfAllowed() {
  return process.env.DALBIT_ALLOW_SERVER_PDF === "1";
}

/** 409/5xx 공통 — STORAGE_CONFLICT 등 안전 코드만 클라이언트에 전달 */
function errorBody(cause, fallback) {
  const body = {
    ok: false,
    error: cause instanceof Error ? cause.message : fallback,
  };
  if (cause?.code) body.code = String(cause.code);
  if (cause?.existingOrderNumber) body.existingOrderNumber = cause.existingOrderNumber;
  if (cause?.existingOrder && typeof cause.existingOrder === "object") {
    body.existingOrder = cause.existingOrder;
  }
  return body;
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v != null) res.setHeader(k, v);
  }
  res.end(payload);
}

function sendBinary(res, status, buffer, contentType, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", String(buffer.length));
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v != null) res.setHeader(k, v);
  }
  res.end(buffer);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

function requireAdmin(req, res) {
  if (!readSessionFromRequest(req)) {
    sendJson(res, 401, { ok: false, error: "관리자 로그인이 필요합니다." });
    return false;
  }
  return true;
}

export async function handleAdminSession(req, res) {
  if (req.method !== "GET") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  refreshAdminEnvFromDotenv();
  const authenticated = readSessionFromRequest(req);
  sendJson(res, 200, { ok: true, authenticated });
}

export async function handleAdminLogin(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  try {
    refreshAdminEnvFromDotenv();
    const limited = checkLoginRateLimit(req);
    if (!limited.ok) {
      sendJson(
        res,
        429,
        {
          ok: false,
          error: `로그인 시도가 너무 많습니다. ${limited.retryAfterSec}초 후 다시 시도해 주세요.`,
        },
        { "Retry-After": String(limited.retryAfterSec) },
      );
      return;
    }
    const body = await readJsonBody(req);
    const password = body.password ?? body.adminPassword ?? "";
    if (!verifyAdminPassword(password)) {
      recordLoginFailure(req);
      sendJson(res, 401, { ok: false, error: "비밀번호가 올바르지 않습니다." });
      return;
    }
    clearLoginFailures(req);
    const token = createSessionToken();
    sendJson(
      res,
      200,
      { ok: true, authenticated: true },
      { "Set-Cookie": sessionCookieHeader(token) },
    );
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "로그인 실패"));
  }
}

export async function handleAdminLogout(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  sendJson(res, 200, { ok: true, authenticated: false }, { "Set-Cookie": sessionCookieHeader("", { clear: true }) });
}

export async function handleAdminReport(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  refreshAdminEnvFromDotenv();
  if (!requireAdmin(req, res)) return;

  try {
    const body = await readJsonBody(req);
    const orderId = String(body.orderId || "").trim();
    let complimentary = Boolean(body.complimentary);
    let orderType = body.orderType;
    if (orderId) {
      const order = await getAdminOrder(orderId);
      if (!order.canGeneratePaidReport) {
        sendJson(res, 409, {
          ok: false,
          error: order.paymentKind === "none"
            ? "무료 체험·관리자 테스트 주문은 승인 후에만 사주풀이와 PDF를 만들 수 있습니다."
            : "결제 확인 전에는 유료 PDF를 만들지 않습니다.",
          code: "PDF_BEFORE_PAYMENT",
        });
        return;
      }
      complimentary =
        Boolean(body.complimentary) ||
        Boolean(order.complimentary) ||
        isComplimentaryOrderType(order.orderType || order.type) ||
        (Number(order.amount) === 0 && String(order.paymentMethod || "") === "none");
      orderType = order.orderType || order.type;
    }
    const wantPdf = body.format === "pdf" || body.pdf === true;
    const report = buildPaidReport({
      complimentary,
      orderType,
      surname: body.surname,
      given: body.given,
      surnameHanja: body.surnameHanja,
      givenHanja: body.givenHanja,
      year: body.year,
      month: body.month,
      day: body.day,
      hour: body.hour,
      minute: body.minute,
      unknownTime: body.unknownTime,
      yaja: body.yaja,
      gender: body.gender,
      calendar: body.calendar,
      status: body.status,
      role: body.role,
      birthPlaceId: body.birthPlaceId,
      concern: body.concern,
      product: body.product || "full",
      topicId: body.topicId,
      selected: body.selected,
      analysisYear: body.analysisYear,
      partner: body.partner,
    });

    // 고객 원문·보고서를 서버 디스크에 쓰지 않음
    // 기본: HTML만 반환 → 브라우저 인쇄/PDF 저장 (Vite 프로세스 보호)
    if (wantPdf && serverPdfAllowed()) {
      try {
        let syncedPages = report.pages;
        const pdf = await renderReportPdfBuffer(report.html, {
          reading: report.reading,
          htmlOptions: report.htmlOptions,
          onSynced: (synced) => {
            if (synced?.pdfPages) syncedPages = synced.pdfPages;
          },
        });
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
        const filename = `dalbit-${report.mode || "full"}-${report.analysisYear}-${stamp}.pdf`;
        sendBinary(res, 200, pdf, "application/pdf", {
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Report-Pages": String(syncedPages),
          "X-Report-Pillars": report.pillars,
          "X-Report-Analysis-Year": String(report.analysisYear),
        });
        return;
      } catch (pdfErr) {
        sendJson(res, 200, {
          ok: true,
          pdfAvailable: false,
          pdfError: pdfErr instanceof Error ? pdfErr.message : "PDF 생성 실패",
          pages: report.pages,
          pillars: report.pillars,
          productLabel: report.productLabel,
          mode: report.mode,
          analysisYear: report.analysisYear,
          html: report.html,
          hint: "서버 PDF 엔진을 쓸 수 없습니다. HTML을 연 뒤 브라우저 인쇄(PDF 저장)를 사용해 주세요.",
        });
        return;
      }
    }

    if (wantPdf) {
      sendJson(res, 200, {
        ok: true,
        pdfAvailable: false,
        pages: report.pages,
        pillars: report.pillars,
        productLabel: report.productLabel,
        mode: report.mode,
        analysisYear: report.analysisYear,
        html: report.html,
        hint: "개발 서버에서는 브라우저 인쇄(PDF로 저장)를 사용합니다. 서버 Puppeteer PDF는 비활성입니다.",
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      pdfAvailable: null,
      pages: report.pages,
      pillars: report.pillars,
      productLabel: report.productLabel,
      mode: report.mode,
      analysisYear: report.analysisYear,
      html: report.html,
      dualReports: report.dualReports
        ? report.dualReports.map((r) => ({
            key: r.key,
            label: r.label,
            displayName: r.displayName,
            pages: r.pages,
            pillars: r.pillars,
            html: r.html,
            compatScore: r.compatScore,
            compatLevel: r.compatLevel,
          }))
        : null,
    });
  } catch (cause) {
    if (cause?.code === "REPORT_INTEGRITY") {
      sendJson(res, 409, { ok: false, error: cause.message, code: "REPORT_INTEGRITY" });
      return;
    }
    const status = cause?.status || (cause?.message?.includes("올바르지") ? 400 : 500);
    sendJson(res, status, errorBody(cause, "보고서 생성 실패"));
  }
}

export async function handleAdminReviews(req, res) {
  refreshAdminEnvFromDotenv();
  if (!requireAdmin(req, res)) return;

  try {
    if (req.method === "GET") {
      const reviews = await listAllReviews();
      sendJson(res, 200, {
        ok: true,
        reviews,
        productLabels: productLabels(),
        persistence: reviewPersistenceInfo(),
      });
      return;
    }

    const body = await readJsonBody(req);
    if (req.method === "POST") {
      const result = await createReview(body);
      sendJson(res, 201, { ok: true, review: result.review, persist: clientPersist(result.persist) });
      return;
    }

    const id = String(body.id || "").trim();
    if (!id) {
      sendJson(res, 400, { ok: false, error: "후기 id가 필요합니다." });
      return;
    }

    if (req.method === "PUT" || req.method === "PATCH") {
      const result = await updateReview(id, body);
      sendJson(res, 200, { ok: true, review: result.review, persist: clientPersist(result.persist) });
      return;
    }

    if (req.method === "DELETE") {
      const result = await deleteReview(id, body);
      sendJson(res, 200, { ok: true, persist: clientPersist(result.persist) });
      return;
    }

    sendJson(res, 405, { ok: false, error: "Method not allowed" });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "후기 처리 실패"));
  }
}

export async function handleAdminSettings(req, res) {
  refreshAdminEnvFromDotenv();
  if (!requireAdmin(req, res)) return;

  try {
    if (req.method === "GET") {
      const settings = await getAdminBankSettings();
      sendJson(res, 200, {
        ok: true,
        settings,
        persistence: settingsPersistenceInfo(),
      });
      return;
    }

    if (req.method === "PUT" || req.method === "PATCH") {
      const body = await readJsonBody(req);
      const result = await updateAdminBankSettings(body);
      sendJson(res, 200, {
        ok: true,
        settings: result.settings,
        persist: clientPersist(result.persist),
      });
      return;
    }

    sendJson(res, 405, { ok: false, error: "Method not allowed" });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "설정 처리 실패"));
  }
}

export async function handlePaymentOptions(req, res) {
  if (req.method !== "GET") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  try {
    const bankTransfer = await getPublicBankTransfer();
    sendJson(res, 200, {
      ok: true,
      methods: [
        { id: "latpeed", label: "카드결제(래피드)" },
        { id: "bank_transfer", label: "현금·계좌이체(무통장 입금)", available: Boolean(bankTransfer.available) },
      ],
      bankTransfer,
    });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "결제 안내를 불러오지 못했습니다."));
  }
}

export async function handleAdminOrders(req, res) {
  refreshAdminEnvFromDotenv();
  if (!requireAdmin(req, res)) return;

  try {
    if (req.method === "GET") {
      const orders = await listOrdersAdmin();
      sendJson(res, 200, {
        ok: true,
        orders,
        statuses: ORDER_STATUSES,
        orderTypes: ORDER_TYPES,
        salesSummary: await salesSummaryAdmin(),
        persistence: orderPersistenceInfo(),
      });
      return;
    }

    const body = await readJsonBody(req);
    if (req.method === "POST") {
      const result = await createOrder(body);
      sendJson(res, 201, { ok: true, order: result.order, persist: clientPersist(result.persist) });
      return;
    }

    const id = String(body.id || "").trim();
    if (!id) {
      sendJson(res, 400, { ok: false, error: "주문 id가 필요합니다." });
      return;
    }

    if (req.method === "PUT" || req.method === "PATCH") {
      const result = await updateOrder(id, body);
      sendJson(res, 200, { ok: true, order: result.order, persist: clientPersist(result.persist) });
      return;
    }

    if (req.method === "DELETE") {
      const result = await deleteOrder(id);
      sendJson(res, 200, { ok: true, persist: clientPersist(result.persist) });
      return;
    }

    sendJson(res, 405, { ok: false, error: "Method not allowed" });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "주문 처리 실패"));
  }
}

export async function handleOrderApply(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  try {
    const { checkLookupRateLimit } = await import("./lookupRateLimit.mjs");
    const limited = checkLookupRateLimit(req);
    if (!limited.ok) {
      sendJson(
        res,
        429,
        {
          ok: false,
          error: `신청 시도가 너무 많습니다. ${limited.retryAfterSec}초 후 다시 시도해 주세요.`,
        },
        { "Retry-After": String(limited.retryAfterSec) },
      );
      return;
    }
    const body = await readJsonBody(req);
    const { createCustomerApplication } = await import("./ordersStore.mjs");
    const result = await createCustomerApplication(body);
    // 공개 API: 본인 주문 공개 필드 + 저장 성공 메타만 (store·타고객·해시 금지)
    sendJson(res, 201, {
      ok: true,
      order: result.order,
      persist: clientPersist(result.persist),
      message: "결제 및 신청정보 확인 후 24시간 이내에 맞춤 운세 PDF를 이메일로 보내드립니다.",
    });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "신청 실패"));
  }
}

export async function handleOrderLookup(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  try {
    const { checkLookupRateLimit } = await import("./lookupRateLimit.mjs");
    const limited = checkLookupRateLimit(req);
    if (!limited.ok) {
      sendJson(
        res,
        429,
        {
          ok: false,
          error: `조회 시도가 너무 많습니다. ${limited.retryAfterSec}초 후 다시 시도해 주세요.`,
        },
        { "Retry-After": String(limited.retryAfterSec) },
      );
      return;
    }
    const body = await readJsonBody(req);
    const { lookupOrder } = await import("./ordersStore.mjs");
    const order = await lookupOrder({
      orderNumber: body.orderNumber,
      identity: body.identity || body.identitySecret || body.confirm,
    });
    const review = await findOwnReview(order.orderNumber);
    sendJson(res, 200, { ok: true, order: { ...order, review } });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "주문 조회 실패"));
  }
}

export async function handleFollowUpQuestion(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  try {
    const { checkLookupRateLimit } = await import("./lookupRateLimit.mjs");
    const limited = checkLookupRateLimit(req);
    if (!limited.ok) {
      sendJson(
        res,
        429,
        {
          ok: false,
          error: `질문 시도가 너무 많습니다. ${limited.retryAfterSec}초 후 다시 시도해 주세요.`,
        },
        { "Retry-After": String(limited.retryAfterSec) },
      );
      return;
    }
    const body = await readJsonBody(req);
    const { submitFollowUpQuestion } = await import("./ordersStore.mjs");
    const result = await submitFollowUpQuestion(body);
    sendJson(res, 201, {
      ok: true,
      order: result.order,
      persist: clientPersist(result.persist),
      message: "추가 질문을 접수했습니다. 48시간 이내에 이메일로 답변해 드립니다.",
    });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "추가 질문 접수 실패"));
  }
}

export async function handlePublicReviews(req, res) {
  if (req.method !== "GET") {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  try {
    const url = new URL(req.url || "/", "http://localhost");
    const data = await listPublicReviews({ productId: url.searchParams.get("product") || "" });
    sendJson(res, 200, { ok: true, ...data });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "후기 조회 실패"));
  }
}

export async function handleCustomerReview(req, res) {
  if (!["POST", "PATCH", "DELETE"].includes(req.method)) {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }
  try {
    const { checkLookupRateLimit } = await import("./lookupRateLimit.mjs");
    const limited = checkLookupRateLimit(req);
    if (!limited.ok) {
      sendJson(
        res,
        429,
        { ok: false, error: `후기 시도가 너무 많습니다. ${limited.retryAfterSec}초 후 다시 시도해 주세요.` },
        { "Retry-After": String(limited.retryAfterSec) },
      );
      return;
    }
    const body = await readJsonBody(req);
    if (req.method === "POST") {
      const result = await createCustomerReview(body);
      sendJson(res, 201, { ok: true, review: result.review });
      return;
    }
    if (req.method === "PATCH") {
      const result = await updateCustomerReview(body);
      sendJson(res, 200, { ok: true, review: result.review });
      return;
    }
    await deleteCustomerReview(body);
    sendJson(res, 200, { ok: true });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, errorBody(cause, "후기 처리 실패"));
  }
}

export async function routeAdminApi(req, res, pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/api/admin/session") return handleAdminSession(req, res);
  if (path === "/api/admin/login") return handleAdminLogin(req, res);
  if (path === "/api/admin/logout") return handleAdminLogout(req, res);
  if (path === "/api/admin/report") return handleAdminReport(req, res);
  if (path === "/api/admin/reviews") return handleAdminReviews(req, res);
  if (path === "/api/admin/orders") return handleAdminOrders(req, res);
  if (path === "/api/admin/settings") return handleAdminSettings(req, res);
  sendJson(res, 404, { ok: false, error: "Not found" });
}

export async function routePublicOrderApi(req, res, pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/api/orders/apply") {
    await handleOrderApply(req, res);
    return true;
  }
  if (path === "/api/orders/lookup") {
    await handleOrderLookup(req, res);
    return true;
  }
  if (path === "/api/orders/review") {
    await handleCustomerReview(req, res);
    return true;
  }
  if (path === "/api/orders/follow-up") {
    await handleFollowUpQuestion(req, res);
    return true;
  }
  if (path === "/api/orders/payment-options") {
    await handlePaymentOptions(req, res);
    return true;
  }
  return false;
}

export async function routePublicReviewApi(req, res, pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/api/reviews") {
    await handlePublicReviews(req, res);
    return true;
  }
  return false;
}
