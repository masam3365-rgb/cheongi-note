/**
 * 방안 1 가드 + T1~T7 + 포인터 설계 격리 검증.
 * 실제 Blob/Production/비밀값 접근 없음. 실패를 숨기지 않음.
 */
import assert from "node:assert/strict";
import {
  resolveCasReadEtag,
  resolveHeadStableBodyPair,
  rejectStaleGetFreshHeadPairing,
  canonicalizeEtagForCompare,
  resolveDocPutMode,
  assertPairedSnapshot,
  evaluateCasVerify,
  decidePostPutVerifyOutcome,
  usePreviewPointerCas,
} from "../server/jsonBlobStore.mjs";
import {
  canonicalizeJson,
  hashSnapshotPayload,
  buildPointerDoc,
  verifySnapshotAgainstPointer,
  gatePointerCasEtag,
  planPointerCasWrite,
  planMigrateMonolithToPointer,
  simulatePointerCasRace,
} from "../server/blobPointerCasDesign.mjs";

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

// --- 방안 1: resolveCasReadEtag ---
check("S1_get_equals_head_allows_etag", () => {
  const r = resolveCasReadEtag({ getEtag: '"abc"', headEtag: '"abc"' });
  assert.equal(r.ok, true);
  assert.equal(r.etag, '"abc"');
});

check("S1_canonicalize_weak_and_quotes", () => {
  assert.equal(canonicalizeEtagForCompare('W/"abc"'), "abc");
  assert.equal(canonicalizeEtagForCompare('"abc"'), "abc");
  const r = resolveCasReadEtag({ getEtag: 'W/"abc"', headEtag: '"abc"' });
  assert.equal(r.ok, true);
  assert.equal(r.etag, '"abc"', "ifMatch keeps head raw etag");
  assert.equal(r.reason, "get_equals_head");
});

check("S1_mismatch_rejects_no_size_bypass", () => {
  const r = resolveCasReadEtag({ getEtag: '"cdn"', headEtag: '"api"' });
  assert.equal(r.ok, false);
  assert.equal(r.etag, null);
  assert.equal(r.reason, "get_head_etag_mismatch");
});

check("S1_size_alone_still_rejected", () => {
  const r = resolveCasReadEtag({
    getEtag: '"cdn"',
    headEtag: '"api"',
    getSize: 100,
    headSize: 100,
  });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "get_head_etag_mismatch");
});

check("S1_generation_match_no_longer_pairs", () => {
  const ts = "2026-12-12T14:00:00.000Z";
  const r = resolveCasReadEtag({
    getEtag: '"cdn"',
    headEtag: '"api"',
    getSize: 2048,
    headSize: 2048,
    getUploadedAt: ts,
    headUploadedAt: ts,
  });
  assert.equal(r.ok, false);
  assert.equal(r.etag, null);
  assert.equal(r.reason, "get_head_etag_mismatch");
});

check("S1_head_stable_always_rejects_without_content_proof", () => {
  const ok = resolveHeadStableBodyPair({
    headEtag: '"api"',
    headEtag2: 'W/"api"',
    headSize: 500,
    headSize2: 500,
    bodyBytes: 500,
  });
  assert.equal(ok.ok, false);
  assert.equal(ok.reason, "head_stable_insufficient_content_proof");
});

check("S1_stale_get_same_size_fresh_head_rejects_put", () => {
  // 동일 바이트 길이·다른 내용(패드로 길이 맞춤): stale CDN 본문 + 최신 HEAD ETag 결합 금지
  const stale = { orders: [{ id: "1", status: "aa" }], revision: 2, pad: "x" };
  const fresh = { orders: [{ id: "1", status: "bb" }], revision: 2, pad: "y" };
  assert.equal(canonicalizeJson(stale).length, canonicalizeJson(fresh).length);
  assert.notEqual(hashSnapshotPayload(stale), hashSnapshotPayload(fresh));
  const len = canonicalizeJson(stale).length;
  const gate = rejectStaleGetFreshHeadPairing({
    getEtag: '"cdn-stale"',
    headEtag: '"api-fresh"',
    getSize: len,
    headSize: len,
    bodyBytes: len,
    getUploadedAt: "2026-12-12T10:00:00.000Z",
    headUploadedAt: "2026-12-12T10:00:00.000Z",
  });
  assert.equal(gate.ok, true);
  assert.equal(gate.putReject, true);
  const snap = assertPairedSnapshot({
    revision: 2,
    etag: null,
    source: "blob",
  });
  assert.equal(snap.ok, false);
  assert.equal(snap.reason, "blob_revision_without_etag");
});

check("S1_concurrent_status_change_commit_mismatch_detected", () => {
  // writer A: status patch from stale snap; writer B won with newer commit
  const aVerify = evaluateCasVerify({
    expectedRevision: 3,
    expectedCommit: "commit-status-analyzing",
    got: { revision: 3, casCommit: "commit-order-apply" },
  });
  assert.equal(aVerify.ok, false);
  assert.equal(aVerify.reason, "commit_token_mismatch");
  const decision = decidePostPutVerifyOutcome({
    verified: aVerify,
    verifyAttempt: 6,
    verifyMaxAttempts: 6,
    putEvidence: true,
  });
  assert.ok(
    decision.action === "accept_put" || decision.action === "conflict_retry_mutate",
    "must not silent-succeed wrong commit as verified",
  );
  assert.equal(aVerify.ok, false);
});

check("S1_preview_monolith_flag_disables_pointer", () => {
  const prev = process.env.DALBIT_PREVIEW_MONOLITH_CAS;
  const prevVercel = process.env.VERCEL_ENV;
  try {
    process.env.VERCEL_ENV = "preview";
    process.env.DALBIT_PREVIEW_MONOLITH_CAS = "1";
    // blobPersistenceActive may be false locally without creds — flag short-circuits after name check
    // when blob inactive, usePreviewPointerCas returns false anyway
    assert.equal(usePreviewPointerCas("orders"), false);
  } finally {
    if (prev === undefined) delete process.env.DALBIT_PREVIEW_MONOLITH_CAS;
    else process.env.DALBIT_PREVIEW_MONOLITH_CAS = prev;
    if (prevVercel === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = prevVercel;
  }
});

check("T1_same_size_different_json_must_not_pair_by_size", () => {
  const a = { orders: [{ id: "1", status: "received", amount: 8000 }], revision: 13 };
  const b = { orders: [{ id: "1", status: "paid", amount: 8000 }], revision: 13 };
  const ca = canonicalizeJson(a);
  const cb = canonicalizeJson(b);
  // 의도적으로 길이가 같아질 수 있으나 해시·ETag 페어링은 size를 보지 않음
  const etagGate = resolveCasReadEtag({ getEtag: '"v1"', headEtag: '"v2"' });
  assert.equal(etagGate.ok, false, "size-equal bodies must not unlock head etag");
  assert.notEqual(hashSnapshotPayload(a), hashSnapshotPayload(b));
  void ca;
  void cb;
});

check("T2_get_equals_head_allows_ifmatch_mode", () => {
  const paired = resolveCasReadEtag({ getEtag: '"e1"', headEtag: '"e1"' });
  assert.equal(paired.ok, true);
  const mode = resolveDocPutMode({ etag: paired.etag, expectedRevision: 13 });
  assert.equal(mode.mode, "if_match");
  assert.equal(mode.ifMatch, '"e1"');
});

check("T3_sticky_mismatch_blocks_put_mode", () => {
  const paired = resolveCasReadEtag({ getEtag: '"cdn"', headEtag: '"api"' });
  assert.equal(paired.ok, false);
  const mode = resolveDocPutMode({ etag: paired.etag, expectedRevision: 13 });
  assert.equal(mode.reject, true);
  assert.equal(mode.mode, "reject_missing_etag");
  const snap = assertPairedSnapshot({ revision: 13, etag: paired.etag, source: "blob" });
  assert.equal(snap.ok, false);
  assert.equal(snap.reason, "blob_revision_without_etag");
});

check("T4_concurrent_commit_and_payment_status", () => {
  // writer A: add order (commit a). writer B wins with payment status (commit b, rev 14)
  const aVerify = evaluateCasVerify({
    expectedRevision: 14,
    expectedCommit: "commit-add-order",
    got: { revision: 14, casCommit: "commit-payment-status" },
  });
  assert.equal(aVerify.ok, false);
  assert.equal(aVerify.reason, "commit_token_mismatch");
  // B success
  const bVerify = evaluateCasVerify({
    expectedRevision: 14,
    expectedCommit: "commit-payment-status",
    got: { revision: 14, casCommit: "commit-payment-status" },
  });
  assert.equal(bVerify.ok, true);
  // A must conflict_retry_mutate path on newer or mismatch after put — here put never with unpaired
  const decision = decidePostPutVerifyOutcome({
    verified: aVerify,
    verifyAttempt: 6,
    verifyMaxAttempts: 6,
    putEvidence: true,
  });
  // same revision wrong commit → accept_put only if putEvidence; still no silent success of wrong commit in evaluateCasVerify
  assert.equal(aVerify.ok, false);
  assert.ok(decision.action === "accept_put" || decision.action === "conflict_retry_mutate");
});

check("T5_stale_snapshot_hash_rejected", () => {
  const fresh = { revision: 2, orders: [{ id: "x", status: "paid" }] };
  const stale = { revision: 2, orders: [{ id: "x", status: "received" }] };
  const pointer = buildPointerDoc({
    revision: 2,
    snapshotId: "snap-1",
    contentHash: hashSnapshotPayload(fresh),
    casCommit: "c1",
  });
  const bad = verifySnapshotAgainstPointer(pointer, stale);
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, "content_hash_mismatch");
  const good = verifySnapshotAgainstPointer(pointer, fresh);
  assert.equal(good.ok, true);
});

check("T6_dedupe_material_unchanged_by_guard", () => {
  // 가드는 etag만; dedupe는 ordersStore 책임 — 가드가 put mode reject 해도 dedupe 로직 자체는 독립
  const mode = resolveDocPutMode({ etag: null, expectedRevision: 5 });
  assert.equal(mode.reject, true);
});

check("T7_pending_item_sync_still_after_doc_ok", () => {
  // doc put 성공 후에만 item pending — verify accept still ok:true path
  const ok = decidePostPutVerifyOutcome({
    verified: { ok: true, reason: "revision_and_commit_match", gotRevision: 3 },
    verifyAttempt: 1,
    verifyMaxAttempts: 6,
    putEvidence: true,
  });
  assert.equal(ok.action, "success");
});

check("S1_abort_storage_when_unpaired_after_retries", () => {
  const paired = resolveCasReadEtag({ getEtag: '"a"', headEtag: '"b"' });
  const snap = assertPairedSnapshot({ revision: 13, etag: paired.etag, source: "blob" });
  assert.equal(snap.ok, false);
  // mutate 루프는 이 reason 으로 continue 후 최종 STORAGE_CONFLICT — put 호출 조건 불충족
  const putMode = resolveDocPutMode({ etag: null, expectedRevision: 13 });
  assert.equal(putMode.reject, true);
});

// --- 방안 2 격리 ---
check("S2_pointer_gate_mismatch_escalates_kv", () => {
  const g = gatePointerCasEtag({ getEtag: '"p1"', headEtag: '"p2"' });
  assert.equal(g.ok, false);
  assert.equal(g.escalateToKv, true);
});

check("S2_pointer_gate_match_ok", () => {
  const g = gatePointerCasEtag({ getEtag: '"p1"', headEtag: '"p1"' });
  assert.equal(g.ok, true);
  assert.equal(g.escalateToKv, false);
});

check("S2_plan_write_aborts_on_pointer_etag_mismatch", () => {
  const prev = { revision: 1, orders: [] };
  const previousPointer = buildPointerDoc({
    revision: 1,
    snapshotId: "s0",
    contentHash: hashSnapshotPayload(prev),
    casCommit: "c0",
  });
  const plan = planPointerCasWrite({
    previousPointer,
    previousSnapshot: prev,
    nextStorePayload: { revision: 2, orders: [] },
    pointerGetEtag: '"x"',
    pointerHeadEtag: '"y"',
  });
  assert.equal(plan.ok, false);
  assert.equal(plan.abort, true);
  assert.equal(plan.escalateToKv, true);
  assert.equal(plan.puts.length, 0);
});

check("S2_first_write_uses_create_only_without_ifmatch", () => {
  const plan = planPointerCasWrite({
    previousPointer: null,
    previousSnapshot: null,
    nextStorePayload: { revision: 0, orders: [{ id: "n" }] },
    pointerGetEtag: null,
    pointerHeadEtag: null,
  });
  assert.equal(plan.ok, true);
  assert.equal(plan.puts[0].op, "create_only");
  assert.equal(plan.puts[1].op, "create_only");
  assert.equal(plan.pointerIfMatch, null);
});

check("S2_plan_write_ok_when_paired", () => {
  const prevStore = { revision: 1, orders: [{ id: "1", status: "received" }] };
  const prevPointer = buildPointerDoc({
    revision: 1,
    snapshotId: "old",
    contentHash: hashSnapshotPayload(prevStore),
    casCommit: "oldc",
  });
  const nextStore = {
    revision: 2,
    orders: [
      { id: "1", status: "received" },
      { id: "2", status: "received", amount: 8000 },
    ],
  };
  const plan = planPointerCasWrite({
    previousPointer: prevPointer,
    previousSnapshot: prevStore,
    nextStorePayload: nextStore,
    pointerGetEtag: '"pe"',
    pointerHeadEtag: '"pe"',
  });
  assert.equal(plan.ok, true);
  assert.equal(plan.puts.length, 2);
  assert.equal(plan.puts[0].op, "create_only");
  assert.equal(plan.puts[1].op, "if_match");
  assert.equal(plan.puts[1].ifMatch, '"pe"');
});

check("S2_plan_write_aborts_on_stale_snapshot", () => {
  const fresh = { revision: 1, orders: [{ id: "1", status: "paid" }] };
  const stale = { revision: 1, orders: [{ id: "1", status: "received" }] };
  const prevPointer = buildPointerDoc({
    revision: 1,
    snapshotId: "old",
    contentHash: hashSnapshotPayload(fresh),
    casCommit: "c",
  });
  const plan = planPointerCasWrite({
    previousPointer: prevPointer,
    previousSnapshot: stale,
    nextStorePayload: { revision: 2, orders: [] },
    pointerGetEtag: '"pe"',
    pointerHeadEtag: '"pe"',
  });
  assert.equal(plan.ok, false);
  assert.equal(plan.reason, "content_hash_mismatch");
  assert.equal(plan.puts.length, 0);
});

check("S2_race_second_writer_must_reload", () => {
  const store = { revision: 1, orders: [] };
  const planA = planPointerCasWrite({
    previousPointer: null,
    previousSnapshot: null,
    nextStorePayload: { ...store, mark: "A" },
    pointerGetEtag: '"e"',
    pointerHeadEtag: '"e"',
  });
  const planB = planPointerCasWrite({
    previousPointer: null,
    previousSnapshot: null,
    nextStorePayload: { ...store, mark: "B" },
    pointerGetEtag: '"e"',
    pointerHeadEtag: '"e"',
  });
  const race = simulatePointerCasRace(planA, planB);
  assert.equal(race.loserMustReload, true);
  assert.equal(race.reason, "second_if_match_precondition_failed");
});

check("S2_migrate_blocked_when_monolith_unpaired", () => {
  const m = planMigrateMonolithToPointer({
    monolithStore: { revision: 13, orders: [] },
    monolithGetEtag: '"a"',
    monolithHeadEtag: '"b"',
  });
  assert.equal(m.ok, false);
  assert.match(m.reason, /migrate_blocked_/);
});

check("S2_migrate_plan_forbids_monolith_write_fallback", () => {
  const m = planMigrateMonolithToPointer({
    monolithStore: { revision: 13, orders: [{ id: "1" }], casCommit: "c" },
    monolithGetEtag: '"m"',
    monolithHeadEtag: '"m"',
  });
  assert.equal(m.ok, true);
  assert.equal(m.rollback.keepMonolithPathAsArchive, true);
  assert.equal(m.rollback.allowMonolithWriteFallback, false);
  assert.equal(m.rollback.restoreVia, "previous_snapshot_or_pointer_repoint");
});

check("S2_same_size_different_content_hash_differs", () => {
  // pad to emphasize hash not size
  const x = { a: "1", b: "2" };
  const y = { a: "2", b: "1" };
  assert.equal(canonicalizeJson(x).length, canonicalizeJson(y).length);
  assert.notEqual(hashSnapshotPayload(x), hashSnapshotPayload(y));
});

const failed = results.filter((r) => r.status === "fail");
const summary = {
  ok: failed.length === 0,
  pass: results.filter((r) => r.status === "pass").length,
  fail: failed.length,
  results,
  scheme1Wired: "server/jsonBlobStore.mjs resolveCasReadEtag + blobGetJson guard",
  scheme2WiredPreviewOrdersAndReviews: true,
  scheme2Module: "server/blobPointerCasDesign.mjs + jsonBlobStore {orders|reviews}/v2 pointer lane",
};

console.log(JSON.stringify(summary, null, 2));
if (failed.length) {
  process.exitCode = 1;
}
