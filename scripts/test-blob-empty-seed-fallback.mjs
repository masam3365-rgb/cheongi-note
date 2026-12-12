/**
 * Production 증상 회귀: Blob 비어 있을 때 bundled data/*.json(revision>0) 폴백 → STORAGE_CONFLICT.
 * 실제 Blob/비밀값/운영 데이터 접근 없음.
 */
import assert from "node:assert/strict";
import {
  classifyBlobGetOutcome,
  resolveBlobModeMonolithLoad,
  resolveDocPutMode,
  assertPairedSnapshot,
  usePreviewPointerCas,
} from "../server/jsonBlobStore.mjs";

const results = [];
function check(id, fn) {
  try {
    fn();
    results.push({ id, status: "pass" });
  } catch (cause) {
    results.push({
      id,
      status: "fail",
      error: cause instanceof Error ? cause.message : String(cause),
    });
  }
}

function emptyOrders() {
  return { version: 1, revision: 0, updatedAt: null, orders: [] };
}
function emptyReviews() {
  return { version: 1, revision: 0, updatedAt: null, reviews: [] };
}

// --- classifyBlobGetOutcome ---
check("classify_404_is_missing", () => {
  const r = classifyBlobGetOutcome({ statusCode: 404 });
  assert.equal(r.status, "missing");
});

check("classify_null_result_is_missing", () => {
  const r = classifyBlobGetOutcome({ nullResult: true });
  assert.equal(r.status, "missing");
});

check("classify_401_is_error_not_empty", () => {
  const r = classifyBlobGetOutcome({ statusCode: 401 });
  assert.equal(r.status, "error");
  assert.equal(r.reason, "http_auth");
});

check("classify_network_throw_is_error", () => {
  const r = classifyBlobGetOutcome({
    thrownName: "TypeError",
    thrownMessage: "fetch failed",
  });
  assert.equal(r.status, "error");
});

check("classify_not_found_throw_is_missing", () => {
  const r = classifyBlobGetOutcome({
    thrownName: "BlobNotFoundError",
    thrownMessage: "The requested blob was not found",
  });
  assert.equal(r.status, "missing");
});

check("classify_empty_body_is_error_not_bootstrap", () => {
  const r = classifyBlobGetOutcome({
    statusCode: 200,
    hasStream: true,
    bodyText: "   ",
  });
  assert.equal(r.status, "error");
  assert.equal(r.reason, "empty_body");
});

check("classify_json_parse_is_error", () => {
  const r = classifyBlobGetOutcome({
    statusCode: 200,
    hasStream: true,
    bodyText: "{",
    parseOk: false,
  });
  assert.equal(r.status, "error");
  assert.equal(r.reason, "json_parse");
});

// --- resolveBlobModeMonolithLoad (orders + reviews) ---
check("prod_like_missing_blob_ignores_bundled_orders_seed", () => {
  // 실제 Production 장애 재현 입력: Blob missing + data/orders.json revision 3
  const bundledSeed = {
    version: 1,
    revision: 3,
    updatedAt: "2026-12-11T15:01:51.828Z",
    orders: [],
  };
  const decision = resolveBlobModeMonolithLoad({
    blobStatus: "missing",
    blobReason: "null_result",
    emptyFactory: emptyOrders,
    normalize: (raw) => raw,
    // localSeedPresent 는 의도적으로 무시됨 — 인자로 넘겨도 사용하지 않음
  });
  void bundledSeed;
  assert.equal(decision.action, "use");
  assert.equal(decision.source, "empty");
  assert.equal(decision.etag, null);
  assert.equal(Number(decision.data.revision), 0);
  assert.deepEqual(decision.data.orders, []);
  const put = resolveDocPutMode({ etag: decision.etag, expectedRevision: 0 });
  assert.equal(put.createOnly, true);
  assert.equal(put.reject, false);
});

check("prod_like_missing_blob_ignores_bundled_reviews_seed", () => {
  const decision = resolveBlobModeMonolithLoad({
    blobStatus: "missing",
    emptyFactory: emptyReviews,
  });
  assert.equal(decision.action, "use");
  assert.equal(decision.source, "empty");
  assert.equal(Number(decision.data.revision), 0);
  assert.deepEqual(decision.data.reviews, []);
  const put = resolveDocPutMode({ etag: null, expectedRevision: 0 });
  assert.equal(put.createOnly, true);
});

check("blob_read_error_does_not_bootstrap_empty", () => {
  const decision = resolveBlobModeMonolithLoad({
    blobStatus: "error",
    blobReason: "http_auth",
    emptyFactory: emptyOrders,
  });
  assert.equal(decision.action, "throw");
  assert.equal(decision.code, "STORAGE_BLOB_READ_FAILED");
  assert.equal(decision.status, 503);
});

check("blob_corrupt_normalize_does_not_bootstrap_empty", () => {
  const decision = resolveBlobModeMonolithLoad({
    blobStatus: "ok",
    blobData: { revision: 2, orders: [] },
    blobEtag: '"e1"',
    emptyFactory: emptyOrders,
    normalize: () => null,
  });
  assert.equal(decision.action, "throw");
  assert.equal(decision.code, "STORAGE_BLOB_CORRUPT");
});

check("blob_ok_preserves_etag_and_revision_for_cas", () => {
  const decision = resolveBlobModeMonolithLoad({
    blobStatus: "ok",
    blobData: {
      version: 1,
      revision: 5,
      orders: [{ id: "keep-me", status: "received" }],
    },
    blobEtag: '"etag-5"',
    emptyFactory: emptyOrders,
    normalize: (raw) => raw,
  });
  assert.equal(decision.action, "use");
  assert.equal(decision.source, "blob");
  assert.equal(decision.etag, '"etag-5"');
  assert.equal(decision.data.revision, 5);
  assert.equal(decision.data.orders.length, 1);
  const put = resolveDocPutMode({
    etag: decision.etag,
    expectedRevision: decision.data.revision,
  });
  assert.equal(put.mode, "if_match");
  assert.equal(put.ifMatch, '"etag-5"');
  assert.equal(put.reject, false);
});

check("empty_factory_nonzero_revision_refused", () => {
  const decision = resolveBlobModeMonolithLoad({
    blobStatus: "missing",
    emptyFactory: () => ({ version: 1, revision: 3, orders: [] }),
  });
  assert.equal(decision.action, "throw");
  assert.equal(decision.code, "STORAGE_EMPTY_FACTORY_INVALID");
});

// --- CAS 보호 유지 ---
check("assert_paired_rejects_local_seed_source", () => {
  const a = assertPairedSnapshot({ revision: 3, etag: null, source: "data" });
  assert.equal(a.ok, false);
  assert.equal(a.reason, "local_seed_not_cas_source");
  const b = assertPairedSnapshot({ revision: 0, etag: null, source: "tmp" });
  assert.equal(b.ok, false);
});

check("assert_paired_allows_true_empty_rev0", () => {
  const a = assertPairedSnapshot({ revision: 0, etag: null, source: "empty" });
  assert.equal(a.ok, true);
});

check("assert_paired_still_blocks_blob_rev_without_etag", () => {
  const a = assertPairedSnapshot({ revision: 3, etag: null, source: "blob" });
  assert.equal(a.ok, false);
  assert.equal(a.reason, "blob_revision_without_etag");
});

check("revision_gt0_without_etag_still_rejects_put", () => {
  const put = resolveDocPutMode({ etag: null, expectedRevision: 3 });
  assert.equal(put.reject, true);
  assert.equal(put.mode, "reject_missing_etag");
});

check("pointer_lane_still_off_outside_preview", () => {
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  assert.equal(usePreviewPointerCas("orders"), false);
  assert.equal(usePreviewPointerCas("reviews"), false);
});

check("concurrent_create_only_mode_for_first_write", () => {
  // 두 동시 최초 저장 모두 createOnly — Blob 쪽 already exists → conflict (덮어쓰기 방지)
  const a = resolveDocPutMode({ etag: null, expectedRevision: 0 });
  const b = resolveDocPutMode({ etag: null, expectedRevision: 0 });
  assert.equal(a.createOnly, true);
  assert.equal(b.createOnly, true);
  assert.equal(a.allowOverwrite ?? undefined, undefined);
});

const failed = results.filter((r) => r.status === "fail");
const summary = {
  ok: failed.length === 0,
  pass: results.filter((r) => r.status === "pass").length,
  fail: failed.length,
  results,
  covers: [
    "prod_like_pointer_off_empty_blob_seed_ignored",
    "orders_and_reviews_same_init",
    "auth_network_corrupt_not_empty",
    "cas_etag_createOnly_preserved",
  ],
};

console.log(JSON.stringify(summary, null, 2));
if (failed.length) process.exitCode = 1;
