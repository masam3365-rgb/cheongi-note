/**
 * JSON 문서 영속 저장.
 * - 로컬: data/<name>.json
 * - Vercel Blob(private): 문서 본체 + revision/casCommit CAS + ifMatch 조건부 put + useCache:false get
 * - index(doc)를 ifMatch CAS로 먼저 커밋·검증한 뒤, 변경분 items/{id}.json 기록(실패 시 pending 재동기화)
 * - Production: BLOB_* (RW token) + dalbit-store/
 * - Preview: PREVIEW_BLOB_STORE_ID + Vercel OIDC + dalbit-preview-store/ (RW 토큰 불필요)
 * - Preview는 운영 BLOB_* 로 대체·폴백하지 않음
 * - 인스턴스 메모리 락만으로 안전하다고 보지 않음 — ifMatch + consistent read + commitToken 검증 필수
 *
 * Preview 실측(2026-12-12): 장기 orders.json 에서 get(CDN) ETag ≠ head(API) ETag 가 sticky 가능.
 * → ifMatch 는 API ETag 공간. get ETag 단독 ifMatch 는 반복 precondition 실패.
 * 방안 1 가드: get·head ETag 정규화 문자열이 동일할 때만 head 원문 ETag 를 ifMatch 에 사용.
 * size·uploadedAt·head 안정성만으로 head ETag 채택 금지(동일 크기·다른 본문 + stale GET 유실 위험).
 * sticky unpaired 를 CAS_MAX_ATTEMPTS 끝까지 돌리지 않음 → 15s 함수 타임아웃(504) 방지, 409로 조기 종료.
 * 첫 주문: 조건부 put 성공 후 verify RYW 를 mutate 재시도로 오인하지 않음(accept_put / verify-only).
 * Preview orders·reviews 방안 2: {name}/v2/pointer + snapshots (monolith json 삭제·덮어쓰기 금지, 전환 후 쓰기 폴백 금지).
 * DALBIT_PREVIEW_MONOLITH_CAS=1 → Preview 에서도 pointer off(운영 monolith 재현 전용). Production 에는 설정하지 않음.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  decidePointerBootstrap,
  gateStorageWriteFreeze,
  planMigrateMonolithToPointer,
  planPointerCasWrite,
  verifyMigrationInventories,
  verifySnapshotAgainstPointer,
} from "./blobPointerCasDesign.mjs";

const DATA_DIR = path.join(process.cwd(), "data");
const CAS_MAX_ATTEMPTS = 8;
/** put 성공 후 read-your-write 지연 대비 — mutate 재시도(중복 insert) 금지 */
const CAS_VERIFY_MAX_ATTEMPTS = 6;

/** Production 전용 Blob 루트 — 변경·이관 금지 */
export const BLOB_ROOT_PRODUCTION = "dalbit-store";
/** Preview 전용 Blob 루트 — 테스트 데이터만 */
export const BLOB_ROOT_PREVIEW = "dalbit-preview-store";
/**
 * Preview pointer-off(monolith CAS) 재현 전용 루트.
 * dalbit-preview-store(pointer) 와 경로 격리. Production 루트 사용 금지.
 */
export const BLOB_ROOT_PREVIEW_MONOLITH = "dalbit-preview-monolith-store";
/** vercel dev 등 development 환경 */
export const BLOB_ROOT_DEVELOPMENT = "dalbit-dev-store";

/** @type {Map<string, Promise<unknown>>} */
const locks = new Map();

function envTrim(key) {
  return String(process.env[key] || "").trim();
}

function currentVercelEnv() {
  return envTrim("VERCEL_ENV").toLowerCase();
}

/**
 * Preview 전용 monolith CAS 강제.
 * Production 에서는 절대 true 가 되면 안 됨(운영 pointer/env 변경 없음).
 * 배포: --env 와 --build-env 모두 DALBIT_PREVIEW_MONOLITH_CAS=1 (PowerShell 따옴표 필수).
 */
export function isPreviewMonolithCasForced() {
  if (currentVercelEnv() === "production") return false;
  return envTrim("DALBIT_PREVIEW_MONOLITH_CAS") === "1";
}

/**
 * VERCEL_ENV 기준으로 Blob 저장 루트를 결정한다.
 * - production → dalbit-store (기존 운영 경로 유지)
 * - preview → dalbit-preview-store
 * - preview + DALBIT_PREVIEW_MONOLITH_CAS=1 → dalbit-preview-monolith-store (pointer 데이터 격리)
 * - development → dalbit-dev-store
 * - 로컬(비 Vercel): 루트 null → 로컬 파일. Blob을 쓰려면 DALBIT_BLOB_ROOT(운영 루트 제외)
 * - Vercel인데 환경 판별 실패 → ok:false (저장 차단)
 *
 * @returns {{ ok: boolean, env: string, root: string | null, reason?: string }}
 */
export function resolveBlobStoreRoot() {
  const vercelEnv = currentVercelEnv();

  if (vercelEnv === "production") {
    return { ok: true, env: "production", root: BLOB_ROOT_PRODUCTION };
  }
  if (vercelEnv === "preview") {
    if (isPreviewMonolithCasForced()) {
      return { ok: true, env: "preview", root: BLOB_ROOT_PREVIEW_MONOLITH };
    }
    return { ok: true, env: "preview", root: BLOB_ROOT_PREVIEW };
  }
  if (vercelEnv === "development") {
    return { ok: true, env: "development", root: BLOB_ROOT_DEVELOPMENT };
  }

  const onVercel = Boolean(process.env.VERCEL);
  if (onVercel) {
    return {
      ok: false,
      env: vercelEnv || "unknown",
      root: null,
      reason: "vercel_env_unresolved",
    };
  }

  // 로컬: 명시적 격리 루트만 Blob에 허용(운영 dalbit-store 금지)
  const override = envTrim("DALBIT_BLOB_ROOT").replace(/\/+$/, "");
  if (override) {
    if (override === BLOB_ROOT_PRODUCTION || override.startsWith(`${BLOB_ROOT_PRODUCTION}/`)) {
      return {
        ok: false,
        env: "local",
        root: null,
        reason: "local_override_blocks_production_root",
      };
    }
    return { ok: true, env: "local-override", root: override };
  }

  if (vercelEnv) {
    return {
      ok: false,
      env: vercelEnv,
      root: null,
      reason: "local_vercel_env_unsupported",
    };
  }

  return { ok: true, env: "local", root: null };
}

/**
 * 환경별 Blob 자격 증명.
 * Preview → PREVIEW_BLOB_STORE_ID + OIDC (RW 토큰 선택). BLOB_* 폴백 금지.
 * Production → BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID
 *
 * @returns {{
 *   ok: boolean,
 *   env: string,
 *   root: string | null,
 *   token: string | null,
 *   storeId: string | null,
 *   source: string | null,
 *   authMode?: "oidc" | "rw_token" | null,
 *   reason?: string,
 * }}
 */
export function resolveBlobCredentials() {
  const rootInfo = resolveBlobStoreRoot();
  if (!rootInfo.ok) {
    return {
      ok: false,
      env: rootInfo.env,
      root: null,
      token: null,
      storeId: null,
      source: null,
      authMode: null,
      reason: rootInfo.reason || "vercel_env_unresolved",
    };
  }

  if (!rootInfo.root) {
    return {
      ok: true,
      env: rootInfo.env,
      root: null,
      token: null,
      storeId: null,
      source: null,
      authMode: null,
    };
  }

  if (rootInfo.env === "preview") {
    const token = envTrim("PREVIEW_BLOB_READ_WRITE_TOKEN");
    const storeId = envTrim("PREVIEW_BLOB_STORE_ID");
    const productionStoreId = envTrim("BLOB_STORE_ID");
    if (!storeId) {
      return {
        ok: false,
        env: "preview",
        root: rootInfo.root,
        token: null,
        storeId: null,
        source: null,
        authMode: null,
        reason: "preview_blob_creds_missing",
      };
    }
    if (productionStoreId && storeId === productionStoreId) {
      return {
        ok: false,
        env: "preview",
        root: rootInfo.root,
        token: null,
        storeId: null,
        source: null,
        authMode: null,
        reason: "preview_store_id_collides_with_production",
      };
    }
    // Preview: RW 토큰이 있으면 사용 가능하나, 없어도 OIDC(storeId)로 충분
    return {
      ok: true,
      env: "preview",
      root: rootInfo.root,
      token: token || null,
      storeId,
      source: "PREVIEW_BLOB",
      authMode: token ? "rw_token" : "oidc",
    };
  }

  if (rootInfo.env === "production" || rootInfo.env === "development") {
    const token = envTrim("BLOB_READ_WRITE_TOKEN");
    const storeId = envTrim("BLOB_STORE_ID");
    if (!token || !storeId) {
      return {
        ok: false,
        env: rootInfo.env,
        root: rootInfo.root,
        token: null,
        storeId: null,
        source: null,
        authMode: null,
        reason: "production_blob_creds_missing",
      };
    }
    return {
      ok: true,
      env: rootInfo.env,
      root: rootInfo.root,
      token,
      storeId,
      source: "BLOB",
      authMode: "rw_token",
    };
  }

  // 로컬 격리 루트: Preview 전용 토큰만 허용(운영 BLOB_* 폴백 금지). OIDC는 Vercel 런타임 전용.
  if (rootInfo.env === "local-override") {
    const token = envTrim("PREVIEW_BLOB_READ_WRITE_TOKEN");
    const storeId = envTrim("PREVIEW_BLOB_STORE_ID");
    if (!token || !storeId) {
      return {
        ok: false,
        env: rootInfo.env,
        root: rootInfo.root,
        token: null,
        storeId: null,
        source: null,
        authMode: null,
        reason: "local_preview_blob_creds_missing",
      };
    }
    const productionStoreId = envTrim("BLOB_STORE_ID");
    if (productionStoreId && storeId === productionStoreId) {
      return {
        ok: false,
        env: rootInfo.env,
        root: rootInfo.root,
        token: null,
        storeId: null,
        source: null,
        authMode: null,
        reason: "preview_store_id_collides_with_production",
      };
    }
    return {
      ok: true,
      env: rootInfo.env,
      root: rootInfo.root,
      token,
      storeId,
      source: "PREVIEW_BLOB",
      authMode: "rw_token",
    };
  }

  return {
    ok: false,
    env: rootInfo.env,
    root: rootInfo.root,
    token: null,
    storeId: null,
    source: null,
    authMode: null,
    reason: "blob_creds_unresolved",
  };
}

/** Preview OIDC는 token 없이 storeId만으로 사용 가능. Production은 token 필수. */
export function hasUsableBlobCredentials(creds) {
  if (!creds?.ok || !creds.storeId) return false;
  if (creds.env === "preview") return true;
  return Boolean(creds.token);
}

function storageEnvError(resolved) {
  const reason = resolved?.reason || "unresolved";
  const messages = {
    preview_blob_creds_missing:
      "Preview 전용 PREVIEW_BLOB_STORE_ID 가 없어 주문·후기를 저장·조회하지 않습니다. 운영 BLOB_* 로 대체하지 않습니다.",
    preview_store_id_collides_with_production:
      "Preview Store ID가 운영 Store ID와 같아 저장·조회를 차단했습니다. Preview 전용 스토어를 연결해 주세요.",
    production_blob_creds_missing:
      "Production Blob(BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID)가 없어 주문·후기를 저장·조회하지 않습니다.",
    local_preview_blob_creds_missing:
      "로컬 Blob 격리 테스트에는 PREVIEW_BLOB_READ_WRITE_TOKEN / PREVIEW_BLOB_STORE_ID 가 필요합니다. 운영 BLOB_* 로 대체하지 않습니다.",
  };
  const err = new Error(
    messages[reason] ||
      "저장 환경을 판별하지 못해 주문·후기를 저장하지 않습니다. Preview는 PREVIEW_BLOB_STORE_ID(+OIDC) + dalbit-preview-store, Production은 BLOB_* + dalbit-store만 사용합니다.",
  );
  err.status = 503;
  err.code = reason.startsWith("preview_") || reason.startsWith("local_preview_") || reason === "production_blob_creds_missing"
    ? "STORAGE_BLOB_CREDS_INVALID"
    : "STORAGE_ENV_UNRESOLVED";
  err.details = { env: resolved?.env, reason };
  return err;
}

/** @deprecated 자격 증명 판별은 resolveBlobCredentials / blobPersistenceActive 사용 */
export function blobEnabled() {
  const creds = resolveBlobCredentials();
  return hasUsableBlobCredentials(creds);
}

/** Blob private 경로를 실제로 사용할지 */
export function blobPersistenceActive() {
  const creds = resolveBlobCredentials();
  return Boolean(creds.ok && creds.root && hasUsableBlobCredentials(creds));
}

export function assertDurableWritesAllowed() {
  const freeze = gateStorageWriteFreeze();
  if (!freeze.ok) {
    const err = new Error(freeze.message || "storage write freeze");
    err.status = 503;
    err.code = freeze.code || "STORAGE_WRITE_FREEZE";
    throw err;
  }

  if (process.env.VERCEL) {
    const creds = resolveBlobCredentials();
    if (!creds.ok || !creds.root || !hasUsableBlobCredentials(creds)) {
      throw storageEnvError(creds);
    }
    return;
  }

  const rootInfo = resolveBlobStoreRoot();
  if (!rootInfo.ok) throw storageEnvError(rootInfo);
  if (rootInfo.root) {
    const creds = resolveBlobCredentials();
    if (!hasUsableBlobCredentials(creds)) throw storageEnvError(creds);
  }
}

function requireBlobCredentials() {
  const creds = resolveBlobCredentials();
  if (!creds.ok || !creds.root || !hasUsableBlobCredentials(creds)) throw storageEnvError(creds);
  return creds;
}

function requireBlobRoot() {
  return requireBlobCredentials().root;
}

/**
 * SDK 인증 옵션.
 * Preview OIDC: storeId만 전달 (token 생략 → VERCEL_OIDC_TOKEN).
 * Production: token+storeId 명시 (기존 유지).
 * 운영 BLOB_STORE_ID 로 폴백하지 않음.
 */
export function resolveBlobSdkAuth(creds = requireBlobCredentials()) {
  if (!hasUsableBlobCredentials(creds)) {
    throw storageEnvError(creds);
  }
  if (creds.env === "preview" && !creds.token) {
    return { storeId: creds.storeId };
  }
  return {
    token: creds.token,
    storeId: creds.storeId,
  };
}

function blobAuthOptions(creds = requireBlobCredentials()) {
  return resolveBlobSdkAuth(creds);
}

function dataDirectory() {
  const override = !process.env.VERCEL ? String(process.env.DALBIT_DATA_DIR || "").trim() : "";
  return override ? path.resolve(override) : DATA_DIR;
}

function localPath(name) {
  return path.join(dataDirectory(), `${name}.json`);
}

function tmpPath(name) {
  return path.join("/tmp", `cheongi-${name}.json`);
}

function blobDocPath(name, root = requireBlobRoot()) {
  return `${root}/${name}.json`;
}

function blobItemPath(name, id, root = requireBlobRoot()) {
  return `${root}/${name}/items/${id}.json`;
}

/** doc 커밋 후 item 동기화 실패 시 복구 큐 (주문 원문 없음 — id만) */
function blobItemPendingPath(name, root = requireBlobRoot()) {
  return `${root}/${name}.item-pending.json`;
}

/** Preview 방안 2 — monolith `{name}.json` 과 분리된 pointer/snapshot */
function blobPointerPath(name, root = requireBlobRoot()) {
  return `${root}/${name}/v2/pointer.json`;
}

function blobSnapshotPath(name, snapshotId, root = requireBlobRoot()) {
  return `${root}/${name}/v2/snapshots/${String(snapshotId)}.json`;
}

/** Preview 환경 orders·reviews 만 포인터 CAS (Production monolith 유지) */
export function usePreviewPointerCas(name) {
  const n = String(name);
  if (n !== "orders" && n !== "reviews") return false;
  if (!blobPersistenceActive()) return false;
  // Preview monolith 재현: pointer off + 격리 루트. Production 에서는 isPreviewMonolithCasForced()===false.
  if (isPreviewMonolithCasForced()) return false;
  return resolveBlobStoreRoot().env === "preview";
}

/** @deprecated use usePreviewPointerCas */
export function usePreviewOrdersPointerCas(name) {
  return usePreviewPointerCas(name) && String(name) === "orders";
}

async function readLocal(filePath) {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function streamToText(stream) {
  if (!stream) return "";
  return new Response(stream).text();
}

/** ETag 관측용(진단) — 값은 로그에 넣지 않고 형태만 */
export function describeEtag(etag) {
  const raw = etag == null ? "" : String(etag);
  return {
    present: Boolean(raw),
    length: raw.length,
    quoted: raw.startsWith('"') && raw.endsWith('"'),
    weak: /^W\//i.test(raw),
  };
}

/**
 * 비교용 ETag 정규화 — weak 접두·따옴표 차이만 제거. ifMatch 전달값은 변형하지 않음.
 * @param {string | null | undefined} etag
 */
export function canonicalizeEtagForCompare(etag) {
  let s = etag == null ? "" : String(etag).trim();
  if (!s) return "";
  if (/^W\//i.test(s)) s = s.slice(2).trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    s = s.slice(1, -1);
  }
  return s;
}

/**
 * 방안 1: CAS ifMatch 에 쓸 ETag 결정.
 * - get·head ETag 정규화 문자열이 동일할 때만 head 원문 ETag 채택 (API ifMatch 공간)
 * - size / uploadedAt / head 안정성만으로는 채택하지 않음
 *   (동일 바이트 길이·다른 JSON + stale GET 본문에 최신 HEAD ETag 결합 → 유실)
 * - 불일치 시 etag null → 호출측이 put 하지 않음
 *
 * getSize/headSize/uploadedAt 인자는 하위 호환·관측용으로 받지만 페어링에 사용하지 않음.
 *
 * @param {{
 *   getEtag?: string | null,
 *   headEtag?: string | null,
 *   getSize?: number | null,
 *   headSize?: number | null,
 *   getUploadedAt?: Date | string | number | null,
 *   headUploadedAt?: Date | string | number | null,
 * }} input
 * @returns {{ ok: boolean, etag: string | null, reason: string }}
 */
export function resolveCasReadEtag({
  getEtag,
  headEtag,
  getSize = null,
  headSize = null,
  getUploadedAt = null,
  headUploadedAt = null,
} = {}) {
  void getSize;
  void headSize;
  void getUploadedAt;
  void headUploadedAt;
  const gRaw = getEtag == null ? "" : String(getEtag);
  const hRaw = headEtag == null ? "" : String(headEtag);
  const g = canonicalizeEtagForCompare(gRaw);
  const h = canonicalizeEtagForCompare(hRaw);
  if (!g || !h) {
    return { ok: false, etag: null, reason: "missing_get_or_head_etag" };
  }
  if (g === h) {
    // ifMatch 는 head(API) ETag 원문 유지
    return { ok: true, etag: hRaw, reason: "get_equals_head" };
  }
  return { ok: false, etag: null, reason: "get_head_etag_mismatch" };
}

/**
 * 과거 head_stable_body_bytes_match 후보 — 내용 증명 없이 size+head 안정만으로는
 * stale GET 본문 + 최신 HEAD ETag 결합이 가능하므로 항상 거부.
 *
 * @param {{
 *   headEtag?: string | null,
 *   headEtag2?: string | null,
 *   headSize?: number | null,
 *   headSize2?: number | null,
 *   bodyBytes?: number | null,
 *   getEtag?: string | null,
 * }} input
 * @returns {{ ok: boolean, etag: string | null, reason: string }}
 */
export function resolveHeadStableBodyPair(_input = {}) {
  return {
    ok: false,
    etag: null,
    reason: "head_stable_insufficient_content_proof",
  };
}

/**
 * stale GET 본문 + 최신 HEAD 시나리오가 put 모드를 열지 않는지 검증용.
 * @returns {{ ok: false, reason: string, putReject: true }}
 */
export function rejectStaleGetFreshHeadPairing({
  getEtag,
  headEtag,
  getSize,
  headSize,
  bodyBytes,
  getUploadedAt,
  headUploadedAt,
} = {}) {
  const paired = resolveCasReadEtag({
    getEtag,
    headEtag,
    getSize,
    headSize,
    getUploadedAt,
    headUploadedAt,
  });
  if (paired.ok) {
    return { ok: false, reason: "unexpected_pair", putReject: true };
  }
  const stable = resolveHeadStableBodyPair({
    headEtag,
    headEtag2: headEtag,
    headSize,
    headSize2: headSize,
    bodyBytes: bodyBytes ?? getSize,
    getEtag,
  });
  if (stable.ok) {
    return { ok: false, reason: "unexpected_stable_pair", putReject: true };
  }
  const put = resolveDocPutMode({ etag: null, expectedRevision: 2 });
  return {
    ok: true,
    reason: "stale_get_fresh_head_rejected",
    pairReason: paired.reason,
    stableReason: stable.reason,
    putReject: put.reject === true,
  };
}

/** get↔head 정합 재시도 (일시적 불일치). sticky 불일치는 최종 etag=null */
const GET_HEAD_ETAG_ALIGN_ATTEMPTS = 3;

/**
 * @param {string} pathname
 * @param {{ consistent?: boolean, requireHeadPair?: boolean }} [options]
 *   consistent=true → useCache:false
 *   requireHeadPair=false → 불변 스냅샷 본문 전용(contentHash 검증). ifMatch 용 etag 로 쓰지 않음.
 * @returns {Promise<{ data: object, etag: string | null } | null>}
 */
/**
 * Blob get 결과 분류 — 빈 bootstrap 은 missing 만 허용.
 * 인증·네트워크·손상·비-404 HTTP 는 error (빈 저장소로 취급 금지).
 * @param {{
 *   statusCode?: number | null,
 *   hasStream?: boolean,
 *   bodyText?: string | null,
 *   parseOk?: boolean | null,
 *   thrownMessage?: string | null,
 *   thrownName?: string | null,
 *   nullResult?: boolean,
 * }} input
 * @returns {{ status: "ok"|"missing"|"error", reason: string }}
 */
export function classifyBlobGetOutcome(input = {}) {
  const thrownMessage = input.thrownMessage != null ? String(input.thrownMessage) : null;
  const thrownName = input.thrownName != null ? String(input.thrownName) : null;
  if (thrownMessage != null || thrownName != null) {
    const blob = `${thrownName || ""} ${thrownMessage || ""}`;
    if (/not\s*found|404|BlobNotFound/i.test(blob)) {
      return { status: "missing", reason: "thrown_not_found" };
    }
    return { status: "error", reason: "thrown_sdk_or_network" };
  }
  if (input.nullResult) {
    return { status: "missing", reason: "null_result" };
  }
  const code = input.statusCode == null ? null : Number(input.statusCode);
  if (code === 404) return { status: "missing", reason: "http_404" };
  if (code === 401 || code === 403) return { status: "error", reason: "http_auth" };
  if (code != null && code !== 200) return { status: "error", reason: `http_${code}` };
  if (!input.hasStream) return { status: "missing", reason: "no_stream" };
  if (input.bodyText != null && !String(input.bodyText).trim()) {
    return { status: "error", reason: "empty_body" };
  }
  if (input.parseOk === false) return { status: "error", reason: "json_parse" };
  return { status: "ok", reason: "ok" };
}

/**
 * Blob 모드 monolith 로드 결정 — bundled data/*.json 시드 폴백 금지.
 * 실제 객체 missing 일 때만 emptyFactory(revision 0) + createOnly 경로.
 * @param {{
 *   blobStatus: "ok"|"missing"|"error",
 *   blobData?: object | null,
 *   blobEtag?: string | null,
 *   blobReason?: string | null,
 *   emptyFactory: () => object,
 *   normalize?: ((raw: unknown) => object | null) | null,
 * }} input
 */
export function resolveBlobModeMonolithLoad(input) {
  const blobStatus = String(input?.blobStatus || "");
  const blobReason = input?.blobReason ? String(input.blobReason).slice(0, 80) : null;
  if (blobStatus === "error") {
    return {
      action: "throw",
      code: "STORAGE_BLOB_READ_FAILED",
      reason: blobReason || "blob_read_error",
      status: 503,
    };
  }
  if (blobStatus === "ok") {
    const raw = input?.blobData;
    if (!raw || typeof raw !== "object") {
      return {
        action: "throw",
        code: "STORAGE_BLOB_CORRUPT",
        reason: "invalid_blob_payload",
        status: 503,
      };
    }
    const normalized = input.normalize ? input.normalize(raw) : raw;
    if (!normalized) {
      return {
        action: "throw",
        code: "STORAGE_BLOB_CORRUPT",
        reason: "normalize_failed",
        status: 503,
      };
    }
    return {
      action: "use",
      data: normalized,
      source: "blob",
      etag: input.blobEtag ? String(input.blobEtag) : null,
    };
  }
  if (blobStatus === "missing") {
    const empty = input.emptyFactory();
    if (!empty || typeof empty !== "object") {
      return {
        action: "throw",
        code: "STORAGE_EMPTY_FACTORY_INVALID",
        reason: "empty_factory_invalid",
        status: 503,
      };
    }
    if (Number(empty.revision || 0) !== 0) {
      return {
        action: "throw",
        code: "STORAGE_EMPTY_FACTORY_INVALID",
        reason: "empty_revision_nonzero",
        status: 503,
      };
    }
    return {
      action: "use",
      data: empty,
      source: "empty",
      etag: null,
    };
  }
  return {
    action: "throw",
    code: "STORAGE_BLOB_READ_FAILED",
    reason: "unknown_blob_status",
    status: 503,
  };
}

function throwBlobLoadFailure(decision) {
  const err = new Error(
    decision?.reason === "normalize_failed" || decision?.code === "STORAGE_BLOB_CORRUPT"
      ? "Blob 문서가 손상되었거나 정규화에 실패했습니다. 빈 저장소로 전환하지 않습니다."
      : "Blob 문서를 읽지 못했습니다. 빈 저장소로 전환하지 않습니다.",
  );
  err.status = Number(decision?.status) || 503;
  err.code = String(decision?.code || "STORAGE_BLOB_READ_FAILED");
  throw err;
}

/**
 * @returns {Promise<
 *   | { status: "ok", data: object, etag: string | null }
 *   | { status: "missing", reason: string }
 *   | { status: "error", reason: string }
 * >}
 */
async function blobGetJsonDetailed(pathname, options = {}) {
  const consistent = options.consistent !== false;
  const requireHeadPair = options.requireHeadPair !== false;
  const creds = resolveBlobCredentials();
  if (!hasUsableBlobCredentials(creds)) {
    return { status: "error", reason: "missing_credentials" };
  }
  try {
    const { get, head } = await import("@vercel/blob");
    const auth = blobAuthOptions(creds);
    let lastData = null;
    let lastPairReason = "missing_get_or_head_etag";

    for (let attempt = 1; attempt <= GET_HEAD_ETAG_ALIGN_ATTEMPTS; attempt += 1) {
      let result;
      try {
        result = await get(pathname, {
          access: "private",
          useCache: !consistent,
          ...auth,
        });
      } catch (cause) {
        const classified = classifyBlobGetOutcome({
          thrownMessage: cause instanceof Error ? cause.message : String(cause),
          thrownName: cause instanceof Error ? cause.name : null,
        });
        if (classified.status === "missing") {
          return { status: "missing", reason: classified.reason };
        }
        return { status: "error", reason: classified.reason };
      }

      if (!result) {
        return { status: "missing", reason: "null_result" };
      }

      const statusCode = result.statusCode != null ? Number(result.statusCode) : null;
      if (statusCode === 404) {
        return { status: "missing", reason: "http_404" };
      }
      if (statusCode === 401 || statusCode === 403) {
        return { status: "error", reason: "http_auth" };
      }
      if (statusCode != null && statusCode !== 200) {
        return { status: "error", reason: `http_${statusCode}` };
      }
      if (!result.stream) {
        // status 200 없이 stream 없음 → SDK 미존재 관례
        return { status: "missing", reason: "no_stream" };
      }

      const text = await streamToText(result.stream);
      if (!text.trim()) {
        return { status: "error", reason: "empty_body" };
      }
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        return { status: "error", reason: "json_parse" };
      }
      lastData = data;
      const bodyBytes = Buffer.byteLength(text, "utf8");
      const getEtag = result.blob?.etag ? String(result.blob.etag) : null;
      const getSize = result.blob?.size != null ? Number(result.blob.size) : bodyBytes;
      const getUploadedAt = result.blob?.uploadedAt ?? null;

      if (!requireHeadPair) {
        // 스냅샷 본문만 — CAS ifMatch 는 pointer etag 사용
        return { status: "ok", data, etag: null };
      }

      let headEtag = null;
      let headSize = null;
      let headUploadedAt = null;
      try {
        const meta = await head(pathname, auth);
        headEtag = meta?.etag ? String(meta.etag) : null;
        headSize = meta?.size != null ? Number(meta.size) : null;
        headUploadedAt = meta?.uploadedAt ?? null;
      } catch {
        headEtag = null;
        headSize = null;
        headUploadedAt = null;
      }

      // 본문·ETag 동일 버전 증명: 정규화 get≡head 만 허용.
      // size/uploadedAt/head 안정성으로 head ETag 를 붙이지 않음(stale GET 유실 방지).
      const paired = resolveCasReadEtag({
        getEtag,
        headEtag,
        getSize,
        headSize,
        getUploadedAt,
        headUploadedAt,
      });
      lastPairReason = paired.reason;
      if (paired.ok) {
        return { status: "ok", data, etag: paired.etag };
      }
      void bodyBytes;

      logCasEvent({
        name: pathname.slice(0, 40),
        stage: "get_head_etag_guard",
        attempt,
        reason: paired.reason,
        hasIfMatch: false,
      });
      if (attempt < GET_HEAD_ETAG_ALIGN_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 20 * attempt + Math.floor(Math.random() * 20)));
      }
    }

    // 본문은 반환하되 etag 없음 → assertPairedSnapshot 이 쓰기 거부 (유실 방지 중단)
    logCasEvent({
      name: pathname.slice(0, 40),
      stage: "get_head_etag_unpaired",
      attempt: GET_HEAD_ETAG_ALIGN_ATTEMPTS,
      reason: lastPairReason,
      hasIfMatch: false,
    });
    return { status: "ok", data: lastData, etag: null };
  } catch (cause) {
    const classified = classifyBlobGetOutcome({
      thrownMessage: cause instanceof Error ? cause.message : String(cause),
      thrownName: cause instanceof Error ? cause.name : null,
    });
    if (classified.status === "missing") {
      return { status: "missing", reason: classified.reason };
    }
    return { status: "error", reason: classified.reason };
  }
}

async function blobGetJson(pathname, options = {}) {
  const detailed = await blobGetJsonDetailed(pathname, options);
  if (detailed.status === "ok") {
    return { data: detailed.data, etag: detailed.etag || null };
  }
  // 기존 호출부 호환: missing/error 모두 null.
  // empty bootstrap 판별은 blobGetJsonDetailed / resolveBlobModeMonolithLoad 경로만 사용.
  return null;
}

function isBlobWriteConflict(cause) {
  if (!cause) return false;
  const name = String(cause.name || "");
  const msg = String(cause.message || "");
  // 단독 overwrite 매칭은 allowOverwrite 안내 등과 오탐 가능 → 제외
  return (
    name === "BlobPreconditionFailedError" ||
    /precondition failed|if-?match|412|already exists|cannot overwrite/i.test(msg)
  );
}

/**
 * doc put 모드 — revision/etag는 반드시 동일 load 스냅샷에서만 조합.
 * - etag 있음: ifMatch 조건부 갱신
 * - etag 없고 expectedRevision===0: 최초 생성(allowOverwrite:false) — 동시 생성 충돌 감지
 * - etag 없고 revision>0: 거부(다른 시점 head와 조합 금지) → 재load
 */
export function resolveDocPutMode({ etag, expectedRevision }) {
  if (etag) {
    return { mode: "if_match", ifMatch: String(etag), createOnly: false, reject: false };
  }
  if (Number(expectedRevision) === 0) {
    return { mode: "create_only", ifMatch: null, createOnly: true, reject: false };
  }
  return { mode: "reject_missing_etag", ifMatch: null, createOnly: false, reject: true };
}

/** load 스냅샷 자기一致性 — revision과 etag가 한 번의 get 결과인지 검증용 */
export function assertPairedSnapshot({ revision, etag, source }) {
  const rev = Number(revision || 0);
  const src = String(source || "");
  // Blob CAS 경로에서 bundled data/tmp 시드는 쓰기 기준이 될 수 없음
  if (src === "data" || src === "tmp") {
    return { ok: false, reason: "local_seed_not_cas_source" };
  }
  if (src === "blob" && rev > 0 && !etag) {
    return { ok: false, reason: "blob_revision_without_etag" };
  }
  if (src === "empty" && (etag || rev > 0)) {
    return { ok: false, reason: "empty_source_with_meta" };
  }
  return { ok: true, reason: "paired" };
}

/**
 * put() 에 넘길 SDK 옵션 — ifMatch 값은 변형하지 않고 그대로 전달 (x-if-match).
 * @param {{ ifMatch?: string | null, createOnly?: boolean }} [options]
 */
export function buildBlobPutSdkOptions(options = {}) {
  const ifMatch = options.ifMatch ? String(options.ifMatch) : null;
  const createOnly = Boolean(options.createOnly);
  // 최초 생성: allowOverwrite false 로 동시 create 충돌을 원자적으로 감지
  // ifMatch: SDK가 overwrite를 허용하며 조건부 갱신
  const allowOverwrite = ifMatch ? true : !createOnly;
  return {
    access: "private",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite,
    cacheControlMaxAge: 60,
    ifMatch,
    createOnly,
    sdkPut: {
      access: "private",
      contentType: "application/json; charset=utf-8",
      addRandomSuffix: false,
      allowOverwrite,
      cacheControlMaxAge: 60,
      ...(ifMatch ? { ifMatch } : {}),
    },
  };
}

/**
 * @param {string} pathname
 * @param {object} data
 * @param {{ ifMatch?: string | null, createOnly?: boolean }} [options]
 * @returns {Promise<{ ok: true, etag: string | null } | { ok: false, conflict: true, error: string }>}
 */
async function blobPutJson(pathname, data, options = {}) {
  const creds = requireBlobCredentials();
  const { put } = await import("@vercel/blob");
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  const built = buildBlobPutSdkOptions(options);
  try {
    const result = await put(pathname, payload, {
      ...built.sdkPut,
      ...blobAuthOptions(creds),
    });
    return { ok: true, etag: result?.etag ? String(result.etag) : null };
  } catch (cause) {
    if (isBlobWriteConflict(cause)) {
      return {
        ok: false,
        conflict: true,
        error: built.createOnly && !built.ifMatch ? "blob_create_exists" : "blob_precondition_failed",
      };
    }
    throw cause;
  }
}

/** PII·본문 없이 CAS 관측 로그만 */
export function logCasEvent(event) {
  const safe = {
    scope: "blob_cas",
    name: event?.name ? String(event.name).slice(0, 40) : null,
    stage: event?.stage ? String(event.stage).slice(0, 40) : null,
    attempt: Number.isFinite(Number(event?.attempt)) ? Number(event.attempt) : null,
    expectedRevision: Number.isFinite(Number(event?.expectedRevision))
      ? Number(event.expectedRevision)
      : null,
    gotRevision: Number.isFinite(Number(event?.gotRevision)) ? Number(event.gotRevision) : null,
    reason: event?.reason ? String(event.reason).slice(0, 80) : null,
    hasIfMatch: Boolean(event?.hasIfMatch),
  };
  console.info(JSON.stringify(safe));
}

/**
 * put 직후 재조회 검증 — revision + casCommit(고유 커밋 토큰) 모두 일치해야 성공.
 * revision만 같다고 성공 처리하지 않음(다른 인스턴스가 같은 nextRevision을 쓴 경우 방지).
 */
export function evaluateCasVerify({ expectedRevision, expectedCommit, got }) {
  if (!got || typeof got !== "object") {
    return { ok: false, reason: "missing_document", gotRevision: null };
  }
  const gotRevision = Number(got.revision || 0);
  const gotCommit = got.casCommit != null ? String(got.casCommit) : "";
  const expectCommit = expectedCommit != null ? String(expectedCommit) : "";
  if (!expectCommit) {
    return { ok: false, reason: "missing_expected_commit", gotRevision };
  }
  if (gotRevision > Number(expectedRevision)) {
    return { ok: false, reason: "newer_revision_won", gotRevision };
  }
  if (gotRevision < Number(expectedRevision)) {
    return { ok: false, reason: "stale_or_incomplete_read", gotRevision };
  }
  if (gotCommit !== expectCommit) {
    return { ok: false, reason: "commit_token_mismatch", gotRevision };
  }
  return { ok: true, reason: "revision_and_commit_match", gotRevision };
}

/**
 * 조건부 put 이 이미 성공한 뒤의 verify 결과 처리.
 * - verify 성공 → success
 * - 아직 재시도 가능 → retry_verify
 * - 더 높은 revision 이 보임 → conflict_retry_mutate (진짜 경합; mutator·dedupe 가 재적용)
 * - 그 외 RYW 지연 → accept_put (mutate 재적용 금지)
 * 전제: blobPutJson 이 ok:true 를 반환한 뒤에만 호출 (ifMatch/create_only 가 Blob 에 커밋됨).
 * putEvidence: put 응답 etag 또는 createOnly 성공 — 증거 없으면 accept_put 금지.
 */
export function decidePostPutVerifyOutcome({
  verified,
  verifyAttempt,
  verifyMaxAttempts,
  putEvidence = false,
}) {
  if (verified?.ok) return { action: "success", warning: null };
  const attempt = Number(verifyAttempt || 1);
  const max = Number(verifyMaxAttempts || CAS_VERIFY_MAX_ATTEMPTS);
  if (attempt < max) return { action: "retry_verify", warning: null };
  const reason = String(verified?.reason || "");
  if (reason === "newer_revision_won") {
    return { action: "conflict_retry_mutate", warning: null };
  }
  if (!putEvidence) {
    return { action: "conflict_retry_mutate", warning: null };
  }
  return {
    action: "accept_put",
    warning: `cas_verify_deferred:${reason || "unknown"}`,
  };
}

async function writeLocal(filePath, data) {
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, payload, "utf8");
}

async function readBlobDocument(name, options = {}) {
  if (!blobPersistenceActive()) return null;
  return blobGetJson(blobDocPath(name), { consistent: options.consistent !== false });
}

async function readBlobDocumentDetailed(name, options = {}) {
  if (!blobPersistenceActive()) {
    return { status: "error", reason: "blob_persistence_inactive" };
  }
  return blobGetJsonDetailed(blobDocPath(name), {
    consistent: options.consistent !== false,
  });
}

/**
 * Preview 방안 2 로드 (orders|reviews).
 * - pointer 존재: snapshot + hash 검증. 쓰기용 etag 는 pointer get≡head 일 때만.
 * - pointer 없음: monolith 가 get≡head 이면 이주(createOnly). `{name}.json` 삭제·overwrite 안 함.
 * - 전환 후 monolith 쓰기 폴백 없음.
 */
async function loadDocumentPointerCas(name, emptyFactory, normalize) {
  const pointerPath = blobPointerPath(name);
  const pointerGot = await blobGetJson(pointerPath, { consistent: true });

  if (pointerGot?.data && pointerGot.data.snapshotId) {
    const pointer = pointerGot.data;
    // 불변 스냅샷: 본문+contentHash 가 진실. head 페어링 재시도로 지연시키지 않음.
    const snapGot = await blobGetJson(blobSnapshotPath(name, pointer.snapshotId), {
      consistent: true,
      requireHeadPair: false,
    });
    if (!snapGot?.data) {
      logCasEvent({
        name,
        stage: "pointer_snapshot_missing",
        reason: "snapshot_not_found",
        hasIfMatch: false,
      });
      const err = new Error("문서 스냅샷을 읽지 못했습니다. 저장을 중단합니다.");
      err.status = 503;
      err.code = "STORAGE_SNAPSHOT_MISSING";
      throw err;
    }
    const verified = verifySnapshotAgainstPointer(pointer, snapGot.data);
    if (!verified.ok) {
      logCasEvent({
        name,
        stage: "pointer_hash_guard",
        reason: verified.reason,
        hasIfMatch: false,
      });
      const err = new Error("문서 스냅샷 무결성 검증에 실패했습니다. 저장을 중단합니다.");
      err.status = 503;
      err.code = "STORAGE_HASH_MISMATCH";
      throw err;
    }
    const normalized = normalize ? normalize(snapGot.data) : snapGot.data;
    if (!normalized) {
      return {
        data: emptyFactory(),
        source: "empty",
        etag: null,
        pointerCas: { active: true, pointer: null, snapshotRaw: null, escalateToKv: false },
      };
    }
    const escalateToKv = !pointerGot.etag;
    if (escalateToKv) {
      logCasEvent({
        name,
        stage: "pointer_etag_unpaired",
        reason: "get_head_etag_mismatch",
        hasIfMatch: false,
      });
    }
    return {
      data: normalized,
      source: "blob",
      etag: pointerGot.etag || null,
      pointerCas: {
        active: true,
        pointer,
        snapshotRaw: snapGot.data,
        etagHint: pointerGot.etag || null,
        escalateToKv,
      },
    };
  }

  // pointer 없음 — 검증된 monolith 만 이주. monolith 항목이 있으면 빈 bootstrap 금지.
  // 인증·네트워크·손상 오류는 null/empty 로 취급하지 않음.
  const itemKey = String(name) === "reviews" ? "reviews" : "orders";
  const monolithDetailed = await readBlobDocumentDetailed(name, { consistent: true });
  if (monolithDetailed.status === "error") {
    logCasEvent({
      name,
      stage: "pointer_monolith_read",
      reason: monolithDetailed.reason || "blob_read_error",
      hasIfMatch: false,
    });
    const err = new Error("기존 monolith 문서를 읽지 못했습니다. 빈 pointer bootstrap을 거부합니다.");
    err.status = 503;
    err.code = "STORAGE_BLOB_READ_FAILED";
    throw err;
  }
  const monolith =
    monolithDetailed.status === "ok"
      ? { data: monolithDetailed.data, etag: monolithDetailed.etag || null }
      : null;
  const monolithRows = Array.isArray(monolith?.data?.[itemKey]) ? monolith.data[itemKey] : [];
  const monolithPaired = Boolean(monolith?.data && monolith?.etag);
  const boot = decidePointerBootstrap({
    pointerExists: false,
    monolithItemCount: monolithRows.length,
    monolithPaired,
  });

  if (boot.action === "abort") {
    logCasEvent({
      name,
      stage: "pointer_migrate_from_monolith",
      reason: boot.reason,
      hasIfMatch: false,
    });
    const err = new Error(
      "기존 문서가 있으나 ETag 페어링 실패로 pointer 이주를 중단합니다. 빈 스토어로 시작하지 않습니다.",
    );
    err.status = 503;
    err.code = "STORAGE_MIGRATE_BLOCKED";
    err.escalateToKv = true;
    throw err;
  }

  if (boot.action === "migrate" && monolith?.data && monolith.etag) {
    const plan = planMigrateMonolithToPointer({
      monolithStore: monolith.data,
      monolithGetEtag: monolith.etag,
      monolithHeadEtag: monolith.etag,
      itemKey,
    });
    if (plan.ok) {
      const inventoryCheck = verifyMigrationInventories(
        plan.inventoryBefore,
        plan.puts[0].body,
        itemKey,
      );
      if (!inventoryCheck.ok) {
        logCasEvent({
          name,
          stage: "pointer_migrate_from_monolith",
          reason: `inventory_${inventoryCheck.reason}`,
          hasIfMatch: false,
        });
        const err = new Error("이전 재고 검증 실패. 빈 pointer 생성을 거부합니다.");
        err.status = 503;
        err.code = "STORAGE_MIGRATE_INVENTORY_MISMATCH";
        throw err;
      }
      const snapPut = await blobPutJson(
        blobSnapshotPath(name, plan.pointer.snapshotId),
        plan.puts[0].body,
        { createOnly: true },
      );
      if (snapPut.ok) {
        const ptrPut = await blobPutJson(pointerPath, plan.pointer, { createOnly: true });
        if (ptrPut.ok) {
          logCasEvent({
            name,
            stage: "pointer_migrate_from_monolith",
            reason: "migrated",
            expectedRevision: plan.pointer.revision,
            hasIfMatch: false,
          });
          const normalized = normalize ? normalize(monolith.data) : monolith.data;
          return {
            data: normalized || emptyFactory(),
            source: "blob",
            etag: ptrPut.etag || null,
            pointerCas: {
              active: true,
              pointer: plan.pointer,
              snapshotRaw: monolith.data,
              etagHint: ptrPut.etag || null,
              escalateToKv: false,
            },
          };
        }
      }
      logCasEvent({
        name,
        stage: "pointer_migrate_from_monolith",
        reason: "migrate_put_failed",
        hasIfMatch: false,
      });
      const err = new Error("pointer 이주 put 실패. 기존 monolith를 유지하며 빈 스토어로 전환하지 않습니다.");
      err.status = 503;
      err.code = "STORAGE_MIGRATE_PUT_FAILED";
      throw err;
    }
    logCasEvent({
      name,
      stage: "pointer_migrate_from_monolith",
      reason: plan.reason || "migrate_plan_failed",
      hasIfMatch: false,
    });
    const err = new Error("pointer 이주 계획 실패. 빈 스토어 bootstrap을 거부합니다.");
    err.status = 503;
    err.code = "STORAGE_MIGRATE_PLAN_FAILED";
    throw err;
  }

  if (boot.action !== "empty_ok") {
    const err = new Error("pointer bootstrap 조건을 충족하지 않습니다.");
    err.status = 503;
    err.code = "STORAGE_BOOTSTRAP_REFUSED";
    throw err;
  }

  return {
    data: emptyFactory(),
    source: "empty",
    etag: null,
    pointerCas: { active: true, pointer: null, snapshotRaw: null, escalateToKv: false },
  };
}

/**
 * Preview 포인터 CAS 저장 — monolith `{name}.json` 쓰기 없음.
 */
async function saveDocumentPointerCas(name, store, previousPointerCas, itemKey, attempt = 1) {
  const prevPointer = previousPointerCas?.pointer || null;
  const prevSnap = previousPointerCas?.snapshotRaw || null;

  if (previousPointerCas?.escalateToKv) {
    logCasEvent({
      name,
      stage: "pointer_cas_abort",
      attempt,
      reason: "pointer_get_head_etag_mismatch",
      hasIfMatch: false,
    });
    return {
      ok: false,
      conflict: true,
      error: "pointer_etag_mismatch_escalate_kv",
      escalateToKv: true,
      durable: true,
    };
  }

  const etagHint = previousPointerCas?.etagHint || null;
  const plan = planPointerCasWrite({
    previousPointer: prevPointer,
    previousSnapshot: prevSnap,
    nextStorePayload: store,
    pointerGetEtag: etagHint,
    pointerHeadEtag: etagHint,
  });

  if (!plan.ok) {
    logCasEvent({
      name,
      stage: "pointer_cas_abort",
      attempt,
      reason: plan.reason,
      hasIfMatch: Boolean(plan.pointerIfMatch),
    });
    return {
      ok: false,
      conflict: true,
      error: plan.reason || "pointer_cas_abort",
      escalateToKv: Boolean(plan.escalateToKv),
      durable: true,
    };
  }

  for (const put of plan.puts) {
    if (put.pathKind === "snapshot") {
      const r = await blobPutJson(blobSnapshotPath(name, put.snapshotId), put.body, {
        createOnly: true,
      });
      if (!r.ok) {
        return {
          ok: false,
          conflict: true,
          error: r.error || "snapshot_create_failed",
          durable: true,
        };
      }
    } else if (put.pathKind === "pointer") {
      const r = await blobPutJson(blobPointerPath(name), put.body, {
        createOnly: put.op === "create_only",
        ifMatch: put.op === "if_match" ? put.ifMatch : null,
      });
      if (!r.ok) {
        return {
          ok: false,
          conflict: true,
          error: r.error || "pointer_put_failed",
          durable: true,
        };
      }
    }
  }

  const payload = plan.store || store;
  let itemSync = "skipped";
  if (itemKey && Array.isArray(payload[itemKey])) {
    const previousRows =
      prevSnap && Array.isArray(prevSnap[itemKey]) ? prevSnap[itemKey] : null;
    const changed = selectChangedItemRows(payload[itemKey], previousRows);
    const pendingIds = await loadPendingItemIds(name);
    const byId = new Map(payload[itemKey].filter((row) => row?.id).map((row) => [String(row.id), row]));
    const toWriteMap = new Map(changed.map((row) => [String(row.id), row]));
    for (const id of pendingIds) {
      const row = byId.get(String(id));
      if (row) toWriteMap.set(String(id), row);
    }
    const toWrite = [...toWriteMap.values()];
    if (toWrite.length === 0) {
      itemSync = "none";
      if (pendingIds.length) {
        try {
          await savePendingItemIds(name, [], payload.revision);
        } catch {
          /* ignore */
        }
      }
    } else {
      const failedIds = await putItemRows(name, toWrite, {
        revision: payload.revision,
        updatedAt: payload.updatedAt,
        casCommit: payload.casCommit,
      });
      if (failedIds.length) {
        itemSync = "pending";
        try {
          await savePendingItemIds(name, failedIds, payload.revision);
        } catch {
          /* ignore */
        }
      } else {
        itemSync = "ok";
        if (pendingIds.length) {
          try {
            await savePendingItemIds(name, [], payload.revision);
          } catch {
            /* ignore */
          }
        }
      }
    }
  }

  try {
    await writeLocal(localPath(name), payload);
  } catch {
    /* ignore */
  }

  return {
    ok: true,
    path: "blob-pointer",
    durable: true,
    revision: payload.revision,
    store: payload,
    etag: null,
    itemSync,
    mode: "pointer-cas",
  };
}

/**
 * @param {string} name
 * @param {() => object} emptyFactory
 * @param {(raw: unknown) => object | null} [normalize]
 * @returns {Promise<{ data: object, source: string, etag: string | null, pointerCas?: object }>}
 */
export async function loadJsonDocument(name, emptyFactory, normalize) {
  const rootInfo = resolveBlobStoreRoot();
  // Preview/Production(또는 로컬 Blob 격리)에서는 자격 증명 실패 시 조회도 차단 — 운영 BLOB_* 폴백 금지
  if (process.env.VERCEL || rootInfo.root) {
    const creds = resolveBlobCredentials();
    if (!hasUsableBlobCredentials(creds)) {
      throw storageEnvError(creds);
    }
  }

  if (usePreviewPointerCas(name)) {
    return loadDocumentPointerCas(name, emptyFactory, normalize);
  }

  // Blob 모드(Production monolith 포함): bundled data/*.json · /tmp 폴백 금지.
  // 객체 missing 만 emptyFactory(revision 0) → createOnly. 오류·손상은 throw.
  if (blobPersistenceActive()) {
    const detailed = await readBlobDocumentDetailed(name, { consistent: true });
    const decision = resolveBlobModeMonolithLoad({
      blobStatus: detailed.status,
      blobData: detailed.status === "ok" ? detailed.data : null,
      blobEtag: detailed.status === "ok" ? detailed.etag || null : null,
      blobReason: detailed.reason || null,
      emptyFactory,
      normalize,
    });
    if (decision.action === "throw") {
      logCasEvent({
        name,
        stage: "blob_mode_load",
        reason: decision.reason || decision.code,
        hasIfMatch: false,
      });
      throwBlobLoadFailure(decision);
    }
    return {
      data: decision.data,
      source: decision.source,
      etag: decision.etag || null,
    };
  }

  const candidates = [];
  const fromData = await readLocal(localPath(name));
  if (fromData) candidates.push({ raw: fromData, source: "data", etag: null });
  const fromTmp = await readLocal(tmpPath(name));
  if (fromTmp) candidates.push({ raw: fromTmp, source: "tmp", etag: null });

  candidates.sort((a, b) => {
    const ra = Number(a.raw?.revision || 0);
    const rb = Number(b.raw?.revision || 0);
    if (rb !== ra) return rb - ra;
    return String(b.raw?.updatedAt || "").localeCompare(String(a.raw?.updatedAt || ""));
  });

  for (const item of candidates) {
    const normalized = normalize ? normalize(item.raw) : item.raw;
    if (normalized) {
      return {
        data: normalized,
        source: item.source,
        etag: null,
      };
    }
  }
  return { data: emptyFactory(), source: "empty", etag: null };
}

async function saveJsonDocumentLocal(name, data) {
  try {
    await writeLocal(localPath(name), data);
    return { ok: true, path: "data", durable: true };
  } catch {
    try {
      await writeLocal(tmpPath(name), data);
      return {
        ok: true,
        path: "tmp",
        durable: false,
        warning: "임시 저장소에 기록했습니다. 재시작 시 유실될 수 있습니다.",
      };
    } catch (cause) {
      return {
        ok: false,
        error: cause instanceof Error ? cause.message : "저장 실패",
        durable: false,
      };
    }
  }
}

/**
 * items/{id} 에 다시 쓸 행만 고른다.
 * - previousRows 없음: 전부 기록(안전 기본값 — 최초/비 mutate 경로)
 * - 있음: id 신규이거나 body가 달라진 행만 기록 (기존 주문 보존, 불필요 put 제거)
 * 문서 본체(json)는 항상 전체 스냅샷을 기록하므로 인덱스·revision 일관성은 유지된다.
 */
export function selectChangedItemRows(rows, previousRows) {
  if (!Array.isArray(rows)) return [];
  const current = rows.filter((row) => row?.id);
  if (!Array.isArray(previousRows)) return current;
  const prevMap = new Map(
    previousRows.filter((row) => row?.id).map((row) => [String(row.id), row]),
  );
  return current.filter((row) => {
    const prev = prevMap.get(String(row.id));
    if (!prev) return true;
    return JSON.stringify(prev) !== JSON.stringify(row);
  });
}

/**
 * 이전 item 동기화 실패 id 를 읽어 이번 put 대상에 합친다 (PII 없음).
 * @returns {Promise<string[]>}
 */
async function loadPendingItemIds(name) {
  const pending = await blobGetJson(blobItemPendingPath(name), { consistent: true });
  const ids = pending?.data?.ids;
  if (!Array.isArray(ids)) return [];
  return ids.map((id) => String(id)).filter(Boolean).slice(0, 500);
}

async function savePendingItemIds(name, ids, revision) {
  const unique = [...new Set((ids || []).map((id) => String(id)).filter(Boolean))].slice(0, 500);
  if (unique.length === 0) {
    // 빈 큐도 overwrite 로 남겨 두면 다음 로드가 단순해짐
    await blobPutJson(
      blobItemPendingPath(name),
      { ids: [], revision: Number(revision) || 0, updatedAt: new Date().toISOString() },
      { createOnly: false, ifMatch: null },
    );
    return;
  }
  await blobPutJson(
    blobItemPendingPath(name),
    { ids: unique, revision: Number(revision) || 0, updatedAt: new Date().toISOString() },
    { createOnly: false, ifMatch: null },
  );
}

/**
 * 보조 item 행 put — 실패 id 목록 반환 (doc 이미 커밋된 뒤 호출).
 */
async function putItemRows(name, rows, meta) {
  const failedIds = [];
  for (const row of rows) {
    let ok = false;
    for (let tryNo = 1; tryNo <= 3; tryNo += 1) {
      const itemPut = await blobPutJson(
        blobItemPath(name, row.id),
        {
          id: row.id,
          revision: meta.revision,
          updatedAt: meta.updatedAt,
          casCommit: meta.casCommit,
          body: row,
        },
        { createOnly: false, ifMatch: null },
      );
      if (itemPut.ok) {
        ok = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 20 * tryNo));
    }
    if (!ok) failedIds.push(String(row.id));
  }
  return failedIds;
}

/**
 * Blob CAS:
 * 1) doc 전체 스냅샷을 ifMatch(가능 시)로 조건부 put  ← 주문 유실 방지의 단일 진실
 * 2) useCache:false 재조회로 revision + casCommit 검증
 * 3) 검증 성공 후에만 items 변경분 put (실패 시 pending 큐로 다음 시도에 재동기화)
 *
 * @param {object | null} [previousData]
 * @param {{ ifMatch?: string | null, attempt?: number }} [casOptions]
 */
async function saveJsonDocumentBlobCas(name, data, expectedRevision, itemKey, previousData = null, casOptions = {}) {
  const nextRevision = Number(expectedRevision || 0) + 1;
  const commitToken = randomUUID();
  const payload = {
    ...data,
    revision: nextRevision,
    updatedAt: new Date().toISOString(),
    casCommit: commitToken,
  };
  const attempt = Number(casOptions.attempt || 1);
  const putMode = resolveDocPutMode({
    etag: casOptions.ifMatch || null,
    expectedRevision,
  });
  if (putMode.reject) {
    logCasEvent({
      name,
      stage: "doc_put_reject",
      attempt,
      expectedRevision: nextRevision,
      reason: "missing_etag_for_existing_revision",
      hasIfMatch: false,
    });
    return {
      ok: false,
      conflict: true,
      error: "missing_etag_snapshot",
      durable: true,
    };
  }
  const ifMatch = putMode.ifMatch;
  const createOnly = putMode.createOnly;

  const docPut = await blobPutJson(blobDocPath(name), payload, { ifMatch, createOnly });
  if (!docPut.ok) {
    logCasEvent({
      name,
      stage: createOnly ? "doc_put_create_only" : "doc_put_if_match",
      attempt,
      expectedRevision: nextRevision,
      reason: docPut.error || "precondition_failed",
      hasIfMatch: Boolean(ifMatch),
    });
    return {
      ok: false,
      conflict: true,
      error: docPut.error || "blob_precondition_failed",
      durable: true,
    };
  }

  // 조건부 put 성공 = CAS 승리. verify 실패만으로 mutate를 다시 돌리면
  // 첫 주문에도 중복 insert·허위 STORAGE_CONFLICT 가 난다 → verify 만 재시도.
  let verifyRead = null;
  let verified = { ok: false, reason: "missing_document", gotRevision: null };
  let verifyDecision = { action: "retry_verify", warning: null };
  for (let vAttempt = 1; vAttempt <= CAS_VERIFY_MAX_ATTEMPTS; vAttempt += 1) {
    verifyRead = await readBlobDocument(name, { consistent: true });
    verified = evaluateCasVerify({
      expectedRevision: nextRevision,
      expectedCommit: commitToken,
      got: verifyRead?.data,
    });
    const putEvidence = Boolean(docPut.etag) || createOnly;
    verifyDecision = decidePostPutVerifyOutcome({
      verified,
      verifyAttempt: vAttempt,
      verifyMaxAttempts: CAS_VERIFY_MAX_ATTEMPTS,
      putEvidence,
    });
    if (verifyDecision.action === "success") break;
    if (verifyDecision.action === "conflict_retry_mutate") {
      logCasEvent({
        name,
        stage: "verify",
        attempt,
        expectedRevision: nextRevision,
        gotRevision: verified.gotRevision,
        reason: verified.reason,
        hasIfMatch: Boolean(ifMatch),
      });
      return {
        ok: false,
        conflict: true,
        error: `cas_verify_${verified.reason}`,
        durable: true,
      };
    }
    if (verifyDecision.action === "accept_put") {
      logCasEvent({
        name,
        stage: "verify_accept_after_put",
        attempt,
        expectedRevision: nextRevision,
        gotRevision: verified.gotRevision,
        reason: verified.reason,
        hasIfMatch: Boolean(ifMatch),
      });
      break;
    }
    await new Promise((r) => setTimeout(r, 40 * vAttempt + Math.floor(Math.random() * 40)));
  }

  let itemSync = "skipped";
  if (itemKey && Array.isArray(payload[itemKey])) {
    const previousRows = previousData && Array.isArray(previousData[itemKey]) ? previousData[itemKey] : null;
    const changed = selectChangedItemRows(payload[itemKey], previousRows);
    const pendingIds = await loadPendingItemIds(name);
    const byId = new Map(payload[itemKey].filter((row) => row?.id).map((row) => [String(row.id), row]));
    const toWriteMap = new Map(changed.map((row) => [String(row.id), row]));
    for (const id of pendingIds) {
      const row = byId.get(String(id));
      if (row) toWriteMap.set(String(id), row);
    }
    const toWrite = [...toWriteMap.values()];
    if (toWrite.length === 0) {
      itemSync = "none";
      if (pendingIds.length) {
        try {
          await savePendingItemIds(name, [], nextRevision);
        } catch {
          /* pending 비우기 실패는 doc 성공을 뒤집지 않음 */
        }
      }
    } else {
      const failedIds = await putItemRows(name, toWrite, {
        revision: nextRevision,
        updatedAt: payload.updatedAt,
        casCommit: commitToken,
      });
      if (failedIds.length) {
        itemSync = "pending";
        logCasEvent({
          name,
          stage: "item_put_after_doc",
          attempt,
          expectedRevision: nextRevision,
          reason: `item_sync_pending:${failedIds.length}`,
          hasIfMatch: false,
        });
        try {
          await savePendingItemIds(name, failedIds, nextRevision);
        } catch {
          logCasEvent({
            name,
            stage: "item_pending_save",
            attempt,
            expectedRevision: nextRevision,
            reason: "pending_queue_write_failed",
            hasIfMatch: false,
          });
        }
      } else {
        itemSync = "ok";
        if (pendingIds.length) {
          try {
            await savePendingItemIds(name, [], nextRevision);
          } catch {
            /* ignore */
          }
        }
      }
    }
  }

  try {
    await writeLocal(localPath(name), payload);
  } catch {
    /* Blob 성공이면 로컬 실패 무시 */
  }

  const warnings = [];
  if (verifyDecision.action === "accept_put" && verifyDecision.warning) {
    warnings.push(verifyDecision.warning);
  }
  if (itemSync === "pending") {
    warnings.push(
      "문서 저장은 완료됐으나 일부 항목 보조 저장이 지연되었습니다. 다음 저장 시 재동기화합니다.",
    );
  }

  return {
    ok: true,
    path: "blob",
    durable: true,
    revision: nextRevision,
    store: payload,
    etag: docPut.etag || verifyRead?.etag || null,
    itemSync,
    warning: warnings.length ? warnings.join(" | ") : undefined,
  };
}

export async function saveJsonDocument(name, data) {
  if (process.env.VERCEL || resolveBlobStoreRoot().root) {
    const creds = resolveBlobCredentials();
    if (!creds.ok || (process.env.VERCEL && (!creds.root || !hasUsableBlobCredentials(creds)))) {
      const err = storageEnvError(creds);
      return {
        ok: false,
        durable: false,
        error: err.message,
        code: err.code,
      };
    }
  }

  if (blobPersistenceActive()) {
    const current = await readBlobDocument(name, { consistent: true });
    const expected = Number(current?.data?.revision || data.revision || 0);
    const itemKey = Array.isArray(data.orders) ? "orders" : Array.isArray(data.reviews) ? "reviews" : null;
    const cas = await saveJsonDocumentBlobCas(name, data, expected, itemKey, current?.data || null, {
      ifMatch: current?.etag || null,
      attempt: 1,
    });
    if (cas.ok) return cas;
    return cas;
  }

  if (process.env.VERCEL) {
    return {
      ok: false,
      durable: false,
      error: "Blob 자격 증명이 없어 서버리스에서는 주문·후기를 저장하지 않습니다.",
      code: "STORAGE_BLOB_CREDS_INVALID",
    };
  }

  return saveJsonDocumentLocal(name, data);
}

/**
 * @template T
 */
export async function mutateJsonDocument(name, emptyFactory, normalize, mutator, options = {}) {
  const itemKey = options.itemKey || null;
  const prev = locks.get(name) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  locks.set(
    name,
    prev.finally(() => gate),
  );
  await prev.catch(() => {});

  try {
    assertDurableWritesAllowed();
    let lastError = null;
    /** sticky get≠head 로 pair 실패가 반복되면 15s 504 전에 409로 종료 */
    let unpairedStreak = 0;

    for (let attempt = 1; attempt <= CAS_MAX_ATTEMPTS; attempt += 1) {
      // 저장 직전: consistent load + etag (ifMatch용)
      const loaded = await loadJsonDocument(name, emptyFactory, normalize);
      const data = loaded.data;
      const baseRevision = Number(data.revision || 0);
      const baseEtag = loaded.etag || null;
      const pointerLane = usePreviewPointerCas(name);

      if (pointerLane && loaded.pointerCas?.escalateToKv) {
        lastError = "pointer_etag_mismatch_escalate_kv";
        logCasEvent({
          name,
          stage: "pointer_etag_unpaired",
          attempt,
          expectedRevision: baseRevision,
          reason: lastError,
          hasIfMatch: false,
        });
        await new Promise((r) => setTimeout(r, 40 * attempt + Math.floor(Math.random() * 40)));
        continue;
      }

      // Blob 모드에서 local seed(data/tmp)가 load 된 경우 — 폴백 회귀 차단
      if (
        blobPersistenceActive() &&
        (loaded.source === "data" || loaded.source === "tmp")
      ) {
        logCasEvent({
          name,
          stage: "load_snapshot",
          attempt,
          expectedRevision: baseRevision,
          reason: "local_seed_not_cas_source",
          hasIfMatch: false,
        });
        const err = new Error("Blob 모드에서 로컬 시드 폴백으로 저장할 수 없습니다.");
        err.status = 503;
        err.code = "STORAGE_LOCAL_SEED_FORBIDDEN";
        throw err;
      }

      const pair = assertPairedSnapshot({
        revision: baseRevision,
        etag: baseEtag,
        source: loaded.source,
      });
      // 포인터 최초(empty)는 etag 없이 createOnly. 포인터 갱신은 etag 필수.
      // Production monolith 빈 Blob(source=empty, rev=0)도 pair.ok → createOnly.
      if (blobPersistenceActive() && !pair.ok) {
        const allowEmptyPointerBootstrap =
          pointerLane && loaded.source === "empty" && !loaded.pointerCas?.pointer;
        if (!allowEmptyPointerBootstrap) {
          logCasEvent({
            name,
            stage: "load_snapshot",
            attempt,
            expectedRevision: baseRevision,
            reason: pair.reason,
            hasIfMatch: false,
          });
          lastError = pair.reason;
          if (pair.reason === "blob_revision_without_etag") {
            unpairedStreak += 1;
            // get_head 정렬 3회 × mutate 2회면 이미 sticky — 추가 루프는 504만 유발
            if (unpairedStreak >= 2) {
              break;
            }
          } else {
            unpairedStreak = 0;
          }
          await new Promise((r) => setTimeout(r, 40 * attempt + Math.floor(Math.random() * 40)));
          continue;
        }
      }
      unpairedStreak = 0;
      const previousData = structuredClone(data);
      const store = structuredClone(data);
      let result;
      try {
        result = await mutator(store);
      } catch (cause) {
        throw cause;
      }

      store.updatedAt = new Date().toISOString();

      if (blobPersistenceActive() && pointerLane) {
        const cas = await saveDocumentPointerCas(
          name,
          store,
          {
            ...(loaded.pointerCas || { active: true }),
            etagHint: baseEtag,
          },
          itemKey,
          attempt,
        );
        if (cas.ok) {
          return { result, persist: cas, store: cas.store || store };
        }
        if (cas.escalateToKv) {
          lastError = cas.error || "pointer_etag_mismatch_escalate_kv";
          // monolith 쓰기 폴백 금지 — 재시도 후에도 동일하면 409
        } else {
          lastError = cas.error || "CAS 충돌";
        }
        logCasEvent({
          name,
          stage: "pointer_retry",
          attempt,
          expectedRevision: baseRevision + 1,
          reason: cas.error || "conflict",
          hasIfMatch: Boolean(baseEtag),
        });
        await new Promise((r) => setTimeout(r, 40 * attempt + Math.floor(Math.random() * 40)));
        continue;
      }

      if (blobPersistenceActive()) {
        const cas = await saveJsonDocumentBlobCas(name, store, baseRevision, itemKey, previousData, {
          ifMatch: baseEtag,
          attempt,
        });
        if (cas.ok) {
          return { result, persist: cas, store: cas.store || store };
        }
        lastError = cas.error || "CAS 충돌";
        logCasEvent({
          name,
          stage: "retry",
          attempt,
          expectedRevision: baseRevision + 1,
          reason: cas.error || "conflict",
          hasIfMatch: Boolean(baseEtag),
        });
        await new Promise((r) => setTimeout(r, 40 * attempt + Math.floor(Math.random() * 40)));
        continue;
      }

      store.revision = baseRevision + 1;
      const persist = await saveJsonDocumentLocal(name, store);
      if (!persist.ok) {
        const err = new Error(persist.error || "저장 실패");
        err.status = 503;
        throw err;
      }
      return { result, persist, store };
    }

    const err = new Error(lastError || "동시 저장 충돌이 반복되어 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    err.status = 409;
    err.code =
      lastError === "pointer_etag_mismatch_escalate_kv"
        ? "STORAGE_POINTER_ETAG_MISMATCH"
        : lastError === "blob_revision_without_etag"
          ? "STORAGE_ETAG_UNPAIRED"
          : "STORAGE_CONFLICT";
    if (lastError === "pointer_etag_mismatch_escalate_kv") {
      err.escalateToKv = true;
    }
    throw err;
  } finally {
    release();
  }
}

/**
 * API 응답용 persist 메타 — 전체 store(주문·후기 원문·해시)는 절대 포함하지 않음.
 * @param {object | null | undefined} persist
 */
export function sanitizePersistMeta(persist) {
  if (!persist || typeof persist !== "object") {
    return { ok: false, durable: false };
  }
  const out = {
    ok: Boolean(persist.ok),
    durable: Boolean(persist.durable),
  };
  if (persist.path != null) out.path = String(persist.path);
  if (persist.revision != null && Number.isFinite(Number(persist.revision))) {
    out.revision = Number(persist.revision);
  }
  if (persist.warning) out.warning = String(persist.warning);
  if (persist.error) out.error = String(persist.error);
  if (persist.code) out.code = String(persist.code);
  if (persist.conflict != null) out.conflict = Boolean(persist.conflict);
  if (persist.mode) out.mode = String(persist.mode);
  if (persist.escalateToKv != null) out.escalateToKv = Boolean(persist.escalateToKv);
  return out;
}

/** 관리자 persistence 힌트 — 토큰·문서 원문 없이 모드/루트만 */
export function sanitizePersistenceHint(hint) {
  const h = hint && typeof hint === "object" ? hint : persistenceHint();
  return {
    mode: h.mode || null,
    durable: Boolean(h.durable),
    env: h.env || null,
    root: h.root || null,
    source: h.source || null,
    message: h.message ? String(h.message) : null,
  };
}

export function persistenceHint() {
  const creds = resolveBlobCredentials();
  if (!creds.ok) {
    return {
      mode: "blocked",
      durable: false,
      env: creds.env,
      root: creds.root,
      source: null,
      reason: creds.reason,
      message: storageEnvError(creds).message,
    };
  }
  if (blobPersistenceActive()) {
    // env===preview 만으로 pointer 로 보고하지 않음 — monolith 강제 시 blob-cas
    const pointerPreview = usePreviewPointerCas("orders");
    return {
      mode: pointerPreview ? "blob-pointer-cas" : "blob-cas",
      durable: true,
      env: creds.env,
      root: creds.root,
      source: creds.source,
      message: pointerPreview
        ? `Vercel Blob Preview · orders/reviews pointer+snapshot CAS · ${creds.source} · ${creds.root}/{{orders|reviews}}/v2/ (monolith 쓰기 폴백 없음)`
        : `Vercel Blob(private) + revision CAS · ${creds.source} · 루트 ${creds.root}/. Preview는 PREVIEW_BLOB_*, Production은 BLOB_* 만 사용합니다.`,
    };
  }
  if (process.env.VERCEL) {
    return {
      mode: "ephemeral",
      durable: false,
      env: creds.env,
      root: creds.root,
      source: null,
      message: "Blob 자격 증명이 없어 주문·후기 접수를 받지 않습니다.",
    };
  }
  return {
    mode: "local-file",
    durable: true,
    env: creds.env,
    root: null,
    source: null,
    message: "로컬 data/*.json 에 저장합니다.",
  };
}
