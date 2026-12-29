import { koGz } from "./ganzhi.js";

export const MONTH_BASIS_NOTE =
  "본 월별 운세는 현대인의 편의를 위해 양력 1~12월 제목을 쓰되, 월주 간지는 해당 양력 월 15일의 절기 월로 계산합니다. 입춘 전(대개 양력 1월~2월 초)은 전년도 세운·축월에 속할 수 있어, 달력 연도와 절기 연도를 구분해 읽습니다.";

function pad(value) {
  return String(value).padStart(2, "0");
}

function lastDay(year, month) {
  return new Date(year, month, 0).getDate();
}

export function monthMeta(year, month, gan, zhi) {
  const gz = `${gan}${zhi}`;
  const gzKo = koGz(gz);
  const solarRange = `${year}.${pad(month)}.01 ~ ${pad(month)}.${pad(lastDay(year, month))}`;
  const jieqiLabel = `${gzKo}월(${gz}月)`;
  return {
    year,
    month,
    gan,
    zhi,
    gz,
    gzKo,
    solarRange,
    jieqiLabel,
    heading: `${year}년 ${month}월 운세 (양력 ${solarRange} / 음력 및 간지 월 ${jieqiLabel} 기준)`,
    shortLabel: `${month}월 · ${jieqiLabel}`,
  };
}
