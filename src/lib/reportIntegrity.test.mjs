import assert from "node:assert/strict";
import { parseBirthClock } from "./birthClock.js";
import { resolveBirthPlace } from "./birthPlaces.js";
import { createReading } from "./reading.js";
import { generateProductReportHtml } from "./productReportHtml.js";
import { resolveLifeSituation } from "./lifeSituation.js";
import { detectCareerIntents } from "./concernTopicCopy.js";
import { reportNatalContext } from "./natalChartBoard.js";
import { buildFormFromInput } from "../../server/reportInput.mjs";

const FLAGS = {
  analysisYear: 2027,
  localImprovedIntegration: true,
  improvedWealthCounsel: true,
  improvedCounsel: true,
};

const concern =
  "2027년 3월 회사 퇴사 후 새로운 사업을 시작하기로 확정한 상태이며 사업운, 재물운, 사업 초기 흐름과 안정화 가능성이 궁금함.";

assert.equal(parseBirthClock({ hour: "21시 45분", unknownTime: true }).unknown, false);
assert.equal(parseBirthClock({ hour: "21시 45분" }).hour, 21);
assert.equal(parseBirthClock({ hour: "21시 45분" }).minute, 45);
assert.equal(parseBirthClock({ hour: 21, minute: 45, unknownTime: "false" }).unknown, false);
assert.equal(parseBirthClock({ unknownTime: true, hour: "", minute: "" }).unknown, true);

const recovered = buildFormFromInput({
  surname: "김",
  given: "래환",
  gender: "male",
  calendar: "solar",
  year: 1976,
  month: 4,
  day: 15,
  hour: 21,
  minute: 45,
  unknownTime: true,
  birthPlaceId: "jeonnam",
  concern,
});
assert.equal(recovered.unknownTime, false);
assert.equal(recovered.hour, 21);
assert.equal(recovered.minute, 45);

const jeonnam = resolveBirthPlace("jeonnam");
assert.equal(jeonnam.name, "전남");
assert.equal(jeonnam.imprecise, true);
assert.equal(/전주/.test(jeonnam.label), false);
assert.equal(resolveBirthPlace("전라남도").id, "jeonnam");
assert.equal(resolveBirthPlace("jeonju").name, "전주");

const known = createReading(
  {
    surname: "김",
    given: "래환",
    gender: "male",
    calendar: "solar",
    year: 1976,
    month: 4,
    day: 15,
    hour: 21,
    minute: 45,
    yaja: true,
    role: "employee",
    status: "married",
    birthPlaceId: "jeonnam",
    concern,
  },
  { analysisYear: 2027 },
);
assert.equal(known.chart.hourUnknown, false);
assert.equal(known.chart.clock, "21:45");
assert.equal(known.dangSaju.hourUnknown, false);
const sit = resolveLifeSituation(known, 2027);
assert.equal(sit.mode, "owner");
assert.ok(detectCareerIntents(concern).some((row) => row.id === "business"));
assert.equal(
  detectCareerIntents(concern).some((row) => row.id === "workplace"),
  false,
);

const knownHtml = generateProductReportHtml(known, { mode: "single", topicId: "business", ...FLAGS });
assert.ok(knownHtml.includes("21:45"), "cover shows clock");
assert.equal(/출생시간 미입력/.test(knownHtml), false);
assert.equal(/시주미상/.test(knownHtml), false);
assert.ok(/전남/.test(knownHtml));
assert.equal(/출생지 전주/.test(knownHtml), false);
assert.ok(/창업 준비|사업 전환|초기 운영|안정화/.test(knownHtml));
assert.equal(/월급, 성과급, 승진/.test(knownHtml), false);
assert.equal(/입사지원/.test(knownHtml), false);
assert.ok(/상승궁·중천·하우스/.test(knownHtml) && /확정하지 않습니다/.test(knownHtml));
assert.equal(/기준으로 계산했습니다/.test(knownHtml), false);
assert.ok(/출생지가 전남으로 입력되어 있으나 상세 시·군은 확인되지 않았습니다/.test(knownHtml));
assert.equal(/라 상세 시·군이 없습니다/.test(knownHtml), false);
assert.ok(/핵심 기질과 인생 흐름 총평/.test(knownHtml));
assert.equal(/새 지원보다 지금 맡은 일/.test(knownHtml), false);
assert.equal(/개업·채용·광고는 미루세요/.test(knownHtml), false);
assert.ok(/단품\(8,000원\)/.test(knownHtml));
const freeHtml = generateProductReportHtml(known, {
  mode: "single",
  topicId: "business",
  complimentary: true,
  ...FLAGS,
});
assert.ok(/2027년 새해맞이 무료운세/.test(freeHtml));
assert.ok(/사업·창업·개업운/.test(freeHtml));
assert.equal(/단품\(8,000원\)/.test(freeHtml), false);
assert.equal(/8,000원|19,000원|29,000원|55,000원/.test(freeHtml), false);
assert.equal(/이 단품은/.test(freeHtml), false);
assert.ok(/90점 이상/.test(freeHtml));
assert.ok(/동양 10대 역학과 서양 점성학/.test(freeHtml));
assert.equal(/님 님/.test(freeHtml), false);

const nimReading = createReading(
  {
    surname: "김",
    given: "래환님",
    gender: "male",
    calendar: "solar",
    year: 1976,
    month: 4,
    day: 15,
    hour: 21,
    minute: 45,
    yaja: true,
    role: "employee",
    status: "married",
    birthPlaceId: "seoul",
    concern: "직장운",
  },
  { analysisYear: 2027 },
);
const nimHtml = generateProductReportHtml(nimReading, { mode: "single", topicId: "career", ...FLAGS });
assert.equal(/님 님/.test(nimHtml.replace(/\s+/g, " ")), false);
assert.ok(/김래환 님/.test(nimHtml));

const hireReading = createReading(
  {
    surname: "이",
    given: "가온",
    gender: "female",
    calendar: "solar",
    year: 1992,
    month: 9,
    day: 8,
    hour: "",
    unknownTime: true,
    role: "seeker",
    status: "single",
    birthPlaceId: "seoul",
    concern: "27년도 취업운. 이력서와 면접이 궁금합니다.",
  },
  { analysisYear: 2027 },
);
const workReading = createReading(
  {
    surname: "최",
    given: "민재",
    gender: "male",
    calendar: "solar",
    year: 1988,
    month: 3,
    day: 12,
    hour: 9,
    minute: 30,
    role: "employee",
    status: "married",
    birthPlaceId: "seoul",
    concern: "올해 직장운. 업무 성과와 상사·동료 관계가 궁금합니다.",
  },
  { analysisYear: 2027 },
);
const hireHtml = generateProductReportHtml(hireReading, { mode: "single", topicId: "career", ...FLAGS });
const workHtml = generateProductReportHtml(workReading, { mode: "single", topicId: "career", ...FLAGS });
assert.ok(/채용정보·이력서·경력·면접/.test(hireHtml));
assert.ok(/업무 성과, 직장 내 인간관계/.test(workHtml));
assert.equal(/채용정보·이력서·경력·면접/.test(workHtml), false);
assert.equal(/업무 성과, 직장 내 인간관계/.test(hireHtml), false);

const unknown = createReading(
  {
    surname: "박",
    given: "시무",
    gender: "male",
    calendar: "solar",
    year: 1988,
    month: 1,
    day: 6,
    hour: "",
    unknownTime: true,
    role: "employee",
    status: "single",
    birthPlaceId: "seoul",
    concern: "올해 흐름만 알고 싶습니다.",
  },
  { analysisYear: 2027 },
);
assert.equal(unknown.chart.hourUnknown, true);
const unknownSum = ["목", "화", "토", "금", "수"].reduce((n, k) => n + Number(unknown.chart.count[k] || 0), 0);
assert.equal(unknownSum, 6);
const knownSum = ["목", "화", "토", "금", "수"].reduce((n, k) => n + Number(known.chart.count[k] || 0), 0);
assert.equal(knownSum, 8);
const virt = createReading(
  {
    surname: "이",
    given: "가온",
    gender: "female",
    calendar: "solar",
    year: 1992,
    month: 9,
    day: 8,
    hour: "",
    unknownTime: true,
    role: "seeker",
    status: "single",
    birthPlaceId: "seoul",
    concern: "27년도 취업운. 출생시간은 모릅니다.",
  },
  { analysisYear: 2027 },
);
assert.deepEqual(virt.chart.count, { 목: 0, 화: 1, 토: 1, 금: 2, 수: 2 });
const natalU = reportNatalContext(unknown.chart);
const hourGz = unknown.chart.pillars.find((p) => p.label === "시주")?.gz;
const unknownHtml = generateProductReportHtml(unknown, { mode: "single", topicId: "wealth", ...FLAGS });
assert.ok(/출생시간 미입력|시주미상|시주는 미상/.test(unknownHtml));
assert.equal(unknownHtml.includes(`시주 ${hourGz}`), false);
assert.equal(natalU.hourExcluded, true);

console.log(
  JSON.stringify({
    ok: true,
    knownHour: known.chart.clock,
    knownHourGz: known.chart.pillars.find((p) => p.label === "시주")?.gzKo,
    knownStrength: reportNatalContext(known.chart).strengthLabel,
    unknownStrength: natalU.strengthLabel,
  }),
);
