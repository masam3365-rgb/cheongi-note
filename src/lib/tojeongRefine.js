/**
 * 토정비결 작괘(상·중·하) — 운영 divination.buildTojeong 과 분리.
 * 144괘 번호만 계산. 괘 원문·월별 결문은 수록하지 않음.
 */

import { Lunar, LunarMonth, Solar } from "lunar-javascript";
import { STEMS, BRANCHES } from "./ganzhi.js";
import { buildTojeong } from "./divination.js";
import { koreaLunarMonthInfo, koreaLunarToSolar } from "./koreaLunar.js";

/** 천간 태세/월건/일진 공통 앞수 — 민간 조수표 */
const STEM_NUM = { 甲: 9, 乙: 8, 丙: 7, 丁: 6, 戊: 5, 己: 9, 庚: 8, 辛: 7, 壬: 6, 癸: 5 };
const YEAR_ZHI_NUM = {
  子: 11,
  丑: 13,
  寅: 10,
  卯: 10,
  辰: 13,
  巳: 9,
  午: 9,
  未: 13,
  申: 12,
  酉: 12,
  戌: 13,
  亥: 11,
};
const MONTH_ZHI_NUM = {
  子: 9,
  丑: 8,
  寅: 7,
  卯: 6,
  辰: 5,
  巳: 4,
  午: 9,
  未: 8,
  申: 7,
  酉: 6,
  戌: 5,
  亥: 4,
};
const DAY_ZHI_NUM = {
  子: 9,
  丑: 11,
  寅: 8,
  卯: 8,
  辰: 11,
  巳: 7,
  午: 7,
  未: 11,
  申: 10,
  酉: 10,
  戌: 11,
  亥: 9,
};

export const TOJEONG_SOURCES = {
  method: "상괘=(세는나이+태세수)%8, 중괘=(그해음력생월날수+월건수)%6, 하괘=(음력생일+일진수)%3, 0이면 최대",
  urls: [
    "https://smskin.co.kr/tojeong/how-to/",
    "https://tltb.tistory.com/entry/작괘법",
    "https://changebook.tistory.com/1067",
  ],
  editionNote:
    "원문 판본은 장서각 PC9A-10B(1932 필사) 등이 거론되나 본 코드는 원문 페이지를 대조하지 않음(미확인). 번호만 산출.",
  calendar:
    "lunar-javascript 음력(중국력에 가까움). 한국천문연구원 설날과 하루 어긋나는 해가 있음(예: 2027 정월 초하루 라이브러리 2/6, 한국 설 2/7). 윤달생은 같은 번호 평달. 30일생·작은달은 29로 당김.",
  yearBoundary: "태세·나이는 음력 해(설). 입춘 기준 명리 년주와 다를 수 있음.",
};

function rem(sum, div, max) {
  const r = ((sum % div) + div) % div;
  return r === 0 ? max : r;
}

function gzNum(gz, zhiTable) {
  const gan = gz.slice(0, 1);
  const zhi = gz.slice(-1);
  return STEM_NUM[gan] + zhiTable[zhi];
}

function lunarYearGanZhi(year) {
  return Solar.fromYmd(year, 6, 15).getLunar().getYearInGanZhi();
}

/**
 * @param {object} chart buildChart 결과
 * @param {number} analysisYear
 */
export function buildTojeongRefine(chart, analysisYear = 2027, options = {}) {
  const year = Number(analysisYear);
  const lunarBirthYear = Number(chart.lunarYear);
  const birthMonth = Number(chart.lunarMonth);
  let birthDay = Number(chart.lunarDay);
  const age = year - lunarBirthYear + 1;
  if (age < 1) {
    return { ok: false, reason: "분석연도가 출생 이전", age };
  }

  const yearGz = lunarYearGanZhi(year);
  const taese = gzNum(yearGz, YEAR_ZHI_NUM);
  const upper = rem(age + taese, 8, 8);

  const kasiMonth = koreaLunarMonthInfo(year, birthMonth, false);
  const useKasi = Boolean(options.useKoreaLunar) && kasiMonth;
  let dayCount;
  let monthGz;
  let dayGz;
  let calendarUsed;
  let clamped = false;
  if (useKasi) {
    dayCount = kasiMonth.days;
    const clampedK = birthDay > dayCount;
    if (clampedK) birthDay = dayCount;
    monthGz = kasiMonth.monthGz;
    const hit = koreaLunarToSolar(year, birthMonth, birthDay, false);
    dayGz = hit.ok ? hit.dayGz : null;
    calendarUsed = "kasi-table";
    clamped = clampedK;
  } else {
    let monthObj = LunarMonth.fromYm(year, birthMonth);
    if (!monthObj) {
      return { ok: false, reason: "분석연 음력 월을 구하지 못함", year, birthMonth };
    }
    dayCount = monthObj.getDayCount();
    clamped = birthDay > dayCount;
    if (clamped) birthDay = dayCount;
    const monthLunar = Lunar.fromYmd(year, birthMonth, 1);
    monthGz = monthLunar.getMonthInGanZhi();
    const dayLunar = Lunar.fromYmd(year, birthMonth, birthDay);
    dayGz = dayLunar.getDayInGanZhi();
    calendarUsed = "lunar-javascript";
  }
  if (!dayGz) return { ok: false, reason: "일진을 구하지 못함" };
  const wolgeon = gzNum(monthGz, MONTH_ZHI_NUM);
  const middle = rem(dayCount + wolgeon, 6, 6);
  const iljin = gzNum(dayGz, DAY_ZHI_NUM);
  const lower = rem(birthDay + iljin, 3, 3);

  const code = upper * 100 + middle * 10 + lower;
  const ops = buildTojeong(chart);

  return {
    ok: true,
    id: "tojeongRefine",
    analysisYear: year,
    calendar: calendarUsed,
    solarBirth: chart.solarText,
    lunarBirth: chart.lunarText,
    leapNormalized: Boolean(chart.lunarLeap),
    age,
    yearGz,
    taese,
    monthGz,
    wolgeon,
    dayCount,
    dayGz,
    iljin,
    birthDayUsed: birthDay,
    dayClamped: clamped,
    upper,
    middle,
    lower,
    guaCode: String(code).padStart(3, "0"),
    months: null,
    monthNote:
      "12개월 원문·결문은 수록하지 않음. 연간 144괘 번호만 계산. 양력 월 ≠ 음력 생월.",
    compareOps: {
      opsGuaName: ops.original,
      opsYearNum: ops.yearNum,
      note: "운영은 출생 년지·음력 월일로 64괘 이름을 파생. 개선형은 그해 태세 144괘 번호. 같은 계산이 아님.",
    },
    koreaLunarCompare: (() => {
      const kasi = koreaLunarMonthInfo(year, birthMonth, false);
      if (!kasi) return { ok: false, reason: "한국천문연구원 월 정보 없음" };
      return {
        ok: true,
        kasiDays: kasi.days,
        libDays: dayCount,
        sameMonthLength: kasi.days === dayCount,
        note: "월 길이만 대조. 144괘 원문은 수록하지 않음.",
      };
    })(),
    sources: TOJEONG_SOURCES,
    verifiedOriginalText: false,
    monthlyTextAvailable: false,
    guaSystem: {
      possibleCodes: 8 * 6 * 3,
      note: "상 1–8 · 중 1–6 · 하 1–3 → 144번호. 운영은 상·하 8괘 결합(64괘 이름). 같은 체계가 아님.",
    },
    modernLife: {
      label: "현대 생활 참고(원문·결문 아님)",
      year: `올해 세는나이 ${age}세, 태세 ${yearGz}로 상 ${upper}·중 ${middle}·하 ${lower}번입니다.`,
      pace:
        upper <= 3
          ? "한 해를 벌리기보다 이미 정한 일을 마감하는 쪽으로 읽습니다."
          : "한 가지 새 일정을 날짜로 옮기되, 같은 주에 큰 서명은 나누세요.",
      month: "월별 원문이 없어 양력 달마다 다른 괘사를 만들지 않습니다.",
    },
  };
}

/**
 * 공개 예시 한 건 재계산 — 음력 1990-1-1, 2026 → 533
 */
export function tojeongPublishedExample() {
  const chartLike = {
    lunarYear: 1990,
    lunarMonth: 1,
    lunarDay: 1,
    lunarLeap: false,
    lunarText: "음력 1990년 1월 1일",
    solarText: "1990-01-27",
    pillars: [{ zhi: "午" }],
  };
  return buildTojeongRefine(chartLike, 2026);
}
