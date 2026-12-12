/**
 * Preview Blob 전용 ETag round-trip 진단.
 * - 경로: dalbit-preview-store/_cas-diag/<runId>/* 만 사용
 * - orders.json / reviews.json / 고객 주문·후기 데이터는 읽기·쓰기·삭제하지 않음
 * - 비밀값·ETag 원문은 출력하지 않음 (형태 메타만)
 *
 * 실행 (권장):
 *   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-preview-etag-diag.ps1
 */
import { randomUUID } from "node:crypto";
import { describeEtag } from "../server/jsonBlobStore.mjs";

function normalizeStoreIdInput(raw) {
  let s = String(raw || "").trim();
  while (
    s.length >= 2 &&
    (s[0] === '"' || s[0] === "'" || s[0] === "`") &&
    s[s.length - 1] === s[0]
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/** KEY=value / 따옴표 / 잡음이 섞여도 vercel_blob_rw_… 만 추출 */
export function extractPreviewBlobToken(raw) {
  const text = String(raw || "").replace(/^\uFEFF/, "");
  const embedded = text.match(/vercel_blob_rw_[A-Za-z0-9_]+/);
  if (embedded) return embedded[0];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(
      /^(?:export\s+)?(?:PREVIEW_BLOB_READ_WRITE_TOKEN|BLOB_READ_WRITE_TOKEN)\s*=\s*(.+)$/i,
    );
    if (!m) continue;
    let val = m[1].trim();
    while (
      val.length >= 2 &&
      (val[0] === '"' || val[0] === "'" || val[0] === "`") &&
      val[val.length - 1] === val[0]
    ) {
      val = val.slice(1, -1).trim();
    }
    const again = val.match(/vercel_blob_rw_[A-Za-z0-9_]+/);
    if (again) return again[0];
    if (val && val !== "[SENSITIVE]") return val;
  }
  let single = text.replace(/[\r\n\t]+/g, "").trim();
  while (
    single.length >= 2 &&
    (single[0] === '"' || single[0] === "'" || single[0] === "`") &&
    single[single.length - 1] === single[0]
  ) {
    single = single.slice(1, -1).trim();
  }
  if (single === "[SENSITIVE]") return null;
  return single || null;
}

/** vercel_blob_rw_<id>_<secret> → store_<id> (SDK parseStoreIdFromReadWriteToken 과 동일 기준) */
export function storeIdFromRwToken(token) {
  const t = String(token || "");
  if (!/^vercel_blob_rw_[A-Za-z0-9_]+$/.test(t)) return null;
  const parts = t.split("_");
  if (parts.length < 5) return null;
  if (parts[0] !== "vercel" || parts[1] !== "blob" || parts[2] !== "rw") return null;
  const id = parts[3];
  if (!id || id === "store") return null;
  return `store_${id}`;
}

function requirePreviewCreds() {
  const token = extractPreviewBlobToken(process.env.PREVIEW_BLOB_READ_WRITE_TOKEN);
  const storeId = normalizeStoreIdInput(process.env.PREVIEW_BLOB_STORE_ID);
  const prodStore = normalizeStoreIdInput(process.env.BLOB_STORE_ID);
  if (!token || token === "[SENSITIVE]" || token.length < 40) {
    return { ok: false, reason: "preview_token_missing_or_placeholder" };
  }
  if (!token.startsWith("vercel_blob_rw_")) {
    return { ok: false, reason: "preview_token_format_invalid" };
  }
  if (!/^store_[A-Za-z0-9]+$/.test(storeId)) {
    return { ok: false, reason: "preview_store_id_missing" };
  }
  if (prodStore && storeId === prodStore) {
    return { ok: false, reason: "preview_store_collides_with_production" };
  }
  const tokenStore = storeIdFromRwToken(token);
  if (!tokenStore) {
    return { ok: false, reason: "preview_token_store_unparseable" };
  }
  if (tokenStore !== storeId) {
    return { ok: false, reason: "preview_token_store_mismatch" };
  }
  // 진단 중 운영 토큰이 있어도 쓰지 않음
  return { ok: true, token, storeId };
}

function auth(creds) {
  return { token: creds.token, storeId: creds.storeId };
}

function isPrecondition(cause) {
  return (
    cause?.name === "BlobPreconditionFailedError" ||
    /precondition|already exists|cannot overwrite|overwrite/i.test(String(cause?.message || ""))
  );
}

async function putJson(pathname, data, creds, options = {}) {
  const { put } = await import("@vercel/blob");
  return put(pathname, `${JSON.stringify(data, null, 2)}\n`, {
    access: "private",
    addRandomSuffix: false,
    contentType: "application/json; charset=utf-8",
    allowOverwrite: options.allowOverwrite !== false,
    ...(options.ifMatch ? { ifMatch: String(options.ifMatch) } : {}),
    ...(options.createOnly ? { allowOverwrite: false } : {}),
    ...auth(creds),
  });
}

async function getJson(pathname, creds) {
  const { get } = await import("@vercel/blob");
  const result = await get(pathname, {
    access: "private",
    useCache: false,
    ...auth(creds),
  });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const text = await new Response(result.stream).text();
  return {
    data: text.trim() ? JSON.parse(text) : null,
    etag: result.blob?.etag ? String(result.blob.etag) : "",
  };
}

async function headEtag(pathname, creds) {
  const { head } = await import("@vercel/blob");
  const meta = await head(pathname, auth(creds));
  return meta?.etag ? String(meta.etag) : "";
}

async function delPath(pathname, creds) {
  const { del } = await import("@vercel/blob");
  try {
    await del(pathname, auth(creds));
    return "deleted";
  } catch (cause) {
    if (cause?.name === "BlobNotFoundError") return "already_absent";
    return "delete_failed";
  }
}

async function main() {
  process.env.VERCEL_ENV = "preview";
  delete process.env.BLOB_READ_WRITE_TOKEN;

  const creds = requirePreviewCreds();
  if (!creds.ok) {
    console.log(
      JSON.stringify({
        ok: false,
        skipped: true,
        reason: creds.reason,
        hint: "scripts/run-preview-etag-diag.ps1 로 클립보드에서 Preview RW 토큰을 넣어 실행하세요.",
      }),
    );
    process.exit(0);
  }

  const runId = randomUUID();
  const root = `dalbit-preview-store/_cas-diag/${runId}`;
  const docPath = `${root}/doc.json`;
  const racePath = `${root}/race.json`;
  const createA = `${root}/create-a.json`;
  const createB = `${root}/create-b.json`;
  const pendingPath = `${root}/doc.item-pending.json`;
  const allPaths = [docPath, racePath, createA, createB, pendingPath];

  const results = {
    ok: false,
    pathnamePrefix: "dalbit-preview-store/_cas-diag/",
    runIdPrefix: runId.slice(0, 8),
    storeIdPrefix: creds.storeId.slice(0, 12),
    touchedOrdersOrReviews: false,
    cases: {},
    cleanup: {},
  };

  const cleanup = async () => {
    for (const p of allPaths) {
      results.cleanup[p.slice(root.length + 1)] = await delPath(p, creds);
    }
  };

  try {
    // --- 1) 정상 생성 + get/head ETag 비교 + 조건부 저장 성공 ---
    const created = await putJson(docPath, { diag: true, n: 1, marker: "create" }, creds, {
      createOnly: true,
    });
    results.cases.create_only_success = {
      ok: Boolean(created?.pathname || created?.url),
      putEtag: describeEtag(created?.etag),
    };

    const got1 = await getJson(docPath, creds);
    const head1 = await headEtag(docPath, creds);
    results.cases.etag_compare = {
      get: describeEtag(got1?.etag),
      head: describeEtag(head1),
      getEqualsHead: Boolean(got1?.etag) && got1.etag === head1,
    };

    let ifMatchGetOk = false;
    try {
      const u = await putJson(docPath, { diag: true, n: 2, marker: "via_get" }, creds, {
        ifMatch: got1?.etag,
        allowOverwrite: true,
      });
      ifMatchGetOk = Boolean(u?.etag);
      results.cases.ifmatch_from_get = { ok: ifMatchGetOk, putEtag: describeEtag(u?.etag) };
    } catch (cause) {
      results.cases.ifmatch_from_get = { ok: false, errorName: cause?.name || "error" };
    }

    const headAfterGetPut = await headEtag(docPath, creds);
    let ifMatchHeadOk = false;
    try {
      const u = await putJson(docPath, { diag: true, n: 3, marker: "via_head" }, creds, {
        ifMatch: headAfterGetPut,
        allowOverwrite: true,
      });
      ifMatchHeadOk = Boolean(u?.etag);
      results.cases.ifmatch_from_head = { ok: ifMatchHeadOk, putEtag: describeEtag(u?.etag) };
    } catch (cause) {
      results.cases.ifmatch_from_head = { ok: false, errorName: cause?.name || "error" };
    }

    // --- 2) 오래된 ETag 거절 ---
    const staleEtag = got1?.etag || '"dalbit-diag-stale-etag-not-real"';
    let staleRejected = false;
    try {
      await putJson(docPath, { diag: true, n: 4, marker: "stale_should_fail" }, creds, {
        ifMatch: staleEtag,
        allowOverwrite: true,
      });
    } catch (cause) {
      staleRejected = isPrecondition(cause);
    }
    if (!staleRejected) {
      try {
        await putJson(docPath, { diag: true, n: 5, marker: "fake_stale" }, creds, {
          ifMatch: '"dalbit-diag-stale-etag-not-real"',
          allowOverwrite: true,
        });
      } catch (cause) {
        staleRejected = isPrecondition(cause);
      }
    }
    results.cases.stale_etag_rejected = { ok: staleRejected };

    // --- 3) 동시 최초 생성 충돌 방지 (같은 경로 두 create_only) ---
    const firstCreate = await putJson(createA, { diag: true, lane: "a", n: 1 }, creds, {
      createOnly: true,
    });
    const concurrent = await Promise.allSettled([
      putJson(createA, { diag: true, lane: "a2", n: 2 }, creds, { createOnly: true }),
      putJson(createA, { diag: true, lane: "a3", n: 3 }, creds, { createOnly: true }),
    ]);
    const conflictCount = concurrent.filter(
      (r) => r.status === "rejected" && isPrecondition(r.reason),
    ).length;
    const surpriseSuccess = concurrent.filter((r) => r.status === "fulfilled").length;
    results.cases.concurrent_create_conflict = {
      ok: Boolean(firstCreate?.etag) && conflictCount >= 1 && surpriseSuccess === 0,
      preconditionRejects: conflictCount,
      unexpectedSuccesses: surpriseSuccess,
    };

    // 별도 경로 두 개 동시 create_only 는 둘 다 성공해야 함 (서로 다른 파일)
    const parallelDistinct = await Promise.allSettled([
      putJson(createB, { diag: true, lane: "b", n: 1 }, creds, { createOnly: true }),
      putJson(`${root}/create-c.json`, { diag: true, lane: "c", n: 1 }, creds, { createOnly: true }),
    ]);
    allPaths.push(`${root}/create-c.json`);
    results.cases.concurrent_distinct_create = {
      ok: parallelDistinct.every((r) => r.status === "fulfilled"),
    };

    // --- 4) head↔get 사이 타 요청 저장 시 오래된 문서가 최신을 덮지 않음 ---
    await putJson(racePath, { diag: true, marker: "race_v1", n: 1 }, creds, { createOnly: true });
    const raceHead1 = await headEtag(racePath, creds);
    // 타 요청이 최신으로 갱신
    const winner = await putJson(racePath, { diag: true, marker: "race_winner", n: 2 }, creds, {
      ifMatch: raceHead1,
      allowOverwrite: true,
    });
    const winnerEtag = winner?.etag ? String(winner.etag) : await headEtag(racePath, creds);
    // 오래된 head etag 로 덮어쓰기 시도 → 거절되어야 함
    let staleRaceRejected = false;
    try {
      await putJson(racePath, { diag: true, marker: "race_stale_overwrite", n: 999 }, creds, {
        ifMatch: raceHead1,
        allowOverwrite: true,
      });
    } catch (cause) {
      staleRaceRejected = isPrecondition(cause);
    }
    const afterRace = await getJson(racePath, creds);
    const winnerIntact =
      afterRace?.data?.marker === "race_winner" && Number(afterRace?.data?.n) === 2;
    // 페어링 재현: head 후 변경 → get → head2 불일치 시 ifMatch에 쓰면 안 됨
    const pairHeadBefore = await headEtag(racePath, creds);
    await putJson(racePath, { diag: true, marker: "race_v3", n: 3 }, creds, {
      ifMatch: pairHeadBefore,
      allowOverwrite: true,
    });
    const pairGot = await getJson(racePath, creds);
    const pairHeadAfter = await headEtag(racePath, creds);
    const pairingWouldDetectRace =
      Boolean(raceHead1) && raceHead1 !== winnerEtag && staleRaceRejected;
    results.cases.head_get_race_no_overwrite = {
      ok: staleRaceRejected && winnerIntact,
      staleWriteRejected: staleRaceRejected,
      winnerPreserved: winnerIntact,
      getHeadStillAlignedAfter: pairGot?.etag === pairHeadAfter && Boolean(pairHeadAfter),
      pairingNote: pairingWouldDetectRace
        ? "stale_ifMatch_rejected_as_expected"
        : "check_stale_reject_or_winner",
    };

    // --- 5) item-pending 기록 실패·유실 후에도 doc 원본으로 복구 가능 ---
    const durableDoc = {
      diag: true,
      role: "synthetic_doc",
      revision: 7,
      casCommit: runId,
      orders: [{ id: "diag-order-1", marker: "keep_me" }],
    };
    await putJson(docPath, durableDoc, creds, {
      ifMatch: await headEtag(docPath, creds),
      allowOverwrite: true,
    });
    // pending 을 한 번 쓴 뒤, 오래된 etag 로 갱신 실패 + pending 삭제(유실) 재현
    const pendingCreated = await putJson(
      pendingPath,
      { ids: ["diag-order-1"], revision: 7 },
      creds,
      { createOnly: true },
    );
    const pendingEtag = pendingCreated?.etag ? String(pendingCreated.etag) : "";
    let pendingUpdateRejected = false;
    try {
      await putJson(pendingPath, { ids: ["diag-order-1"], revision: 8 }, creds, {
        ifMatch: '"not-a-real-pending-etag"',
        allowOverwrite: true,
      });
    } catch (cause) {
      pendingUpdateRejected = isPrecondition(cause);
    }
    await delPath(pendingPath, creds);
    const pendingGone = (await getJson(pendingPath, creds)) == null;
    const recovered = await getJson(docPath, creds);
    const recoverOk =
      recovered?.data?.revision === 7 &&
      recovered?.data?.orders?.[0]?.id === "diag-order-1" &&
      recovered?.data?.orders?.[0]?.marker === "keep_me";
    results.cases.doc_recover_when_pending_fails = {
      ok: recoverOk && pendingUpdateRejected && pendingGone && Boolean(pendingEtag),
      pendingStaleUpdateRejected: pendingUpdateRejected,
      pendingAbsentAfterLoss: pendingGone,
      docReadable: recoverOk,
      recoveredRevision: Number(recovered?.data?.revision || 0),
    };
  } finally {
    await cleanup();
  }

  const required = [
    results.cases.create_only_success?.ok,
    results.cases.etag_compare?.getEqualsHead !== undefined,
    results.cases.stale_etag_rejected?.ok,
    results.cases.concurrent_create_conflict?.ok,
    results.cases.head_get_race_no_overwrite?.ok,
    results.cases.doc_recover_when_pending_fails?.ok,
    results.cases.ifmatch_from_get?.ok || results.cases.ifmatch_from_head?.ok,
  ];
  results.ok = required.every(Boolean);

  results.verdict = {
    conditionalWriteWorks: Boolean(
      results.cases.ifmatch_from_get?.ok || results.cases.ifmatch_from_head?.ok,
    ),
    preferHeadEtagForIfMatch:
      results.cases.ifmatch_from_get?.ok === false && results.cases.ifmatch_from_head?.ok === true,
    getHeadEtagMismatch: results.cases.etag_compare?.getEqualsHead === false,
    staleCannotOverwriteNewer: Boolean(results.cases.head_get_race_no_overwrite?.ok),
    createOnlyPreventsClobber: Boolean(results.cases.concurrent_create_conflict?.ok),
    docSurvivesPendingFailure: Boolean(results.cases.doc_recover_when_pending_fails?.ok),
  };

  console.log(JSON.stringify(results, null, 2));
  process.exit(results.ok ? 0 : 2);
}

import { pathToFileURL } from "node:url";

const isDirectRun =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main().catch((cause) => {
    console.log(
      JSON.stringify({
        ok: false,
        errorName: cause?.name || "Error",
        message: cause instanceof Error ? cause.message.slice(0, 160) : "diag_failed",
      }),
    );
    process.exit(2);
  });
}
