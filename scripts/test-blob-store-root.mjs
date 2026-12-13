/**
 * Preview/Production Blob 루트·자격 증명 분리 단위 검증.
 * 실제 Blob·운영 데이터에 접근하지 않음. 비밀값 출력 없음.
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
  delete process.env.BLOB_STORE_ID;
  delete process.env.PREVIEW_BLOB_READ_WRITE_TOKEN;
  delete process.env.PREVIEW_BLOB_STORE_ID;
}

try {
  clearStorageEnv();
  const {
    resolveBlobStoreRoot,
    resolveBlobCredentials,
    resolveBlobSdkAuth,
    blobPersistenceActive,
    assertDurableWritesAllowed,
    BLOB_ROOT_PRODUCTION,
    BLOB_ROOT_PREVIEW,
    BLOB_ROOT_PREVIEW_MONOLITH,
    BLOB_ROOT_DEVELOPMENT,
    persistenceHint,
    usePreviewPointerCas,
    isPreviewMonolithCasForced,
  } = await import("../server/jsonBlobStore.mjs");

  // Production: BLOB_* 만
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "production";
  process.env.BLOB_READ_WRITE_TOKEN = "prod-token-not-real";
  process.env.BLOB_STORE_ID = "store_prod_test";
  process.env.PREVIEW_BLOB_READ_WRITE_TOKEN = "preview-token-should-be-ignored";
  process.env.PREVIEW_BLOB_STORE_ID = "store_preview_ignored";
  let r = resolveBlobStoreRoot();
  assert.equal(r.root, BLOB_ROOT_PRODUCTION);
  let c = resolveBlobCredentials();
  assert.equal(c.ok, true);
  assert.equal(c.source, "BLOB");
  assert.equal(c.storeId, "store_prod_test");
  assert.equal(c.token, "prod-token-not-real");
  assert.equal(blobPersistenceActive(), true);

  // Preview OIDC: STORE_ID만으로 허용 (RW 토큰 불필요). 운영 BLOB_* 폴백 금지
  process.env.VERCEL_ENV = "preview";
  delete process.env.DALBIT_PREVIEW_MONOLITH_CAS;
  delete process.env.PREVIEW_BLOB_READ_WRITE_TOKEN;
  process.env.PREVIEW_BLOB_STORE_ID = "store_preview_test";
  r = resolveBlobStoreRoot();
  assert.equal(r.root, BLOB_ROOT_PREVIEW);
  assert.equal(isPreviewMonolithCasForced(), false);
  assert.equal(usePreviewPointerCas("orders"), true);
  assert.equal(persistenceHint().mode, "blob-pointer-cas");

  // Preview monolith 강제: 격리 루트 + pointer off + hint blob-cas
  process.env.DALBIT_PREVIEW_MONOLITH_CAS = "1";
  assert.equal(isPreviewMonolithCasForced(), true);
  r = resolveBlobStoreRoot();
  assert.equal(r.root, BLOB_ROOT_PREVIEW_MONOLITH);
  assert.equal(usePreviewPointerCas("orders"), false);
  assert.equal(persistenceHint().mode, "blob-cas");
  assert.equal(persistenceHint().root, BLOB_ROOT_PREVIEW_MONOLITH);
  delete process.env.DALBIT_PREVIEW_MONOLITH_CAS;

  // Production 에서는 monolith 플래그가 있어도 무시
  process.env.VERCEL_ENV = "production";
  process.env.DALBIT_PREVIEW_MONOLITH_CAS = "1";
  assert.equal(isPreviewMonolithCasForced(), false);
  r = resolveBlobStoreRoot();
  assert.equal(r.root, BLOB_ROOT_PRODUCTION);
  delete process.env.DALBIT_PREVIEW_MONOLITH_CAS;
  process.env.VERCEL_ENV = "preview";
  process.env.PREVIEW_BLOB_STORE_ID = "store_preview_test";
  c = resolveBlobCredentials();
  assert.equal(c.ok, true);
  assert.equal(c.source, "PREVIEW_BLOB");
  assert.equal(c.authMode, "oidc");
  assert.equal(c.storeId, "store_preview_test");
  assert.equal(c.token, null);
  assert.equal(blobPersistenceActive(), true);
  const previewAuth = resolveBlobSdkAuth(c);
  assert.equal(previewAuth.storeId, "store_preview_test");
  assert.equal(Object.prototype.hasOwnProperty.call(previewAuth, "token"), false);

  // Preview: 레거시 RW 토큰이 있으면 rw_token 모드 (명시 token)
  process.env.PREVIEW_BLOB_READ_WRITE_TOKEN = "preview-token-not-real";
  c = resolveBlobCredentials();
  assert.equal(c.authMode, "rw_token");
  assert.equal(c.token, "preview-token-not-real");
  assert.notEqual(c.token, process.env.BLOB_READ_WRITE_TOKEN);
  const previewRwAuth = resolveBlobSdkAuth(c);
  assert.equal(previewRwAuth.token, "preview-token-not-real");

  // Preview: STORE_ID 없으면 차단 — BLOB_* 로 대체 금지
  delete process.env.PREVIEW_BLOB_READ_WRITE_TOKEN;
  delete process.env.PREVIEW_BLOB_STORE_ID;
  c = resolveBlobCredentials();
  assert.equal(c.ok, false);
  assert.equal(c.reason, "preview_blob_creds_missing");
  assert.equal(blobPersistenceActive(), false);
  let blocked = false;
  try {
    assertDurableWritesAllowed();
  } catch (cause) {
    blocked = cause.code === "STORAGE_BLOB_CREDS_INVALID";
  }
  assert.equal(blocked, true, "Preview는 운영 BLOB_* 폴백 없이 차단");

  // Preview: Store ID가 운영과 동일하면 차단
  process.env.PREVIEW_BLOB_STORE_ID = "store_prod_test"; // same as BLOB_STORE_ID
  c = resolveBlobCredentials();
  assert.equal(c.ok, false);
  assert.equal(c.reason, "preview_store_id_collides_with_production");

  // Development
  clearStorageEnv();
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "development";
  process.env.BLOB_READ_WRITE_TOKEN = "dev-token-not-real";
  process.env.BLOB_STORE_ID = "store_dev_test";
  r = resolveBlobStoreRoot();
  assert.equal(r.root, BLOB_ROOT_DEVELOPMENT);
  c = resolveBlobCredentials();
  assert.equal(c.source, "BLOB");

  // Vercel + 미판별 → 차단
  delete process.env.VERCEL_ENV;
  c = resolveBlobCredentials();
  assert.equal(c.ok, false);

  // 로컬 파일 모드
  clearStorageEnv();
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, true);
  assert.equal(r.root, null);
  assert.equal(blobPersistenceActive(), false);
  assertDurableWritesAllowed();
  assert.equal(persistenceHint().mode, "local-file");

  // 로컬 오버라이드: 운영 루트 금지
  process.env.DALBIT_BLOB_ROOT = "dalbit-store";
  r = resolveBlobStoreRoot();
  assert.equal(r.ok, false);

  // 로컬 오버라이드: PREVIEW_BLOB_* 필요, BLOB_* 폴백 금지
  process.env.DALBIT_BLOB_ROOT = "dalbit-verify-local";
  process.env.BLOB_READ_WRITE_TOKEN = "prod-token-not-real";
  process.env.BLOB_STORE_ID = "store_prod_test";
  c = resolveBlobCredentials();
  assert.equal(c.ok, false);
  assert.equal(c.reason, "local_preview_blob_creds_missing");
  process.env.PREVIEW_BLOB_READ_WRITE_TOKEN = "preview-token-not-real";
  process.env.PREVIEW_BLOB_STORE_ID = "store_preview_test";
  c = resolveBlobCredentials();
  assert.equal(c.ok, true);
  assert.equal(c.source, "PREVIEW_BLOB");

  console.log(
    JSON.stringify(
      {
        ok: true,
        productionRoot: BLOB_ROOT_PRODUCTION,
        previewRoot: BLOB_ROOT_PREVIEW,
        developmentRoot: BLOB_ROOT_DEVELOPMENT,
        previewUsesOnlyPreviewBlobPrefix: true,
        previewOidcWithoutRwToken: true,
        noFallbackToProductionBlobOnPreview: true,
        collideStoreIdsBlocked: true,
      },
      null,
      2,
    ),
  );
} finally {
  restoreEnv();
}
