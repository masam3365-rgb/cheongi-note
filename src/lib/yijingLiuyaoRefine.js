/**
 * 주역·육효 개선형 — 명식 파생과 실제 점(동효 입력)을 구분.
 */

import { STEM_ELEMENT, tenGod } from "./ganzhi.js";
import { buildYijing, buildLiuyao } from "./divination.js";

const TRIGRAM_NAJIA = {
  건: { inner: ["甲子", "甲寅", "甲辰"], outer: ["壬午", "壬申", "壬戌"] },
  곤: { inner: ["乙未", "乙巳", "乙卯"], outer: ["癸丑", "癸亥", "癸酉"] },
  감: { inner: ["戊寅", "戊辰", "戊午"], outer: ["戊申", "戊戌", "戊子"] },
  리: { inner: ["己卯", "己丑", "己亥"], outer: ["己酉", "己未", "己巳"] },
  진: { inner: ["庚子", "庚寅", "庚辰"], outer: ["庚午", "庚申", "庚戌"] },
  손: { inner: ["辛丑", "辛亥", "辛酉"], outer: ["辛未", "辛巳", "辛卯"] },
  간: { inner: ["丙辰", "丙午", "丙申"], outer: ["丙戌", "丙子", "丙寅"] },
  태: { inner: ["丁巳", "丁卯", "丁丑"], outer: ["丁亥", "丁酉", "丁未"] },
};

function linesToTrigrams(lines) {
  const lower = lines.slice(0, 3);
  const upper = lines.slice(3, 6);
  const key = (bits) => bits.join("");
  const map = {
    "111": "건",
    "000": "곤",
    "010": "감",
    "101": "리",
    "100": "진",
    "011": "손",
    "001": "간",
    "110": "태",
  };
  return { lower: map[key(lower)], upper: map[key(upper)] };
}

function najiaOf(lines) {
  const { lower, upper } = linesToTrigrams(lines);
  const inn = TRIGRAM_NAJIA[lower];
  const out = TRIGRAM_NAJIA[upper];
  if (!inn || !out) return null;
  return [...inn.inner, ...out.outer];
}

function sixKin(dayStem, gz) {
  const gan = gz[0];
  return tenGod(dayStem, gan);
}

export function buildYijingRefine(chart, options = {}) {
  const natal = buildYijing(chart);
  const coins = options.coinLines;
  const concern = String(options.concern || "").trim();
  const methodNatal =
    "출생 간지와 양력 날짜로 본괘·변효를 나누는 약식입니다. 시초점이나 동전점이 아니며, 점을 친 결과가 아닙니다.";
  if (!Array.isArray(coins) || coins.length !== 6) {
    const bits = natal.lines || [];
    const tri = bits.length === 6 ? linesToTrigrams(bits) : { lower: "", upper: "" };
    return {
      id: "yijingRefine",
      kind: "natal-derived",
      formal: false,
      method: methodNatal,
      original: natal.original,
      changed: natal.changed,
      moving: natal.moving,
      trigrams: tri,
      guaCi: null,
      yaoCi: null,
      needInput: ["동전 6효(6·7·8·9) 또는 시초점 시각"],
      note: "매화역수 명식 파생. 실제 시초점·동전점이 아님. 괘사·효사 원문을 만들지 않음.",
      modernLife: {
        label: "현대 생활 참고(괘사 원문 아님)",
        line: concern
          ? `질문 「${concern}」은 약식 태도 그림(${natal.original}→${natal.changed})으로만 이어 읽습니다. 점을 친 결과가 아닙니다.`
          : "지금 태도와 손대면 갈리는 지점을 한 줄로만 봅니다. 점을 친 결과가 아닙니다.",
      },
      opsCompare: { original: natal.original, moving: natal.moving },
    };
  }
  const bits = coins.map((v) => (v === 7 || v === 9 ? 1 : 0));
  const moving = coins.map((v, i) => (v === 6 || v === 9 ? i + 1 : null)).filter(Boolean);
  const changedBits = bits.map((b, i) => (moving.includes(i + 1) ? 1 - b : b));
  const originalTri = linesToTrigrams(bits);
  const changedTri = linesToTrigrams(changedBits);
  return {
    id: "yijingRefine",
    kind: "cast",
    formal: false,
    method: "동전 6효(소음6·소양7·노음8·노양9). 괘사 원문 없음.",
    coinLines: coins,
    moving,
    trigrams: originalTri,
    changedTrigrams: changedTri,
    guaCi: null,
    yaoCi: null,
    note: "입력된 동효만 사용. 확인하지 않은 원문·변효를 만들지 않음. 64괘 괘사 미수록.",
    modernLife: {
      label: "현대 생활 참고(효사 아님)",
      line: concern
        ? `질문 「${concern.slice(0, 60)}」에 대해, 움직인 효(${moving.join("·") || "없음"}효)만 일정 참고로 둡니다.`
        : "움직인 효의 자리만 일정 참고로 둡니다.",
    },
  };
}

export function buildLiuyaoRefine(chart, options = {}) {
  const natal = buildLiuyao(chart);
  const coins = options.coinLines;
  const formalCast = Array.isArray(coins) && coins.length === 6;
  if (!formalCast) {
    return {
      id: "liuyaoRefine",
      kind: "no-cast",
      formal: false,
      reason: "작괘(동전 6효) 없음. 임의 육효 명반을 만들지 않습니다.",
      needInput: ["동전 6효", "점시 월건·일진(육친 격 확정용)"],
      natalOpsName: natal.original,
      moving: null,
      shiYing: null,
      najia: [],
      sixKin: [],
      sixGods: { status: "미구현" },
      monthYao: { status: "미구현 — 월건·일진과 효 관계 전표 없음" },
      note: "운영은 매화 파생 괘에 세응 3·6을 붙임. 개선형은 작괘 없이 정식 육효로 표시하지 않음.",
      implemented: [],
      missing: ["본괘·변괘(작괘)", "납갑 적용", "세응 팔궁", "육친", "육신", "월건·일진 격"],
      sources: { najia: "경방 납갑 통용표는 코드에 있으나 작괘 없을 때 적용하지 않음", classicPages: "미확인" },
    };
  }
  const bits = coins.map((v) => (v === 7 || v === 9 ? 1 : 0));
  const moving = coins.map((v, i) => (v === 6 || v === 9 ? i + 1 : null)).filter(Boolean);
  const najia = najiaOf(bits);
  const dayStem = chart.dayStem;
  const kin = najia ? najia.map((gz) => ({ gz, god: sixKin(dayStem, gz), el: STEM_ELEMENT[gz[0]] })) : [];
  return {
    id: "liuyaoRefine",
    kind: "cast-partial",
    formal: false,
    reason: "동전 효는 있으나 팔궁 세응·육신·월건 격은 미완. 정식 육효점으로 표시하지 않음.",
    moving,
    shiYing: { shi: null, ying: null, note: "팔궁 세응 전표 미확인. 3·6 고정을 정식으로 쓰지 않음." },
    najia: najia || [],
    sixKin: kin,
    sixGods: { status: "미구현 — 청룡·현무 등 생성하지 않음" },
    monthYao: { status: "부분 — 출생 월지·일지는 명리. 점시 월건 격은 미구현" },
    implemented: ["동전 동효", "납갑 통용표 부착"],
    missing: ["팔궁 세응", "육신", "월건·일진 극합"],
    sources: { najia: "경방 납갑 통용표. 원서 지면 미확인" },
  };
}
