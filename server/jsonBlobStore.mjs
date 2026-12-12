/**
 * JSON 문서 영속 저장.
 * - 로컬: data/<name>.json
 * - Vercel Blob(private): 문서 본체 + revision CAS 재시도(인스턴스 간 덮어쓰기 완화)
 * - 주문/후기 항목은 변경분(또는 previous 없을 때 전체)만 items/{id}.json 기록 후 index 갱신(부분 유실 완충)
 * - Production: BLOB_* + dalbit-store/  / Preview: PREVIEW_BLOB_* + dalbit-preview-store/
 * - Preview는 운영 BLOB_* 로 대체·폴백하지 않음
 * 프로세스 메모리 락만으로 안전하다고 보지 않음 — Blob 재조회·revision 검증 필수.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const CAS_MAX_ATTEMPTS = 8;

/** Production 전용 Blob 루트 — 변경·이관 금지 */
export const BLOB_ROOT_PRODUCTION = "dalbit-store";
/** Preview 전용 Blob 루트 — 테스트 데이터만 */
export const BLOB_ROOT_PREVIEW = "dalbit-preview-store";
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
 * VERCEL_ENV 기준으로 Blob 저장 루트를 결정한다.
 * - production → dalbit-store (기존 운영 경로 유지)
 * - preview → dalbit-preview-store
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
 * Preview → PREVIEW_BLOB_READ_WRITE_TOKEN / PREVIEW_BLOB_STORE_ID 만 (BLOB_* 폴백 금지)
 * Production → BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID
 *
 * @returns {{
 *   ok: boolean,
 *   env: string,
 *   root: string | null,
 *   token: string | null,
 *   storeId: string | null,
 *   source: string | null,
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
    };
  }

  if (rootInfo.env === "preview") {
    const token = envTrim("PREVIEW_BLOB_READ_WRITE_TOKEN");
    const storeId = envTrim("PREVIEW_BLOB_STORE_ID");
    const productionStoreId = envTrim("BLOB_STORE_ID");
    if (!token || !storeId) {
      return {
        ok: false,
        env: "preview",
        root: rootInfo.root,
        token: null,
        storeId: null,
        source: null,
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
        reason: "preview_store_id_collides_with_production",
      };
    }
    return {
      ok: true,
      env: "preview",
      root: rootInfo.root,
      token,
      storeId,
      source: "PREVIEW_BLOB",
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
    };
  }

  // 로컬 격리 루트: Preview 전용 토큰만 허용(운영 BLOB_* 폴백 금지)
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
    };
  }

  return {
    ok: false,
    env: rootInfo.env,
    root: rootInfo.root,
    token: null,
    storeId: null,
    source: null,
    reason: "blob_creds_unresolved",
  };
}

function storageEnvError(resolved) {
  const reason = resolved?.reason || "unresolved";
  const messages = {
    preview_blob_creds_missing:
      "Preview 전용 PREVIEW_BLOB_READ_WRITE_TOKEN / PREVIEW_BLOB_STORE_ID 가 없어 주문·후기를 저장·조회하지 않습니다. 운영 BLOB_* 로 대체하지 않습니다.",
    preview_store_id_collides_with_production:
      "Preview Store ID가 운영 Store ID와 같아 저장·조회를 차단했습니다. Preview 전용 스토어를 연결해 주세요.",
    production_blob_creds_missing:
      "Production Blob(BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID)가 없어 주문·후기를 저장·조회하지 않습니다.",
    local_preview_blob_creds_missing:
      "로컬 Blob 격리 테스트에는 PREVIEW_BLOB_* 가 필요합니다. 운영 BLOB_* 로 대체하지 않습니다.",
  };
  const err = new Error(
    messages[reason] ||
      "저장 환경을 판별하지 못해 주문·후기를 저장하지 않습니다. Preview는 PREVIEW_BLOB_* + dalbit-preview-store, Production은 BLOB_* + dalbit-store만 사용합니다.",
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
  return Boolean(creds.ok && creds.token && creds.storeId);
}

/** Blob private 경로를 실제로 사용할지 */
export function blobPersistenceActive() {
  const creds = resolveBlobCredentials();
  return Boolean(creds.ok && creds.root && creds.token && creds.storeId);
}

export function assertDurableWritesAllowed() {
  if (process.env.VERCEL) {
    const creds = resolveBlobCredentials();
    if (!creds.ok || !creds.root || !creds.token || !creds.storeId) {
      throw storageEnvError(creds);
    }
    return;
  }

  const rootInfo = resolveBlobStoreRoot();
  if (!rootInfo.ok) throw storageEnvError(rootInfo);
  if (rootInfo.root) {
    const creds = resolveBlobCredentials();
    if (!creds.ok || !creds.token || !creds.storeId) throw storageEnvError(creds);
  }
}

function requireBlobCredentials() {
  const creds = resolveBlobCredentials();
  if (!creds.ok || !creds.root || !creds.token || !creds.storeId) throw storageEnvError(creds);
  return creds;
}

function requireBlobRoot() {
  return requireBlobCredentials().root;
}

/** SDK가 운영 BLOB_STORE_ID/OIDC로 새지 않도록 token·storeId를 매 호출에 명시 */
function blobAuthOptions(creds = requireBlobCredentials()) {
  return {
    token: creds.token,
    storeId: creds.storeId,
  };
}

function localPath(name) {
  return path.join(DATA_DIR, `${name}.json`);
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

async function blobGetJson(pathname) {
  const creds = resolveBlobCredentials();
  if (!creds.ok || !creds.token || !creds.storeId) return null;
  try {
    const { get } = await import("@vercel/blob");
    const result = await get(pathname, {
      access: "private",
      ...blobAuthOptions(creds),
    });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await streamToText(result.stream);
    if (!text.trim()) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function blobPutJson(pathname, data) {
  const creds = requireBlobCredentials();
  const { put } = await import("@vercel/blob");
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  await put(pathname, payload, {
    access: "private",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
    ...blobAuthOptions(creds),
  });
}

async function writeLocal(filePath, data) {
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, payload, "utf8");
}

async function readBlobDocument(name) {
  if (!blobPersistenceActive()) return null;
  return blobGetJson(blobDocPath(name));
}

/**
 * @param {string} name
 * @param {() => object} emptyFactory
 * @param {(raw: unknown) => object | null} [normalize]
 */
export async function loadJsonDocument(name, emptyFactory, normalize) {
  const rootInfo = resolveBlobStoreRoot();
  // Preview/Production(또는 로컬 Blob 격리)에서는 자격 증명 실패 시 조회도 차단 — 운영 BLOB_* 폴백 금지
  if (process.env.VERCEL || rootInfo.root) {
    const creds = resolveBlobCredentials();
    if (!creds.ok || !creds.token || !creds.storeId) {
      throw storageEnvError(creds);
    }
  }

  const candidates = [];
  const fromBlob = await readBlobDocument(name);
  if (fromBlob) candidates.push({ raw: fromBlob, source: "blob" });
  const fromData = await readLocal(localPath(name));
  if (fromData) candidates.push({ raw: fromData, source: "data" });
  const fromTmp = await readLocal(tmpPath(name));
  if (fromTmp) candidates.push({ raw: fromTmp, source: "tmp" });

  candidates.sort((a, b) => {
    const ra = Number(a.raw?.revision || 0);
    const rb = Number(b.raw?.revision || 0);
    if (rb !== ra) return rb - ra;
    return String(b.raw?.updatedAt || "").localeCompare(String(a.raw?.updatedAt || ""));
  });

  for (const item of candidates) {
    const normalized = normalize ? normalize(item.raw) : item.raw;
    if (normalized) return { data: normalized, source: item.source };
  }
  return { data: emptyFactory(), source: "empty" };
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
 * Blob CAS: expectedRevision과 일치할 때만 커밋으로 간주(재조회로 검증).
 * 항목은 변경분(또는 previous 미제공 시 전체)만 items/{id}에 기록 후 index 문서 갱신.
 * @param {object | null} [previousData] mutate 직전 스냅샷 — 있으면 변경 item만 put
 */
async function saveJsonDocumentBlobCas(name, data, expectedRevision, itemKey, previousData = null) {
  const nextRevision = Number(expectedRevision || 0) + 1;
  const payload = { ...data, revision: nextRevision, updatedAt: new Date().toISOString() };

  if (itemKey && Array.isArray(payload[itemKey])) {
    const previousRows = previousData && Array.isArray(previousData[itemKey]) ? previousData[itemKey] : null;
    const toWrite = selectChangedItemRows(payload[itemKey], previousRows);
    for (const row of toWrite) {
      await blobPutJson(blobItemPath(name, row.id), {
        id: row.id,
        revision: nextRevision,
        updatedAt: payload.updatedAt,
        body: row,
      });
    }
  }

  // 소스 오브 트루스: 전체 문서 스냅샷 (기존 주문 포함)
  await blobPutJson(blobDocPath(name), payload);

  // 재조회로 커밋 확인(다른 인스턴스가 더 높은 revision을 썼으면 실패 → 재시도)
  const verify = await readBlobDocument(name);
  const got = Number(verify?.revision || 0);
  if (got !== nextRevision) {
    return {
      ok: false,
      conflict: true,
      error: `동시 저장 충돌(revision expected ${nextRevision}, got ${got})`,
      durable: true,
    };
  }

  try {
    await writeLocal(localPath(name), payload);
  } catch {
    /* Blob 성공이면 로컬 실패 무시 */
  }

  return { ok: true, path: "blob", durable: true, revision: nextRevision, store: payload };
}

export async function saveJsonDocument(name, data) {
  if (process.env.VERCEL || resolveBlobStoreRoot().root) {
    const creds = resolveBlobCredentials();
    if (!creds.ok || (process.env.VERCEL && (!creds.root || !creds.token || !creds.storeId))) {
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
    const current = await readBlobDocument(name);
    const expected = Number(current?.revision || data.revision || 0);
    const itemKey = Array.isArray(data.orders) ? "orders" : Array.isArray(data.reviews) ? "reviews" : null;
    const cas = await saveJsonDocumentBlobCas(name, data, expected, itemKey);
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

    for (let attempt = 1; attempt <= CAS_MAX_ATTEMPTS; attempt += 1) {
      const { data } = await loadJsonDocument(name, emptyFactory, normalize);
      const baseRevision = Number(data.revision || 0);
      const previousData = structuredClone(data);
      const store = structuredClone(data);
      let result;
      try {
        result = await mutator(store);
      } catch (cause) {
        throw cause;
      }

      store.updatedAt = new Date().toISOString();

      if (blobPersistenceActive()) {
        // previousData: 변경되지 않은 기존 주문 item put 생략 (문서 전체 스냅샷은 유지)
        const cas = await saveJsonDocumentBlobCas(name, store, baseRevision, itemKey, previousData);
        if (cas.ok) {
          return { result, persist: cas, store: cas.store || store };
        }
        lastError = cas.error || "CAS 충돌";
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
    err.code = "STORAGE_CONFLICT";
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
    return {
      mode: "blob-cas",
      durable: true,
      env: creds.env,
      root: creds.root,
      source: creds.source,
      message: `Vercel Blob(private) + revision CAS · ${creds.source} · 루트 ${creds.root}/. Preview는 PREVIEW_BLOB_*, Production은 BLOB_* 만 사용합니다.`,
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
