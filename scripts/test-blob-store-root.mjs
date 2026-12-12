/**
 * Preview/Production Blob 루트 분리·환경 판별 실패 차단 단위 검증.
 * 실제 Blob·운영 데이터에 접근하지 않음.
 */
import assert from "node:assert/strict";

const saved = { ...process.env };

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in saved)) delete process.env[key];
  }
  Object.assign(process.env, saved);
}

function clearStorageEnv() {
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.DALBIT_BLOB_ROOT;
  delete process.env.BLOB_READ_WRITE_TOKEN;
}

try {
  clearStorageEnv();
  const {
    resolveBlobStoreRoot,
    blobPersistenceActive,
    assertDurableWritesAllowed,
    BLOB_ROOT_PRODUCTION,
    BLOB_ROOT_PREVIEW,
    BLOB_ROOT_DEVELOPMENT,
    persistenceHint,
  } = await import("../server/jsonBlobStore.mjs");

  // Production
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "production";
  process.env.BLOB_READ_WRITE_TOKEN = "test-token-not-real";
  let r = resolveBlobStoreRoot();
  assert.equal(r.ok, true);
  assert.equal(r.root, BLOB_ROOT_PRODUCTION);
  assert.equal(r.root, "dalbit-store");
  assert.equal(blobPersistenceActive(), true);

  // Preview
  process.env.VERCEL_ENV = "preview";
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, true);
  assert.equal(r.root, BLOB_ROOT_PREVIEW);
  assert.equal(r.root, "dalbit-preview-store");
  assert.notEqual(r.root, BLOB_ROOT_PRODUCTION);

  // Development
  process.env.VERCEL_ENV = "development";
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, true);
  assert.equal(r.root, BLOB_ROOT_DEVELOPMENT);

  // Vercel + 미판별 → 차단
  delete process.env.VERCEL_ENV;
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, false);
  assert.equal(r.root, null);
  assert.equal(blobPersistenceActive(), false);
  let blocked = false;
  try {
    assertDurableWritesAllowed();
  } catch (cause) {
    blocked = cause.code === "STORAGE_ENV_UNRESOLVED";
  }
  assert.equal(blocked, true, "VERCEL_ENV 미설정 시 저장 차단");
  assert.equal(persistenceHint().mode, "blocked");

  // 로컬: 파일 모드 (토큰 있어도 루트 null → Blob 미사용)
  clearStorageEnv();
  process.env.BLOB_READ_WRITE_TOKEN = "test-token-not-real";
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, true);
  assert.equal(r.root, null);
  assert.equal(blobPersistenceActive(), false);
  assertDurableWritesAllowed();

  // 로컬 오버라이드: 운영 루트 금지
  process.env.DALBIT_BLOB_ROOT = "dalbit-store";
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, false);
  assert.equal(r.reason, "local_override_blocks_production_root");

  // 로컬 오버라이드: 격리 루트 허용
  process.env.DALBIT_BLOB_ROOT = "dalbit-verify-local";
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, true);
  assert.equal(r.root, "dalbit-verify-local");
  assert.equal(blobPersistenceActive(), true);

  // Preview 힌트
  clearStorageEnv();
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "preview";
  process.env.BLOB_READ_WRITE_TOKEN = "test-token-not-real";
  const hint = persistenceHint();
  assert.equal(hint.root, "dalbit-preview-store");
  assert.match(hint.message, /dalbit-preview-store/);

  console.log(
    JSON.stringify(
      {
        ok: true,
        productionRoot: BLOB_ROOT_PRODUCTION,
        previewRoot: BLOB_ROOT_PREVIEW,
        developmentRoot: BLOB_ROOT_DEVELOPMENT,
        isolation: "preview_and_production_paths_separated",
        failClosedOnUnresolvedEnv: true,
      },
      null,
      2,
    ),
  );
} finally {
  restoreEnv();
}
