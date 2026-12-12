/**
 * Preview E2E: 주문·조회·관리자·후기 (가상 고객만).
 * vercel curl 로 Deployment Protection 우회(공개 보호 해제 아님).
 * 비밀값·토큰·원문 신원은 로그에 출력하지 않음.
 */
import { readFileSync, existsSync, writeFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import os from "node:os";

const DEPLOY = "https://dalbit-sajugwan-5h6h98qh7-masam3365-3236.vercel.app";
const REPORT = {
  ok: true,
  checks: [],
  created: { orderIds: [], orderNumbers: [], reviewIds: [] },
  problems: [],
  improvements: [],
};

function loadDotEnv(filePath) {
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(k in process.env) || !process.env[k]) process.env[k] = v;
  }
}

loadDotEnv(".env.local");
loadDotEnv(".env");

function check(id, status, detail = {}) {
  const httpStatus = detail.httpStatus;
  const rest = { ...detail };
  delete rest.httpStatus;
  delete rest.status;
  REPORT.checks.push({ id, status, ...(httpStatus != null ? { httpStatus } : {}), ...rest });
  if (status === "fail") REPORT.ok = false;
}

function redact(value) {
  return JSON.stringify(value)
    .replace(/vercel_[A-Za-z0-9_\-./+]{8,}/g, "[REDACTED_TOKEN]")
    .replace(/"password"\s*:\s*"[^"]*"/gi, '"password":"[REDACTED]"')
    .replace(/"identity"\s*:\s*"[^"]*"/gi, '"identity":"[REDACTED]"')
    .replace(/"identityHash"\s*:\s*"[^"]*"/gi, '"identityHash":"[REDACTED]"');
}

function parseJsonBlob(out) {
  const jsonStart = out.indexOf("{");
  const jsonEnd = out.lastIndexOf("}");
  if (jsonStart < 0 || jsonEnd <= jsonStart) return null;
  try {
    return JSON.parse(out.slice(jsonStart, jsonEnd + 1));
  } catch {
    return null;
  }
}

function inferHttpStatus(data, out) {
  const m = out.match(/__HTTP__:(\d{3})/);
  if (m) return Number(m[1]);
  if (data?.ok === true) {
    if (data.order && !data.orders) return 201;
    return 200;
  }
  if (data?.ok === false) {
    if (/비밀번호|인증|로그인|Unauthorized/i.test(String(data.error || ""))) return 401;
    if (/너무 많/i.test(String(data.error || ""))) return 429;
    if (/찾을 수 없/i.test(String(data.error || ""))) return 404;
    if (/이미|중복/i.test(String(data.error || ""))) return 409;
    return 400;
  }
  return 0;
}

function vercelCurl(apiPath, { method = "GET", body, cookie, dumpHeaders = false } = {}) {
  const tmp = path.join(os.tmpdir(), `dalbit-e2e-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  let cmd = `npx vercel curl "${apiPath}" --deployment "${DEPLOY}" --yes -- --request ${method} --silent --show-error -H "Content-Type: application/json" -w "\\n__HTTP__:%{http_code}"`;
  if (dumpHeaders) cmd += " -D -";
  if (cookie) cmd += ` -H "Cookie: ${cookie}"`;
  try {
    if (body !== undefined) {
      writeFileSync(tmp, JSON.stringify(body), "utf8");
      cmd += ` --data-binary "@${tmp}"`;
    }
    const run = spawnSync(cmd, { encoding: "utf8", maxBuffer: 4 * 1024 * 1024, shell: true });
    const out = `${run.stdout || ""}${run.stderr || ""}`;
    const data = parseJsonBlob(out);
    const status = inferHttpStatus(data, out);
    const setCookie = [];
    for (const line of out.split(/\r?\n/)) {
      if (/^set-cookie:/i.test(line)) setCookie.push(line.replace(/^set-cookie:\s*/i, "").split(";")[0]);
    }
    return { status, data, cookie: setCookie.join("; "), exitCode: run.status, outTail: out.slice(-400) };
  } finally {
    try {
      unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
}

function hasLeak(obj, needles) {
  const blob = JSON.stringify(obj || {});
  return needles.filter((n) => n && blob.includes(n));
}

function abort(reason, extra = {}) {
  console.log(JSON.stringify({ ok: false, aborted: true, reason, ...extra, checks: REPORT.checks }, null, 2));
  process.exit(2);
}

// 0) API 생존
{
  const ping = vercelCurl("/api/reviews");
  if (!(ping.data && ping.data.ok === true)) {
    check("preflight_api", "fail", { httpStatus: ping.status, tail: ping.outTail?.slice(0, 160) });
    abort("preview_api_unreachable");
  }
  check("preflight_api", "pass", { httpStatus: ping.status || 200 });
}

// 0b) 관리자 + Preview 저장소 게이트
// Preview 전용만 — 운영 ADMIN_PASSWORD 폴백 금지
const adminPassword = String(process.env.PREVIEW_ADMIN_PASSWORD || "").trim();
let adminCookie = "";
{
  if (!adminPassword || /SENSITIVE|change-me/i.test(adminPassword)) {
    check("preview_store_gate", "fail", { reason: "preview_admin_password_unavailable" });
    abort("preview_store_not_confirmed_without_admin", {
      note: "PREVIEW_ADMIN_PASSWORD 만 사용합니다. 운영 ADMIN_PASSWORD 폴백 없음. 미주입 시 주문 생성 전 중단.",
    });
  }

  const wrong = vercelCurl("/api/admin/login", {
    method: "POST",
    body: { password: "definitely-wrong-e2e-password" },
  });
  check("admin_login_wrong", wrong.status === 401 || wrong.data?.ok === false ? "pass" : "fail", {
    httpStatus: wrong.status,
  });

  const login = vercelCurl("/api/admin/login", {
    method: "POST",
    body: { password: adminPassword },
    dumpHeaders: true,
  });
  if (login.data?.authenticated === true && login.cookie.includes("dalbit_admin_session")) {
    adminCookie = login.cookie;
    check("admin_login", "pass", { cookieSet: true });
  } else {
    check("admin_login", "fail", { httpStatus: login.status, reason: "preview_admin_password_rejected" });
    abort("preview_admin_login_failed", {
      note: "PREVIEW_ADMIN_PASSWORD 가 Preview에서 거부됨. 운영 비밀번호 폴백 없음. 주문 생성 전 중단.",
    });
  }

  const list = vercelCurl("/api/admin/orders", { cookie: adminCookie });
  const persistence = list.data?.persistence || {};
  const sourceOk = persistence.source === "PREVIEW_BLOB";
  const rootOk = persistence.root === "dalbit-preview-store";
  const modeOk = persistence.mode === "blob-cas";
  check("admin_orders_list_preflight", list.data?.ok === true ? "pass" : "fail", { httpStatus: list.status });
  check("preview_store_only", sourceOk && rootOk && modeOk ? "pass" : "fail", {
    source: persistence.source || null,
    root: persistence.root || null,
    mode: persistence.mode || null,
  });
  check("no_production_blob_fallback", persistence.source === "PREVIEW_BLOB" ? "pass" : "fail");
  if (!(sourceOk && rootOk && modeOk && list.data?.ok)) {
    abort("preview_store_gate_failed", {
      persistence: {
        source: persistence.source || null,
        root: persistence.root || null,
        mode: persistence.mode || null,
      },
    });
  }
  check("preview_store_gate", "pass");
}

const stamp = Date.now().toString(36).slice(-4);
const customers = [
  { productId: "single", amount: 8000, name: `테스트갑${stamp}`, identity: `e2e8000${stamp}` },
  { productId: "triple", amount: 19000, name: `테스트을${stamp}`, identity: `e2e19000${stamp}` },
  { productId: "full", amount: 29000, name: `테스트병${stamp}`, identity: `e2e29000${stamp}` },
  { productId: "dual", amount: 55000, name: `테스트정${stamp}`, identity: `e2e55000${stamp}` },
];
const applied = [];

for (const c of customers) {
  const res = vercelCurl("/api/orders/apply", {
    method: "POST",
    body: {
      customerName: c.name,
      identity: c.identity,
      productId: c.productId,
      selected: c.productId === "triple" ? ["career", "love", "money"] : ["career"],
    },
  });
  const order = res.data?.order;
  const pass =
    res.data?.ok === true && Boolean(order?.orderNumber) && Number(order?.amount) === c.amount;
  check(`apply_${c.productId}`, pass ? "pass" : "fail", {
    httpStatus: res.status,
    amount: order?.amount,
    expectedAmount: c.amount,
    orderNumberSet: Boolean(order?.orderNumber),
    persistPath: res.data?.persist?.path || null,
    persistDurable: res.data?.persist?.durable ?? null,
  });
  if (pass) {
    applied.push({ ...c, orderNumber: order.orderNumber });
    REPORT.created.orderNumbers.push(order.orderNumber);
    const leaks = hasLeak(res.data, [c.name, c.identity]);
    check(`apply_${c.productId}_pii`, leaks.length === 0 ? "pass" : "fail");
    if (res.data?.persist?.store) {
      REPORT.problems.push({
        id: "persist_store_in_apply_response",
        severity: "high",
        note: "신청 응답 persist.store에 주문 원문 포함 가능",
      });
    }
  }
}

{
  const amounts = applied.map((a) => a.amount).sort((a, b) => a - b);
  check("price_matrix", amounts.join(",") === "8000,19000,29000,55000" ? "pass" : "fail", { amounts });
}

for (const a of applied) {
  const res = vercelCurl("/api/orders/lookup", {
    method: "POST",
    body: { orderNumber: a.orderNumber, identity: a.identity },
  });
  check(
    `lookup_ok_${a.productId}`,
    res.data?.ok && res.data?.order?.orderNumber === a.orderNumber ? "pass" : "fail",
    { httpStatus: res.status },
  );
  check(`lookup_pii_${a.productId}`, hasLeak(res.data, [a.name, a.identity]).length === 0 ? "pass" : "fail");
}

if (applied[0] && applied[1]) {
  const res = vercelCurl("/api/orders/lookup", {
    method: "POST",
    body: { orderNumber: applied[0].orderNumber, identity: applied[1].identity },
  });
  check("lookup_wrong_identity_blocked", res.data?.ok !== true ? "pass" : "fail", { httpStatus: res.status });
}

{
  const list = vercelCurl("/api/admin/orders", { cookie: adminCookie });
  check("admin_orders_list", list.data?.ok === true ? "pass" : "fail", {
    httpStatus: list.status,
    count: list.data?.orders?.length,
  });
  const ours = (list.data?.orders || []).filter((o) => REPORT.created.orderNumbers.includes(o.orderNumber));
  for (const o of ours) {
    REPORT.created.orderIds.push(o.id);
    check(
      `admin_order_no_identity_plaintext_${o.productId}`,
      hasLeak(
        o,
        customers.map((c) => c.identity),
      ).length === 0
        ? "pass"
        : "fail",
    );
  }

  if (ours[0]?.id) {
    const upd = vercelCurl("/api/admin/orders", {
      method: "PATCH",
      cookie: adminCookie,
      body: { id: ours[0].id, status: "analyzing" },
    });
    check("admin_status_update", upd.data?.order?.status === "analyzing" ? "pass" : "fail", {
      httpStatus: upd.status,
      newStatus: upd.data?.order?.status,
    });
    const again = vercelCurl("/api/admin/orders", { cookie: adminCookie });
    const found = (again.data?.orders || []).find((o) => o.id === ours[0].id);
    check("admin_status_persisted", found?.status === "analyzing" ? "pass" : "fail", { statusValue: found?.status });
  } else {
    check("admin_status_update", "fail", { reason: "no_matching_order_id" });
  }

  const revCreate = vercelCurl("/api/admin/reviews", {
    method: "POST",
    cookie: adminCookie,
    body: {
      displayName: `이투이${stamp}`,
      stars: 5,
      productId: "full",
      body: "프리뷰 E2E 테스트 후기입니다. 실제 고객 아님.",
      published: false,
    },
  });
  const reviewId = revCreate.data?.review?.id;
  check("review_create", Boolean(reviewId) ? "pass" : "fail", { httpStatus: revCreate.status });
  if (reviewId) REPORT.created.reviewIds.push(reviewId);

  if (reviewId) {
    const pub = vercelCurl("/api/admin/reviews", {
      method: "PATCH",
      cookie: adminCookie,
      body: { id: reviewId, published: true },
    });
    check("review_publish", pub.data?.review?.published === true ? "pass" : "fail", { httpStatus: pub.status });
    const publicList = vercelCurl("/api/reviews");
    check(
      "review_public_visible",
      (publicList.data?.reviews || []).some((r) => r.id === reviewId) ? "pass" : "fail",
    );
    const del = vercelCurl("/api/admin/reviews", {
      method: "DELETE",
      cookie: adminCookie,
      body: { id: reviewId },
    });
    check("review_delete", del.data?.ok === true ? "pass" : "fail", { httpStatus: del.status });
    REPORT.created.reviewIds = REPORT.created.reviewIds.filter((id) => id !== reviewId);
    const publicAfter = vercelCurl("/api/reviews");
    check(
      "review_gone_after_delete",
      !(publicAfter.data?.reviews || []).some((r) => r.id === reviewId) ? "pass" : "fail",
    );
  }
}

// 정리
{
  let cleaned = 0;
  for (const id of [...REPORT.created.orderIds]) {
    const del = vercelCurl("/api/admin/orders", { method: "DELETE", cookie: adminCookie, body: { id } });
    if (del.data?.ok) cleaned += 1;
  }
  check("cleanup_orders", cleaned === REPORT.created.orderIds.length && cleaned > 0 ? "pass" : cleaned === 0 && REPORT.created.orderIds.length === 0 ? "pass" : "fail", {
    cleaned,
    total: REPORT.created.orderIds.length,
  });
  if (cleaned === REPORT.created.orderIds.length) REPORT.created.orderIds = [];

  for (const id of [...REPORT.created.reviewIds]) {
    vercelCurl("/api/admin/reviews", { method: "DELETE", cookie: adminCookie, body: { id } });
  }
  REPORT.created.reviewIds = [];
}

REPORT.summary = {
  pass: REPORT.checks.filter((c) => c.status === "pass").length,
  fail: REPORT.checks.filter((c) => c.status === "fail").length,
  unverified: REPORT.checks.filter((c) => c.status === "unverified").length,
};
if (REPORT.created.orderNumbers.length && REPORT.created.orderIds.length) {
  REPORT.improvements.push("일부 테스트 주문 정리 실패 — Preview 관리자에서 수동 삭제 필요");
  REPORT.created.orderNumberFingerprints = REPORT.created.orderNumbers.map((n) =>
    createHash("sha256").update(n).digest("hex").slice(0, 10),
  );
}

console.log(redact(REPORT));
process.exit(REPORT.checks.some((c) => c.status === "fail") ? 1 : 0);
