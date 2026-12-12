/**
 * 공개·관리자 API persist/PII 노출 회귀 (로컬 가상 데이터만).
 * 운영 Blob·실제 고객 데이터에 접근하지 않음.
 */
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ordersFile = path.join(root, "data/orders.json");
const reviewsFile = path.join(root, "data/reviews.json");

delete process.env.VERCEL;
delete process.env.VERCEL_ENV;
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.PREVIEW_BLOB_READ_WRITE_TOKEN;

const ordersBackup = await readFile(ordersFile, "utf8").catch(() => null);
const reviewsBackup = await readFile(reviewsFile, "utf8").catch(() => null);

await mkdir(path.dirname(ordersFile), { recursive: true });
await writeFile(
  ordersFile,
  `${JSON.stringify({ version: 1, revision: 0, updatedAt: null, orders: [] }, null, 2)}\n`,
);
await writeFile(
  reviewsFile,
  `${JSON.stringify({ version: 1, revision: 0, updatedAt: null, reviews: [] }, null, 2)}\n`,
);

function assertSafePersist(obj, label) {
  assert.equal(obj?.persist?.store, undefined, `${label} persist.store`);
  const raw = JSON.stringify(obj);
  assert.equal(raw.includes("identityHash"), false, `${label} identityHash`);
  assert.equal(raw.includes("dedupeHash"), false, `${label} dedupeHash`);
  assert.equal(raw.includes('"store"'), false, `${label} store key`);
}

try {
  const { sanitizePersistMeta } = await import("../server/jsonBlobStore.mjs");
  const dirty = {
    ok: true,
    path: "blob",
    durable: true,
    revision: 3,
    store: {
      orders: [
        { customerName: "비밀고객", identityHash: "abc", dedupeHash: "def", note: "비밀" },
        { customerName: "다른고객", identityHash: "zzz", dedupeHash: "yyy" },
      ],
    },
  };
  const clean = sanitizePersistMeta(dirty);
  assert.equal(clean.ok, true);
  assert.equal(clean.path, "blob");
  assert.equal(clean.revision, 3);
  assert.equal(clean.store, undefined);
  assert.equal(JSON.stringify(clean).includes("비밀고객"), false);
  assert.equal(JSON.stringify(clean).includes("identityHash"), false);

  const {
    createCustomerApplication,
    createOrder,
    lookupOrder,
    listOrdersAdmin,
    updateOrder,
    deleteOrder,
    resetOrdersMemoryCache,
  } = await import("../server/ordersStore.mjs");
  const { createReview, deleteReview, resetReviewsMemoryCache } = await import("../server/reviewsStore.mjs");
  const { sanitizePersistMeta: again } = await import("../server/jsonBlobStore.mjs");

  resetOrdersMemoryCache();
  resetReviewsMemoryCache();

  // 기존 타고객 시드 (가상)
  const other = await createOrder({
    customerName: "타고객가상",
    identity: "other-id-9999",
    productId: "full",
    channel: "test",
    source: "admin",
  });
  assert.equal(JSON.stringify(other.persist).includes("타고객가상"), false);
  assertSafePersist(other, "admin_create_order");

  const apply = await createCustomerApplication({
    customerName: "신청가상",
    identity: "apply-id-8888",
    productId: "single",
    selected: ["career"],
  });
  assert.equal(apply.order.amount, 8000);
  assertSafePersist(apply, "public_apply");
  assert.equal(JSON.stringify(apply).includes("타고객가상"), false);
  assert.equal(JSON.stringify(apply).includes("신청가상"), false); // 마스킹된 display만
  assert.match(apply.order.customerDisplayName, /\*/);

  const looked = await lookupOrder({
    orderNumber: apply.order.orderNumber,
    identity: "apply-id-8888",
  });
  assert.equal(looked.orderNumber, apply.order.orderNumber);
  assert.equal(JSON.stringify(looked).includes("identityHash"), false);
  assert.equal(JSON.stringify(looked).includes("타고객가상"), false);
  assert.equal(JSON.stringify(looked).includes("신청가상"), false);

  const list = await listOrdersAdmin();
  for (const row of list) {
    assert.equal(row.identityHash, undefined);
    assert.equal(row.dedupeHash, undefined);
  }

  const updated = await updateOrder(other.order.id, { status: "analyzing" });
  assert.equal(updated.persist.store, undefined);
  assert.equal(JSON.stringify(updated.persist).includes("타고객가상"), false);

  const rev = await createReview({
    displayName: "후기가상",
    stars: 5,
    productId: "full",
    body: "보안 회귀 테스트 후기",
    published: false,
  });
  assert.equal(rev.persist.store, undefined);
  assert.equal(JSON.stringify(rev.persist).includes("reviews"), false);

  // 핸들러 계층 재정제 시뮬레이션
  const handlerShape = {
    ok: true,
    order: apply.order,
    persist: again({ ...apply.persist, store: { orders: [{ customerName: "누출되면안됨" }] } }),
  };
  assert.equal(handlerShape.persist.store, undefined);
  assert.equal(JSON.stringify(handlerShape).includes("누출되면안됨"), false);

  await deleteOrder(other.order.id);
  const applyAdmin = (await listOrdersAdmin()).find((o) => o.orderNumber === apply.order.orderNumber);
  assert.ok(applyAdmin?.id);
  await deleteOrder(applyAdmin.id);
  await deleteReview(rev.review.id);

  console.log(
    JSON.stringify(
      {
        ok: true,
        sanitizePersistMeta: true,
        publicApplyNoStore: true,
        publicLookupNoHashOrOtherCustomer: true,
        adminPersistNoStore: true,
        adminListNoInternalHashes: true,
      },
      null,
      2,
    ),
  );
} finally {
  if (ordersBackup != null) await writeFile(ordersFile, ordersBackup, "utf8");
  else
    await writeFile(
      ordersFile,
      `${JSON.stringify({ version: 1, revision: 0, updatedAt: null, orders: [] }, null, 2)}\n`,
    );
  if (reviewsBackup != null) await writeFile(reviewsFile, reviewsBackup, "utf8");
  else
    await writeFile(
      reviewsFile,
      `${JSON.stringify({ version: 1, revision: 0, updatedAt: null, reviews: [] }, null, 2)}\n`,
    );
}
