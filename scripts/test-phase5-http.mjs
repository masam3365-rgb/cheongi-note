/**
 * Phase 5 HTTP 스모크 — Vite 미들웨어 주문/후기 API
 * 사용: node scripts/test-phase5-http.mjs [baseUrl]
 */
const base = (process.argv[2] || "http://127.0.0.1:5173").replace(/\/$/, "");

async function json(path, options = {}) {
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { res, data, cookie: res.headers.getSetCookie?.() || [] };
}

function pickCookie(setCookies) {
  const parts = [];
  for (const line of setCookies) {
    const first = String(line).split(";")[0];
    if (first) parts.push(first);
  }
  return parts.join("; ");
}

const password = process.env.ADMIN_PASSWORD;
if (!password) {
  console.error("ADMIN_PASSWORD 필요 (.env 또는 환경변수)");
  process.exit(2);
}

const login = await json("/api/admin/login", {
  method: "POST",
  body: JSON.stringify({ password }),
});
if (!login.data.ok) {
  console.error("login failed", login.data);
  process.exit(1);
}
const cookie = pickCookie(login.cookie);
if (!cookie) {
  console.error("session cookie missing");
  process.exit(1);
}

const create = await json("/api/admin/orders", {
  method: "POST",
  headers: { Cookie: cookie },
  body: JSON.stringify({
    customerName: "HTTP검증",
    identity: "881212",
    productId: "triple",
    status: "awaiting_payment",
    channel: "http-test",
  }),
});
if (!create.data.ok) {
  console.error("create order failed", create.data);
  process.exit(1);
}
const orderNumber = create.data.order.orderNumber;

const bad = await json("/api/orders/lookup", {
  method: "POST",
  body: JSON.stringify({ orderNumber, identity: "0000" }),
});
if (bad.res.status !== 404) {
  console.error("expected 404 for wrong identity", bad);
  process.exit(1);
}

const good = await json("/api/orders/lookup", {
  method: "POST",
  body: JSON.stringify({ orderNumber, identity: "881212" }),
});
if (!good.data.ok || good.data.order.statusLabel !== "입금 확인 대기") {
  console.error("lookup failed", good.data);
  process.exit(1);
}
if (JSON.stringify(good.data).includes("HTTP검증") || JSON.stringify(good.data).includes("identityHash")) {
  console.error("PII leak in public lookup", good.data);
  process.exit(1);
}

const patch = await json("/api/admin/orders", {
  method: "PATCH",
  headers: { Cookie: cookie },
  body: JSON.stringify({ id: create.data.order.id, status: "delivered" }),
});
if (!patch.data.ok) {
  console.error("status patch failed", patch.data);
  process.exit(1);
}

const after = await json("/api/orders/lookup", {
  method: "POST",
  body: JSON.stringify({ orderNumber, identity: "881212" }),
});
if (after.data.order?.statusLabel !== "고객 전달 완료") {
  console.error("status not reflected", after.data);
  process.exit(1);
}

const review = await json("/api/admin/reviews", {
  method: "POST",
  headers: { Cookie: cookie },
  body: JSON.stringify({
    displayName: "HTTP후기",
    stars: 5,
    productId: "full",
    body: "HTTP 영속 테스트 후기입니다.",
    published: true,
    isFreeTrial: false,
  }),
});
if (!review.data.ok) {
  console.error("review create failed", review.data);
  process.exit(1);
}

const pub = await json("/api/reviews");
if (!pub.data.ok || !pub.data.reviews.some((r) => r.body.includes("HTTP 영속"))) {
  console.error("published reviews missing", pub.data);
  process.exit(1);
}

await json("/api/admin/reviews", {
  method: "DELETE",
  headers: { Cookie: cookie },
  body: JSON.stringify({ id: review.data.review.id }),
});
await json("/api/admin/orders", {
  method: "DELETE",
  headers: { Cookie: cookie },
  body: JSON.stringify({ id: create.data.order.id }),
});

console.log(
  JSON.stringify(
    {
      ok: true,
      base,
      orderNumber,
      lookupStatus: after.data.order.statusLabel,
      noPiiLeak: true,
      reviewPersist: review.data.persist,
    },
    null,
    2,
  ),
);
