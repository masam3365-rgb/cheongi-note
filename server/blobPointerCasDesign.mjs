/**
 * 방안 2 설계 모듈 (격리) — 실제 mutate/save 경로에 연결하지 않음.
 * 불변 스냅샷 + SHA-256 contentHash + 포인터 ifMatch CAS.
 *
 * 경로 예 (Preview root 하위):
 *   {root}/orders/pointer.json
 *   {root}/orders/snapshots/{snapshotId}.json
 *
 * 포인터도 get≡head 가 필요. sticky 불일치 시 이 모듈만으로는 저장 불가 → 방안 3(KV 포인터) 검토.
 */
import { createHash, randomUUID } from "node:crypto";

export const POINTER_SCHEMA_VERSION = 1;

/** 정규 JSON 직렬화 — blobPutJson 과 동일 (pretty + trailing newline) */
export function canonicalizeJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function sha256Hex(text) {
  return createHash("sha256").update(String(text), "utf8").digest("hex");
}

export function hashSnapshotPayload(payload) {
  return sha256Hex(canonicalizeJson(payload));
}

/**
 * @param {{
 *   revision: number,
 *   snapshotId: string,
 *   contentHash: string,
 *   casCommit: string,
 *   updatedAt?: string | null,
 * }} fields
 */
export function buildPointerDoc(fields) {
  return {
    schemaVersion: POINTER_SCHEMA_VERSION,
    revision: Number(fields.revision) || 0,
    snapshotId: String(fields.snapshotId || ""),
    contentHash: String(fields.contentHash || ""),
    casCommit: String(fields.casCommit || ""),
    updatedAt: fields.updatedAt || null,
  };
}

/**
 * 스냅샷 본문이 포인터가 가리키는 버전인지 증명 (size 사용 안 함).
 * @returns {{ ok: boolean, reason: string }}
 */
export function verifySnapshotAgainstPointer(pointer, snapshotPayload) {
  if (!pointer || typeof pointer !== "object") {
    return { ok: false, reason: "missing_pointer" };
  }
  if (!pointer.contentHash || !pointer.snapshotId) {
    return { ok: false, reason: "pointer_incomplete" };
  }
  if (snapshotPayload == null) {
    return { ok: false, reason: "missing_snapshot" };
  }
  const gotHash = hashSnapshotPayload(snapshotPayload);
  if (gotHash !== String(pointer.contentHash)) {
    return { ok: false, reason: "content_hash_mismatch" };
  }
  return { ok: true, reason: "hash_match" };
}

/**
 * 포인터 CAS 읽기 게이트 — 방안 1과 동일: get≡head 만 허용.
 * @param {{ getEtag?: string | null, headEtag?: string | null }} etags
 */
export function gatePointerCasEtag(etags) {
  const g = etags?.getEtag == null ? "" : String(etags.getEtag);
  const h = etags?.headEtag == null ? "" : String(etags.headEtag);
  if (!g || !h) return { ok: false, etag: null, reason: "pointer_missing_etag", escalateToKv: false };
  if (g !== h) {
    return {
      ok: false,
      etag: null,
      reason: "pointer_get_head_etag_mismatch",
      /** sticky 시 방안 3 검토 신호 */
      escalateToKv: true,
    };
  }
  return { ok: true, etag: h, reason: "pointer_get_equals_head", escalateToKv: false };
}

/**
 * 최초 포인터 생성 (pointer 없음) — 둘 다 createOnly. ifMatch 불필요.
 */
export function planPointerCasFirstWrite(nextStorePayload) {
  const snapshotId = randomUUID();
  const contentHash = hashSnapshotPayload(nextStorePayload);
  const nextRevision = Math.max(1, Number(nextStorePayload?.revision || 0) || 1);
  const casCommit = randomUUID();
  const pointer = buildPointerDoc({
    revision: nextRevision,
    snapshotId,
    contentHash,
    casCommit,
    updatedAt: new Date().toISOString(),
  });
  const body = {
    ...nextStorePayload,
    revision: nextRevision,
    casCommit,
    updatedAt: pointer.updatedAt,
  };
  const contentHashFinal = hashSnapshotPayload(body);
  pointer.contentHash = contentHashFinal;
  return {
    ok: true,
    abort: false,
    reason: "first_write_planned",
    escalateToKv: false,
    pointerIfMatch: null,
    puts: [
      { op: "create_only", pathKind: "snapshot", snapshotId, body },
      { op: "create_only", pathKind: "pointer", body: pointer },
    ],
    pointer,
    store: body,
  };
}

/**
 * 쓰기 계획 (실제 put 없음) — 스냅샷 createOnly + 포인터 ifMatch.
 * previousPointer 없으면 planPointerCasFirstWrite 사용.
 */
export function planPointerCasWrite({
  previousPointer,
  previousSnapshot,
  nextStorePayload,
  pointerGetEtag,
  pointerHeadEtag,
}) {
  if (!previousPointer) {
    return planPointerCasFirstWrite(nextStorePayload);
  }

  const gate = gatePointerCasEtag({ getEtag: pointerGetEtag, headEtag: pointerHeadEtag });
  if (!gate.ok) {
    return {
      ok: false,
      abort: true,
      reason: gate.reason,
      escalateToKv: gate.escalateToKv,
      puts: [],
    };
  }

  const verified = verifySnapshotAgainstPointer(previousPointer, previousSnapshot);
  if (!verified.ok) {
    return {
      ok: false,
      abort: true,
      reason: verified.reason,
      escalateToKv: false,
      puts: [],
    };
  }

  const snapshotId = randomUUID();
  const nextRevision = Number(previousPointer?.revision || 0) + 1;
  const casCommit = randomUUID();
  const updatedAt = new Date().toISOString();
  const body = {
    ...nextStorePayload,
    revision: nextRevision,
    casCommit,
    updatedAt,
  };
  const contentHash = hashSnapshotPayload(body);
  const pointer = buildPointerDoc({
    revision: nextRevision,
    snapshotId,
    contentHash,
    casCommit,
    updatedAt,
  });

  return {
    ok: true,
    abort: false,
    reason: "planned",
    escalateToKv: false,
    pointerIfMatch: gate.etag,
    puts: [
      {
        op: "create_only",
        pathKind: "snapshot",
        snapshotId,
        body,
      },
      {
        op: "if_match",
        pathKind: "pointer",
        ifMatch: gate.etag,
        body: pointer,
      },
    ],
    pointer,
    store: body,
  };
}

/**
 * Production/Preview 공통: pointer 없을 때 빈 스토어 bootstrap 허용 여부.
 * monolith 에 항목이 있는데 get≡head 실패면 빈 pointer 금지(데이터 누락 방지).
 */
export function decidePointerBootstrap({
  pointerExists,
  monolithItemCount,
  monolithPaired,
}) {
  if (pointerExists) {
    return { action: "use_pointer", reason: "pointer_present", allowEmptyBootstrap: false };
  }
  const count = Number(monolithItemCount) || 0;
  if (count > 0 && !monolithPaired) {
    return {
      action: "abort",
      reason: "refuse_empty_bootstrap_with_monolith_data",
      allowEmptyBootstrap: false,
      escalateToKv: true,
    };
  }
  if (count > 0 && monolithPaired) {
    return { action: "migrate", reason: "monolith_paired_with_data", allowEmptyBootstrap: false };
  }
  return { action: "empty_ok", reason: "no_monolith_items", allowEmptyBootstrap: true };
}

/**
 * 이전 전후 재고 지문 (PII·주문번호 원문 미포함).
 * @param {object} store
 * @param {"orders"|"reviews"} itemKey
 */
export function inventoryFingerprint(store, itemKey) {
  const rows = Array.isArray(store?.[itemKey]) ? store[itemKey] : [];
  const idFps = rows
    .map((r) => (r?.id ? sha256Hex(String(r.id)).slice(0, 12) : null))
    .filter(Boolean)
    .sort();
  const orderNumberFps = rows
    .map((r) => (r?.orderNumber ? sha256Hex(String(r.orderNumber)).slice(0, 12) : null))
    .filter(Boolean)
    .sort();
  return {
    itemKey,
    revision: Number(store?.revision || 0),
    contentHash: hashSnapshotPayload(store),
    count: rows.length,
    idFingerprints: idFps,
    orderNumberFingerprints: orderNumberFps,
  };
}

export function inventoriesMatch(a, b) {
  if (!a || !b) return { ok: false, reason: "missing_inventory" };
  if (a.itemKey !== b.itemKey) return { ok: false, reason: "item_key_mismatch" };
  if (a.count !== b.count) return { ok: false, reason: "count_mismatch" };
  if (a.contentHash !== b.contentHash) return { ok: false, reason: "content_hash_mismatch" };
  if (a.revision !== b.revision) return { ok: false, reason: "revision_mismatch" };
  if (JSON.stringify(a.idFingerprints) !== JSON.stringify(b.idFingerprints)) {
    return { ok: false, reason: "id_set_mismatch" };
  }
  if (
    JSON.stringify(a.orderNumberFingerprints) !== JSON.stringify(b.orderNumberFingerprints)
  ) {
    return { ok: false, reason: "order_number_set_mismatch" };
  }
  return { ok: true, reason: "match" };
}

/**
 * 기존 단일 orders.json → 포인터+스냅샷 이주 계획 (쓰기 없음).
 * Production: monolith 쓰기 폴백 금지. 롤백은 이전 스냅샷/아카이브 재지정만.
 */
export function planMigrateMonolithToPointer({ monolithStore, monolithGetEtag, monolithHeadEtag, itemKey = "orders" }) {
  const rows = Array.isArray(monolithStore?.[itemKey]) ? monolithStore[itemKey] : [];
  const boot = decidePointerBootstrap({
    pointerExists: false,
    monolithItemCount: rows.length,
    monolithPaired: Boolean(
      monolithGetEtag && monolithHeadEtag && String(monolithGetEtag) === String(monolithHeadEtag),
    ),
  });
  if (boot.action === "abort") {
    return {
      ok: false,
      reason: boot.reason,
      escalateToKv: Boolean(boot.escalateToKv),
    };
  }
  const gate = gatePointerCasEtag({ getEtag: monolithGetEtag, headEtag: monolithHeadEtag });
  if (!gate.ok) {
    return { ok: false, reason: `migrate_blocked_${gate.reason}`, escalateToKv: gate.escalateToKv };
  }
  const snapshotId = randomUUID();
  const contentHash = hashSnapshotPayload(monolithStore);
  const pointer = buildPointerDoc({
    revision: Number(monolithStore?.revision || 0) || 1,
    snapshotId,
    contentHash,
    casCommit: String(monolithStore?.casCommit || randomUUID()),
    updatedAt: monolithStore?.updatedAt || new Date().toISOString(),
  });
  const before = inventoryFingerprint(monolithStore, itemKey);
  return {
    ok: true,
    reason: "migrate_planned",
    escalateToKv: false,
    inventoryBefore: before,
    /** Production 롤백: monolith 쓰기 재개 금지. 스냅샷 아카이브·이전 pointer 재지정만 */
    rollback: {
      keepMonolithPathAsArchive: true,
      allowMonolithWriteFallback: false,
      restoreVia: "previous_snapshot_or_pointer_repoint",
    },
    puts: [
      { op: "create_only", pathKind: "snapshot", snapshotId, body: monolithStore },
      { op: "create_only", pathKind: "pointer", body: pointer },
    ],
    pointer,
  };
}

/**
 * 이전 직후 검증: 스냅샷 본문 재고 == 이전 재고.
 */
export function verifyMigrationInventories(inventoryBefore, snapshotStore, itemKey) {
  const after = inventoryFingerprint(snapshotStore, itemKey);
  const match = inventoriesMatch(inventoryBefore, after);
  return { ...match, inventoryAfter: after };
}

/**
 * 동시 쓰기 시뮬: 동일 ifMatch 로 두 plan 이 나오면 하나만 성공해야 함.
 */
export function simulatePointerCasRace(planA, planB) {
  if (!planA?.ok || !planB?.ok) {
    return { winner: null, loser: null, reason: "plan_not_ok" };
  }
  if (planA.pointerIfMatch !== planB.pointerIfMatch) {
    return { winner: null, loser: null, reason: "different_base_etag" };
  }
  // 동일 base etag → 한쪽만 ifMatch 성공
  return {
    winner: "A",
    loser: "B",
    reason: "second_if_match_precondition_failed",
    loserMustReload: true,
  };
}

/**
 * 데이터 이전 창: 모든 쓰기 차단 여부.
 * env DALBIT_STORAGE_WRITE_FREEZE=1|true|yes 일 때만 활성 (기본 off).
 */
export function isStorageWriteFreezeEnabled(env = process.env) {
  const raw = String(env?.DALBIT_STORAGE_WRITE_FREEZE || "")
    .trim()
    .toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

/**
 * 이전 창 쓰기 차단 게이트. freeze 중이면 주문·상태·후기 mutate 거부.
 */
export function gateStorageWriteFreeze(env = process.env) {
  if (!isStorageWriteFreezeEnabled(env)) {
    return { ok: true, reason: "writes_allowed" };
  }
  return {
    ok: false,
    reason: "storage_write_freeze",
    code: "STORAGE_WRITE_FREEZE",
    message:
      "저장소 이전/유지보수 중입니다. 신규 주문·상태 변경·후기 쓰기가 일시 차단되었습니다.",
  };
}

/**
 * 전환 후 롤백 계획.
 * - 현재 pointer/snapshot 에 전환 이후 신규 데이터가 있으면 옛 snapshot 단순 repoint 금지.
 * - 허용: 현재 본문을 새 복구 snapshot 으로 createOnly 한 뒤 pointer ifMatch 갱신(최신 보존).
 * - monolith 쓰기 폴백 금지.
 */
export function planSafePointerRollback({
  currentPointer,
  currentSnapshot,
  archiveSnapshot,
  itemKey = "orders",
  pointerGetEtag,
  pointerHeadEtag,
  allowNaiveArchiveRepoint = false,
}) {
  if (!currentPointer?.snapshotId || !currentSnapshot) {
    return {
      ok: false,
      reason: "missing_current_pointer_or_snapshot",
      allowMonolithWriteFallback: false,
    };
  }

  const currentInv = inventoryFingerprint(currentSnapshot, itemKey);
  const archiveInv = archiveSnapshot
    ? inventoryFingerprint(archiveSnapshot, itemKey)
    : null;
  const hasPostCutoverDelta =
    archiveInv &&
    (currentInv.count > archiveInv.count ||
      currentInv.contentHash !== archiveInv.contentHash ||
      currentInv.revision > archiveInv.revision);

  if (hasPostCutoverDelta && allowNaiveArchiveRepoint) {
    return {
      ok: false,
      reason: "naive_archive_repoint_forbidden_with_newer_data",
      allowMonolithWriteFallback: false,
      inventoryCurrent: currentInv,
      inventoryArchive: archiveInv,
    };
  }

  if (hasPostCutoverDelta || !archiveSnapshot) {
    // 최신 본문 보존 복구: 현재 store 를 새 snapshot 으로 커밋
    const write = planPointerCasWrite({
      previousPointer: currentPointer,
      previousSnapshot: currentSnapshot,
      nextStorePayload: currentSnapshot,
      pointerGetEtag,
      pointerHeadEtag,
    });
    if (!write.ok) {
      return {
        ok: false,
        reason: `rollback_preserve_blocked_${write.reason}`,
        escalateToKv: Boolean(write.escalateToKv),
        allowMonolithWriteFallback: false,
        inventoryCurrent: currentInv,
        inventoryArchive: archiveInv,
      };
    }
    return {
      ok: true,
      reason: "preserve_current_via_new_snapshot",
      mode: "forward_preserve",
      allowMonolithWriteFallback: false,
      forbidNaiveArchiveRepoint: true,
      inventoryCurrent: currentInv,
      inventoryArchive: archiveInv,
      puts: write.puts,
      pointer: write.pointer,
      pointerIfMatch: write.pointerIfMatch,
    };
  }

  // archive 와 현재가 동일할 때만 archive snapshotId 로의 재지정 검토 가능
  // (그래도 본문 복사 createOnly + pointer ifMatch 권장 — 기존 snapshot 삭제 금지)
  const write = planPointerCasWrite({
    previousPointer: currentPointer,
    previousSnapshot: currentSnapshot,
    nextStorePayload: archiveSnapshot,
    pointerGetEtag,
    pointerHeadEtag,
  });
  if (!write.ok) {
    return {
      ok: false,
      reason: `rollback_repoint_blocked_${write.reason}`,
      escalateToKv: Boolean(write.escalateToKv),
      allowMonolithWriteFallback: false,
    };
  }
  return {
    ok: true,
    reason: "archive_equivalent_new_snapshot",
    mode: "equivalent_recommit",
    allowMonolithWriteFallback: false,
    forbidNaiveArchiveRepoint: true,
    inventoryCurrent: currentInv,
    inventoryArchive: archiveInv,
    puts: write.puts,
    pointer: write.pointer,
    pointerIfMatch: write.pointerIfMatch,
  };
}

/**
 * Production 이전 중단 조건: monolith get≠head 이면 강제 이전 금지.
 */
export function shouldAbortProductionMigrate({ monolithGetEtag, monolithHeadEtag, monolithItemCount }) {
  const paired =
    Boolean(monolithGetEtag) &&
    Boolean(monolithHeadEtag) &&
    String(monolithGetEtag) === String(monolithHeadEtag);
  if (!paired && Number(monolithItemCount) > 0) {
    return {
      abort: true,
      reason: "production_monolith_etag_mismatch",
      escalateToKv: true,
      forceMigrate: false,
      report: "GET/HEAD ETag 불일치 — 강제 이전 금지. 중단 후 보고.",
    };
  }
  if (!paired) {
    return {
      abort: true,
      reason: "production_monolith_etag_unpaired_empty_or_missing",
      escalateToKv: false,
      forceMigrate: false,
      report: "ETag 페어링 실패 — 빈 스토어여도 강제 pointer 생성 전 보고.",
    };
  }
  return { abort: false, reason: "etag_paired", forceMigrate: false };
}
