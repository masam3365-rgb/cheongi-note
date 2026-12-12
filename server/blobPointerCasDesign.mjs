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
 * 기존 단일 orders.json → 포인터+스냅샷 이주 계획 (쓰기 없음).
 */
export function planMigrateMonolithToPointer({ monolithStore, monolithGetEtag, monolithHeadEtag }) {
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
  return {
    ok: true,
    reason: "migrate_planned",
    escalateToKv: false,
    /** 롤백: 포인터 삭제 전 monolith 경로 유지·읽기 폴백 */
    rollback: {
      keepMonolithPath: true,
      readOrder: ["pointer+snapshot", "monolith_fallback"],
    },
    puts: [
      { op: "create_only", pathKind: "snapshot", snapshotId, body: monolithStore },
      { op: "create_only", pathKind: "pointer", body: pointer },
    ],
    pointer,
  };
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
