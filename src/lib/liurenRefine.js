/**
 * 육임 개선형. 질문 시각이 없으면 정식 점사가 아님.
 * 운영 liuren.js 미변경.
 */

import { Solar } from "lunar-javascript";
import { BRANCHES, koGz } from "./ganzhi.js";
import { buildLiuren } from "./liuren.js";

const GENERAL = {
  立春: "亥",
  雨水: "亥",
  惊蛰: "戌",
  春分: "戌",
  清明: "酉",
  谷雨: "酉",
  立夏: "申",
  小满: "申",
  芒种: "未",
  夏至: "未",
  小暑: "午",
  大暑: "午",
  立秋: "巳",
  处暑: "巳",
  白露: "辰",
  秋分: "辰",
  寒露: "卯",
  霜降: "卯",
  立冬: "寅",
  小雪: "寅",
  大雪: "丑",
  冬至: "丑",
  小寒: "子",
  大寒: "子",
};

function mod12(n) {
  return ((n % 12) + 12) % 12;
}

function plate(dayZhi, monthGeneral) {
  const day = BRANCHES.indexOf(dayZhi);
  const gen = BRANCHES.indexOf(monthGeneral);
  const earth = BRANCHES.map((b, i) => ({ i, zhi: b, name: "지반" }));
  const heaven = Array(12);
  for (let i = 0; i < 12; i += 1) heaven[mod12(day + i)] = BRANCHES[mod12(gen + i)];
  return { earth, heaven };
}

function fourKe(dayGan, dayZhi, heaven) {
  const dayIdx = BRANCHES.indexOf(dayZhi);
  const ganZhiGuess = { 甲: "寅", 乙: "辰", 丙: "巳", 丁: "未", 戊: "巳", 己: "未", 庚: "申", 辛: "戌", 壬: "亥", 癸: "丑" };
  const ganBranch = ganZhiGuess[dayGan];
  return {
    note: "사과는 일간·일지와 천반의 네 짝. 학파 전표 지면 미확인 — 구조만.",
    dayOnEarth: dayZhi,
    dayOnHeaven: heaven[dayIdx],
    ganBranch,
    ganOnHeaven: ganBranch ? heaven[BRANCHES.indexOf(ganBranch)] : null,
  };
}

function questionStems(question) {
  if (question.dayZhi && question.hourZhi) {
    return {
      dayGan: question.dayGan || "",
      dayZhi: question.dayZhi,
      hourZhi: question.hourZhi,
      jie: question.jie || "",
    };
  }
  if (question.year && question.month && question.day != null && question.hour != null) {
    const solar = Solar.fromYmdHms(
      question.year,
      question.month,
      question.day,
      question.hour,
      question.minute || 0,
      0,
    );
    const lunar = solar.getLunar();
    const dayGz = lunar.getDayInGanZhi();
    const prev = lunar.getPrevJieQi(false);
    return {
      dayGan: dayGz.slice(0, 1),
      dayZhi: dayGz.slice(-1),
      hourZhi: lunar.getTimeZhi(),
      jie: prev?.getName() || "",
    };
  }
  return null;
}

export function buildLiurenRefine(chart, options = {}) {
  const question = options.questionTime || null;
  const ops = buildLiuren(chart);
  const birthJie = chart.jieQi;
  const birthGeneral = GENERAL[birthJie] || "亥";
  if (!question) {
    return {
      id: "liurenRefine",
      formal: false,
      kind: "no-question-time",
      reason: "질문 시각 없음 — 출생 시주로 점을 치지 않습니다. 정식 육임 결과를 만들지 않습니다.",
      needInput: ["점시(양력 일시)", "월장(점시 절기)", "일진·시지"],
      yuejiangBirthNote: {
        jie: birthJie,
        zhi: birthGeneral,
        zhiKo: koGz(birthGeneral),
        note: "출생 절기 월장은 참고 표기. 점시 월장이 아님.",
      },
      opsCompare: {
        trio: ops.trio,
        note: "운영은 출생 일지·시지로 삼전을 만듦. 개선형은 점시 없이 채택하지 않음.",
      },
      fourKe: null,
      trio: null,
      heaven: null,
      tianjiang: { status: "미구현" },
      implemented: [],
      missing: ["점시", "사과 학파 전표", "삼전(점시)", "십이천장"],
      sources: { ops: "src/lib/liuren.js", yuejiang: "절기→월장 통용표", classicPages: "미확인" },
    };
  }
  const q = questionStems(question);
  if (!q?.dayZhi || !q?.hourZhi) {
    return {
      id: "liurenRefine",
      formal: false,
      reason: "점시에서 일진·시지를 구하지 못함. 정식 육임을 만들지 않음.",
      needInput: ["점시 일진", "점시 시지"],
      fourKe: null,
      trio: null,
    };
  }
  const jie = q.jie || birthJie;
  const general = GENERAL[jie] || birthGeneral;
  const { heaven } = plate(q.dayZhi, general);
  const hour = BRANCHES.indexOf(q.hourZhi);
  const first = heaven[hour];
  const second = heaven[BRANCHES.indexOf(first)];
  const third = heaven[BRANCHES.indexOf(second)];
  return {
    id: "liurenRefine",
    formal: false,
    kind: "question-plate-partial",
    reason: "점시 월장·천지반·시지 삼전만. 사과·십이천장 전표 미완이라 정식 육임점으로 표시하지 않음.",
    yuejiang: { jie, zhi: general, zhiKo: koGz(general), from: "점시 절기" },
    heaven,
    earth: BRANCHES.slice(),
    fourKe: {
      ...fourKe(q.dayGan, q.dayZhi, heaven),
      implemented: false,
    },
    trio: [first, second, third].map(koGz),
    tianjiang: { status: "미구현 — 12신 전표 미확인, 생성하지 않음" },
    implemented: ["점시 월장표", "천지반(일지 위 월장)", "시지 연쇄 삼전"],
    missing: ["사과 학파 전표", "십이천장", "과체"],
    sources: { yuejiang: "절기→월장 통용표", classicPages: "미확인" },
    opsCompare: { trio: ops.trio, note: "운영 삼전은 출생시. 점시 삼전과 다를 수 있음." },
  };
}
