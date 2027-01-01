/**
 * 건강운의 오행·오장육부 상징 해석.
 * 개수는 chart.count(천간·지지)만 사용한다. 건강 점수·장기 기능·질병은 만들지 않는다.
 */

import { BRANCH_ELEMENT, STEM_ELEMENT, koGz, lastHangul } from "./ganzhi.js";
import { yongsinSummary } from "./natalChartBoard.js";

const ORDER = ["목", "화", "토", "금", "수"];

export const ORGAN_SYMBOL = {
  목: { han: "木", organs: "간장·담낭·눈·근육·힘줄" },
  화: { han: "火", organs: "심장·소장·혀·혈맥" },
  토: { han: "土", organs: "비장·위장·소화·영양" },
  금: { han: "金", organs: "폐장·대장·코·피부·호흡" },
  수: { han: "水", organs: "신장·방광·귀·뼈·비뇨기" },
};

const LIFE = {
  목: "가벼운 움직임과 환기",
  화: "온기와 저녁의 쉼",
  토: "끼니 시각을 고르게 두는 일",
  금: "숨을 고르고 할 일을 줄이는 시간",
  수: "수분과 밤잠",
};

const KO_STEM_EL = {
  갑: "목",
  을: "목",
  병: "화",
  정: "화",
  무: "토",
  기: "토",
  경: "금",
  신: "금",
  임: "수",
  계: "수",
};

const SEASON_BY_ZHI = {
  寅: "봄",
  卯: "봄",
  辰: "환절",
  巳: "여름",
  午: "여름",
  未: "환절",
  申: "가을",
  酉: "가을",
  戌: "환절",
  亥: "겨울",
  子: "겨울",
  丑: "환절",
  인: "봄",
  묘: "봄",
  진: "환절",
  사: "여름",
  오: "여름",
  미: "환절",
  신: "가을",
  유: "가을",
  술: "환절",
  해: "겨울",
  자: "겨울",
  축: "환절",
};

const SEASON_EL = { 봄: "목", 여름: "화", 가을: "금", 겨울: "수", 환절: "토" };
const EL_HAN = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };

/** 일간은 일주의 천간만. 무신일이면 무토(戊土)이고, 일지 오행을 붙인 토금이 아니다. */
export function dayMasterLabel(chart) {
  const ko = chart?.dayMasterKo || "";
  const el = chart?.dayElement || "";
  const hanStem = chart?.dayStem || "";
  const hanEl = EL_HAN[el] || "";
  if (ko && el && hanStem && hanEl) return `${ko}${el}(${hanStem}${hanEl})`;
  if (ko && el) return `${ko}${el}`;
  return "";
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function countsOf(chart) {
  const count = chart?.count || {};
  return ORDER.map((el) => ({
    el,
    han: ORGAN_SYMBOL[el].han,
    organs: ORGAN_SYMBOL[el].organs,
    n: Number(count[el]) || 0,
  }));
}

function placeOf(rows) {
  const nums = rows.map((r) => r.n);
  const max = Math.max(...nums);
  const min = Math.min(...nums);
  return rows.map((row) => {
    let place = "그 사이";
    if (max === min) place = "고르게 분포";
    else if (row.n === max) place = "상대적으로 많음";
    else if (row.n === min) place = "상대적으로 적음";
    return { ...row, place };
  });
}

function elName(el) {
  if (!el || el === "—") return "—";
  const han = EL_HAN[el];
  return han ? `${el}(${han})` : el;
}

function countText(rows) {
  return rows.map((r) => `${elName(r.el)} ${r.n}`).join(" · ");
}

function cycleFor(chart, year) {
  return (chart?.daYun?.cycles || []).find(
    (c) => c?.gz && Number(year) >= Number(c.startYear) && Number(year) <= Number(c.endYear),
  );
}

function elementOfGz(gz) {
  const gan = String(gz || "")[0];
  const zhi = String(gz || "")[1];
  return {
    stem: STEM_ELEMENT[gan] || "",
    branch: BRANCH_ELEMENT[zhi] || "",
  };
}

function sideOf(el, fav, unfav) {
  if (!el) return "계산된 자리";
  if (fav.includes(el)) return "전통적으로 도움이 되는 쪽";
  if (unfav.includes(el)) return "전통적으로 과하면 부담이 되는 쪽";
  return "그 사이";
}

function hideTally(chart) {
  const tally = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  let seen = 0;
  for (const pillar of chart?.pillars || []) {
    if (chart?.hourUnknown && pillar.label === "시주") continue;
    for (const stem of pillar.hide || []) {
      const el = KO_STEM_EL[stem];
      if (!el) continue;
      tally[el] += 1;
      seen += 1;
    }
  }
  return seen ? tally : null;
}

function seasonBuckets(months) {
  const buckets = { 봄: [], 여름: [], 가을: [], 겨울: [], 환절: [] };
  for (const month of months || []) {
    const season = SEASON_BY_ZHI[month?.zhi] || SEASON_BY_ZHI[month?.zhiKo];
    if (!season) continue;
    buckets[season].push(month);
  }
  return buckets;
}

function jieqiMonthLabel(month) {
  const branch = month?.zhi ? koGz(month.zhi) : month?.zhiKo || "";
  return branch ? `${month.month}월(${branch}월)` : `${month.month}월`;
}

function lastJong(word) {
  const ch = lastHangul(word);
  if (!ch) return null;
  return (ch.charCodeAt(0) - 0xac00) % 28;
}

function eulReul(word) {
  const jong = lastJong(word);
  if (jong == null) return "를";
  return jong === 0 ? "를" : "을";
}

function eunNeun(word) {
  const jong = lastJong(word);
  if (jong == null) return "은";
  return jong === 0 ? "는" : "은";
}

function iGa(word) {
  const jong = lastJong(word);
  if (jong == null) return "이";
  return jong === 0 ? "가" : "이";
}

function ageAdvice(age, yong) {
  const life = LIFE[yong] || "수면과 끼니의 시각";
  const obj = `${life}${eulReul(life)}`;
  const who = Number.isFinite(age) ? `${age}세 전후` : "지금의 나이대";
  if (!Number.isFinite(age) || age < 35) {
    return `${who}에는 보완 기운에 맞춰 ${obj} 하루 규칙으로 두기 좋습니다. 양을 갑자기 늘리기보다 지금 지키는 리듬을 먼저 보세요.`;
  }
  if (age < 50) {
    return `${who}에는 하루가 바빠도 ${obj} 빼지 않는 편이 이 명식의 보완 방향과 맞습니다.`;
  }
  if (age < 65) {
    return `${who}에는 환절기에 일정을 조금 줄이고, ${obj} 먼저 지키는 생활이 맞습니다.`;
  }
  return `${who}에는 하루 순서와 숨 고를 시간을 먼저 두고, ${obj} 서두르지 않는 속도로 이어 가세요.`;
}

/**
 * @returns {{
 *   rows: Array<{el:string, han:string, organs:string, n:number, place:string}>,
 *   traditional: string[],
 *   personal: string[],
 *   yearFlow: string[],
 *   modern: string[],
 *   brief: string[],
 * }}
 */
export function buildHealthElementReading(chart, options = {}) {
  const year = Number(options.year) || Number(chart?.solar?.year) || 2027;
  const rows = placeOf(countsOf(chart));
  const ys = yongsinSummary(chart);
  const fav = String(ys.hee || "")
    .split(/[·,/\s]+/)
    .filter((el) => el && el !== "—");
  const unfav = String(ys.gi || "")
    .split(/[·,/\s]+/)
    .filter((el) => el && el !== "—");
  const roles = chart?.strength?.roles || {};
  const monthPillar = (chart?.pillars || []).find((p) => p.label === "월주");
  const monthSeason = SEASON_BY_ZHI[monthPillar?.zhi] || SEASON_BY_ZHI[monthPillar?.zhiKo] || "";
  const age = chart?.solar?.year ? year - Number(chart.solar.year) + 1 : null;
  const many = rows.filter((r) => r.place === "상대적으로 많음");
  const few = rows.filter((r) => r.place === "상대적으로 적음");
  const yong = fav[0] || "";
  const hides = hideTally(chart);

  const traditional = [
    "아래 배속은 전통 명리학과 한의학에서 오행을 몸자리에 상징적으로 대응시킨 관계입니다. 검사 결과나 병명이 아닙니다.",
    "목(木)은 간장·담낭·눈·근육·힘줄, 화(火)는 심장·소장·혀·혈맥, 토(土)는 비장·위장·소화·영양, 금(金)은 폐장·대장·코·피부·호흡, 수(水)는 신장·방광·귀·뼈·비뇨기의 상징으로 읽어 왔습니다.",
    "오행이 많거나 적다는 말은 그 장기가 고장 났다는 뜻이 아닙니다. 수면·식사·숨 고를 시간을 어느 쪽에 두면 좋은지의 전통적 힌트일 뿐입니다. 검진과 치료는 의료진의 판단을 따릅니다.",
  ];

  const personal = [
    `이 명식의 오행 개수는 ${countText(rows)}입니다. 천간과 지지를 센 기존 계산이며, 별도의 건강 점수가 아닙니다.`,
  ];
  if (many.length || few.length) {
    const manyText = many.length ? many.map((r) => `${elName(r.el)} ${r.n}개`).join("·") : "없음";
    const fewText = few.length ? few.map((r) => `${elName(r.el)} ${r.n}개`).join("·") : "없음";
    const minN = Math.min(...rows.map((r) => r.n));
    const leastExact = rows.filter((r) => r.n === minN).map((r) => `${elName(r.el)} ${r.n}개`).join("·");
    personal.push(
      `같은 명식 안에서 가장 적은 오행은 ${leastExact}입니다. 상대적으로 많은 쪽은 ${manyText}, 상대적으로 적은 쪽(최솟값과 같은 오행)은 ${fewText}입니다. 목(木)이 1개여도 화(火)가 0개이면 가장 적은 쪽은 화입니다. 많은 쪽의 상징은 ${many.map((r) => r.organs).join(" / ") || "—"}이고, 적은 쪽의 상징은 ${few.map((r) => r.organs).join(" / ") || "—"}입니다. 이는 배속 관계의 설명이지 기능 저하·질병을 뜻하지 않습니다.`,
    );
  } else {
    personal.push("다섯 오행 개수가 서로 같아, 어느 한 장기의 상징으로 치우쳐 읽지 않습니다.");
  }
  const master = dayMasterLabel(chart);
  if (master) {
    personal.push(
      `일간은 ${master}입니다. 일간은 일주 천간만 가리키고, 일지 오행을 붙여 부르지 않습니다. 명식표 강약 표시는 ${chart.strength?.label || "—"}${chart.hourUnknown ? "(연·월·일 여섯 글자)" : "(여덟 글자 개수)"}이며 확정이 아닙니다. 지장간 개수와는 따로 셉니다.`,
    );
  }
  if (monthPillar?.zhiKo || monthSeason) {
    personal.push(
      `월령(태어난 달의 절기 지지)은 ${monthPillar?.zhiKo || "—"}${monthSeason ? `이고, 계절로는 ${monthSeason}에 가깝습니다.` : "입니다."}`,
    );
  }
  if (roles.mine && roles.parent && roles.child) {
    personal.push(
      `오행 상생은 목생화, 화생토, 토생금, 금생수, 수생목입니다. 이 일간 ${roles.mine}${eulReul(roles.mine)} 기준으로 ${roles.parent}${iGa(roles.parent)} ${roles.mine}${eulReul(roles.mine)} 생하고, ${roles.mine}${iGa(roles.mine)} ${roles.child}${eulReul(roles.child)} 생합니다. 상극은 목극토, 토극수, 수극화, 화극금, 금극목입니다. ${roles.officer}${iGa(roles.officer)} ${roles.mine}${eulReul(roles.mine)} 극하고, ${roles.mine}${iGa(roles.mine)} ${roles.wealth}${eulReul(roles.wealth)} 극합니다. 장기가 병들었다는 뜻이 아닙니다.`,
    );
  }
  if (hides) {
    personal.push(
      `지장간(기둥 속에 숨은 천간)은 ${ORDER.map((el) => `${elName(el)} ${hides[el]}`).join(" · ")}로 보입니다. 천간·지지 개수와 더하지 않았고, 강약이나 용신 계산에도 넣지 않습니다.`,
    );
  }
  if (yong) {
    const hee = fav.slice(1);
    personal.push(
      `명식표 용신 후보는 ${elName(yong)}, 희신은 ${hee.map(elName).join("·") || "—"}, 기신은 ${unfav.map(elName).join("·") || "—"}입니다. 억부·조후와 하나로 맞추지 않았고, 오행 개수·지장간 개수와 같은 숫자도 아닙니다. ${elName(yong)}${eulReul(yong)} 보완한다는 것은 ${LIFE[yong] || "수면과 끼니"}${eulReul(LIFE[yong] || "수면과 끼니")} 조금 더 두라는 생활 뜻이지, 그 오행의 장기를 치료하라는 뜻이 아닙니다.`,
    );
  }

  const yearRow = (options.tenYears || []).find((row) => Number(row.year) === year);
  const yearEls = elementOfGz(yearRow?.gz || "");
  const cycle = cycleFor(chart, year);
  const cycleEls = elementOfGz(cycle?.gz || "");
  const yearFlow = [];
  if (yearRow) {
    yearFlow.push(
      `${year}년 세운은 ${yearRow.gzLabel || yearRow.gzKo || ""}입니다. 천간은 ${elName(yearEls.stem)}, 지지는 ${elName(yearEls.branch)}입니다. 천간 ${elName(yearEls.stem)}${eunNeun(yearEls.stem)} 이 명식에서 ${sideOf(yearEls.stem, fav, unfav)}이고, 지지 ${elName(yearEls.branch)}${eunNeun(yearEls.branch)} ${sideOf(yearEls.branch, fav, unfav)}입니다. 그해에 병이 생긴다는 뜻이 아닙니다.`,
    );
  }
  if (cycle) {
    yearFlow.push(
      `${year}년이 속한 대운은 ${cycle.gzKo || cycle.gz}(${cycle.startYear}~${cycle.endYear}년)입니다. 대운 천간 ${elName(cycleEls.stem)}${eunNeun(cycleEls.stem)} ${sideOf(cycleEls.stem, fav, unfav)}입니다. 세운과 대운이 같은 오행으로 겹치면 그 상징의 생활 리듬을 더 또렷이 보고, 서로 극하는 자리면 속도를 낮추는 전통적 신호로만 읽습니다.`,
    );
  }
  const buckets = seasonBuckets(options.months);
  for (const season of ["봄", "여름", "가을", "겨울", "환절"]) {
    const months = buckets[season];
    if (!months.length) continue;
    const el = SEASON_EL[season];
    const row = rows.find((item) => item.el === el);
    yearFlow.push(
      `${season}의 절기 월은 ${months.map(jieqiMonthLabel).join("·")}입니다. 월주 지지의 오행은 ${elName(el)}입니다. 전통 상징은 ${row?.organs || ORGAN_SYMBOL[el].organs}입니다. 태어난 명식의 천간·지지 개수에서 ${elName(el)}${eunNeun(el)} ${row?.n ?? 0}개(${row?.place || "—"})라 ${sideOf(el, fav, unfav)}에 해당합니다. 그달에 그 장기가 아프다는 뜻은 아닙니다.`,
    );
  }
  const ahead = (options.tenYears || [])
    .filter((row) => Number(row.year) >= year && Number(row.year) <= year + 4)
    .sort((a, b) => a.year - b.year);
  if (ahead.length) {
    const bits = ahead.map((row) => {
      const el = elementOfGz(row.gz).stem;
      return `${row.year}년 ${row.gzLabel || row.gzKo || ""} 천간 ${elName(el)}(${sideOf(el, fav, unfav)})`;
    });
    yearFlow.push(
      `${year}년부터 ${year + 4}년까지 세운 천간의 전통적 자리만 비교하면 ${bits.join(", ")}입니다. 해마다 건강 점수를 매기지 않았고, 장기 상태를 예측하지 않습니다.`,
    );
  }

  const modern = [
    "여기서부터는 전통 배속과 구분한 생활 관리입니다. 사주가 치료 방법을 정하지 않습니다.",
    ageAdvice(age, yong),
    yong
      ? `보완 기운 ${yong}에 대응하는 생활은 ${LIFE[yong]}입니다. 증상이 이어지면 운세가 아니라 의료진과 상담하세요.`
      : "증상이 있으면 운세가 아니라 의료진과 상담하세요.",
    "검진과 치료 시기는 의료진 판단을 따릅니다. 오행의 많고 적음으로 질병·수명·수술 결과를 확정하지 않습니다.",
  ];

  const brief = [
    `전통 명리학·한의학의 상징으로 목은 간장·담낭·눈·근육·힘줄, 화는 심장·소장·혀·혈맥, 토는 비장·위장·소화·영양, 금은 폐장·대장·코·피부·호흡, 수는 신장·방광·귀·뼈·비뇨기에 배속합니다. 검사 결과가 아닙니다.`,
    `이 명식의 오행 개수는 ${countText(rows)}입니다.${many.length || few.length ? ` 가장 적은 오행은 ${rows.filter((r) => r.n === Math.min(...rows.map((x) => x.n))).map((r) => r.el).join("·") || "—"}입니다. 상대적으로 많은 쪽은 ${many.map((r) => r.el).join("·") || "—"}입니다.` : " 다섯 기운이 고르게 나뉩니다."} 개수만으로 장기 기능이나 질병을 판단하지 않습니다.`,
  ];

  return { rows, traditional, personal, yearFlow, modern, brief };
}

export function briefHealthElementLines(chart) {
  return buildHealthElementReading(chart, { year: chart?.solar?.year }).brief;
}

export function organTableHtml(rows) {
  const body = (rows || [])
    .map(
      (row) =>
        `<tr><td>${esc(row.han)} ${esc(row.el)}</td><td>${esc(row.n)}</td><td>${esc(row.organs)}</td><td>${esc(row.place)}</td></tr>`,
    )
    .join("");
  return `<table class="data-table"><thead><tr><th>오행</th><th>이 명식의 개수</th><th>전통 상징 배속</th><th>분포</th></tr></thead><tbody>${body}</tbody></table>
    <p class="note">표의 개수는 명식 오행 계산과 같습니다. 건강 점수가 아니며, 배속은 전통 명리학·한의학의 상징입니다. 장기 기능을 판정하지 않습니다.</p>`;
}
