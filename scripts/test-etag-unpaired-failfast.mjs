/**
 * sticky blob_revision_without_etag 가 15s 루프 대신 조기 409 코드를 내는지 결정 로직 검증.
 * 실제 Blob/네트워크 없음.
 */
import assert from "node:assert/strict";
import {
  assertPairedSnapshot,
  resolveCasReadEtag,
  resolveHeadStableBodyPair,
} from "../server/jsonBlobStore.mjs";

const unpaired = assertPairedSnapshot({
  revision: 2,
  etag: null,
  source: "blob",
});
assert.equal(unpaired.ok, false);
assert.equal(unpaired.reason, "blob_revision_without_etag");

const mismatch = resolveCasReadEtag({ getEtag: '"a"', headEtag: '"b"' });
assert.equal(mismatch.ok, false);

const stableDenied = resolveHeadStableBodyPair({
  headEtag: '"b"',
  headEtag2: '"b"',
  headSize: 1200,
  headSize2: 1200,
  bodyBytes: 1200,
});
assert.equal(stableDenied.ok, false);
assert.equal(stableDenied.reason, "head_stable_insufficient_content_proof");

const onlyEqualsPairs = resolveCasReadEtag({ getEtag: '"b"', headEtag: '"b"' });
assert.equal(onlyEqualsPairs.ok, true);

const pairOk = assertPairedSnapshot({
  revision: 2,
  etag: onlyEqualsPairs.etag,
  source: "blob",
});
assert.equal(pairOk.ok, true);

console.log(
  JSON.stringify(
    {
      ok: true,
      unpairedReason: unpaired.reason,
      expectedHttpOnStickyExhaust: 409,
      expectedCode: "STORAGE_ETAG_UNPAIRED",
      headStableDenied: stableDenied.reason,
      safePairReason: onlyEqualsPairs.reason,
      note: "only get≡head (canonical) pairs; mutate breaks after unpairedStreak>=2 (avoids 504)",
    },
    null,
    2,
  ),
);
