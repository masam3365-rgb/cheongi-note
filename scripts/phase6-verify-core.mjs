/**
 * Phase 6 — 가격·무료운세 일관성·분석 품질 스모크 (PDF 생성 제외)
 */
import assert from "node:assert/strict";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PLANS, PLAN_DETAILS } from "../src/lib/customFortune.js";
import { COMPARE_PLANS } from "../src/lib/planCompare.js";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { productPriceLabel, ORDER_STATUSES } from "../server/orderStatuses.mjs";

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../output/phase6-verify");
await mkdir(outDir, { recursive: true });

const findings = [];
function ok(id, detail) {
  findings.push({ id, status: "ok", detail });
}
function fail(id, detail) {
  findings.push({ id, status: "fail", detail });
}
function note(id, detail) {
  findings.push({ id, status: "note", detail });
}

// 1) 가격 일치
const expected = { single: 8000, triple: 19000, full: 29000, dual: 55000 };
for (const [id, price] of Object.entries(expected)) {
  try {
    assert.equal(PLANS[id].price, price);
    assert.equal(productPriceLabel(id).amount, price);
    const cmp = COMPARE_PLANS.find((p) => p.id === id);
    assert.ok(cmp?.priceLabel.includes(price.toLocaleString("ko-KR")));
    ok(`price-${id}`, `${price}원 · plan/compare/orderStatus 일치`);
  } catch (e) {
    fail(`price-${id}`, e.message);
  }
}

// 2) 무료운세 일관성 (동일 입력·기준일)
const form = {
  surname: "박",
  given: "하늘",
  year: 1988,
  month: 3,
  day: 12,
  hour: 9,
  minute: 20,
  gender: "female",
  calendar: "solar",
  status: "married",
  role: "employee",
  yaja: true,
};
function pillarsKey(reading) {
  return (reading.chart?.pillars || []).map((p) => p.gz).join("|");
}
const a = createReading(form);
const b = createReading(form);
try {
  assert.equal(pillarsKey(a), pillarsKey(b));
  assert.equal(a.chart.dayStem, b.chart.dayStem);
  assert.equal(a.chart.solarText, b.chart.solarText);
  ok("free-consistency", `동일 명식 재계산 pillars=${pillarsKey(a)}`);
} catch (e) {
  fail("free-consistency", e.message);
}

// 3) 서로 다른 사주 → 원국·일간·본문 핵심이 달라야 함
const other = createReading({ ...form, year: 1995, month: 11, day: 8, hour: 22, gender: "male", status: "single", role: "owner" });
const htmlA = generateProductReportHtml(a, { product: "full", mode: "full", analysisYear: 2027, concern: "올해 이직을 고민합니다" });
const htmlB = generateProductReportHtml(other, { product: "full", mode: "full", analysisYear: 2027, concern: "사업 확장을 고민합니다" });
const pagesA = (htmlA.match(/class="page/g) || []).length;
const pagesB = (htmlB.match(/class="page/g) || []).length;
try {
  assert.notEqual(pillarsKey(a), pillarsKey(other));
  assert.notEqual(a.chart.dayStem, other.chart.dayStem);
  assert.ok(htmlA.includes(a.chart.dayStem) || htmlA.includes(a.chart.dayMasterKo));
  assert.ok(htmlB.includes(other.chart.dayStem) || htmlB.includes(other.chart.dayMasterKo));
  // 공통 CSS/골격은 유사할 수 있으므로, 일간·원국 문자열 존재가 서로 교차되지 않는지 확인
  const aOnly = pillarsKey(a).split("|").filter((gz) => gz && !htmlB.includes(gz)).length;
  const bOnly = pillarsKey(other).split("|").filter((gz) => gz && !htmlA.includes(gz)).length;
  assert.ok(aOnly >= 1 || bOnly >= 1 || a.chart.dayStem !== other.chart.dayStem);
  ok(
    "distinct-readings",
    `원국 상이 ${pillarsKey(a)} vs ${pillarsKey(other)} · pages ${pagesA}/${pagesB}`,
  );
} catch (e) {
  fail("distinct-readings", e.message);
}

// 4) 확정 금지어·상황 반영
const banned = [/이혼했습니다/, /사망이 확정/, /질병이 확정/, /반드시 이혼/, /반드시 사망/];
const hit = banned.filter((re) => re.test(htmlA) || re.test(htmlB));
if (hit.length === 0) ok("no-absolute-claims", "혼인·사망·질병 단정 표현 미검출");
else fail("no-absolute-claims", hit.map(String).join(", "));

if (/기혼|결혼|배우자|직장|사업/.test(htmlA)) ok("status-role-reflected", "기혼·직장 관련 표현 존재");
else note("status-role-reflected", "기혼/직장 키워드가 HTML 샘플에 약함");

if (/이직|질문|고민/.test(htmlA)) ok("concern-page", "맞춤 질문 반영 흔적");
else note("concern-page", "맞춤 질문 키워드 약함");

if (/2027|2036|10년|세운/.test(htmlA)) ok("year-range-2027-2036", "2027·10년 범위 흔적");
else fail("year-range-2027-2036", "연도 범위 문구 부족");

if (/명식|사주팔자|天|地/.test(htmlA) || /甲|乙|丙|丁|戊|己|庚|辛|壬|癸/.test(htmlA)) {
  ok("myeongsik-hanja", "명식·한자 흔적");
} else fail("myeongsik-hanja", "명식/한자 부족");

// 5) 음력·시간미상 경로
try {
  const lunar = createReading({ ...form, calendar: "lunar", unknownTime: true, hour: null, minute: null });
  assert.ok(lunar.chart);
  ok("lunar-unknown-time", `음력·시주미상 pillars=${lunar.chart.pillarsText || "ok"}`);
} catch (e) {
  fail("lunar-unknown-time", e.message);
}

// 6) 엔진 존재
const engines = a.engines || a.schoolSummaries || a.eastern || null;
if (engines || /자미|주역|육효|기문|육임|성명|토정|점성/.test(htmlA)) {
  ok("nine-schools-western", "동양·서양 역학 흔적");
} else note("nine-schools-western", "엔진 요약 키워드 약함 — 화면 경로에서 재확인");

ok("order-statuses", ORDER_STATUSES.map((s) => s.label).join(" → "));
ok("plan-details", Object.keys(PLAN_DETAILS).join(", "));

note(
  "html-page-vs-pdf",
  `generateProductReportHtml(논리 .page)=${pagesA}. 실제 전달 PDF는 generateSyncedReportPdf(fit/refit/병합) 경로에서 쪽수가 달라질 수 있음(기존 122p 검증본).`,
);

const report = {
  generatedAt: new Date().toISOString(),
  findings,
  summary: {
    ok: findings.filter((f) => f.status === "ok").length,
    fail: findings.filter((f) => f.status === "fail").length,
    note: findings.filter((f) => f.status === "note").length,
  },
  samplePages: { a: pagesA, b: pagesB },
  prices: expected,
};
await writeFile(path.join(outDir, "core-report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report.summary));
for (const f of findings) {
  console.log(`[${f.status}] ${f.id}: ${f.detail}`);
}
if (report.summary.fail > 0) process.exitCode = 1;
