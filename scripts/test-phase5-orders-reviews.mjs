/**
 * Phase 5 — 주문 조회 권한·상태·후기 영속(로컬 파일) 스모크 테스트
 */
import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");
const ordersFile = path.join(dataDir, "orders.json");
const reviewsFile = path.join(dataDir, "reviews.json");

async function backup(file) {
  try {
    return await readFile(file, "utf8");
  } catch {
    return null;
  }
}

async function restore(file, raw) {
  if (raw == null) {
    await rm(file, { force: true });
    return;
  }
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, raw, "utf8");
}

const ordersBackup = await backup(ordersFile);
const reviewsBackup = await backup(reviewsFile);

try {
  await mkdir(dataDir, { recursive: true });
  await writeFile(ordersFile, `${JSON.stringify({ version: 1, updatedAt: null, orders: [] }, null, 2)}\n`);
  await writeFile(reviewsFile, `${JSON.stringify({ version: 1, updatedAt: null, reviews: [] }, null, 2)}\n`);

  const {
    createOrder,
    lookupOrder,
    updateOrder,
    listOrdersAdmin,
    resetOrdersMemoryCache,
  } = await import("../server/ordersStore.mjs");
  const {
    createReview,
    listPublishedReviews,
    listAllReviews,
    updateReview,
    deleteReview,
    resetReviewsMemoryCache,
  } = await import("../server/reviewsStore.mjs");
  const { ORDER_STATUSES, statusLabel } = await import("../server/orderStatuses.mjs");

  resetOrdersMemoryCache();
  resetReviewsMemoryCache();

  assert.equal(ORDER_STATUSES.length, 7);
  assert.equal(statusLabel("analyzing"), "운세 분석 중");

  const created = await createOrder({
    customerName: "테스트고객",
    identity: "01012345678",
    productId: "full",
    status: "received",
    channel: "test",
  });
  assert.ok(created.order.orderNumber);
  assert.equal(created.order.statusLabel, "신청 접수");
  assert.equal(created.persist.ok, true);

  const orderNumber = created.order.orderNumber;
  const id = created.order.id;

  const okLookup = await lookupOrder({ orderNumber, identity: "010-1234-5678" });
  assert.equal(okLookup.orderNumber, orderNumber);
  assert.equal(okLookup.productLabel.includes("29,000") || okLookup.amount === 29000, true);
  assert.ok(!("identityHash" in okLookup));
  assert.ok(!String(okLookup.customerDisplayName || "").includes("테스트고객"));

  let denied = false;
  try {
    await lookupOrder({ orderNumber, identity: "9999" });
  } catch (cause) {
    denied = cause.status === 404;
  }
  assert.equal(denied, true, "잘못된 본인확인은 404");

  let otherDenied = false;
  try {
    await lookupOrder({ orderNumber: "CGNOTEXIST", identity: "01012345678" });
  } catch (cause) {
    otherDenied = cause.status === 404;
  }
  assert.equal(otherDenied, true);

  const updated = await updateOrder(id, { status: "pdf_ready" });
  assert.equal(updated.order.statusLabel, "PDF 제작 완료");

  const again = await lookupOrder({ orderNumber, identity: "01012345678" });
  assert.equal(again.statusLabel, "PDF 제작 완료");

  const adminList = await listOrdersAdmin();
  assert.equal(adminList.length, 1);
  assert.equal(adminList[0].customerName, "테스트고객");

  const review = await createReview({
    displayName: "실고객",
    stars: 5,
    productId: "full",
    body: "실제 유료 후기 테스트 본문입니다.",
    published: true,
    isFreeTrial: false,
  });
  assert.equal(review.review.isFreeTrial, false);
  assert.equal(review.persist.ok, true);

  const free = await createReview({
    displayName: "체험",
    stars: 4,
    productId: "free",
    body: "무료 체험 후기 테스트 본문입니다.",
    published: true,
    isFreeTrial: true,
  });
  assert.equal(free.review.isFreeTrial, true);

  const published = await listPublishedReviews();
  assert.equal(published.length, 2);
  assert.ok(published.every((item) => item.isFreeTrial === true || item.isFreeTrial === false));

  await updateReview(free.review.id, { published: false, body: free.review.body, displayName: free.review.displayName });
  const publishedAfter = await listPublishedReviews();
  assert.equal(publishedAfter.length, 1);

  const all = await listAllReviews();
  assert.equal(all.length, 2);
  await deleteReview(review.review.id);
  await deleteReview(free.review.id);
  assert.equal((await listAllReviews()).length, 0);

  const diskOrders = JSON.parse(await readFile(ordersFile, "utf8"));
  assert.equal(diskOrders.orders.length, 1);
  assert.ok(diskOrders.orders[0].identityHash);
  assert.ok(!diskOrders.orders[0].identity);

  console.log(
    JSON.stringify(
      {
        ok: true,
        orderNumber,
        statusAfter: again.statusLabel,
        statuses: ORDER_STATUSES.map((s) => s.label),
        persistPath: created.persist.path,
      },
      null,
      2,
    ),
  );
} finally {
  await restore(ordersFile, ordersBackup);
  await restore(reviewsFile, reviewsBackup);
}
