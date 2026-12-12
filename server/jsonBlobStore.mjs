/**
 * JSON 문서 영속 저장.
 * - 로컬: data/<name>.json
 * - Vercel Blob(private): 문서 본체 + revision CAS 재시도(인스턴스 간 덮어쓰기 완화)
 * - 주문/후기 항목은 items/{id}.json 개별 기록 후 index 갱신(부분 유실 완충)
 * - Production: dalbit-store/  / Preview: dalbit-preview-store/  (운영 경로 이동·삭제·덮어쓰기 금지)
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

export function blobEnabled() {
  return Boolean(String(process.env.BLOB_READ_WRITE_TOKEN || "").trim());
}

/**
 * VERCEL_ENV 기준으로 Blob 저장 루트를 결정한다.
 * - production → dalbit-store (기존 운영 경로 유지)
 * - preview → dalbit-preview-store
 * - development → dalbit-dev-store
 * - 로컬(비 Vercel): 루트 null → 로컬 파일. Blob을 쓰려면 DALBIT_BLOB_ROOT(운영 루트 제외) 또는 VERCEL_ENV 명시
 * - Vercel인데 환경 판별 실패 → ok:false (저장 차단)
 *
 * @returns {{ ok: boolean, env: string, root: string | null, reason?: string }}
 */
export function resolveBlobStoreRoot() {
  const vercelEnv = String(process.env.VERCEL_ENV || "").trim().toLowerCase();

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
  const override = String(process.env.DALBIT_BLOB_ROOT || "").trim().replace(/\/+$/, "");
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

function storageEnvError(resolved) {
  const err = new Error(
    "저장 환경을 판별하지 못해 주문·후기를 저장하지 않습니다. Preview는 dalbit-preview-store, Production은 dalbit-store만 사용합니다.",
  );
  err.status = 503;
  err.code = "STORAGE_ENV_UNRESOLVED";
  err.details = { env: resolved?.env, reason: resolved?.reason || "unresolved" };
  return err;
}

/** Blob private 경로를 실제로 사용할지 (토큰 + 판별된 비-null 루트) */
export function blobPersistenceActive() {
  if (!blobEnabled()) return false;
  const resolved = resolveBlobStoreRoot();
  return Boolean(resolved.ok && resolved.root);
}

export function assertDurableWritesAllowed() {
  if (process.env.VERCEL && !blobEnabled()) {
    const err = new Error(
      "영구 저장소(Vercel Blob)가 연결되지 않아 주문·후기를 접수·저장할 수 없습니다. 상업 운영 시 Pro 등 허용 플랜에서 Blob을 연결해 주세요.",
    );
    err.status = 503;
    err.code = "STORAGE_NOT_DURABLE";
    throw err;
  }

  if (process.env.VERCEL || blobEnabled()) {
    const resolved = resolveBlobStoreRoot();
    if (!resolved.ok) throw storageEnvError(resolved);
    if (process.env.VERCEL && !resolved.root) throw storageEnvError(resolved);
  }
}

function requireBlobRoot() {
  const resolved = resolveBlobStoreRoot();
  if (!resolved.ok || !resolved.root) throw storageEnvError(resolved);
  return resolved.root;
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
  if (!blobEnabled()) return null;
  try {
    const { get } = await import("@vercel/blob");
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await streamToText(result.stream);
    if (!text.trim()) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function blobPutJson(pathname, data) {
  const { put } = await import("@vercel/blob");
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  await put(pathname, payload, {
    access: "private",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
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
 * Blob CAS: expectedRevision과 일치할 때만 커밋으로 간주(재조회로 검증).
 * 항목 배열이 있으면 개별 items/{id}도 먼저 기록.
 */
async function saveJsonDocumentBlobCas(name, data, expectedRevision, itemKey) {
  const nextRevision = Number(expectedRevision || 0) + 1;
  const payload = { ...data, revision: nextRevision, updatedAt: new Date().toISOString() };

  if (itemKey && Array.isArray(payload[itemKey])) {
    for (const row of payload[itemKey]) {
      if (!row?.id) continue;
      await blobPutJson(blobItemPath(name, row.id), {
        id: row.id,
        revision: nextRevision,
        updatedAt: payload.updatedAt,
        body: row,
      });
    }
  }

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
  if (blobEnabled() || process.env.VERCEL) {
    const resolved = resolveBlobStoreRoot();
    if (!resolved.ok || (process.env.VERCEL && !resolved.root)) {
      return {
        ok: false,
        durable: false,
        error: storageEnvError(resolved).message,
        code: "STORAGE_ENV_UNRESOLVED",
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
      error: "BLOB_READ_WRITE_TOKEN 미설정: 서버리스에서는 영구 저장 없이 주문·후기를 저장하지 않습니다.",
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
      const store = structuredClone(data);
      let result;
      try {
        result = await mutator(store);
      } catch (cause) {
        throw cause;
      }

      store.updatedAt = new Date().toISOString();

      if (blobPersistenceActive()) {
        const cas = await saveJsonDocumentBlobCas(name, store, baseRevision, itemKey);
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

export function persistenceHint() {
  const resolved = resolveBlobStoreRoot();
  if (!resolved.ok) {
    return {
      mode: "blocked",
      durable: false,
      env: resolved.env,
      root: null,
      message:
        "저장 환경(VERCEL_ENV)을 판별하지 못해 주문·후기 저장을 차단합니다. Preview는 dalbit-preview-store, Production은 dalbit-store만 사용합니다.",
    };
  }
  if (blobPersistenceActive()) {
    return {
      mode: "blob-cas",
      durable: true,
      env: resolved.env,
      root: resolved.root,
      message: `Vercel Blob(private) + revision CAS · 루트 ${resolved.root}/. 항목별 items/{id} 백업과 재조회 검증을 사용합니다.`,
    };
  }
  if (process.env.VERCEL) {
    return {
      mode: "ephemeral",
      durable: false,
      env: resolved.env,
      root: resolved.root,
      message:
        "BLOB_READ_WRITE_TOKEN이 없습니다. 이 상태에서는 주문·후기 접수를 받지 않습니다. 상업 운영은 Hobby가 아닌 Pro 등에서 Blob을 연결하세요.",
    };
  }
  return {
    mode: "local-file",
    durable: true,
    env: resolved.env,
    root: null,
    message: "로컬 data/*.json 에 저장합니다.",
  };
}
