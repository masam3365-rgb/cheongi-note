/**
 * 주문조회 반복·추측 완화 (인스턴스 메모리)
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;
const buckets = new Map();

function clientKey(req) {
  const xf = String(req.headers?.["x-forwarded-for"] || req.headers?.["X-Forwarded-For"] || "")
    .split(",")[0]
    .trim();
  return xf || req.socket?.remoteAddress || req.headers?.["x-real-ip"] || "unknown";
}

function prune(now) {
  for (const [key, row] of buckets) {
    if (row.resetAt <= now) buckets.delete(key);
  }
}

/** @returns {{ ok: true } | { ok: false, retryAfterSec: number }} */
export function checkLookupRateLimit(req) {
  const now = Date.now();
  prune(now);
  const key = clientKey(req);
  const row = buckets.get(key);
  if (!row || row.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }
  if (row.count >= MAX_ATTEMPTS) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((row.resetAt - now) / 1000)) };
  }
  row.count += 1;
  return { ok: true };
}
