/**
 * 대운 기산 독립 계산. lunar-javascript getYun(gender) 기본 sect=1과 같은 식:
 * 양남음녀 순행, 음남양녀 역행.
 * 3일=1년, 1일=4개월, 1시진=10일.
 * 운영 학파(sect 2 분 단위 4320)는 쓰지 않음 — 변경은 별도 승인.
 */
import { Solar } from "lunar-javascript";

function solarParts(s) {
  return {
    year: s.getYear(),
    month: s.getMonth(),
    day: s.getDay(),
    hour: s.getHour(),
    minute: s.getMinute(),
    second: s.getSecond(),
  };
}

function timeZhiIndex(solar) {
  if (solar.getHour() === 23) return 11;
  const hm = solar.toYmdHms().substring(11, 16);
  let x = 1;
  for (let i = 1; i < 22; i += 2) {
    const a = `${i < 10 ? "0" : ""}${i}:00`;
    const b = `${i + 1 < 10 ? "0" : ""}${i + 1}:59`;
    if (hm >= a && hm <= b) return x;
    x += 1;
  }
  return 0;
}

/**
 * @param {{ year:number, month:number, day:number, hour:number, minute:number }} wall 절입용 UTC+8 벽
 * @param {"male"|"female"} gender
 */
export function independentDaYunFromWall(wall, gender) {
  const lunar = Solar.fromYmdHms(wall.year, wall.month, wall.day, wall.hour, wall.minute, wall.second || 0).getLunar();
  const eight = lunar.getEightChar();
  eight.setSect(2);
  const yang = lunar.getYearGanIndexExact() % 2 === 0;
  const man = gender === "male";
  const forward = (yang && man) || (!yang && !man);
  const prev = lunar.getPrevJie();
  const next = lunar.getNextJie();
  const current = lunar.getSolar();
  const start = forward ? current : prev.getSolar();
  const end = forward ? next.getSolar() : current;
  const endIdx = timeZhiIndex(end);
  const startIdx = timeZhiIndex(start);
  let hourDiff = endIdx - startIdx;
  let dayDiff = end.subtract(start);
  if (hourDiff < 0) {
    hourDiff += 12;
    dayDiff -= 1;
  }
  const monthDiff = Math.floor((hourDiff * 10) / 30);
  let month = dayDiff * 4 + monthDiff;
  let day = hourDiff * 10 - monthDiff * 30;
  const year = Math.floor(month / 12);
  month = month - year * 12;
  const yun = eight.getYun(gender === "male" ? 1 : 0);
  return {
    school: "양남음녀 순행·음남양녀 역행. 3일=1년·1일=4개월·1시진=10일 (lunar-javascript getYun sect 1).",
    sect2Note: "sect 2(분 단위 4320분=1년)는 채택하지 않음.",
    yearGan: eight.getYearGan(),
    yangYear: yang,
    forward,
    startYear: year,
    startMonth: month,
    startDay: day,
    lib: {
      forward: yun.isForward(),
      startYear: yun.getStartYear(),
      startMonth: yun.getStartMonth(),
      startDay: yun.getStartDay(),
      startSolar: yun.getStartSolar().toYmd(),
    },
    match:
      yun.isForward() === forward &&
      yun.getStartYear() === year &&
      yun.getStartMonth() === month &&
      yun.getStartDay() === day,
    wall: solarParts(current),
    prevJie: prev.getName(),
    nextJie: next.getName(),
  };
}
