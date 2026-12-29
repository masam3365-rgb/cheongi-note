/**
 * 절기 표시 정밀 분석 — 운영 chart.js와 분리.
 *
 * lunar-javascript:
 * - getPrevJieQi(true)  = 일자만 비교(wholeDay). 절기 당일 0시부터 그 절기명.
 * - getPrevJieQi(false) = 시분초 비교. 절입 시각 전은 이전 절기.
 *
 * 사주 년주·월주(EightChar)는 getYearGanExact / getMonthGanExact 로
 * 절입 시각을 쓰므로, 운영 표시 jieQiKo(wholeDay)와 기둥이 어긋날 수 있다.
 *
 * 이 모듈은 reading.js가 import하지 않는다. 운영 기본 경로를 바꾸지 않는다.
 */
import { Solar } from "lunar-javascript";

export const JIEQI_KO = {
  立春: "입춘",
  雨水: "우수",
  惊蛰: "경칩",
  春分: "춘분",
  清明: "청명",
  谷雨: "곡우",
  立夏: "입하",
  小满: "소만",
  芒种: "망종",
  夏至: "하지",
  小暑: "소서",
  大暑: "대서",
  立秋: "입추",
  处暑: "처서",
  白露: "백로",
  秋分: "추분",
  寒露: "한로",
  霜降: "상강",
  立冬: "입동",
  小雪: "소설",
  大雪: "대설",
  冬至: "동지",
  小寒: "소한",
  大寒: "대한",
};

/** 입춘 KST (KASI 동일 판). 기문·사주 Exact 경계 검증용. */
export const KASI_LICHUN_KST = {
  1960: { month: 2, day: 5, hour: 4, minute: 23 },
  1988: { month: 2, day: 4, hour: 23, minute: 43 },
  2000: { month: 2, day: 4, hour: 21, minute: 40 },
  2024: { month: 2, day: 4, hour: 17, minute: 27 },
  2026: { month: 2, day: 4, hour: 5, minute: 2 },
  2027: { month: 2, day: 4, hour: 10, minute: 46 },
};

/** 한국천문연구원 24기 입기(KST) 2024. 출처: astro.kasi.re.kr 24기 입기 시각 1920–2100 (2026-12-17 판). 과거 표준시·서머타임 미반영, 1960–2100은 UTC+9. */
export const KASI_2024_KST = [
  { id: 23, nameKo: "소한", month: 1, day: 6, hour: 5, minute: 49 },
  { id: 24, nameKo: "대한", month: 1, day: 20, hour: 23, minute: 7 },
  { id: 1, nameKo: "입춘", month: 2, day: 4, hour: 17, minute: 27 },
  { id: 2, nameKo: "우수", month: 2, day: 19, hour: 13, minute: 13 },
  { id: 3, nameKo: "경칩", month: 3, day: 5, hour: 11, minute: 23 },
  { id: 4, nameKo: "춘분", month: 3, day: 20, hour: 12, minute: 6 },
  { id: 5, nameKo: "청명", month: 4, day: 4, hour: 16, minute: 2 },
  { id: 6, nameKo: "곡우", month: 4, day: 19, hour: 23, minute: 0 },
  { id: 7, nameKo: "입하", month: 5, day: 5, hour: 9, minute: 10 },
  { id: 8, nameKo: "소만", month: 5, day: 20, hour: 22, minute: 0 },
  { id: 9, nameKo: "망종", month: 6, day: 5, hour: 13, minute: 10 },
  { id: 10, nameKo: "하지", month: 6, day: 21, hour: 5, minute: 51 },
  { id: 11, nameKo: "소서", month: 7, day: 6, hour: 23, minute: 20 },
  { id: 12, nameKo: "대서", month: 7, day: 22, hour: 16, minute: 44 },
  { id: 13, nameKo: "입추", month: 8, day: 7, hour: 9, minute: 9 },
  { id: 14, nameKo: "처서", month: 8, day: 22, hour: 23, minute: 55 },
  { id: 15, nameKo: "백로", month: 9, day: 7, hour: 12, minute: 11 },
  { id: 16, nameKo: "추분", month: 9, day: 22, hour: 21, minute: 44 },
  { id: 17, nameKo: "한로", month: 10, day: 8, hour: 4, minute: 0 },
  { id: 18, nameKo: "상강", month: 10, day: 23, hour: 7, minute: 15 },
  { id: 19, nameKo: "입동", month: 11, day: 7, hour: 7, minute: 20 },
  { id: 20, nameKo: "소설", month: 11, day: 22, hour: 4, minute: 56 },
  { id: 21, nameKo: "대설", month: 12, day: 7, hour: 0, minute: 17 },
  { id: 22, nameKo: "동지", month: 12, day: 21, hour: 18, minute: 21 },
];

function ko(name) {
  return JIEQI_KO[name] || name;
}

export function inspectJieQi(year, month, day, hour, minute, second = 0) {
  const solar = Solar.fromYmdHms(year, month, day, hour, minute, second);
  const lunar = solar.getLunar();
  const eight = lunar.getEightChar();
  const whole = lunar.getPrevJieQi(true);
  const exact = lunar.getPrevJieQi(false);
  const nextExact = lunar.getNextJieQi(false);
  return {
    clock: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`,
    libraryWallNote: "lunar-javascript 절기 시각은 벽시계 ≈ UTC+8",
    wholeDay: {
      name: whole.getName(),
      nameKo: ko(whole.getName()),
      solar: whole.getSolar().toYmdHms(),
    },
    exact: {
      name: exact.getName(),
      nameKo: ko(exact.getName()),
      solar: exact.getSolar().toYmdHms(),
    },
    nextExact: {
      name: nextExact.getName(),
      nameKo: ko(nextExact.getName()),
      solar: nextExact.getSolar().toYmdHms(),
    },
    mismatch: whole.getName() !== exact.getName(),
    yearMonthExact: `${eight.getYear()} / ${eight.getMonth()}`,
    yearMonthByLiChunDay: `${lunar.getYearInGanZhiByLiChun()} / ${lunar.getMonthInGanZhi()}`,
  };
}

export function libraryJieQiInstants(year) {
  const solar = Solar.fromYmd(year, 6, 15);
  const table = solar.getLunar().getJieQiTable();
  const out = [];
  for (const key of Object.keys(table || {})) {
    const s = table[key];
    if (!s || typeof s.getYear !== "function") continue;
    if (s.getYear() !== year) continue;
    out.push({
      key,
      nameKo: ko(key) !== key ? ko(key) : ko(s.toString?.() || key),
      ymdhms: s.toYmdHms(),
      month: s.getMonth(),
      day: s.getDay(),
      hour: s.getHour(),
      minute: s.getMinute(),
      second: s.getSecond(),
    });
  }
  return out.sort((a, b) => a.ymdhms.localeCompare(b.ymdhms));
}

/** 라이브러리 UTC+8 시각 + 1시간 ≈ KASI KST(UTC+9). 초는 버리고 분 비교. */
export function compareLibraryToKasi2024() {
  const lib = libraryJieQiInstants(2024);
  const rows = [];
  for (const k of KASI_2024_KST) {
    const libHit = lib.find((x) => x.month === k.month && x.day === k.day) ||
      lib.find((x) => (JIEQI_KO[x.key] || x.nameKo) === k.nameKo);
    let deltaMin = null;
    let libKst = null;
    if (libHit) {
      const libMin = libHit.hour * 60 + libHit.minute;
      const kasiMin = k.hour * 60 + k.minute;
      libKst = libMin + 60;
      deltaMin = libKst - kasiMin;
      if (deltaMin > 720) deltaMin -= 1440;
      if (deltaMin < -720) deltaMin += 1440;
    }
    rows.push({
      nameKo: k.nameKo,
      kasiKst: `${k.month}-${k.day} ${String(k.hour).padStart(2, "0")}:${String(k.minute).padStart(2, "0")}`,
      libraryUtc8: libHit?.ymdhms || "없음",
      libraryPlus1hAsKst: libKst == null ? "—" : `${Math.floor(libKst / 60) % 24}:${String(libKst % 60).padStart(2, "0")}`,
      deltaMin,
      pass: deltaMin != null && Math.abs(deltaMin) <= 1,
    });
  }
  return {
    source: "한국천문연구원 24기 입기 시각(1920-2100), 2026-12-17 판, KST. 서머타임·과거 자오선 미반영.",
    rows,
    pass: rows.filter((r) => r.pass).length,
    fail: rows.filter((r) => !r.pass).length,
  };
}

/**
 * 연도별 입춘: 라이브러리 UTC+8 vs KASI KST(+1h).
 * 기문·육임은 운영 chart.jieQi(일자 단위)를 쓰고, 사주 년월주는 Exact.
 */
export function compareLichunYears() {
  const rows = [];
  for (const [yearStr, k] of Object.entries(KASI_LICHUN_KST)) {
    const year = Number(yearStr);
    const lib = libraryJieQiInstants(year).find((x) => x.key === "立春");
    let deltaMin = null;
    if (lib) {
      const libKstMin = lib.hour * 60 + lib.minute + 60;
      const kasiMin = k.hour * 60 + k.minute;
      deltaMin = libKstMin - kasiMin;
      if (deltaMin > 720) deltaMin -= 1440;
      if (deltaMin < -720) deltaMin += 1440;
    }
    const before = inspectJieQi(year, k.month, k.day, Math.max(0, k.hour - 10), 0);
    const kstWallApproxHour = k.hour - 1;
    const atLib = inspectJieQi(year, lib?.month || k.month, lib?.day || k.day, lib?.hour || 0, lib?.minute || 0, lib?.second || 0);
    rows.push({
      year,
      kasiKst: `${k.month}-${k.day} ${String(k.hour).padStart(2, "0")}:${String(k.minute).padStart(2, "0")}`,
      libraryUtc8: lib?.ymdhms || "없음",
      deltaMin,
      pass: deltaMin != null && Math.abs(deltaMin) <= 1,
      morningYearMonthExact: before.yearMonthExact,
      morningJieqiWhole: before.wholeDay.nameKo,
      morningJieqiExact: before.exact.nameKo,
      atLibExact: atLib.yearMonthExact,
    });
  }
  return {
    source: "KASI 24기 입기 시각, 입춘. 1960은 KASI가 UTC+9로 표기(서머타임·+8:30 미반영).",
    rows,
    pass: rows.filter((r) => r.pass).length,
    fail: rows.filter((r) => !r.pass).length,
  };
}

/** 양력 중순 월주·달력 연도와 절입(입춘) Exact 년주를 구분. 운영 yearGanzhi(7/1)는 바꾸지 않음. */
export function inspectCalendarVsJieqiYear(year, month, day) {
  const solar = Solar.fromYmd(year, month, day);
  const eight = solar.getLunar().getEightChar();
  const july = Solar.fromYmd(year, 7, 1).getLunar().getEightChar();
  const lichun = KASI_LICHUN_KST[year];
  const beforeLichun = Boolean(
    lichun && (month < lichun.month || (month === lichun.month && day < lichun.day)),
  );
  return {
    date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    midMonthZhi: eight.getMonthZhi(),
    midMonthGan: eight.getMonthGan(),
    exactYearGanZhi: `${eight.getYearGan()}${eight.getYearZhi()}`,
    calendarJulyYearGanZhi: `${july.getYearGan()}${july.getYearZhi()}`,
    lichunKst: lichun || null,
    beforeLichun,
    note: beforeLichun
      ? "입춘 이전. 절입 세운은 전년 년주 후보. 운영 세운 글자는 그해 7월 1일 년주(달력 연)를 쓸 수 있음."
      : "입춘 이후. 절입 세운과 달력 연 년주가 같아야 함.",
  };
}

/**
 * 개선형 합충용. 양력 월 중순 하루로 세운·월주를 같이 읽는다.
 * 운영 yearGanzhi(7/1)·점수는 바꾸지 않는다.
 */
export function jieqiLuckAtMidMonth(year, month, day = 15) {
  const info = inspectCalendarVsJieqiYear(year, month, day);
  const solar = Solar.fromYmd(year, month, day);
  const eight = solar.getLunar().getEightChar();
  const yearGan = eight.getYearGan();
  const yearZhi = eight.getYearZhi();
  const monthGan = eight.getMonthGan();
  const monthZhi = eight.getMonthZhi();
  return {
    ...info,
    yearGan,
    yearZhi,
    monthGan,
    monthZhi,
    yearGz: `${yearGan}${yearZhi}`,
    monthGz: `${monthGan}${monthZhi}`,
    solarSpan: `양력 ${year}년 ${month}월 1일–말일`,
    basis: `세운·월주 모두 양력 ${year}년 ${month}월 ${day}일(중순) Exact`,
    customerNote: info.beforeLichun
      ? `제목의 ${month}월은 ${year}년 달력 월 전체입니다. 중순 기준 절입 세운은 ${yearGan}${yearZhi}(입춘 전)이며, 달력 연 글자로 합충을 읽지 않습니다.`
      : `제목의 ${month}월은 ${year}년 달력 월 전체입니다. 중순 기준 절입 세운은 ${yearGan}${yearZhi}입니다.`,
  };
}
