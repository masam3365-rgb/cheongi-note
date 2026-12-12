/**
 * Production 동일 조건 재현(로컬 결정 로직):
 * - pointer 비활성 (Preview pointer lane off)
 * - Blob 객체 missing
 * - bundled data/orders.json · reviews.json 이 revision>0 시드로 존재
 *
 * 실제 Blob/운영 쓰기 없음. 핫픽스 resolveBlobModeMonolithLoad 만 검증.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  resolveBlobModeMonolithLoad,
  resolveDocPutMode,
  assertPairedSnapshot,
  usePreviewPointerCas,
} from "../server/jsonBlobStore.mjs";

delete process.env.VERCEL;
delete process.env.VERCEL_ENV;

assert.equal(usePreviewPointerCas("orders"), false, "pointer must stay off outside Preview");
assert.equal(usePreviewPointerCas("reviews"), false);

const ordersSeed = JSON.parse(
  readFileSync(path.join(process.cwd(), "data", "orders.json"), "utf8"),
);
const reviewsSeed = JSON.parse(
  readFileSync(path.join(process.cwd(), "data", "reviews.json"), "utf8"),
);

assert.ok(Number(ordersSeed.revision) > 0, "fixture: bundled orders seed still rev>0");
assert.ok(Number(reviewsSeed.revision) > 0, "fixture: bundled reviews seed still rev>0");

// 구버전 버그: seed revision 을 그대로 쓰면 put reject
const legacyBugPut = resolveDocPutMode({
  etag: null,
  expectedRevision: Number(ordersSeed.revision),
});
assert.equal(legacyBugPut.reject, true, "legacy seed revision must reject without etag");

for (const [name, seed, emptyFactory, key] of [
  [
    "orders",
    ordersSeed,
    () => ({ version: 1, revision: 0, updatedAt: null, orders: [] }),
    "orders",
  ],
  [
    "reviews",
    reviewsSeed,
    () => ({ version: 1, revision: 0, updatedAt: null, reviews: [] }),
    "reviews",
  ],
]) {
  const decision = resolveBlobModeMonolithLoad({
    blobStatus: "missing",
    blobReason: "null_result",
    emptyFactory,
    normalize: (raw) => raw,
  });
  assert.equal(decision.action, "use", name);
  assert.equal(decision.source, "empty", name);
  assert.equal(Number(decision.data.revision), 0, name);
  assert.notEqual(Number(decision.data.revision), Number(seed.revision), name);
  assert.deepEqual(decision.data[key], [], name);
  const pair = assertPairedSnapshot({
    revision: decision.data.revision,
    etag: decision.etag,
    source: decision.source,
  });
  assert.equal(pair.ok, true, name);
  const put = resolveDocPutMode({ etag: null, expectedRevision: 0 });
  assert.equal(put.createOnly, true, name);
  assert.equal(put.reject, false, name);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      pass: 1,
      fail: 0,
      scenario: "pointer_off_empty_blob_with_bundled_seed",
      ordersSeedRevision: Number(ordersSeed.revision),
      reviewsSeedRevision: Number(reviewsSeed.revision),
      hotfixAllowsCreateOnly: true,
    },
    null,
    2,
  ),
);
