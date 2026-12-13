/**
 * Preview E2E: 주문·조회·관리자·후기 (가상 고객만).
 * - 대상: 보안 패치 Preview 배포만
 * - PREVIEW_ADMIN_PASSWORD 만 사용 (운영 ADMIN_PASSWORD 폴백 금지)
 * - 운영 호스트·리다이렉트 차단
 * - runId(UUID)로 상품별 식별값 충돌 방지
 * - 실패/성공 모두 finally에서 이번 실행 생성분만 정리(Preview 저장소 확인 시에만)
 * - 비밀값·원문 주문번호·신원 로그 출력 금지
 *
 * 로컬 검증만: node scripts/e2e-preview-orders-reviews.mjs --local-check
 */
import { writeFileSync, unlinkSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import os from "node:os";

const EXPECTED_DEPLOY =
  process.env.PREVIEW_E2E_DEPLOY ||
  "https://dalbit-sajugwan-fu186htm3-masam3365-3236.vercel.app";
const DEPLOY = EXPECTED_DEPLOY;
const EXPECTED_HOST = new URL(DEPLOY).host;
const BLOCKED_HOSTS = new Set([
  "dalbit-sajugwan.vercel.app",
  "www.dalbit-sajugwan.vercel.app",
]);
const BLOCKED_HOST_PREFIXES = ["dalbit-sajugwan-249ki3w52"];

/** 서버 ordersStore.normalizeIdentity 와 동일 — 변경 시 서버와 맞출 것 */
function normalizeIdentity(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s\-_.]/g, "");
}

function fingerprint(value) {
  const s = String(value || "");
  if (!s) return null;
  return createHash("sha256").update(s, "utf8").digest("hex").slice(0, 12);
}

/**
 * 서버 hashDedupe 재료와 동일 규칙으로 로컬 지문만 계산 (원문·해시 전체 미출력)
 * material = normalizeIdentity(identity)|productId|UTC-day
 */
function dedupeMaterialMeta(identity, productId, day = new Date().toISOString().slice(0, 10)) {
  const normalized = normalizeIdentity(identity);
  const material = `${normalized}|${String(productId || "").trim()}|${day}`;
  return {
    normalizedLength: normalized.length,
    strippedCharCount: String(identity || "").length - normalized.length,
    productId: String(productId || "").trim(),
    dayUtc: day,
    materialFingerprint: fingerprint(material),
    identityFingerprint: fingerprint(normalized),
  };
}

function buildRunCustomers(runId) {
  // 실행 UUID + 상품별 UUID — 정규화가 점을 제거하므로 구분자는 쓰지 않음
  const compact = String(runId).replace(/-/g, "").toLowerCase();
  const mk = (productId, amount, namePrefix) => {
    const perProduct = randomUUID().replace(/-/g, "").toLowerCase();
    const identity = `e2e${productId}${compact}${perProduct}`;
    return {
      productId,
      amount,
      name: `${namePrefix}${compact.slice(0, 8)}`,
      identity,
      identityMeta: dedupeMaterialMeta(identity, productId),
    };
  };
  return [
    mk("single", 8000, "E2E갑"),
    mk("triple", 19000, "E2E을"),
    mk("full", 29000, "E2E병"),
    mk("dual", 55000, "E2E정"),
  ];
}

function assertCustomersUniqueAfterNormalize(customers) {
  const norms = customers.map((c) => normalizeIdentity(c.identity));
  const set = new Set(norms);
  if (set.size !== customers.length) {
    throw new Error("normalized_identities_not_unique");
  }
  for (const n of norms) {
    if (n.length < 4) throw new Error("normalized_identity_too_short");
  }
  return norms;
}

/**
 * 409 원인 분류 — 주문번호·PII 미출력
 * @returns {{ kind: string, existingOrderFingerprint?: string | null }}
 */
function classifyHttp409(data, httpStatus) {
  if (httpStatus !== 409 && data?.ok !== false) {
    return { kind: "not_409" };
  }
  const err = String(data?.error || "");
  const code = String(data?.code || "");
  // API는 STORAGE_CONFLICT 코드를 우선. 구형 배포는 error 문자열만 올 수 있음.
  if (
    code === "STORAGE_CONFLICT" ||
    /동시 저장 충돌|CAS|revision|blob_precondition_failed|blob_create_exists|missing_etag|cas_verify_/i.test(
      err,
    )
  ) {
    return { kind: "blob_cas_conflict" };
  }
  if (data?.existingOrderNumber || /이미 같은 상품|중복 신청|이미 사용 중인 주문번호/i.test(err)) {
    return {
      kind: "duplicate_application",
      existingOrderFingerprint: fingerprint(data?.existingOrderNumber),
    };
  }
  if (httpStatus === 409 || /충돌|conflict/i.test(err)) {
    return { kind: "unknown_409" };
  }
  return { kind: "not_409" };
}

/**
 * 409 duplicate 가 "우리 식별값으로 방금 만들어진 주문"(전송 재시도)인지 판별.
 * lookup 성공 + 금액 일치 시에만 회수. 서버 dedupe 는 변경하지 않음.
 */
function interpretDuplicateOwnership({ lookupOk, lookupAmount, expectedAmount, existingOrderNumber }) {
  if (!existingOrderNumber) return { ownedByThisRun: false, reason: "no_existing_order_number" };
  if (!lookupOk) return { ownedByThisRun: false, reason: "lookup_identity_mismatch" };
  if (Number(lookupAmount) !== Number(expectedAmount)) {
    return { ownedByThisRun: false, reason: "amount_mismatch" };
  }
  return { ownedByThisRun: true, reason: "lookup_confirms_same_identity" };
}

/** 게이트웨이/함수 타임아웃 — 저장은 됐을 수 있음 */
function isGatewayTimeout(status, data) {
  if (Number(status) === 504) return true;
  const err = String(data?.error || data?.message || "");
  return /timed out|Timeout|FUNCTION_INVOCATION_TIMEOUT|Gateway Timeout/i.test(err);
}

/**
 * 504 이후 동일 identity 재신청 결과 해석.
 * - 201: 이전에 미저장 → 이번 생성
 * - 409+lookup 소유: 이전에 저장됨 → 회수 (중복 생성 없음, 서버 dedupe 유지)
 */
function interpretTimeoutRecovery({ retryStatus, retryCreated, ownership }) {
  if (retryCreated) return { ok: true, mode: "retry_created" };
  if (ownership?.ownedByThisRun) return { ok: true, mode: "retry_dedupe_owned" };
  if (Number(retryStatus) === 504 || isGatewayTimeout(retryStatus, null)) {
    return { ok: false, mode: "retry_still_timeout" };
  }
  return { ok: false, mode: "retry_unresolved" };
}

function localCheck() {
  const runId = randomUUID();
  const customers = buildRunCustomers(runId);
  const norms = assertCustomersUniqueAfterNormalize(customers);
  const runId2 = randomUUID();
  const norms2 = assertCustomersUniqueAfterNormalize(buildRunCustomers(runId2));
  const overlap = norms.filter((n) => norms2.includes(n));
  if (overlap.length) throw new Error("run_ids_not_isolated");

  // 구형 stamp 식별값(e2e8000+4자)과 신형(e2esingle+64hex)은 정규화 후에도 재료가 다름
  const legacy = dedupeMaterialMeta("e2e8000ab12", "single");
  const modern = customers[0].identityMeta;
  if (legacy.materialFingerprint === modern.materialFingerprint) {
    throw new Error("legacy_modern_material_collision");
  }
  if (modern.normalizedLength < 40) throw new Error("modern_identity_too_short");
  if (modern.strippedCharCount !== 0) throw new Error("unexpected_stripped_chars");

  const dup = classifyHttp409(
    { ok: false, error: "오늘 이미 같은 상품으로 신청된 주문이 있습니다.", existingOrderNumber: "CGSECRET" },
    409,
  );
  if (dup.kind !== "duplicate_application") throw new Error("classify_dup_failed");
  if (dup.existingOrderFingerprint === "CGSECRET") throw new Error("order_number_leaked");

  const cas = classifyHttp409(
    { ok: false, error: "동시 저장 충돌이 반복되어 저장하지 못했습니다.", code: "STORAGE_CONFLICT" },
    409,
  );
  if (cas.kind !== "blob_cas_conflict") throw new Error("classify_cas_failed");

  const casLegacy = classifyHttp409(
    { ok: false, error: "blob_precondition_failed" },
    409,
  );
  if (casLegacy.kind !== "blob_cas_conflict") throw new Error("classify_legacy_precondition_failed");

  const owned = interpretDuplicateOwnership({
    lookupOk: true,
    lookupAmount: 8000,
    expectedAmount: 8000,
    existingOrderNumber: "CGSECRET",
  });
  const foreign = interpretDuplicateOwnership({
    lookupOk: false,
    lookupAmount: null,
    expectedAmount: 8000,
    existingOrderNumber: "CGSECRET",
  });
  if (!owned.ownedByThisRun || foreign.ownedByThisRun) throw new Error("ownership_helper_failed");

  if (!isGatewayTimeout(504, {})) throw new Error("timeout_detect_504_failed");
  if (!isGatewayTimeout(0, { error: "Vercel Runtime Timeout Error: Task timed out after 15 seconds" })) {
    throw new Error("timeout_detect_message_failed");
  }
  const recoveredCreate = interpretTimeoutRecovery({
    retryStatus: 201,
    retryCreated: true,
    ownership: null,
  });
  const recoveredOwned = interpretTimeoutRecovery({
    retryStatus: 409,
    retryCreated: false,
    ownership: { ownedByThisRun: true },
  });
  const unresolved = interpretTimeoutRecovery({
    retryStatus: 500,
    retryCreated: false,
    ownership: { ownedByThisRun: false },
  });
  if (!recoveredCreate.ok || recoveredCreate.mode !== "retry_created") throw new Error("timeout_recover_create_failed");
  if (!recoveredOwned.ok || recoveredOwned.mode !== "retry_dedupe_owned") throw new Error("timeout_recover_owned_failed");
  if (unresolved.ok) throw new Error("timeout_recover_should_fail");

  console.log(
    JSON.stringify(
      {
        ok: true,
        localCheck: true,
        runIdFingerprint: fingerprint(runId),
        productCount: customers.length,
        normalizedIdentitiesUnique: true,
        crossRunIsolated: true,
        legacyVsModernIsolated: true,
        identityNormalizedLengths: customers.map((c) => c.identityMeta.normalizedLength),
        classify409: { duplicate: dup.kind, cas: cas.kind },
        duplicateOwnershipHelper: { owned: owned.reason, foreign: foreign.reason },
        timeoutRecoveryHelper: {
          create: recoveredCreate.mode,
          owned: recoveredOwned.mode,
          unresolved: unresolved.mode,
        },
        amounts: customers.map((c) => c.amount),
        serverDedupeRule: "sha256(normalizeIdentity(identity)|productId|UTC-day)",
        normalizeRule: "trim+lower+strip spaces/hyphen/underscore/dot; minLen4; nameMax40; identityNoMax",
      },
      null,
      2,
    ),
  );
}

if (process.argv.includes("--local-check")) {
  try {
    localCheck();
    process.exit(0);
  } catch (cause) {
    console.log(
      JSON.stringify({
        ok: false,
        localCheck: false,
        error: cause instanceof Error ? cause.message : String(cause),
      }),
    );
    process.exit(1);
  }
}

const REPORT = {
  ok: true,
  deploy: DEPLOY,
  checks: [],
  created: { orderIds: [], orderNumbers: [], reviewIds: [] },
  problems: [],
};

let adminCookie = "";
let previewStoreConfirmed = false;
let exitCode = 0;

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
    .replace(/"identityHash"\s*:\s*"[^"]*"/gi, '"identityHash":"[REDACTED]"')
    .replace(/"orderNumber"\s*:\s*"[^"]*"/gi, '"orderNumber":"[REDACTED]"')
    .replace(/"existingOrderNumber"\s*:\s*"[^"]*"/gi, '"existingOrderNumber":"[REDACTED]"')
    .replace(/CG[0-9A-F]{10,}/gi, "[REDACTED_ORDER]");
}

function clearPreviewPassword() {
  delete process.env.PREVIEW_ADMIN_PASSWORD;
}

function assertDeployTarget() {
  let url;
  try {
    url = new URL(DEPLOY);
  } catch {
    throw Object.assign(new Error("invalid_deploy_url"), { code: "ABORT" });
  }
  if (url.protocol !== "https:") throw Object.assign(new Error("deploy_must_be_https"), { code: "ABORT" });
  if (url.hostname !== EXPECTED_HOST) {
    throw Object.assign(new Error("deploy_host_mismatch"), { code: "ABORT" });
  }
  if (BLOCKED_HOSTS.has(url.hostname)) {
    throw Object.assign(new Error("production_host_blocked"), { code: "ABORT" });
  }
  for (const prefix of BLOCKED_HOST_PREFIXES) {
    if (url.hostname.startsWith(prefix)) {
      throw Object.assign(new Error("production_deployment_host_blocked"), { code: "ABORT" });
    }
  }
  check("deploy_target_locked", "pass", { host: url.hostname });
}

function assertNoProductionRedirect(out, label) {
  for (const line of String(out || "").split(/\r?\n/)) {
    if (!/^location:/i.test(line)) continue;
    const loc = line.replace(/^location:\s*/i, "").trim().toLowerCase();
    if (loc.includes("dalbit-sajugwan.vercel.app") && !loc.includes("5d0cm2v8a")) {
      throw Object.assign(new Error("redirect_to_production_blocked"), { code: "ABORT", label });
    }
    if (loc.includes("249ki3w52")) {
      throw Object.assign(new Error("redirect_to_production_deployment_blocked"), { code: "ABORT", label });
    }
  }
}

function assertSafePayload(data, label, extraNeedles = []) {
  const raw = JSON.stringify(data || {});
  if (data?.persist && Object.prototype.hasOwnProperty.call(data.persist, "store")) {
    check("pii_persist_store", "fail", { label });
    throw Object.assign(new Error("pii_persist_store_detected"), { code: "ABORT", label });
  }
  if (raw.includes("identityHash") || raw.includes("dedupeHash")) {
    check("pii_internal_hash", "fail", { label });
    throw Object.assign(new Error("pii_internal_hash_detected"), { code: "ABORT", label });
  }
  const leaks = extraNeedles.filter((n) => n && raw.includes(n));
  if (leaks.length) {
    check("pii_plaintext", "fail", { label });
    throw Object.assign(new Error("pii_plaintext_detected"), { code: "ABORT", label });
  }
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
    if (String(data.code || "") === "STORAGE_CONFLICT") return 409;
    if (/이미|중복|동시 저장 충돌|conflict/i.test(String(data.error || ""))) return 409;
    return 400;
  }
  return 0;
}

function buildVercelCurlCommand(apiPath, { method = "GET", body, cookie } = {}) {
  assertDeployTarget();
  const tmp = path.join(os.tmpdir(), `dalbit-e2e-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  // --retry 0: 전송 재시도로 동일 apply 가 두 번 들어가 409 가 되는 것을 방지
  let cmd = `npx vercel curl "${apiPath}" --deployment "${DEPLOY}" --yes -- --request ${method} --silent --show-error --max-redirs 0 --retry 0 -D - -H "Content-Type: application/json" -w "\\n__HTTP__:%{http_code}"`;
  if (cookie) cmd += ` -H "Cookie: ${cookie}"`;
  if (body !== undefined) {
    writeFileSync(tmp, JSON.stringify(body), "utf8");
    const curlFile = tmp.replace(/\\/g, "/");
    cmd += ` --data-binary "@${curlFile}"`;
  }
  return { cmd, tmp: body !== undefined ? tmp : null };
}

function parseVercelCurlOutput(out, label) {
  assertNoProductionRedirect(out, label);
  const data = parseJsonBlob(out);
  const status = inferHttpStatus(data, out);
  const setCookie = [];
  for (const line of String(out || "").split(/\r?\n/)) {
    if (/^set-cookie:/i.test(line)) setCookie.push(line.replace(/^set-cookie:\s*/i, "").split(";")[0]);
  }
  return { status, data, cookie: setCookie.join("; ") };
}

function vercelCurl(apiPath, { method = "GET", body, cookie } = {}) {
  const { cmd, tmp } = buildVercelCurlCommand(apiPath, { method, body, cookie });
  try {
    const run = spawnSync(cmd, { encoding: "utf8", maxBuffer: 4 * 1024 * 1024, shell: true });
    const out = `${run.stdout || ""}${run.stderr || ""}`;
    return { ...parseVercelCurlOutput(out, `${method} ${apiPath}`), exitCode: run.status };
  } finally {
    if (tmp) {
      try {
        unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
  }
}

/** 동시 신청 검증용 — 여러 apply 를 병렬로 실행 */
function vercelCurlAsync(apiPath, { method = "GET", body, cookie } = {}) {
  const { cmd, tmp } = buildVercelCurlCommand(apiPath, { method, body, cookie });
  return new Promise((resolve) => {
    const child = spawn(cmd, { shell: true, windowsHide: true });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      out += chunk.toString("utf8");
    });
    child.on("close", (code) => {
      if (tmp) {
        try {
          unlinkSync(tmp);
        } catch {
          /* ignore */
        }
      }
      resolve({ ...parseVercelCurlOutput(out, `${method} ${apiPath}`), exitCode: code });
    });
  });
}

/** 이번 실행에서 기록한 id/주문번호만 삭제. Preview 확인·adminCookie 있을 때만. 과거 주문은 건드리지 않음. */
function cleanupThisRunOnly() {
  if (!previewStoreConfirmed || !adminCookie) {
    check("cleanup_skipped", "pass", {
      reason: previewStoreConfirmed ? "no_admin_cookie" : "preview_store_not_confirmed",
      pendingOrders: REPORT.created.orderIds.length,
      pendingOrderNumbers: REPORT.created.orderNumbers.length,
      pendingReviews: REPORT.created.reviewIds.length,
    });
    return;
  }

  // apply 직후 id가 없을 수 있음 → 이번 실행 주문번호로만 매칭해 id 보강 (다른 주문 삭제 금지)
  if (REPORT.created.orderNumbers.length && REPORT.created.orderIds.length < REPORT.created.orderNumbers.length) {
    try {
      const list = vercelCurl("/api/admin/orders", { cookie: adminCookie });
      const mine = (list.data?.orders || []).filter((o) => REPORT.created.orderNumbers.includes(o.orderNumber));
      for (const o of mine) {
        if (o?.id && !REPORT.created.orderIds.includes(o.id)) REPORT.created.orderIds.push(o.id);
      }
    } catch {
      /* continue with known ids */
    }
  }

  let ordersCleaned = 0;
  let reviewsCleaned = 0;
  for (const id of [...REPORT.created.orderIds]) {
    try {
      const del = vercelCurl("/api/admin/orders", { method: "DELETE", cookie: adminCookie, body: { id } });
      if (del.data?.ok) {
        ordersCleaned += 1;
        REPORT.created.orderIds = REPORT.created.orderIds.filter((x) => x !== id);
      }
    } catch {
      /* continue */
    }
  }
  for (const id of [...REPORT.created.reviewIds]) {
    try {
      const del = vercelCurl("/api/admin/reviews", { method: "DELETE", cookie: adminCookie, body: { id } });
      if (del.data?.ok) {
        reviewsCleaned += 1;
        REPORT.created.reviewIds = REPORT.created.reviewIds.filter((x) => x !== id);
      }
    } catch {
      /* continue */
    }
  }
  check("cleanup_this_run", REPORT.created.orderIds.length === 0 && REPORT.created.reviewIds.length === 0 ? "pass" : "fail", {
    ordersCleaned,
    reviewsCleaned,
    leftoverOrders: REPORT.created.orderIds.length,
    leftoverReviews: REPORT.created.reviewIds.length,
    note: "only_ids_created_in_this_run",
  });
}

async function runE2E() {
try {
  assertDeployTarget();

  {
    const ping = vercelCurl("/api/reviews");
    if (!(ping.data && ping.data.ok === true)) {
      check("preflight_api", "fail", { httpStatus: ping.status });
      throw Object.assign(new Error("preview_api_unreachable"), { code: "ABORT" });
    }
    assertSafePayload(ping.data, "preflight_reviews");
    check("preflight_api", "pass", { httpStatus: ping.status || 200 });
  }

  if (process.env.ADMIN_PASSWORD && !process.env.PREVIEW_ADMIN_PASSWORD) {
    check("no_admin_password_fallback", "pass", { note: "ADMIN_PASSWORD present but ignored" });
  }
  const adminPassword = String(process.env.PREVIEW_ADMIN_PASSWORD || "").trim();
  if (!adminPassword || /SENSITIVE|change-me/i.test(adminPassword)) {
    check("preview_store_gate", "fail", { reason: "preview_admin_password_unavailable" });
    throw Object.assign(new Error("preview_store_not_confirmed_without_admin"), { code: "ABORT" });
  }
  check("preview_admin_password_only", "pass");

  {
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
    });
    if (login.data?.authenticated === true && login.cookie.includes("dalbit_admin_session")) {
      adminCookie = login.cookie;
      check("admin_login", "pass", { cookieSet: true });
    } else {
      check("admin_login", "fail", { httpStatus: login.status });
      throw Object.assign(new Error("preview_admin_login_failed"), { code: "ABORT" });
    }

    const list = vercelCurl("/api/admin/orders", { cookie: adminCookie });
    assertSafePayload(list.data, "admin_orders_preflight");
    const persistence = list.data?.persistence || {};
    const sourceOk = persistence.source === "PREVIEW_BLOB";
    const rootOk = persistence.root === "dalbit-preview-store";
    const modeOk =
      persistence.mode === "blob-cas" || persistence.mode === "blob-pointer-cas";
    check("admin_orders_list_preflight", list.data?.ok === true ? "pass" : "fail", { httpStatus: list.status });
    check("preview_store_only", sourceOk && rootOk && modeOk ? "pass" : "fail", {
      source: persistence.source || null,
      root: persistence.root || null,
      mode: persistence.mode || null,
    });
    check("no_production_blob_fallback", persistence.source === "PREVIEW_BLOB" ? "pass" : "fail");
    if (!(sourceOk && rootOk && modeOk && list.data?.ok)) {
      throw Object.assign(new Error("preview_store_gate_failed"), { code: "ABORT" });
    }
    previewStoreConfirmed = true;
    check("preview_store_gate", "pass");
  }

  const runId = randomUUID();
  REPORT.runIdFingerprint = fingerprint(runId);
  const customers = buildRunCustomers(runId);
  assertCustomersUniqueAfterNormalize(customers);
  check("run_identities_unique_after_normalize", "pass", {
    count: customers.length,
    runIdFingerprint: REPORT.runIdFingerprint,
  });

  const applied = [];

  function applyBodyFor(c) {
    return {
      customerName: c.name,
      identity: c.identity,
      productId: c.productId,
      selected: c.productId === "triple" ? ["career", "love", "money"] : c.productId === "dual" ? ["compat"] : ["career"],
    };
  }

  function tryRecoverDuplicateApplication(c, res, label) {
    const classified = classifyHttp409(res.data, res.status);
    if (classified.kind !== "duplicate_application" || !res.data?.existingOrderNumber) {
      return { recovered: false, classified };
    }
    const existingOrderNumber = res.data.existingOrderNumber;
    const looked = vercelCurl("/api/orders/lookup", {
      method: "POST",
      body: { orderNumber: existingOrderNumber, identity: c.identity },
    });
    const ownership = interpretDuplicateOwnership({
      lookupOk: looked.data?.ok === true && looked.data?.order?.orderNumber === existingOrderNumber,
      lookupAmount: looked.data?.order?.amount,
      expectedAmount: c.amount,
      existingOrderNumber,
    });
    if (!ownership.ownedByThisRun) {
      return { recovered: false, classified, ownership };
    }
    assertSafePayload(looked.data, label, [c.name, c.identity]);
    return {
      recovered: true,
      classified,
      ownership,
      orderNumber: existingOrderNumber,
      amount: looked.data?.order?.amount,
      existingOrderFingerprint: classified.existingOrderFingerprint || null,
    };
  }

  for (const c of customers) {
    check(`apply_${c.productId}_identity_meta`, "pass", c.identityMeta);

    let res = vercelCurl("/api/orders/apply", {
      method: "POST",
      body: applyBodyFor(c),
    });

    // 504: 저장 여부를 동일 identity 재신청으로 확인 (서버 dedupe 유지)
    if (isGatewayTimeout(res.status, res.data)) {
      check(`apply_${c.productId}_timeout`, "fail", {
        httpStatus: res.status,
        note: "attempting_same_identity_recovery",
      });
      const retry = vercelCurl("/api/orders/apply", {
        method: "POST",
        body: applyBodyFor(c),
      });

      if (retry.data?.ok === true && retry.data?.order?.orderNumber && Number(retry.data.order.amount) === c.amount) {
        const recovery = interpretTimeoutRecovery({
          retryStatus: retry.status,
          retryCreated: true,
          ownership: null,
        });
        assertSafePayload(retry.data, `apply_${c.productId}_504_create`, [c.name, c.identity]);
        check(`apply_${c.productId}`, "pass", {
          httpStatus: retry.status,
          recoveredFrom504: true,
          recoveryMode: recovery.mode,
          amount: retry.data.order.amount,
          expectedAmount: c.amount,
          orderNumberSet: true,
          note: "timeout_then_created_prev_likely_not_persisted",
        });
        applied.push({ ...c, orderNumber: retry.data.order.orderNumber });
        REPORT.created.orderNumbers.push(retry.data.order.orderNumber);
        check(`apply_${c.productId}_pii`, "pass");
        continue;
      }

      if (retry.status === 409 || retry.data?.existingOrderNumber) {
        const dup = tryRecoverDuplicateApplication(c, retry, `apply_${c.productId}_504_dedupe`);
        const recovery = interpretTimeoutRecovery({
          retryStatus: retry.status,
          retryCreated: false,
          ownership: dup.ownership,
        });
        if (dup.recovered && recovery.ok) {
          check(`apply_${c.productId}`, "pass", {
            httpStatus: retry.status,
            recoveredFrom504: true,
            recoveryMode: recovery.mode,
            conflictKind: dup.classified?.kind,
            ownershipReason: dup.ownership?.reason,
            amount: dup.amount,
            expectedAmount: c.amount,
            orderNumberSet: true,
            existingOrderFingerprint: dup.existingOrderFingerprint,
            note: "timeout_but_order_persisted_dedupe_owned",
          });
          applied.push({ ...c, orderNumber: dup.orderNumber });
          REPORT.created.orderNumbers.push(dup.orderNumber);
          check(`apply_${c.productId}_pii`, "pass");
          continue;
        }
      }

      check(`apply_${c.productId}_504_recovery`, "fail", {
        httpStatus: retry.status,
        recoveryMode: interpretTimeoutRecovery({
          retryStatus: retry.status,
          retryCreated: false,
          ownership: null,
        }).mode,
      });
      throw Object.assign(new Error("apply_timeout_unrecovered"), {
        code: "ABORT",
        productId: c.productId,
      });
    }

    if (res.status === 409 || (res.data?.ok === false && (res.data?.existingOrderNumber || res.data?.code === "STORAGE_CONFLICT"))) {
      const dup = tryRecoverDuplicateApplication(c, res, `apply_${c.productId}_409_recover`);
      if (dup.recovered) {
        check(`apply_${c.productId}`, "pass", {
          httpStatus: res.status,
          recoveredFrom409: true,
          conflictKind: dup.classified?.kind,
          ownershipReason: dup.ownership?.reason,
          amount: dup.amount,
          expectedAmount: c.amount,
          orderNumberSet: true,
          existingOrderFingerprint: dup.existingOrderFingerprint,
          note: "server_dedupe_ok_transport_duplicate_post",
        });
        applied.push({ ...c, orderNumber: dup.orderNumber });
        REPORT.created.orderNumbers.push(dup.orderNumber);
        check(`apply_${c.productId}_pii`, "pass");
        continue;
      }
      check(`apply_${c.productId}_409`, "fail", {
        httpStatus: res.status,
        conflictKind: dup.classified?.kind || classifyHttp409(res.data, res.status).kind,
        ownershipReason: dup.ownership?.reason || null,
        existingOrderFingerprint: dup.classified?.existingOrderFingerprint || null,
        expectedAmount: c.amount,
        identityMeta: c.identityMeta,
      });
      throw Object.assign(new Error("apply_conflict_409"), {
        code: "ABORT",
        conflictKind: dup.classified?.kind,
        productId: c.productId,
      });
    }

    assertSafePayload(res.data, `apply_${c.productId}`, [c.name, c.identity]);
    const order = res.data?.order;
    const pass =
      res.data?.ok === true && Boolean(order?.orderNumber) && Number(order?.amount) === c.amount;
    check(`apply_${c.productId}`, pass ? "pass" : "fail", {
      httpStatus: res.status,
      amount: order?.amount,
      expectedAmount: c.amount,
      orderNumberSet: Boolean(order?.orderNumber),
      persistDurable: res.data?.persist?.durable ?? null,
      persistPath: res.data?.persist?.path || null,
    });
    if (!pass) {
      throw Object.assign(new Error("apply_failed"), { code: "ABORT", productId: c.productId });
    }
    applied.push({ ...c, orderNumber: order.orderNumber });
    REPORT.created.orderNumbers.push(order.orderNumber);
    check(`apply_${c.productId}_pii`, "pass");
  }

  {
    const amounts = applied.map((a) => a.amount).sort((a, b) => a - b);
    check("price_matrix", amounts.join(",") === "8000,19000,29000,55000" ? "pass" : "fail", { amounts });
    if (amounts.join(",") !== "8000,19000,29000,55000") {
      throw Object.assign(new Error("price_matrix_mismatch"), { code: "ABORT" });
    }
  }

  // 동시 주문: 서로 다른 identity·상품을 병렬 신청 — CAS 충돌 시 1회 재시도, 유실 없이 둘 다 조회 가능해야 함
  {
    const concurrentStamp = randomUUID().replace(/-/g, "").toLowerCase();
    const concurrentCustomers = [
      {
        productId: "single",
        amount: 8000,
        name: `E2E동A${concurrentStamp.slice(0, 8)}`,
        identity: `e2econcurra${concurrentStamp}`,
      },
      {
        productId: "full",
        amount: 29000,
        name: `E2E동B${concurrentStamp.slice(0, 8)}`,
        identity: `e2econcurrb${concurrentStamp}`,
      },
    ];
    assertCustomersUniqueAfterNormalize(concurrentCustomers);

    const parallel = await Promise.all(
      concurrentCustomers.map((c) =>
        vercelCurlAsync("/api/orders/apply", { method: "POST", body: applyBodyFor(c) }).then((res) => ({ c, res })),
      ),
    );

    const concurrentApplied = [];
    for (const { c, res: first } of parallel) {
      let res = first;
      if (res.status === 409 && String(res.data?.code || "") === "STORAGE_CONFLICT") {
        check(`concurrent_apply_${c.productId}_cas_retry`, "pass", { note: "storage_conflict_then_retry" });
        res = vercelCurl("/api/orders/apply", { method: "POST", body: applyBodyFor(c) });
      }
      if (isGatewayTimeout(res.status, res.data)) {
        const retry = vercelCurl("/api/orders/apply", { method: "POST", body: applyBodyFor(c) });
        if (retry.data?.ok && retry.data?.order?.orderNumber) {
          res = retry;
        } else if (retry.status === 409 || retry.data?.existingOrderNumber) {
          const dup = tryRecoverDuplicateApplication(c, retry, `concurrent_${c.productId}_504`);
          if (dup.recovered) {
            concurrentApplied.push({ ...c, orderNumber: dup.orderNumber });
            REPORT.created.orderNumbers.push(dup.orderNumber);
            check(`concurrent_apply_${c.productId}`, "pass", {
              recoveredFrom504: true,
              amount: dup.amount,
            });
            continue;
          }
        }
        check(`concurrent_apply_${c.productId}`, "fail", { httpStatus: res.status, note: "timeout_unrecovered" });
        throw Object.assign(new Error("concurrent_apply_timeout"), { code: "ABORT", productId: c.productId });
      }
      if (res.status === 409 || res.data?.existingOrderNumber) {
        const dup = tryRecoverDuplicateApplication(c, res, `concurrent_${c.productId}_409`);
        if (dup.recovered) {
          concurrentApplied.push({ ...c, orderNumber: dup.orderNumber });
          REPORT.created.orderNumbers.push(dup.orderNumber);
          check(`concurrent_apply_${c.productId}`, "pass", { recoveredFrom409: true, amount: dup.amount });
          continue;
        }
        check(`concurrent_apply_${c.productId}`, "fail", {
          httpStatus: res.status,
          conflictKind: dup.classified?.kind,
        });
        throw Object.assign(new Error("concurrent_apply_conflict"), { code: "ABORT", productId: c.productId });
      }
      assertSafePayload(res.data, `concurrent_apply_${c.productId}`, [c.name, c.identity]);
      const order = res.data?.order;
      const ok = res.data?.ok === true && Boolean(order?.orderNumber) && Number(order?.amount) === c.amount;
      check(`concurrent_apply_${c.productId}`, ok ? "pass" : "fail", {
        httpStatus: res.status,
        amount: order?.amount,
        expectedAmount: c.amount,
      });
      if (!ok) {
        throw Object.assign(new Error("concurrent_apply_failed"), { code: "ABORT", productId: c.productId });
      }
      concurrentApplied.push({ ...c, orderNumber: order.orderNumber });
      REPORT.created.orderNumbers.push(order.orderNumber);
      check(`concurrent_apply_${c.productId}_pii`, "pass");
    }

    if (concurrentApplied.length !== 2) {
      check("concurrent_no_loss", "fail", { kept: concurrentApplied.length });
      throw Object.assign(new Error("concurrent_order_loss"), { code: "ABORT" });
    }

    for (const a of concurrentApplied) {
      const looked = vercelCurl("/api/orders/lookup", {
        method: "POST",
        body: { orderNumber: a.orderNumber, identity: a.identity },
      });
      assertSafePayload(looked.data, `concurrent_lookup_${a.productId}`, [a.name, a.identity]);
      const ok = looked.data?.ok && looked.data?.order?.orderNumber === a.orderNumber;
      check(`concurrent_lookup_${a.productId}`, ok ? "pass" : "fail", { httpStatus: looked.status });
      if (!ok) {
        throw Object.assign(new Error("concurrent_lookup_failed"), { code: "ABORT", productId: a.productId });
      }
    }
    check("concurrent_no_loss", "pass", { count: concurrentApplied.length });
    applied.push(...concurrentApplied);
  }

  for (const a of applied) {
    const res = vercelCurl("/api/orders/lookup", {
      method: "POST",
      body: { orderNumber: a.orderNumber, identity: a.identity },
    });
    assertSafePayload(res.data, `lookup_${a.productId}`, [a.name, a.identity]);
    check(
      `lookup_ok_${a.productId}`,
      res.data?.ok && res.data?.order?.orderNumber === a.orderNumber ? "pass" : "fail",
      { httpStatus: res.status },
    );
    if (!(res.data?.ok && res.data?.order?.orderNumber === a.orderNumber)) {
      throw Object.assign(new Error("lookup_failed"), { code: "ABORT" });
    }
  }

  {
    const res = vercelCurl("/api/orders/lookup", {
      method: "POST",
      body: { orderNumber: applied[0].orderNumber, identity: applied[1].identity },
    });
    check("lookup_wrong_identity_blocked", res.data?.ok !== true ? "pass" : "fail", { httpStatus: res.status });
    if (res.data?.ok === true) {
      throw Object.assign(new Error("lookup_wrong_identity_allowed"), { code: "ABORT" });
    }
  }

  {
    const list = vercelCurl("/api/admin/orders", { cookie: adminCookie });
    assertSafePayload(list.data, "admin_orders_list");
    check("admin_orders_list", list.data?.ok === true ? "pass" : "fail", {
      httpStatus: list.status,
      count: list.data?.orders?.length,
    });
    const persistence = list.data?.persistence || {};
    check(
      "preview_store_still",
      persistence.source === "PREVIEW_BLOB" && persistence.root === "dalbit-preview-store" ? "pass" : "fail",
      { source: persistence.source || null, root: persistence.root || null },
    );
    if (persistence.source !== "PREVIEW_BLOB") {
      previewStoreConfirmed = false;
      throw Object.assign(new Error("preview_store_changed_mid_test"), { code: "ABORT" });
    }

    const ours = (list.data?.orders || []).filter((o) => REPORT.created.orderNumbers.includes(o.orderNumber));
    for (const o of ours) {
      if (!REPORT.created.orderIds.includes(o.id)) REPORT.created.orderIds.push(o.id);
      assertSafePayload(
        o,
        `admin_row_${o.productId}`,
        customers.map((c) => c.identity),
      );
    }

    if (!ours[0]?.id) throw Object.assign(new Error("admin_order_id_missing"), { code: "ABORT" });
    const upd = vercelCurl("/api/admin/orders", {
      method: "PATCH",
      cookie: adminCookie,
      body: { id: ours[0].id, status: "analyzing" },
    });
    assertSafePayload(upd.data, "admin_status_update");
    check("admin_status_update", upd.data?.order?.status === "analyzing" ? "pass" : "fail", {
      httpStatus: upd.status,
      newStatus: upd.data?.order?.status,
    });
    const again = vercelCurl("/api/admin/orders", { cookie: adminCookie });
    const found = (again.data?.orders || []).find((o) => o.id === ours[0].id);
    check("admin_status_persisted", found?.status === "analyzing" ? "pass" : "fail", {
      statusValue: found?.status,
    });
    if (found?.status !== "analyzing") {
      throw Object.assign(new Error("admin_status_not_persisted"), { code: "ABORT" });
    }

    const revCreate = vercelCurl("/api/admin/reviews", {
      method: "POST",
      cookie: adminCookie,
      body: {
        displayName: `E2E후기${REPORT.runIdFingerprint}`,
        stars: 5,
        productId: "full",
        body: "프리뷰 E2E 테스트 후기입니다. 실제 고객 아님.",
        published: false,
      },
    });
    assertSafePayload(revCreate.data, "review_create");
    const reviewId = revCreate.data?.review?.id;
    check("review_create", Boolean(reviewId) ? "pass" : "fail", {
      httpStatus: revCreate.status,
      code: revCreate.data?.code || null,
      conflictKind: classifyHttp409(revCreate.data, revCreate.status).kind,
    });
    if (!reviewId) throw Object.assign(new Error("review_create_failed"), { code: "ABORT" });
    REPORT.created.reviewIds.push(reviewId);

    const pub = vercelCurl("/api/admin/reviews", {
      method: "PATCH",
      cookie: adminCookie,
      body: { id: reviewId, published: true },
    });
    assertSafePayload(pub.data, "review_publish");
    check("review_publish", pub.data?.review?.published === true ? "pass" : "fail", { httpStatus: pub.status });

    const publicList = vercelCurl("/api/reviews");
    assertSafePayload(publicList.data, "reviews_public");
    check(
      "review_public_visible",
      (publicList.data?.reviews || []).some((r) => r.id === reviewId) ? "pass" : "fail",
    );

    const del = vercelCurl("/api/admin/reviews", {
      method: "DELETE",
      cookie: adminCookie,
      body: { id: reviewId },
    });
    assertSafePayload(del.data, "review_delete");
    check("review_delete", del.data?.ok === true ? "pass" : "fail", { httpStatus: del.status });
    REPORT.created.reviewIds = REPORT.created.reviewIds.filter((id) => id !== reviewId);
    const publicAfter = vercelCurl("/api/reviews");
    check(
      "review_gone_after_delete",
      !(publicAfter.data?.reviews || []).some((r) => r.id === reviewId) ? "pass" : "fail",
    );
  }
} catch (cause) {
  exitCode = 2;
  REPORT.ok = false;
  const conflictKind = cause?.conflictKind || null;
  check("aborted", "fail", {
    reason: cause instanceof Error ? cause.message : String(cause),
    ...(conflictKind ? { conflictKind } : {}),
  });
} finally {
  try {
    cleanupThisRunOnly();
  } catch (cleanupErr) {
    check("cleanup_error", "fail", {
      reason: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
    });
    exitCode = exitCode || 1;
  }

  REPORT.summary = {
    pass: REPORT.checks.filter((c) => c.status === "pass").length,
    fail: REPORT.checks.filter((c) => c.status === "fail").length,
  };
  if (REPORT.created.orderIds.length || REPORT.created.orderNumbers.length) {
    REPORT.created.orderNumberFingerprints = REPORT.created.orderNumbers.map((n) => fingerprint(n));
  }
  // 원문 주문번호는 리포트에서 제거
  REPORT.created.orderNumbers = undefined;
  const printed = redact(REPORT);
  console.log(printed);
  try {
    const outPath = path.join(process.cwd(), "output", "e2e-preview-last.json");
    writeFileSync(outPath, `${printed}\n`, "utf8");
  } catch {
    /* 리포트 파일 실패는 E2E 판정을 바꾸지 않음 */
  }
  clearPreviewPassword();
  process.exit(exitCode || (REPORT.checks.some((c) => c.status === "fail") ? 1 : 0));
}
}

await runE2E();
