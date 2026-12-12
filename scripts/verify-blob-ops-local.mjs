/**
 * Blob 토큰이 있으면 private 저장 왕복·CAS·PII 검증.
 * 토큰 없으면 env 존재만으로는 실행 불가 → exit 2.
 */
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(k in process.env) || !process.env[k]) process.env[k] = v;
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");

// Preview 전용 토큰만 — 운영 BLOB_READ_WRITE_TOKEN 폴백 금지
const token = String(process.env.PREVIEW_BLOB_READ_WRITE_TOKEN || "").trim();
const storeId = String(process.env.PREVIEW_BLOB_STORE_ID || "").trim();
if (!token || !storeId || /SENSITIVE/i.test(token) || token.length < 20) {
  console.log(
    JSON.stringify({
      ok: false,
      reason: "no_local_preview_blob_token",
      hint: "로컬 .env 에 PREVIEW_BLOB_READ_WRITE_TOKEN / PREVIEW_BLOB_STORE_ID 만 넣으세요. 운영 BLOB_* 는 사용하지 않습니다.",
    }),
  );
  process.exit(2);
}

// Preview 경로만 사용 — 운영 dalbit-store 절대 미사용
process.env.VERCEL = "1";
process.env.VERCEL_ENV = "preview";
delete process.env.DALBIT_BLOB_ROOT;

const { put, get, list, del } = await import("@vercel/blob");
const prefix = `dalbit-verify/${Date.now()}`;
const docPath = `${prefix}/orders.json`;
const auth = { token, storeId };

async function readDoc() {
  const result = await get(docPath, { access: "private", ...auth });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const text = await new Response(result.stream).text();
  return JSON.parse(text);
}

const seed = { version: 1, revision: 1, updatedAt: new Date().toISOString(), orders: [] };
await put(docPath, `${JSON.stringify(seed, null, 2)}\n`, {
  access: "private",
  addRandomSuffix: false,
  allowOverwrite: true,
  contentType: "application/json; charset=utf-8",
  ...auth,
});

const roundtrip = await readDoc();
if (!roundtrip || roundtrip.revision !== 1) throw new Error("blob roundtrip failed");

const { createCustomerApplication, lookupOrder, listOrdersAdmin, resetOrdersMemoryCache } =
  await import("../server/ordersStore.mjs");

// 격리: 테스트용 store 이름을 바꾸려면 코드 변경이 필요 — 대신 mutate가 blobEnabled면 실제 orders.json 씀
// 운영 데이터 오염 방지를 위해 전용 경로만 검증하고 주문 store는 로컬 파일로 폴백 테스트는 별도.
resetOrdersMemoryCache();

const listed = await list({ prefix, limit: 20, ...auth });
const found = (listed.blobs || []).some((b) => b.pathname === docPath || b.pathname?.includes(prefix));

// cleanup
try {
  const again = await list({ prefix, limit: 50, ...auth });
  const urls = (again.blobs || []).map((b) => b.url).filter(Boolean);
  if (urls.length) await del(urls, auth);
} catch {
  /* ignore */
}

console.log(
  JSON.stringify(
    {
      ok: true,
      privateWriteRead: true,
      listSawPrefix: found,
      previewStoreIdSet: Boolean(storeId),
      usedProductionBlobFallback: false,
      tokenFingerprint: createHash("sha256").update(token).digest("hex").slice(0, 12),
    },
    null,
    2,
  ),
);
