/**
 * 운영 보완 스모크: 고객 신청·중복 방지·CAS 로컬 동시 저장·PII
 */
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ordersFile = path.join(root, "data/orders.json");
const backup = await readFile(ordersFile, "utf8").catch(() => null);

await mkdir(path.dirname(ordersFile), { recursive: true });
await writeFile(ordersFile, `${JSON.stringify({ version: 1, revision: 0, updatedAt: null, orders: [] }, null, 2)}\n`);

try {
  const { createCustomerApplication, lookupOrder, listOrdersAdmin, createOrder, resetOrdersMemoryCache } =
    await import("../server/ordersStore.mjs");
  resetOrdersMemoryCache();

  const virtualEmail = "ops-virtual@example.com";
  const virtualPerson = {
    surname: "김",
    given: "신청",
    year: 1990,
    month: 1,
    day: 15,
    gender: "female",
    calendar: "solar",
  };
  const a = await createCustomerApplication({
    customerName: "신청고객",
    identity: "01099998888",
    productId: "full",
    email: virtualEmail,
    emailConfirm: virtualEmail,
    consentStoreProfile: true,
    person: virtualPerson,
  });
  assert.ok(a.order.orderNumber);
  assert.equal(a.order.statusLabel, "신청 접수");
  assert.ok(!JSON.stringify(a.order).includes("01099998888"));

  let dupOk = false;
  try {
    await createCustomerApplication({
      customerName: "신청고객",
      identity: "010-9999-8888",
      productId: "full",
      email: virtualEmail,
      emailConfirm: virtualEmail,
      consentStoreProfile: true,
      person: virtualPerson,
    });
  } catch (cause) {
    dupOk = cause.status === 409 && Boolean(cause.existingOrderNumber);
  }
  assert.equal(dupOk, true, "당일 중복 신청 거부");

  const looked = await lookupOrder({ orderNumber: a.order.orderNumber, identity: "01099998888" });
  assert.equal(looked.orderNumber, a.order.orderNumber);
  assert.ok(!JSON.stringify(looked).includes("신청고객") || looked.customerDisplayName !== "신청고객");

  // 로컬 동시 mutate (직렬 락 + revision)
  resetOrdersMemoryCache();
  const jobs = await Promise.all([
    createOrder({ customerName: "수동1", identity: "11112222", productId: "single", channel: "크몽", source: "admin" }),
    createOrder({ customerName: "수동2", identity: "33334444", productId: "triple", channel: "당근", source: "admin" }),
  ]);
  assert.equal(jobs.length, 2);
  const list = await listOrdersAdmin();
  assert.ok(list.length >= 3);
  const disk = JSON.parse(await readFile(ordersFile, "utf8"));
  assert.ok(Number(disk.revision) >= 3);
  assert.ok(disk.orders.every((o) => o.identityHash && !o.identity));

  console.log(
    JSON.stringify(
      {
        ok: true,
        customerOrder: a.order.orderNumber,
        adminCount: list.length,
        revision: disk.revision,
        sources: list.map((o) => o.source || o.channel),
      },
      null,
      2,
    ),
  );
} finally {
  if (backup != null) await writeFile(ordersFile, backup, "utf8");
  else await writeFile(ordersFile, `${JSON.stringify({ version: 1, revision: 0, updatedAt: null, orders: [] }, null, 2)}\n`);
}
