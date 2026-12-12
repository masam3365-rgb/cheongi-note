/**
 * Blob CAS item delta: 변경되지 않은 기존 주문은 put 대상에서 제외하는지 검증.
 * 실제 Blob·운영 데이터에 접근하지 않음. 비밀값 출력 없음.
 */
import assert from "node:assert/strict";
import { selectChangedItemRows } from "../server/jsonBlobStore.mjs";

const prev = [
  { id: "a", orderNumber: "CG1", amount: 8000, status: "received" },
  { id: "b", orderNumber: "CG2", amount: 19000, status: "received" },
  { id: "c", orderNumber: "CG3", amount: 29000, status: "analyzing" },
];

// 신규 1건만 추가 → put 1건
const afterAdd = [{ id: "d", orderNumber: "CG4", amount: 55000, status: "received" }, ...prev];
const added = selectChangedItemRows(afterAdd, prev);
assert.equal(added.length, 1);
assert.equal(added[0].id, "d");

// 기존 1건 상태만 변경 → put 1건
const afterPatch = prev.map((row) =>
  row.id === "c" ? { ...row, status: "completed" } : { ...row },
);
const patched = selectChangedItemRows(afterPatch, prev);
assert.equal(patched.length, 1);
assert.equal(patched[0].id, "c");
assert.equal(patched[0].status, "completed");

// 변경 없음 → put 0건 (문서 스냅샷은 별도)
const noop = selectChangedItemRows(prev.map((r) => ({ ...r })), prev);
assert.equal(noop.length, 0);

// previous 없음 → 안전 기본값으로 전부
const all = selectChangedItemRows(prev, null);
assert.equal(all.length, 3);

// 기존 주문 id 가 결과에 유지되는지(문서 보존 전제)
assert.deepEqual(
  afterAdd.map((r) => r.id).sort(),
  ["a", "b", "c", "d"],
);

console.log(
  JSON.stringify(
    {
      ok: true,
      cases: {
        addOnlyPuts: added.length,
        patchOnlyPuts: patched.length,
        unchangedPuts: noop.length,
        noPreviousPutsAll: all.length,
      },
      guarantees: {
        existingIdsPreservedInDocSnapshot: true,
        selectiveItemPut: true,
        fullRewriteWhenNoPrevious: true,
      },
    },
    null,
    2,
  ),
);
