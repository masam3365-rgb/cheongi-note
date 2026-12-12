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
  listOrdersAdmin,
  orderPersistenceInfo,
  updateOrder,
} from "./ordersStore.mjs";
import { ORDER_STATUSES } from "./orderStatuses.mjs";
import {
  createReview,
  deleteReview,
  listAllReviews,
  productLabels,
  reviewPersistenceInfo,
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
    sendJson(res, status, { ok: false, error: cause instanceof Error ? cause.message : "로그인 실패" });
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
    const wantPdf = body.format === "pdf" || body.pdf === true;
    const report = buildPaidReport({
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
    const status = cause?.status || (cause?.message?.includes("올바르지") ? 400 : 500);
    sendJson(res, status, {
      ok: false,
      error: cause instanceof Error ? cause.message : "보고서 생성 실패",
    });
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
      const result = await deleteReview(id);
      sendJson(res, 200, { ok: true, persist: clientPersist(result.persist) });
      return;
    }

    sendJson(res, 405, { ok: false, error: "Method not allowed" });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, {
      ok: false,
      error: cause instanceof Error ? cause.message : "후기 처리 실패",
    });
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
    sendJson(res, status, {
      ok: false,
      error: cause instanceof Error ? cause.message : "주문 처리 실패",
    });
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
      message:
        "신청이 접수되었습니다. 주문번호와 본인 확인 정보를 보관해 주세요. 결제·PDF는 기존처럼 크몽·당근 안내에 따라 진행됩니다.",
    });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, {
      ok: false,
      error: cause instanceof Error ? cause.message : "신청 실패",
      existingOrderNumber: cause?.existingOrderNumber || undefined,
    });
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
    sendJson(res, 200, { ok: true, order });
  } catch (cause) {
    const status = cause?.status || 500;
    sendJson(res, status, {
      ok: false,
      error: cause instanceof Error ? cause.message : "주문 조회 실패",
    });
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
  return false;
}
