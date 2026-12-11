/**
 * JSON 문서 영속 저장.
 * - 로컬: data/<name>.json
 * - Vercel 등: BLOB_READ_WRITE_TOKEN 있으면 Vercel Blob(private) 우선
 * Hobby 플랜 Blob 한도 내 무료. 토큰 없으면 파일/tmp 폴백(서버리스에서는 유실 가능).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");

function blobEnabled() {
  return Boolean(String(process.env.BLOB_READ_WRITE_TOKEN || "").trim());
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
 * @param {string} name 예: "reviews" | "orders"
 * @param {() => object} emptyFactory
 * @param {(raw: unknown) => object | null} [normalize]
 */
export async function loadJsonDocument(name, emptyFactory, normalize) {
  const candidates = [];
  const fromBlob = await readBlob(name);
  if (fromBlob) candidates.push(fromBlob);
  const fromData = await readLocal(localPath(name));
  if (fromData) candidates.push(fromData);
  const fromTmp = await readLocal(tmpPath(name));
  if (fromTmp) candidates.push(fromTmp);

  for (const raw of candidates) {
    const normalized = normalize ? normalize(raw) : raw;
    if (normalized) return { data: normalized, source: "store" };
  }
  return { data: emptyFactory(), source: "empty" };
}

/**
 * Blob 우선 기록 후 로컬 data/ 에도 기록(로컬 개발·시드 동기화).
 * Blob 미설정 시 data/ → /tmp 순.
 */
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

  try {
    await writeLocal(localPath(name), data);
    return {
      ok: true,
      path: "data",
      durable: !process.env.VERCEL,
      warning: process.env.VERCEL
        ? "BLOB_READ_WRITE_TOKEN 미설정: 서버리스 재배포 시 데이터가 유실될 수 있습니다."
        : undefined,
    };
  } catch {
    try {
      await writeLocal(tmpPath(name), data);
      return {
        ok: true,
        path: "tmp",
        durable: false,
        warning: "임시 저장소에 기록했습니다. 인스턴스 재시작 시 유실될 수 있습니다. Vercel Blob 토큰을 설정하면 영구 저장됩니다.",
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

export function persistenceHint() {
  if (blobEnabled()) {
    return { mode: "blob", durable: true, message: "Vercel Blob(private)에 영구 저장합니다." };
  }
  if (process.env.VERCEL) {
    return {
      mode: "ephemeral",
      durable: false,
      message:
        "BLOB_READ_WRITE_TOKEN이 없습니다. Hobby Blob 스토어를 연결하면 후기·주문이 배포 후에도 유지됩니다(유료 플랜 업그레이드 불필요).",
    };
  }
  return { mode: "local-file", durable: true, message: "로컬 data/*.json 에 저장합니다." };
}
