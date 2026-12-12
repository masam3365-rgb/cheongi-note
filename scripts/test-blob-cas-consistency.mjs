/**
 * Blob CAS 회귀: consistent read 검증·commitToken·ifMatch 전략·item delta.
 * 실제 Blob·운영 데이터·비밀값에 접근하지 않음.
 */
import assert from "node:assert/strict";
import {
  evaluateCasVerify,
  decidePostPutVerifyOutcome,
  selectChangedItemRows,
  logCasEvent,
  resolveDocPutMode,
  assertPairedSnapshot,
  describeEtag,
} from "../server/jsonBlobStore.mjs";

// --- evaluateCasVerify: revision만 같다고 성공하지 않음 ---
{
  const sameRevWrongCommit = evaluateCasVerify({
    expectedRevision: 5,
    expectedCommit: "commit-a",
    got: { revision: 5, casCommit: "commit-b", orders: [{ id: "x" }] },
  });
  assert.equal(sameRevWrongCommit.ok, false);
  assert.equal(sameRevWrongCommit.reason, "commit_token_mismatch");
}

{
  const ok = evaluateCasVerify({
    expectedRevision: 5,
    expectedCommit: "commit-a",
    got: { revision: 5, casCommit: "commit-a" },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.reason, "revision_and_commit_match");
}

{
  const newer = evaluateCasVerify({
    expectedRevision: 5,
    expectedCommit: "commit-a",
    got: { revision: 6, casCommit: "other" },
  });
  assert.equal(newer.ok, false);
  assert.equal(newer.reason, "newer_revision_won");
}

{
  const stale = evaluateCasVerify({
    expectedRevision: 5,
    expectedCommit: "commit-a",
    got: { revision: 4, casCommit: "commit-a" },
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.reason, "stale_or_incomplete_read");
}

{
  const missing = evaluateCasVerify({
    expectedRevision: 1,
    expectedCommit: "c1",
    got: null,
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, "missing_document");
}

// --- 동시 주문: 동일 nextRevision 시나리오에서 commit 불일치면 유실 감지 ---
{
  const writerA = evaluateCasVerify({
    expectedRevision: 10,
    expectedCommit: "a-token",
    got: { revision: 10, casCommit: "b-token" },
  });
  assert.equal(writerA.ok, false, "last-write without matching commit must not pass verify");
}

// --- item delta 유지 ---
{
  const prev = [
    { id: "1", amount: 8000 },
    { id: "2", amount: 19000 },
  ];
  const next = [{ id: "3", amount: 29000 }, ...prev];
  assert.equal(selectChangedItemRows(next, prev).length, 1);
  assert.equal(selectChangedItemRows(prev, prev).length, 0);
}

// --- doc put 모드: 최초 생성 create_only, 기존은 ifMatch, etag 누락+rev>0 거부 ---
assert.equal(resolveDocPutMode({ etag: "abc", expectedRevision: 3 }).mode, "if_match");
assert.equal(resolveDocPutMode({ etag: null, expectedRevision: 0 }).mode, "create_only");
assert.equal(resolveDocPutMode({ etag: null, expectedRevision: 0 }).createOnly, true);
assert.equal(resolveDocPutMode({ etag: null, expectedRevision: 2 }).reject, true);

// --- revision/etag 동일 스냅샷 (다른 시점 head 조합 금지) ---
assert.equal(assertPairedSnapshot({ revision: 0, etag: null, source: "empty" }).ok, true);
assert.equal(assertPairedSnapshot({ revision: 3, etag: "e1", source: "blob" }).ok, true);
assert.equal(assertPairedSnapshot({ revision: 3, etag: null, source: "blob" }).ok, false);
assert.equal(assertPairedSnapshot({ revision: 3, etag: null, source: "blob" }).reason, "blob_revision_without_etag");

// --- 로그 헬퍼: 비밀값 키를 인자로 넣어도 출력 객체는 허용 필드만 ---
{
  let printed = "";
  const orig = console.info;
  console.info = (msg) => {
    printed = String(msg);
  };
  try {
    logCasEvent({
      name: "orders",
      stage: "verify",
      attempt: 2,
      expectedRevision: 3,
      gotRevision: 2,
      reason: "stale_or_incomplete_read",
      hasIfMatch: true,
      password: "SECRET",
      token: "vercel_SECRET",
      identity: "pii",
    });
  } finally {
    console.info = orig;
  }
  assert.equal(printed.includes("SECRET"), false);
  assert.equal(printed.includes("pii"), false);
  assert.equal(printed.includes("stale_or_incomplete_read"), true);
  assert.equal(printed.includes('"attempt":2'), true);
}

{
  assert.equal(describeEtag('"x"').quoted, true);
  assert.equal(describeEtag('W/"x"').weak, true);
  assert.equal(describeEtag("").present, false);
}

// --- put 성공 후 verify: RYW 지연은 mutate 재시도가 아니라 accept ---
{
  const ok = decidePostPutVerifyOutcome({
    verified: { ok: true, reason: "revision_and_commit_match" },
    verifyAttempt: 1,
    verifyMaxAttempts: 6,
  });
  assert.equal(ok.action, "success");
}
{
  const retry = decidePostPutVerifyOutcome({
    verified: { ok: false, reason: "stale_or_incomplete_read", gotRevision: 0 },
    verifyAttempt: 2,
    verifyMaxAttempts: 6,
  });
  assert.equal(retry.action, "retry_verify");
}
{
  const accept = decidePostPutVerifyOutcome({
    verified: { ok: false, reason: "missing_document", gotRevision: null },
    verifyAttempt: 6,
    verifyMaxAttempts: 6,
    putEvidence: true,
  });
  assert.equal(accept.action, "accept_put");
  assert.match(String(accept.warning), /cas_verify_deferred/);
}
{
  const noEvidence = decidePostPutVerifyOutcome({
    verified: { ok: false, reason: "missing_document", gotRevision: null },
    verifyAttempt: 6,
    verifyMaxAttempts: 6,
    putEvidence: false,
  });
  assert.equal(noEvidence.action, "conflict_retry_mutate");
}
{
  const conflict = decidePostPutVerifyOutcome({
    verified: { ok: false, reason: "newer_revision_won", gotRevision: 9 },
    verifyAttempt: 6,
    verifyMaxAttempts: 6,
    putEvidence: true,
  });
  assert.equal(conflict.action, "conflict_retry_mutate");
}

console.log(
  JSON.stringify(
    {
      ok: true,
      sdkAssumptions: {
        useCacheFalse: "supported @vercel/blob>=2.6.1 (project 2.9.0)",
        putIfMatch: "supported via CommonCreateBlobOptions.ifMatch",
        blobPreconditionFailed: "BlobPreconditionFailedError on mismatch",
      },
      cases: {
        commitMismatchDetected: true,
        staleReadDetected: true,
        newerRevisionDetected: true,
        itemDeltaPreserved: true,
        casLogRedactsSecrets: true,
      },
      concurrencyNote:
        "existing docs use ifMatch; first doc uses allowOverwrite:false create_only; revision/etag from same useCache:false get; doc commits before item puts",
      previewDiagNote:
        "2026-12-12: _cas-diag get≡head OK; live orders.json get≠head sticky → scheme1 get≡head guard required",
    },
    null,
    2,
  ),
);
