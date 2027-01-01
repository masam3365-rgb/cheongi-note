import assert from "node:assert/strict";
import { createReading } from "./reading.js";
import { generateProductReportHtml } from "./productReportHtml.js";
import { buildCareerPlaybook } from "./careerRemedyGuide.js";
import {
  resolveLifeSituation,
  overlayCareerYearText,
  isRetireeMode,
  parseStartupPlan,
  businessPhaseForMonth,
} from "./lifeSituation.js";
import { buildNatalChartBoardHtml } from "./natalChartBoard.js";

const FLAGS = {
  analysisYear: 2027,
  localImprovedIntegration: true,
  improvedWealthCounsel: true,
  improvedCounsel: true,
};

function strip(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const hourUnknown = createReading({
  surname: "조",
  given: "하린",
  gender: "female",
  calendar: "solar",
  year: 1991,
  month: 2,
  day: 14,
  hour: null,
  hourUnknown: true,
  role: "employee",
  status: "single",
  birthPlaceId: "seoul",
  concern: "성격과 올해 흐름만 알고 싶습니다. 시각은 모릅니다.",
});

assert.equal(hourUnknown.chart.hourUnknown, true);
const board = buildNatalChartBoardHtml(hourUnknown.chart);
assert.ok(board.includes("시주(미상)") || board.includes(">미상<"), "hour pillar 미상");
assert.ok(!/정오 참고값입니다/.test(board), "no noon-as-real copy on board");
const hourHtml = generateProductReportHtml(hourUnknown, { mode: "full", ...FLAGS });
assert.ok(hourHtml.includes("시주미상") || hourHtml.includes("시주는 미상"), "cover/html marks 시주 미상");
assert.ok(/상승 미확정|상승궁·중천/.test(hourHtml), "western angles withheld copy");

const retiree = createReading({
  surname: "윤",
  given: "상호",
  gender: "male",
  calendar: "solar",
  year: 1965,
  month: 5,
  day: 9,
  hour: 21,
  minute: 20,
  role: "retiree",
  status: "married",
  birthPlaceId: "seoul",
  concern: "은퇴 후 생활비와 가벼운 부업이 가능한지 알고 싶습니다.",
});
const sitR = resolveLifeSituation(retiree, 2027);
assert.equal(isRetireeMode(sitR), true);
const retHtml = strip(generateProductReportHtml(retiree, { mode: "full", ...FLAGS }));
assert.equal(/채용·광고|점포·채용|재고처럼/.test(retHtml), false, "retiree no hire-ad");
assert.equal(/지원·면접·승진/.test(retHtml), false, "retiree no interview-promo");
assert.equal(/모의고사/.test(retHtml), false, "retiree no mock exam");

const overlay = overlayCareerYearText("지원·면접·승진·계약 서류가 힘을 받기 쉽습니다. 정해진 절차와 기한을 지키세요.", sitR);
assert.ok(!overlay.includes("면접·승진"), overlay);
const overlayDecade = overlayCareerYearText(
  "힘을 써도 되는 10년입니다. 미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요. 자격, 문서, 공부를 쌓는 10년입니다. 당장의 현금보다 간판과 실력이 나중에 돈이 됩니다.",
  sitR,
);
assert.equal(/이직|간판/.test(overlayDecade), false, overlayDecade);
const overlaySeeker = overlayCareerYearText(
  "힘을 써도 되는 10년입니다. 미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요.",
  resolveLifeSituation(
    createReading({
      surname: "이",
      given: "서연",
      gender: "female",
      calendar: "solar",
      year: 2003,
      month: 9,
      day: 12,
      hour: 8,
      minute: 30,
      role: "seeker",
      status: "single",
      concern: "첫 직장을 찾고 있습니다.",
    }),
    2027,
  ),
);
assert.ok(/지원 서류와 면접/.test(overlaySeeker), overlaySeeker);

const a = createReading({
  surname: "최",
  given: "민정",
  gender: "female",
  calendar: "lunar",
  year: 1984,
  month: 6,
  day: 21,
  hour: 14,
  minute: 15,
  role: "employee",
  status: "married",
  birthPlaceId: "daejeon",
  concern: "직장 평가와 가정 일정을 어떻게 나눌지 알고 싶습니다.",
});
const b = createReading({
  surname: "정",
  given: "우성",
  gender: "male",
  calendar: "solar",
  year: 1983,
  month: 11,
  day: 3,
  hour: 10,
  minute: 0,
  role: "owner",
  status: "married",
  birthPlaceId: "incheon",
  concern: "가게 확장과 현금 흐름이 궁금합니다.",
});
const jobsA = (buildCareerPlaybook(a.chart, { situation: resolveLifeSituation(a, 2027) }).primaryFields || [])
  .flatMap((f) => f.jobs)
  .join(" · ");
const jobsB = (buildCareerPlaybook(b.chart, { situation: resolveLifeSituation(b, 2027) }).primaryFields || [])
  .flatMap((f) => f.jobs)
  .join(" · ");
assert.notEqual(jobsA, jobsB, "different natal+role job lists");
assert.equal(/사이버보안|스타트업 CTO/.test(jobsA + jobsB), false, "no fixed IT titles without tech question");

const known = createReading({
  surname: "이",
  given: "서연",
  gender: "female",
  calendar: "solar",
  year: 2003,
  month: 9,
  day: 12,
  hour: 8,
  minute: 30,
  role: "seeker",
  status: "single",
  birthPlaceId: "seoul",
  concern: "첫 직장을 찾고 있습니다. 지원 시기와 직종이 궁금합니다.",
});
assert.equal(known.chart.hourUnknown, false);
assert.ok(known.chart.pillars?.[3]?.gz, "known hour keeps time pillar calc");

const switcher = createReading({
  surname: "김",
  given: "래환",
  gender: "male",
  calendar: "solar",
  year: 1976,
  month: 4,
  day: 15,
  hour: 21,
  minute: 45,
  role: "employee",
  status: "married",
  birthPlaceId: "jeonnam",
  concern: "2027년 3월 사업전환을 계획하고 있습니다. 현재는 직장인입니다.",
});
const sitSw = resolveLifeSituation(switcher, 2027);
assert.equal(sitSw.mode, "switching");
assert.equal(sitSw.asked.startupMonth, 3);
assert.equal(sitSw.asked.startupYear, 2027);
assert.deepEqual(parseStartupPlan("2027년 3월 사업전환 예정"), { year: 2027, month: 3 });
assert.equal(businessPhaseForMonth(sitSw, 1, 2027), "workplace");
assert.equal(businessPhaseForMonth(sitSw, 2, 2027), "prep");
assert.equal(businessPhaseForMonth(sitSw, 3, 2027), "switch");
assert.equal(businessPhaseForMonth(sitSw, 4, 2027), "after");
assert.equal(businessPhaseForMonth(sitSw, 1, 2028), "after");
const ownerSit = resolveLifeSituation(b, 2027);
assert.equal(ownerSit.mode, "owner");
assert.equal(businessPhaseForMonth(ownerSit, 1, 2027), "operate");
assert.equal(parseStartupPlan("사업전환 궁금").month, null);

console.log(JSON.stringify({ ok: true, jobsA: jobsA.slice(0, 80), jobsB: jobsB.slice(0, 80) }));
