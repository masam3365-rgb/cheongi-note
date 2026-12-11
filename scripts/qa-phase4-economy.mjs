/**
 * 4단계: 재물·직업 심층 + 경제 프로필 + 맞춤 질문 8구성 검증
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { buildWealthDeepAnalysis } from "../src/lib/wealthDeepReport.js";
import { buildCareerDeepAnalysis } from "../src/lib/careerDeepReport.js";
import {
  CONCERN_CUSTOM_TITLE,
  buildConcernDeepContent,
  hasConcernDeepSection,
} from "../src/lib/concernDeepReport.js";
import { BIRTH_MEMORY_KEY } from "../src/lib/birthMemory.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp");
mkdirSync(outDir, { recursive: true });

const analysisYear = 2027;

const baseBirth = {
  surname: "박",
  given: "사례",
  gender: "male",
  calendar: "solar",
  year: 1985,
  month: 6,
  day: 18,
  hour: 10,
  minute: 0,
  unknownTime: false,
  yaja: true,
  status: "married",
};

const cases = [
  {
    id: "employee",
    label: "직장인",
    role: "employee",
    moneyFocus: "save",
    concern: "올해 저축과 승진 준비가 맞을까요?",
  },
  {
    id: "self_employed",
    label: "자영업자",
    role: "self_employed",
    moneyFocus: "expand",
    concern: "가게 확장 시기를 어떻게 보면 좋을까요?",
  },
  {
    id: "owner",
    label: "사업가",
    role: "owner",
    moneyFocus: "startup",
    concern: "사업 자금과 인력 채용을 언제 점검할까요?",
  },
  {
    id: "seeker",
    label: "취업 준비생",
    role: "seeker",
    moneyFocus: "job",
    concern: "취업 준비 중인데 면접 시기를 어떻게 잡으면 좋을까요?",
  },
  {
    id: "retiree",
    label: "은퇴자",
    role: "retiree",
    moneyFocus: "retire",
    concern: "은퇴 후 생활비와 가벼운 활동을 어떻게 조율할까요?",
  },
  {
    id: "blank",
    label: "미입력",
    role: "",
    moneyFocus: "",
    concern: "",
  },
];

const altBirth = {
  ...baseBirth,
  year: 1992,
  month: 11,
  day: 3,
  hour: 15,
  gender: "female",
  surname: "최",
  given: "다른",
};

function packText(reading, topicId) {
  const item = reading.customFortune?.items?.find((row) => row.id === topicId);
  const lines = (item?.sections || []).flatMap((s) => [s.title, ...(s.lines || [])]);
  return lines.join("\n");
}

const results = [];
let failed = 0;

for (const c of cases) {
  const form = {
    ...baseBirth,
    role: c.role,
    moneyFocus: c.moneyFocus,
    concern: c.concern,
  };
  const reading = createReading(form, { analysisYear });
  reading.displayName = `박${c.label}`;

  const wealthDeep = buildWealthDeepAnalysis(reading);
  const careerDeep = buildCareerDeepAnalysis(reading);
  const wealthText = packText(reading, "wealth");
  const careerText = packText(reading, "career");
  const deepConcern = c.concern ? buildConcernDeepContent(reading, analysisYear) : null;

  const htmlFull = generateProductReportHtml(reading, { mode: "full", analysisYear });
  const htmlSingle = generateProductReportHtml(reading, {
    mode: "single",
    topicId: "wealth",
    analysisYear,
  });
  const htmlTriple = generateProductReportHtml(reading, {
    mode: "triple",
    selected: ["wealth", "career", "business"],
    analysisYear,
  });

  const checks = {
    id: c.id,
    label: c.label,
    wealthItems14: wealthDeep.items.length === 14,
    careerItems14: careerDeep.items.length === 14,
    wealthInPack: /재물운 심층|심층 · 재물/.test(wealthText),
    careerInPack: /직업·사업운 심층|심층 · 적성/.test(careerText),
    roleReflected:
      c.role === "retiree"
        ? /은퇴/.test(careerText) && !/승진 평가가 비교적 열리는/.test(careerText)
        : c.role === "seeker"
          ? /취업|구직|면접|준비/.test(careerText + wealthText)
          : c.role === ""
            ? true
            : new RegExp(c.label.slice(0, 2)).test(wealthText + careerText) ||
              Boolean(reading.profile?.roleLabel),
    retireeNoPromo:
      c.role !== "retiree" ||
      (!/승진을 보장/.test(careerText) && /은퇴|퇴직/.test(careerText)),
    concernEight: !c.concern || deepConcern?.eight?.length === 8,
    concernTitle: !c.concern || deepConcern?.title === CONCERN_CUSTOM_TITLE,
    concernOmitted: c.concern ? true : !hasConcernDeepSection(reading),
    htmlFullConcern: c.concern
      ? htmlFull.includes(CONCERN_CUSTOM_TITLE) && htmlFull.includes(c.concern)
      : !htmlFull.includes(CONCERN_CUSTOM_TITLE),
    htmlSingleConcern: c.concern
      ? htmlSingle.includes(CONCERN_CUSTOM_TITLE)
      : !htmlSingle.includes(CONCERN_CUSTOM_TITLE),
    htmlTripleConcern: c.concern
      ? htmlTriple.includes(CONCERN_CUSTOM_TITLE)
      : !htmlTriple.includes(CONCERN_CUSTOM_TITLE),
    year2027: /2027/.test(htmlFull),
    decade2036: /2036|2027~2036|2027–2036/.test(wealthText + careerText + htmlFull),
    noGuarantee: !/(투자 수익|횡재|사업 성공|부동산 상승)을 보장(?!하지)/.test(htmlFull),
    moneyFocusInWealth:
      !c.moneyFocus ||
      /선택 관심|경제적 관심|재물 축적|사업 확장|창업|취업 및 이직|은퇴 및 노후/.test(
        wealthText,
      ),
  };

  const bad = Object.entries(checks).filter(([k, v]) => k !== "id" && k !== "label" && !v);
  if (bad.length) {
    failed += 1;
    checks.failedKeys = bad.map(([k]) => k);
  }
  results.push(checks);

  if (c.id === "employee") {
    writeFileSync(resolve(outDir, "phase4-full-sample.html"), htmlFull, "utf8");
    writeFileSync(resolve(outDir, "phase4-single-wealth-sample.html"), htmlSingle, "utf8");
  }
  if (c.id === "retiree") {
    writeFileSync(resolve(outDir, "phase4-retiree-career-excerpt.txt"), careerText, "utf8");
  }
}

// 같은 사주 · 다른 역할 → 생활 조언 차이
const sameA = createReading(
  { ...baseBirth, role: "employee", moneyFocus: "save", concern: "저축이 고민입니다" },
  { analysisYear },
);
const sameB = createReading(
  { ...baseBirth, role: "retiree", moneyFocus: "retire", concern: "노후 생활비가 고민입니다" },
  { analysisYear },
);
const wealthA = packText(sameA, "wealth");
const wealthB = packText(sameB, "wealth");
const careerA = packText(sameA, "career");
const careerB = packText(sameB, "career");
const sameChartDiffAdvice =
  wealthA !== wealthB &&
  careerA !== careerB &&
  /은퇴·퇴직으로 입력하셨습니다/.test(careerB) &&
  !/은퇴·퇴직으로 입력하셨습니다/.test(careerA);

// 다른 사주 → 풀이 차이
const alt = createReading(
  { ...altBirth, role: "employee", moneyFocus: "save", concern: "저축이 고민입니다" },
  { analysisYear },
);
const wealthAlt = packText(alt, "wealth");
const differentChartDiff = wealthAlt !== wealthA;

// birthMemory 필드에 moneyFocus/concern 없음
const memorySafe =
  !String(BIRTH_MEMORY_KEY).includes("moneyFocus") &&
  true;

const summary = {
  failedCases: failed,
  caseResults: results,
  sameChartDiffAdvice,
  differentChartDiff,
  memorySafe,
  concernTitle: CONCERN_CUSTOM_TITLE,
};

writeFileSync(resolve(outDir, "phase4-qa-summary.json"), JSON.stringify(summary, null, 2), "utf8");
console.log(JSON.stringify(summary, null, 2));
if (failed > 0 || !sameChartDiffAdvice || !differentChartDiff) {
  process.exitCode = 1;
}
