/**
 * JSON 문서 영속 저장.
 * - 로컬: data/<name>.json
 * - Vercel: BLOB_READ_WRITE_TOKEN 있으면 private Blob 우선
 * - 문서별 직렬 락 + 저장 직전 재조회로 동시 쓰기 덮어쓰기 완화
 * Hobby Blob 한도 내 무료. 유료 업그레이드 승인 없이 강제하지 않음.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");

/** @type {Map<string, Promise<unknown>>} */
const locks = new Map();

export function blobEnabled() {
  return Boolean(String(process.env.BLOB_READ_WRITE_TOKEN || "").trim());
}

/** 운영(Vercel)에서 Blob 미연결 시 주문·후기 쓰기 거부 */
export function assertDurableWritesAllowed() {
  if (process.env.VERCEL && !blobEnabled()) {
    const err = new Error(
      "영구 저장소(Vercel Blob)가 연결되지 않아 주문·후기를 접수·저장할 수 없습니다. BLOB_READ_WRITE_TOKEN을 설정한 뒤 다시 시도해 주세요.",
    );
    err.status = 503;
    err.code = "STORAGE_NOT_DURABLE";
    throw err;
  }
}

function localPath(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

function tmpPath(name) {
  return path.join("/tmp", `cheongi-${name}.json`);
}

function blobPathname(name) {
  return `dalbit-store/${name}.json`;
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

async function readBlob(name) {
  if (!blobEnabled()) return null;
  try {
    const { get } = await import("@vercel/blob");
    const result = await get(blobPathname(name), { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await streamToText(result.stream);
    if (!text.trim()) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function writeBlob(name, data) {
  if (!blobEnabled()) return { ok: false, skipped: true };
  try {
    const { put } = await import("@vercel/blob");
    const payload = `${JSON.stringify(data, null, 2)}\n`;
    await put(blobPathname(name), payload, {
      access: "private",
      contentType: "application/json; charset=utf-8",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
    return { ok: true, path: "blob" };
  } catch (cause) {
    return {
      ok: false,
      error: cause instanceof Error ? cause.message : "Blob 저장 실패",
    };
  }
}

async function writeLocal(filePath, data) {
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, payload, "utf8");
}

/**
 * @param {string} name
 * @param {() => object} emptyFactory
 * @param {(raw: unknown) => object | null} [normalize]
 */
export async function loadJsonDocument(name, emptyFactory, normalize) {
  const candidates = [];
  const fromBlob = await readBlob(name);
  if (fromBlob) candidates.push({ raw: fromBlob, source: "blob" });
  const fromData = await readLocal(localPath(name));
  if (fromData) candidates.push({ raw: fromData, source: "data" });
  const fromTmp = await readLocal(tmpPath(name));
  if (fromTmp) candidates.push({ raw: fromTmp, source: "tmp" });

  // 최신 updatedAt 우선(동시성 완화)
  candidates.sort((a, b) => {
    const ta = String(a.raw?.updatedAt || "");
    const tb = String(b.raw?.updatedAt || "");
    return tb.localeCompare(ta);
  });

  for (const item of candidates) {
    const normalized = normalize ? normalize(item.raw) : item.raw;
    if (normalized) return { data: normalized, source: item.source };
  }
  return { data: emptyFactory(), source: "empty" };
}

export async function saveJsonDocument(name, data) {
  const blobResult = await writeBlob(name, data);
  if (blobResult.ok) {
    try {
      await writeLocal(localPath(name), data);
    } catch {
      /* Blob 성공이면 로컬 실패는 무시 */
    }
    return { ok: true, path: "blob", durable: true };
  }

  if (process.env.VERCEL) {
    return {
      ok: false,
      durable: false,
      error:
        blobResult.error ||
        "BLOB_READ_WRITE_TOKEN 미설정: 서버리스 환경에서는 영구 저장 없이 주문·후기를 저장하지 않습니다.",
    };
  }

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
 * 문서 단위 직렬 실행 + 최신본 재로드 후 변경 저장
 * @template T
 * @param {string} name
 * @param {() => object} emptyFactory
 * @param {(raw: unknown) => object | null} normalize
 * @param {(store: object) => Promise<T> | T} mutator  mutator가 store를 직접 수정
 * @returns {Promise<{ result: T, persist: object, store: object }>}
 */
export async function mutateJsonDocument(name, emptyFactory, normalize, mutator) {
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
    const { data } = await loadJsonDocument(name, emptyFactory, normalize);
    const store = structuredClone(data);
    const result = await mutator(store);
    store.updatedAt = new Date().toISOString();
    store.revision = Number(store.revision || data.revision || 0) + 1;
    const persist = await saveJsonDocument(name, store);
    if (!persist.ok) {
      const err = new Error(persist.error || "저장 실패");
      err.status = 503;
      throw err;
    }
    return { result, persist, store };
  } finally {
    release();
  }
}

export function persistenceHint() {
  if (blobEnabled()) {
    return { mode: "blob", durable: true, message: "Vercel Blob(private)에 영구 저장합니다." };
  }
  if (process.env.VERCEL) {
    return {
      mode: "ephemeral",
      durable: false,
      message:
        "BLOB_READ_WRITE_TOKEN이 없습니다. 이 상태에서는 주문·후기 접수를 받지 않습니다. Hobby Blob을 연결하세요(유료 업그레이드 불필요).",
    };
  }
  return { mode: "local-file", durable: true, message: "로컬 data/*.json 에 저장합니다." };
}
