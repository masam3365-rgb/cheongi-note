import { createReading } from "../src/lib/reading.js";
import { generateFreeSixPageHtml } from "../src/lib/freeSixPageHtml.js";
import { normalizeStatus, normalizeRole, isPartneredStatus } from "../src/lib/profile.js";
import { CUSTOM_CATALOG, PLANS } from "../src/lib/customFortune.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import { buildFormFromInput } from "../server/reportInput.mjs";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

assert(normalizeStatus("married") === "married", "married");
assert(normalizeStatus("기혼") === "married", "기혼");
assert(normalizeStatus("dating") === "dating", "dating");
assert(normalizeStatus("single") === "single", "single");
assert(isPartneredStatus("remarried"), "remarried partnered");
assert(normalizeRole("student") === "student", "student");
assert(
  PLANS.single.price === 8000 &&
    PLANS.triple.price === 19000 &&
    PLANS.full.price === 29000 &&
    PLANS.dual.price === 55000,
  "prices",
);
assert(CUSTOM_CATALOG.some((x) => x.id === "newyear") && CUSTOM_CATALOG.some((x) => x.id === "nameology"), "catalog");

const form = {
  surname: "김",
  given: "민수",
  gender: "male",
  calendar: "solar",
  year: 1988,
  month: 3,
  day: 12,
  hour: 9,
  minute: 0,
  status: "dating",
  role: "student",
  concern: "올해 이직이 맞을지 궁금합니다",
};
const reading = createReading(form);
assert(reading.profile.status === "dating" && reading.profile.role === "student", "profile");
assert(reading.concernAdvice?.matched === true, "concern match");

const free = generateFreeSixPageHtml(reading);
const freePages = (free.match(/class="page/g) || []).length;
assert(freePages === 6, `free pages ${freePages}`);

// 동일 명식·기준연도 회귀: 원국 간지 고정
const r2026 = createReading(form, { analysisYear: 2026 });
const r2027 = createReading(form, { analysisYear: 2027 });
const pillars = (r) => (r.chart.pillars || []).map((p) => p.gz).join("|");
assert(pillars(r2026) === pillars(r2027), "pillars stable across analysisYear");
assert(r2026.yearFortune.defaultYear === 2026 && r2027.yearFortune.defaultYear === 2027, "year focus");

const a = buildFormFromInput({
  ...form,
  status: "married",
  role: "employee",
  surname: "이",
  given: "하나",
  year: 1990,
  month: 5,
  day: 1,
  hour: 10,
  gender: "female",
});
const b = buildFormFromInput({
  surname: "박",
  given: "준호",
  gender: "male",
  calendar: "solar",
  year: 1987,
  month: 8,
  day: 20,
  hour: 14,
  minute: 30,
  status: "single",
  role: "owner",
});
const dual = buildDualPackReports(a, b, { analysisYear: 2027 });
assert(dual.reports.length === 3, "dual 3");
assert(dual.reports[0].pillars !== dual.reports[1].pillars, "pillars distinct");

// 유료 단품은 무료 6p와 다른 구조
const paidSingle = generateProductReportHtml(reading, {
  mode: "single",
  topicId: "wealth",
  selected: ["wealth"],
  analysisYear: 2027,
});
assert((paidSingle.match(/class="page/g) || []).length > 6, "paid deeper than free");
assert(!free.includes("제1부") || free.includes("무료"), "free labeled");

console.log(
  JSON.stringify(
    {
      ok: true,
      freePages,
      dualPages: dual.reports.map((r) => ({ key: r.key, pages: r.pages })),
      catalog: CUSTOM_CATALOG.length,
      concern: reading.concernAdvice.title,
      pillars: pillars(reading),
    },
    null,
    2,
  ),
);
