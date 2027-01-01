import { Lunar, Solar } from "lunar-javascript";
import {
  BRANCH_ELEMENT,
  STEM_ELEMENT,
  elementBalance,
  judgeStrength,
  koDiShi,
  koDiShiOf,
  koGz,
  koNaYin,
  koShiShen,
  koWuXingPair,
  mainStem,
  specialBranches,
  tenGod,
} from "./ganzhi.js";
import { parseBirthClock } from "./birthClock.js";
import { resolveKoreaBirthInstant } from "./koreaBirthInstant.js";

const JIEQI_KO = {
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

function numberIn(value, min, max, label) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${label} 값을 다시 입력해 주세요.`);
  }
  return n;
}

function validSolar(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function pillar(label, gan, zhi, shiShen, hide, nayin, diShi) {
  const hideList = Array.isArray(hide) ? hide : String(hide || "").split(",").filter(Boolean);
  return {
    label,
    gan,
    zhi,
    ganKo: koGz(gan),
    zhiKo: koGz(zhi),
    gz: `${gan}${zhi}`,
    gzKo: koGz(`${gan}${zhi}`),
    shiShen: koShiShen(shiShen),
    hide: hideList.map((item) => koGz(item)),
    nayin: koNaYin(nayin),
    diShi: koDiShi(diShi),
    element: `${STEM_ELEMENT[gan]}${BRANCH_ELEMENT[zhi]}`,
  };
}

export function buildChart(input) {
  const year = numberIn(input.year, 1900, 2100, "연도");
  const month = numberIn(input.month, 1, 12, "월");
  const day = numberIn(input.day, 1, 31, "일");
  const clockParsed = parseBirthClock(input);
  const hourUnknown = Boolean(clockParsed.unknown);
  const hour = hourUnknown ? 12 : numberIn(clockParsed.hour, 0, 23, "시");
  const minute = hourUnknown ? 0 : numberIn(clockParsed.minute, 0, 59, "분");
  if (input.gender !== "male" && input.gender !== "female") {
    throw new Error("성별을 선택해 주세요.");
  }
  if (input.calendar === "solar" && !validSolar(year, month, day)) {
    throw new Error("양력에 없는 날짜입니다.");
  }

  let lunar;
  try {
    if (input.calendar === "lunar") {
      lunar = Lunar.fromYmdHms(year, input.leap ? -month : month, day, hour, minute, 0);
    } else {
      lunar = Solar.fromYmdHms(year, month, day, hour, minute, 0).getLunar();
    }
  } catch {
    throw new Error("생년월일을 다시 확인해 주세요. 없는 날이거나, 그해에는 없는 윤달입니다.");
  }

  const solar = lunar.getSolar();
  const birthInstant = resolveKoreaBirthInstant({
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    hour,
    minute,
    second: 0,
  });
  const wall = birthInstant.jieqiWall;
  const lunarJieqi = Solar.fromYmdHms(wall.year, wall.month, wall.day, wall.hour, wall.minute, wall.second || 0).getLunar();

  const eightCivil = lunar.getEightChar();
  eightCivil.setSect(input.yaja ? 1 : 2);
  const eightJieqi = lunarJieqi.getEightChar();
  eightJieqi.setSect(2);

  const dayStem = eightCivil.getDayGan();
  const dayBranch = eightCivil.getDayZhi();
  const yearGan = eightJieqi.getYearGan();
  const yearZhi = eightJieqi.getYearZhi();
  const monthStem = eightJieqi.getMonthGan();
  const monthZhi = eightJieqi.getMonthZhi();

  const eight = eightCivil;
  const pillars = [
    pillar("년주", yearGan, yearZhi, tenGod(dayStem, yearGan), eightJieqi.getYearHideGan(), eightJieqi.getYearNaYin(), koDiShiOf(dayStem, yearZhi)),
    pillar("월주", monthStem, monthZhi, tenGod(dayStem, monthStem), eightJieqi.getMonthHideGan(), eightJieqi.getMonthNaYin(), koDiShiOf(dayStem, monthZhi)),
    pillar("일주", dayStem, dayBranch, "일원", eightCivil.getDayHideGan(), eightCivil.getDayNaYin(), eightCivil.getDayDiShi()),
    pillar("시주", eightCivil.getTimeGan(), eightCivil.getTimeZhi(), tenGod(dayStem, eightCivil.getTimeGan()), eightCivil.getTimeHideGan(), eightCivil.getTimeNaYin(), eightCivil.getTimeDiShi()),
  ];

  const countPillars = hourUnknown ? pillars.filter((p) => p.label !== "시주") : pillars;
  const count = elementBalance(countPillars);
  const strength = judgeStrength(dayStem, count);
  const gender = input.gender === "male" ? 1 : 0;
  const yun = eightJieqi.getYun(gender);
  const cycles = yun.getDaYun(9).map((item, index) => ({
    index,
    gz: item.getGanZhi(),
    gzKo: item.getGanZhi() ? koGz(item.getGanZhi()) : "대운 전",
    startYear: item.getStartYear(),
    endYear: item.getEndYear(),
    startAge: item.getStartAge(),
    endAge: item.getEndAge(),
  }));

  const prevExact = lunarJieqi.getPrevJieQi(false);
  const termName = prevExact.getName();
  const monthGod = monthStem === dayStem ? tenGod(dayStem, mainStem(monthZhi)) : tenGod(dayStem, monthStem);
  const wallSolar = Solar.fromYmdHms(wall.year, wall.month, wall.day, wall.hour, wall.minute, wall.second || 0);
  const jieQiDays = Math.max(0, wallSolar.subtract(prevExact.getSolar()));
  const timeNotices = [
    ...birthInstant.notices,
    ...(hourUnknown ? ["출생시각 미상: 절입·대운은 정오 추정, 시주는 명식에서 뺍니다."] : []),
  ];
  // 음력 연 간지(띠) — 당사주용. 명리 년주(입춘 기준)와 설·입춘 전후에 다를 수 있음.
  const lunarYearGanZhi = lunar.getYearInGanZhi();
  const lunarYearBranch = String(lunarYearGanZhi || "").slice(-1);

  return {
    gender: input.gender,
    genderLabel: input.gender === "male" ? "남" : "여",
    yaja: Boolean(input.yaja),
    calendarLabel: input.calendar === "lunar" ? "음력" : "양력",
    leap: Boolean(input.leap),
    hourUnknown,
    clock: hourUnknown ? "시각 미입력(참고)" : `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    solar: { year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() },
    solarText: solar.toYmd(),
    lunarYear: lunar.getYear(),
    lunarYearGanZhi,
    lunarYearBranch,
    lunarMonth: Math.abs(lunar.getMonth()),
    lunarDay: lunar.getDay(),
    lunarLeap: lunar.getMonth() < 0,
    lunarText: `음력 ${lunar.getYear()}년 ${lunar.getMonth() < 0 ? "윤" : ""}${Math.abs(lunar.getMonth())}월 ${lunar.getDay()}일`,
    pillars,
    dayStem,
    dayBranch,
    dayMasterKo: koGz(dayStem),
    dayElement: STEM_ELEMENT[dayStem],
    dayWuXing: koWuXingPair(eight.getDayWuXing()),
    count,
    strength,
    xunKong: koGz(eight.getDayXunKong()),
    monthGod,
    specials: specialBranches(dayStem, eight.getDayZhi()),
    daYun: {
      forward: yun.isForward(),
      startText: `${yun.getStartYear()}년 ${yun.getStartMonth()}개월 ${yun.getStartDay()}일`,
      cycles,
    },
    jieQi: termName,
    jieQiKo: JIEQI_KO[termName] || termName,
    jieQiDays,
    eight,
    lunar,
    timeMeta: {
      utc: birthInstant.utc,
      jieqiWall: wall,
      tzStatus: birthInstant.tzStatus,
      trueSolar: false,
      notices: timeNotices,
      hostTz: birthInstant.hostTz,
    },
  };
}
