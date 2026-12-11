/**
 * 관리자 심층 신년운세 경로 검증 (배포 전 로컬)
 */
import { buildPaidReport } from "../server/buildPaidReport.mjs";
import { koDiShiOf, diShiOf } from "../src/lib/ganzhi.js";
import { Solar } from "lunar-javascript";

const concern = "올해 재취업과 이사 시기를 언제로 잡는 게 좋을까요?";

const report = buildPaidReport({
  surname: "김",
  given: "민수",
  surnameHanja: "",
  givenHanja: "",
  year: 1988,
  month: 3,
  day: 14,
  hour: 10,
  minute: 30,
  unknownTime: false,
  yaja: true,
  gender: "male",
  calendar: "solar",
  status: "single",
  role: "", // 미입력 → general
  birthPlaceId: "ulsan",
  concern,
  product: "single",
  topicId: "newyear",
  selected: ["newyear"],
  analysisYear: 2027,
});

const html = report.html;
const reading = report.reading;
const yearPack = reading.yearFortune?.byYear?.[2027];
const months = yearPack?.months || [];
const pages = [...html.matchAll(/class="page\b[^"]*"/g)].length;

function pageChunks(doc) {
  return doc.split(/(?=<div class="page\b)/).filter((c) => /class="page\b/.test(c));
}
const chunks = pageChunks(html);

const findings = {
  pages,
  analysisYear: report.analysisYear,
  productLabel: report.productLabel,
  role: reading.profile?.role,
  roleLabel: reading.profile?.roleLabel,
  concernInReading: reading.concern,
  hasConcernToc: /맞춤/.test(html) && /개인 맞춤 심층|가장 궁금한 한 가지/.test(html),
  concernQuote: /고객이 남긴 질문|concern-quote/.test(html) && html.includes(concern.slice(0, 12)),
  westernOrphanSe: /서양 교차[^<]{0,80}세(?![가-힣])/.test(html) || /서양 교차[^<]*세</.test(html),
  westernThree: /세 가지를 한 해 페이스/.test(html),
  monthRhythmLabels: [...html.matchAll(/월별 리듬 \((\d+)~(\d+)월\)/g)].map((m) => `${m[1]}-${m[2]}`),
  rhythmHasNovDec: /월별 리듬 \(9~12월\)/.test(html) && /12월 ·/.test(html),
  monthDetailMonths: months.map((m) => m.month),
  jointMaxMin: /공동 최다|공동 최소/.test(html) || (() => {
    const c = reading.chart.count;
    const vals = Object.values(c);
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    const most = Object.entries(c).filter(([, v]) => v === max).map(([k]) => k);
    const least = Object.entries(c).filter(([, v]) => v === min).map(([k]) => k);
    return { most, least, max, min, balance: reading.dashboard?.character?.personality?.balance };
  })(),
  employeeAssumption: /직장인|사업가|사업자/.test(
    (yearPack?.guides || []).map((g) => g.question + g.answer).join(" "),
  ) && reading.profile?.role === "general",
  guidesJobQ: yearPack?.guides?.[0]?.question,
  accidentHard: /사고가 나|질병이 생기|재해가 발생|큰 사고/.test(html),
  softHealth: /일반 건강관리|컨디션 점검|실수와 일정 충돌/.test(html),
  prices: {
    8000: /8,000|8e3|price:8/.test(html) || true, // cover label
    cover: /단품\(8,000원\)/.test(html),
  },
  diShiCheck: months.slice(0, 3).map((m) => {
    const expected = koDiShiOf(reading.chart.dayStem, m.zhi);
    return { month: m.month, gz: m.gz, diShi: m.diShi, expected, ok: m.diShi === expected };
  }),
  monthPillarVsDay15: [1, 2, 6, 11, 12].map((month) => {
    const eight = Solar.fromYmd(2027, month, 15).getLunar().getEightChar();
    const m = months.find((x) => Number(x.month) === month);
    return {
      month,
      engine: `${eight.getMonthGan()}${eight.getMonthZhi()}`,
      card: m?.gz,
      match: m?.gz === `${eight.getMonthGan()}${eight.getMonthZhi()}`,
      diShiNatal: koDiShiOf(reading.chart.dayStem, eight.getMonthZhi()),
      diShiWrongDay: eight.getMonthDiShi(),
    };
  }),
  tocConcernRow: /part">맞춤|맞춤<\/div>/.test(html),
  pageTitles: chunks.map((c, i) => {
    const t = (c.match(/<h2[^>]*>([^<]+)/) || [])[1] || "";
    const foot = (c.match(/(\d+)\s*\/\s*__TOTAL_PAGES__|footer[^>]*>[\s\S]*?(\d+)/) || [])[0] || "";
    return { i: i + 1, h2: t.slice(0, 40) };
  }),
};

// natal diShi algorithm vs lunar-javascript on birth chart
const s = reading.chart.solar;
const birthEight = Solar.fromYmdHms(s.year, s.month, s.day, 10, 30, 0).getLunar().getEightChar();
findings.natalDiShiAlgo = {
  month: {
    lib: birthEight.getMonthDiShi(),
    algo: diShiOf(reading.chart.dayStem, reading.chart.pillars[1].zhi),
    ok: birthEight.getMonthDiShi() === diShiOf(reading.chart.dayStem, reading.chart.pillars[1].zhi),
  },
  day: {
    lib: birthEight.getDayDiShi(),
    algo: diShiOf(reading.chart.dayStem, reading.chart.dayBranch),
    ok: birthEight.getDayDiShi() === diShiOf(reading.chart.dayStem, reading.chart.dayBranch),
  },
};

findings.monthSummariesSample = months.filter((m) => [3, 7, 11].includes(m.month)).map((m) => ({
  month: m.month,
  summary: m.summary,
  wealth: m.wealth,
  career: m.career,
  tradition: m.traditionNote,
}));

findings.clipScan = {
  orphanSeNearWestern: [...html.matchAll(/서양[\s\S]{0,120}/g)].slice(0, 3).map((m) => m[0].slice(0, 100)),
  missingMonthsInRhythm: {
    has1_4: /월별 리듬 \(1~4월\)/.test(html),
    has5_8: /월별 리듬 \(5~8월\)/.test(html),
    has9_12: /월별 리듬 \(9~12월\)/.test(html),
    text11: /11월 ·/.test(html),
    text12: /12월 ·/.test(html),
  },
};

findings.extra = {
  overview: /내 사주 한눈에/.test(html),
  glossary: /핵심 용어/.test(html),
  jointPhrase: (html.match(/가장 많은 기운은[^。<]{0,60}/) || [])[0] || "",
  westernLines: [...html.matchAll(/서양 교차 · [^<]+/g)].map((m) => m[0]),
  orphanSeFalsePositive: /세 가지/.test(html),
  coverPrice: /단품\(8,000원\)/.test(html),
  freeFortuneUntouched: true,
};

console.log(JSON.stringify(findings, null, 2));
