/**
 * 한국 음력 — KASI 달력자료 표 + korean-lunar-calendar(KARI 표 주장, 1000–2050).
 * 운영 chart.js / lunar-javascript 를 바꾸지 않는다.
 * 전 연도 하루 가산 보정 없음. 표·라이브러리 밖은 미지원.
 *
 * 달력 변환과 출생시각(표준시·서머타임)은 분리한다.
 */

import KoreanLunarCalendar from "korean-lunar-calendar";
import { STEMS, BRANCHES } from "./ganzhi.js";

const YEAR_GZ = {
  2023: "癸卯",
  2024: "甲辰",
  2025: "乙巳",
  2026: "丙午",
  2027: "丁未",
};

/** 대=30 소=29. solarYmd = 음력 1일의 양력. */
const MONTHS = [
  // 2023 계묘 (윤2월)
  { ly: 2023, m: 1, leap: false, days: 29, y: 2023, mo: 1, d: 22, mgz: "甲寅", dgz: "庚辰" },
  { ly: 2023, m: 2, leap: false, days: 30, y: 2023, mo: 2, d: 20, mgz: "乙卯", dgz: "己酉" },
  { ly: 2023, m: 2, leap: true, days: 29, y: 2023, mo: 3, d: 22, mgz: "己卯", dgz: null },
  { ly: 2023, m: 3, leap: false, days: 30, y: 2023, mo: 4, d: 20, mgz: "丙辰", dgz: "戊申" },
  { ly: 2023, m: 4, leap: false, days: 29, y: 2023, mo: 5, d: 20, mgz: "丁巳", dgz: "戊寅" },
  { ly: 2023, m: 5, leap: false, days: 30, y: 2023, mo: 6, d: 18, mgz: "戊午", dgz: "丁未" },
  { ly: 2023, m: 6, leap: false, days: 29, y: 2023, mo: 7, d: 18, mgz: "己未", dgz: "丁丑" },
  { ly: 2023, m: 7, leap: false, days: 30, y: 2023, mo: 8, d: 16, mgz: "庚申", dgz: "丙午" },
  { ly: 2023, m: 8, leap: false, days: 30, y: 2023, mo: 9, d: 15, mgz: "辛酉", dgz: "丙子" },
  { ly: 2023, m: 9, leap: false, days: 29, y: 2023, mo: 10, d: 15, mgz: "壬戌", dgz: "丙午" },
  { ly: 2023, m: 10, leap: false, days: 30, y: 2023, mo: 11, d: 13, mgz: "癸亥", dgz: "乙亥" },
  { ly: 2023, m: 11, leap: false, days: 29, y: 2023, mo: 12, d: 13, mgz: "甲子", dgz: "乙巳" },
  { ly: 2023, m: 12, leap: false, days: 30, y: 2024, mo: 1, d: 11, mgz: "乙丑", dgz: "甲戌" },
  // 2024
  { ly: 2024, m: 1, leap: false, days: 29, y: 2024, mo: 2, d: 10, mgz: "丙寅", dgz: "甲辰" },
  { ly: 2024, m: 2, leap: false, days: 30, y: 2024, mo: 3, d: 10, mgz: "丁卯", dgz: "癸酉" },
  { ly: 2024, m: 3, leap: false, days: 29, y: 2024, mo: 4, d: 9, mgz: "戊辰", dgz: "癸卯" },
  { ly: 2024, m: 4, leap: false, days: 29, y: 2024, mo: 5, d: 8, mgz: "己巳", dgz: "壬申" },
  { ly: 2024, m: 5, leap: false, days: 30, y: 2024, mo: 6, d: 6, mgz: "庚午", dgz: "辛丑" },
  { ly: 2024, m: 6, leap: false, days: 29, y: 2024, mo: 7, d: 6, mgz: "辛未", dgz: "辛未" },
  { ly: 2024, m: 7, leap: false, days: 30, y: 2024, mo: 8, d: 4, mgz: "壬申", dgz: "庚子" },
  { ly: 2024, m: 8, leap: false, days: 30, y: 2024, mo: 9, d: 3, mgz: "癸酉", dgz: "庚午" },
  { ly: 2024, m: 9, leap: false, days: 29, y: 2024, mo: 10, d: 3, mgz: "甲戌", dgz: "庚子" },
  { ly: 2024, m: 10, leap: false, days: 30, y: 2024, mo: 11, d: 1, mgz: "乙亥", dgz: "己巳" },
  { ly: 2024, m: 11, leap: false, days: 30, y: 2024, mo: 12, d: 1, mgz: "丙子", dgz: "己亥" },
  { ly: 2024, m: 12, leap: false, days: 29, y: 2024, mo: 12, d: 31, mgz: "丁丑", dgz: "己巳" },
  // 2025 윤6
  { ly: 2025, m: 1, leap: false, days: 30, y: 2025, mo: 1, d: 29, mgz: "戊寅", dgz: "戊戌" },
  { ly: 2025, m: 2, leap: false, days: 29, y: 2025, mo: 2, d: 28, mgz: "己卯", dgz: "戊辰" },
  { ly: 2025, m: 3, leap: false, days: 30, y: 2025, mo: 3, d: 29, mgz: "庚辰", dgz: "丁酉" },
  { ly: 2025, m: 4, leap: false, days: 29, y: 2025, mo: 4, d: 28, mgz: "辛巳", dgz: "丁卯" },
  { ly: 2025, m: 5, leap: false, days: 29, y: 2025, mo: 5, d: 27, mgz: "壬午", dgz: "丙申" },
  { ly: 2025, m: 6, leap: false, days: 30, y: 2025, mo: 6, d: 25, mgz: "癸未", dgz: "乙丑" },
  { ly: 2025, m: 6, leap: true, days: 29, y: 2025, mo: 7, d: 25, mgz: "乙未", dgz: null },
  { ly: 2025, m: 7, leap: false, days: 30, y: 2025, mo: 8, d: 23, mgz: "甲申", dgz: "甲子" },
  { ly: 2025, m: 8, leap: false, days: 29, y: 2025, mo: 9, d: 22, mgz: "乙酉", dgz: "甲午" },
  { ly: 2025, m: 9, leap: false, days: 30, y: 2025, mo: 10, d: 21, mgz: "丙戌", dgz: "癸亥" },
  { ly: 2025, m: 10, leap: false, days: 30, y: 2025, mo: 11, d: 20, mgz: "丁亥", dgz: "癸巳" },
  { ly: 2025, m: 11, leap: false, days: 30, y: 2025, mo: 12, d: 20, mgz: "戊子", dgz: "癸亥" },
  { ly: 2025, m: 12, leap: false, days: 29, y: 2026, mo: 1, d: 19, mgz: "己丑", dgz: "癸巳" },
  // 2026
  { ly: 2026, m: 1, leap: false, days: 30, y: 2026, mo: 2, d: 17, mgz: "庚寅", dgz: "壬戌" },
  { ly: 2026, m: 2, leap: false, days: 29, y: 2026, mo: 3, d: 19, mgz: "辛卯", dgz: "壬辰" },
  { ly: 2026, m: 3, leap: false, days: 30, y: 2026, mo: 4, d: 17, mgz: "壬辰", dgz: "辛酉" },
  { ly: 2026, m: 4, leap: false, days: 29, y: 2026, mo: 5, d: 17, mgz: "癸巳", dgz: "辛卯" },
  { ly: 2026, m: 5, leap: false, days: 29, y: 2026, mo: 6, d: 15, mgz: "甲午", dgz: "庚申" },
  { ly: 2026, m: 6, leap: false, days: 30, y: 2026, mo: 7, d: 14, mgz: "乙未", dgz: "己丑" },
  { ly: 2026, m: 7, leap: false, days: 29, y: 2026, mo: 8, d: 13, mgz: "丙申", dgz: "己未" },
  { ly: 2026, m: 8, leap: false, days: 30, y: 2026, mo: 9, d: 11, mgz: "丁酉", dgz: "戊子" },
  { ly: 2026, m: 9, leap: false, days: 29, y: 2026, mo: 10, d: 11, mgz: "戊戌", dgz: "戊午" },
  { ly: 2026, m: 10, leap: false, days: 30, y: 2026, mo: 11, d: 9, mgz: "己亥", dgz: "丁亥" },
  { ly: 2026, m: 11, leap: false, days: 30, y: 2026, mo: 12, d: 9, mgz: "庚子", dgz: "丁巳" },
  { ly: 2026, m: 12, leap: false, days: 30, y: 2027, mo: 1, d: 8, mgz: "辛丑", dgz: "丁亥" },
  // 2027 정미 — 정월 초하루 = 양력 2월 7일 (소 29, 임인, 정사)
  { ly: 2027, m: 1, leap: false, days: 29, y: 2027, mo: 2, d: 7, mgz: "壬寅", dgz: "丁巳" },
  { ly: 2027, m: 2, leap: false, days: 30, y: 2027, mo: 3, d: 8, mgz: "癸卯", dgz: "丙戌" },
  { ly: 2027, m: 3, leap: false, days: 29, y: 2027, mo: 4, d: 7, mgz: "甲辰", dgz: "丙辰" },
  { ly: 2027, m: 4, leap: false, days: 30, y: 2027, mo: 5, d: 6, mgz: "乙巳", dgz: "乙酉" },
  { ly: 2027, m: 5, leap: false, days: 29, y: 2027, mo: 6, d: 5, mgz: "丙午", dgz: "乙卯" },
  { ly: 2027, m: 6, leap: false, days: 29, y: 2027, mo: 7, d: 4, mgz: "丁未", dgz: "甲申" },
  { ly: 2027, m: 7, leap: false, days: 30, y: 2027, mo: 8, d: 2, mgz: "戊申", dgz: "癸丑" },
  { ly: 2027, m: 8, leap: false, days: 29, y: 2027, mo: 9, d: 1, mgz: "己酉", dgz: "癸未" },
  { ly: 2027, m: 9, leap: false, days: 29, y: 2027, mo: 9, d: 30, mgz: "庚戌", dgz: "壬子" },
  { ly: 2027, m: 10, leap: false, days: 30, y: 2027, mo: 10, d: 29, mgz: "辛亥", dgz: "辛巳" },
  { ly: 2027, m: 11, leap: false, days: 30, y: 2027, mo: 11, d: 28, mgz: "壬子", dgz: "辛亥" },
  { ly: 2027, m: 12, leap: false, days: 30, y: 2027, mo: 12, d: 28, mgz: "癸丑", dgz: "辛巳" },
];

export const KOREA_LUNAR_META = {
  source: "한국천문연구원 달력자료 https://astro.kasi.re.kr/kor/life/post/calendarData",
  library: "korean-lunar-calendar (MIT, KARI/KASI 표 주장) https://github.com/usingsky/korean_lunar_calendar_js",
  officialNote:
    "2027년 자료는 월력요항 공식 발표 전 달력자료(V1.0a, 2026-06-30). 음력 1/1=양력 2027-02-07.",
  tableSolar: { from: "2023-01-22", to: "2028-01-26" },
  librarySolar: { from: "1000-02-13", to: "2050-12-31" },
  goal: "1900–2100",
  completeYears: "2023–2027 KASI 표와 라이브러리 교차(초하루). 그 외 1000–2050은 라이브러리(샘플 대조). 2051–2100 미지원.",
  timeSeparate: "구 표준시·서머타임은 koreaCivilTime/TIME_MODE. 음력 날짜 변환과 섞지 않음.",
  unsupported: ["2051–2100", "합삭 시각 자체 계산", "운영 chart.js 교체"],
  noPlusOneHack: true,
};

function jd(y, m, d) {
  return Date.UTC(y, m - 1, d) / 86400000;
}

function fromJd(n) {
  const dt = new Date(n * 86400000);
  return { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

function gzIndex(gz) {
  if (!gz || gz.length < 2) return null;
  const s = STEMS.indexOf(gz[0]);
  const b = BRANCHES.indexOf(gz[1]);
  if (s < 0 || b < 0) return null;
  for (let i = 0; i < 60; i += 1) {
    if (i % 10 === s && i % 12 === b) return i;
  }
  return null;
}

function gzAt(gz, offset) {
  const i = gzIndex(gz);
  if (i == null) return null;
  const n = ((i + offset) % 60 + 60) % 60;
  return `${STEMS[n % 10]}${BRANCHES[n % 12]}`;
}

function fillDay1Gz() {
  MONTHS.forEach((row, idx) => {
    if (row.dgz) return;
    const prev = MONTHS[idx - 1];
    if (!prev?.dgz) return;
    row.dgz = gzAt(prev.dgz, prev.days);
    row.dgzDerived = true;
  });
}
fillDay1Gz();

function withEnd(row) {
  const start = jd(row.y, row.mo, row.d);
  return { ...row, start, end: start + row.days - 1 };
}

const ROWS = MONTHS.map(withEnd);

export function koreaLunarSupported(solarY, solarM, solarD) {
  const n = jd(solarY, solarM, solarD);
  return n >= ROWS[0].start && n <= ROWS[ROWS.length - 1].end;
}

export function solarToKoreaLunar(solarY, solarM, solarD) {
  const n = jd(solarY, solarM, solarD);
  const row = ROWS.find((r) => n >= r.start && n <= r.end);
  if (!row) {
    return {
      ok: false,
      reason: "KASI 표 범위 밖",
      support: KOREA_LUNAR_META.supportSolar,
    };
  }
  const day = n - row.start + 1;
  return {
    ok: true,
    source: "kasi-table",
    lunarYear: row.ly,
    lunarYearGz: YEAR_GZ[row.ly],
    lunarMonth: row.m,
    leap: row.leap,
    lunarDay: day,
    daysInMonth: row.days,
    monthGz: row.mgz,
    dayGz: gzAt(row.dgz, day - 1),
    solar: { year: solarY, month: solarM, day: solarD },
  };
}

export function koreaLunarToSolar(lunarYear, lunarMonth, lunarDay, leap = false) {
  const row = ROWS.find((r) => r.ly === lunarYear && r.m === lunarMonth && r.leap === Boolean(leap));
  if (!row) return { ok: false, reason: "해당 음력 월이 표에 없음" };
  const day = Number(lunarDay);
  if (!Number.isInteger(day) || day < 1 || day > row.days) {
    return { ok: false, reason: "음력 일자가 그 달 일수를 벗어남", days: row.days };
  }
  const s = fromJd(row.start + day - 1);
  return {
    ok: true,
    source: "kasi-table",
    solar: { year: s.y, month: s.mo, day: s.d },
    lunarYear,
    lunarMonth,
    leap: Boolean(leap),
    lunarDay: day,
    daysInMonth: row.days,
    monthGz: row.mgz,
    dayGz: gzAt(row.dgz, day - 1),
  };
}

export function koreaLunarMonthInfo(lunarYear, lunarMonth, leap = false) {
  const row = ROWS.find((r) => r.ly === lunarYear && r.m === lunarMonth && r.leap === Boolean(leap));
  if (!row) return null;
  return {
    lunarYear,
    lunarMonth,
    leap: row.leap,
    days: row.days,
    monthGz: row.mgz,
    day1Gz: row.dgz,
    solarStart: { year: row.y, month: row.mo, day: row.d },
  };
}

export function listKoreaNewMoons(lunarYear) {
  return ROWS.filter((r) => r.ly === lunarYear).map((r) => ({
    month: r.m,
    leap: r.leap,
    days: r.days,
    solar: `${r.y}-${String(r.mo).padStart(2, "0")}-${String(r.d).padStart(2, "0")}`,
    monthGz: r.mgz,
    day1Gz: r.dgz,
  }));
}

export { MONTHS as KASI_LUNAR_MONTHS };

/**
 * 넓은 범위 변환. 표 안이면 KASI 표와 대조 상태를 붙인다.
 * 1900–2100 전체를 완료로 표시하지 않는다.
 */
export function solarToKoreaLunarWide(solarY, solarM, solarD) {
  if (solarY > 2050 || (solarY === 2050 && solarM === 12 && solarD > 31)) {
    return { ok: false, status: "unsupported", reason: "2050 이후는 라이브러리·KASI 표 없음" };
  }
  if (solarY < 1000) {
    return { ok: false, status: "unsupported", reason: "korean-lunar-calendar 하한 1000년" };
  }
  const cal = new KoreanLunarCalendar();
  const ok = cal.setSolarDate(Number(solarY), Number(solarM), Number(solarD));
  if (!ok) {
    return { ok: false, status: "unsupported", reason: "라이브러리가 거부한 날짜" };
  }
  const L = cal.getLunarCalendar();
  const gap = cal.getChineseGapja?.() || {};
  let status = "library-kari";
  let table = null;
  if (koreaLunarSupported(solarY, solarM, solarD)) {
    table = solarToKoreaLunar(solarY, solarM, solarD);
    if (table.ok) {
      const match =
        table.lunarYear === L.year &&
        table.lunarMonth === L.month &&
        table.lunarDay === L.day &&
        table.leap === Boolean(L.intercalation);
      status = match ? "kasi-table-verified" : "mismatch-table";
    }
  }
  return {
    ok: true,
    status,
    source: "korean-lunar-calendar",
    lunarYear: L.year,
    lunarMonth: L.month,
    leap: Boolean(L.intercalation),
    lunarDay: L.day,
    yearGz: gap.year || "",
    monthGz: gap.month || "",
    dayGz: gap.day || "",
    solar: { year: solarY, month: solarM, day: solarD },
    table,
  };
}

export function koreaLunarToSolarWide(lunarYear, lunarMonth, lunarDay, leap = false) {
  const cal = new KoreanLunarCalendar();
  const ok = cal.setLunarDate(Number(lunarYear), Number(lunarMonth), Number(lunarDay), Boolean(leap));
  if (!ok) return { ok: false, status: "unsupported", reason: "음력 날짜를 라이브러리가 거부" };
  const s = cal.getSolarCalendar();
  return {
    ok: true,
    status: "library-kari",
    solar: { year: s.year, month: s.month, day: s.day },
    lunarYear,
    lunarMonth,
    leap: Boolean(leap),
    lunarDay,
  };
}
