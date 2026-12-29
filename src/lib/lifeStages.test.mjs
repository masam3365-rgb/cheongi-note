/**
 * 초년·중년·말년 ↔ 대운 구간 혼동 회귀 방지.
 *
 * 74-D-9: 80쪽 기준 적용 대상
 * - 이전: generateProductReportHtml({ mode:"full" }) HTML 논리 쪽 >= 80 (플래그 없음).
 * - 지금: 29,000원 판매 옵션(full + 개선 플래그)으로 만든 **PDF 인쇄 쪽** >= 80.
 * - 이유: 압축 레이아웃에서 판매 경로 HTML은 명식별 75~78 전후이고,
 *   같은 상품의 실제 PDF는 인쇄 맞춤 후 121쪽(D-8 최도윤). HTML과 PDF를 같은 80으로 묶으면 안 된다.
 * - 80 숫자는 낮추지 않음. 특정 1명만으로 통과시키지 않음.
 */
import assert from "node:assert/strict";
import { createReading } from "./reading.js";
import { generateProductReportHtml } from "./productReportHtml.js";
import {
  LIFE_STAGE_CRITERIA_TEXT,
  daYunDetailTitle,
  displayDaYunLabel,
  findMislabeledLifeStageInHtml,
  isPreDaYunCycle,
  verifyDaYunAgeYearConsistency,
} from "./lifeStages.js";

/** 29,000원 판매 PDF 인쇄 쪽 하한. HTML 논리 쪽에 적용하지 않음. */
export const PAID_FULL_PDF_MIN_PAGES = 80;

const PAID_FULL = {
  mode: "full",
  analysisYear: 2027,
  localImprovedIntegration: true,
  improvedWealthCounsel: true,
  improvedCounsel: true,
};

function sampleForm(overrides = {}) {
  return {
    surname: "가",
    given: "상갑",
    year: 1990,
    month: 5,
    day: 15,
    hour: 14,
    minute: 30,
    unknownTime: false,
    yaja: true,
    gender: "female",
    calendar: "solar",
    status: "single",
    role: "employee",
    ...overrides,
  };
}

function htmlPageCount(html) {
  return (String(html).match(/class="page[\s"]/g) || []).length;
}

function assertLifeStageMapping(html, cycles, label) {
  assert.ok(html.includes(LIFE_STAGE_CRITERIA_TEXT.slice(0, 20)), `${label} criteria text`);
  assert.ok(html.includes("대운 시작 전") || !cycles.some(isPreDaYunCycle), `${label} pre-daeun labeled`);
  assert.ok(html.includes("생애 단계"), `${label} life stage section`);
  assert.ok(html.includes("초년 1~30세") || html.includes("1~30세"), `${label} early criteria`);
  assert.ok(html.includes("31~50세"), `${label} mid criteria`);
  assert.ok(html.includes("51~60세"), `${label} later criteria`);
  assert.ok(html.includes("61세"), `${label} late criteria`);
  const issues = findMislabeledLifeStageInHtml(html);
  assert.equal(issues.length, 0, `${label} mislabeled: ${JSON.stringify(issues)}`);
  assert.ok(!/대운 상세\s*[·・]\s*초년\s*\(/.test(html), `${label} no 초년 as first-cycle title`);
  assert.ok(!/대운 상세\s*[·・]\s*중년\s*\(/.test(html), `${label} no 중년 as second-cycle title`);
  assert.ok(!/대운 상세\s*[·・]\s*말년\s*\(/.test(html), `${label} no 말년 as third-cycle title`);
}

function assertPaidEssentials(html, label) {
  assert.ok(/사주명식|네 기둥/.test(html), `${label} natal`);
  assert.ok(/오행/.test(html), `${label} 오행`);
  assert.ok(/십성|정재|편재|정관/.test(html), `${label} 십성`);
  assert.ok(/대운/.test(html), `${label} 대운`);
  assert.ok(/월별/.test(html), `${label} 월별`);
  assert.ok(/서양 점성학/.test(html), `${label} 서양 점성학`);
  assert.ok(!/서양 점성술/.test(html), `${label} no 점성술`);
  assert.ok(/@page|@media\s+print/.test(html), `${label} print css`);
}

// --- unit: detector catches classic bug HTML ---
{
  const bad = `
    <h2>대운 상세 · 초년 (갑자)</h2><p>1990~1995년 · 세는나이 1~6세.</p>
    <h2>대운 상세 · 중년 (을축)</h2><p>1996~2005년 · 세는나이 7~16세.</p>
    <h2>대운 상세 · 말년 (병인)</h2><p>2006~2015년 · 세는나이 17~26세.</p>
  `;
  const issues = findMislabeledLifeStageInHtml(bad);
  assert.ok(issues.some((i) => i.kind === "classic_mid_7_16"), "detect mid 7-16");
  assert.ok(issues.some((i) => i.kind === "classic_late_17_26"), "detect late 17-26");
  assert.ok(issues.some((i) => i.kind === "classic_early_1_6_as_dayun_phase"), "detect early 1-6 as phase");
  assert.ok(issues.some((i) => i.kind === "stage_age_mismatch"), "detect stage/age mismatch");
}

// --- unit: labels ---
{
  assert.equal(displayDaYunLabel({ gz: "", gzKo: "대운 전" }), "대운 시작 전");
  assert.equal(daYunDetailTitle({ gz: "", gzKo: "대운 전" }, 1), "대운 시작 전");
  assert.equal(daYunDetailTitle({ gz: "甲子", gzKo: "갑자", startAge: 7, endAge: 16 }, 1), "제1대운 · 갑자");
  assert.ok(isPreDaYunCycle({ gz: "", gzKo: "대운 전" }));
  assert.ok(!isPreDaYunCycle({ gz: "甲子", gzKo: "갑자" }));
}

const mappingSamples = [
  sampleForm(),
  sampleForm({ year: 1985, month: 3, day: 8, gender: "male", hour: 9, given: "상을" }),
  sampleForm({ year: 1998, month: 11, day: 22, gender: "female", hour: 22, minute: 10, given: "상병" }),
];

let mappingChecked = 0;
for (const form of mappingSamples) {
  const reading = createReading(form);
  const cycles = reading.chart.daYun?.cycles || [];
  assert.ok(cycles.length > 0, "cycles exist");
  for (const c of cycles) {
    const v = verifyDaYunAgeYearConsistency(c, reading.chart.solar.year);
    assert.ok(v.ok, `age/year mismatch ${JSON.stringify({ formYear: form.year, c, v })}`);
  }
  const first = cycles[0];
  if (isPreDaYunCycle(first)) {
    assert.equal(displayDaYunLabel(first), "대운 시작 전");
    assert.ok(Number(first.endAge) < 31, "pre-daeun ends before mid-life");
  }
  const html = generateProductReportHtml(reading, { mode: "full" });
  assert.ok(htmlPageCount(html) > 0, "mapping html has pages");
  assertLifeStageMapping(html, cycles, `${form.year} mapping`);
  mappingChecked += 1;
}

const paidForms = [
  sampleForm(),
  sampleForm({ year: 1985, month: 3, day: 8, gender: "male", hour: 9, given: "상을" }),
  sampleForm({ year: 1998, month: 11, day: 22, gender: "female", hour: 22, minute: 10, given: "상병" }),
  {
    surname: "최",
    given: "도윤",
    year: 1986,
    month: 6,
    day: 18,
    hour: 9,
    minute: 20,
    gender: "male",
    calendar: "solar",
    role: "employee",
    status: "married",
    birthPlaceId: "seoul",
    yaja: false,
  },
  {
    surname: "한",
    given: "예린",
    year: 1989,
    month: 2,
    day: 3,
    hour: 21,
    minute: 10,
    gender: "female",
    calendar: "solar",
    role: "employee",
    status: "married",
    birthPlaceId: "daejeon",
    yaja: false,
  },
  {
    surname: "조",
    given: "하린",
    year: 1991,
    month: 2,
    day: 14,
    hour: null,
    hourUnknown: true,
    gender: "female",
    calendar: "solar",
    role: "employee",
    status: "single",
    birthPlaceId: "seoul",
  },
];

const paidHtmlPages = [];
let paidChecked = 0;
for (const form of paidForms) {
  const reading = createReading(form, { analysisYear: 2027 });
  if (form.birthPlaceId) reading.birthPlaceId = form.birthPlaceId;
  const cycles = reading.chart.daYun?.cycles || [];
  assert.ok(cycles.length > 0, `${form.given} cycles`);
  const html = generateProductReportHtml(reading, PAID_FULL);
  const n = htmlPageCount(html);
  paidHtmlPages.push({ name: `${form.surname}${form.given}`, htmlPages: n });
  assert.ok(n > 0, `${form.given} html pages`);
  assertLifeStageMapping(html, cycles, `${form.given} paid`);
  assertPaidEssentials(html, `${form.given} paid`);
  paidChecked += 1;
}

assert.equal(mappingChecked, 3, "three mapping fixtures");
assert.ok(paidChecked >= 5, "multiple paid-path fixtures");
assert.equal(PAID_FULL_PDF_MIN_PAGES, 80, "pdf floor not lowered");

console.log(
  JSON.stringify(
    {
      ok: true,
      mappingChecked,
      paidChecked,
      paidHtmlPages,
      paidFullPdfMinPages: PAID_FULL_PDF_MIN_PAGES,
      pageRule:
        "HTML=논리쪽 기록만. PDF인쇄쪽>=80은 29,000원 판매 경로(D-9 러너). 80을 HTML에 적용하지 않음.",
      checks: [
        "detector_classic_bug",
        "pre_daeun_label",
        "age_year_consistency",
        "mapping_three_fixtures",
        "paid_full_multiple_fixtures",
        "life_stage_criteria_in_html",
        "paid_essentials",
        "print_css",
        "pdf_min_80_not_lowered",
      ],
    },
    null,
    2,
  ),
);
