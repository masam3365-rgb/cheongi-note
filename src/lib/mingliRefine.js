/**
 * 개선형 명리 분석 — 운영 chart.js / yearFortune 점수와 분리.
 * 검증되지 않은 가중치는 experimental 필드에만 두고, 운영 공식에 넣지 않는다.
 *
 * 학파 표기:
 * - 십성·충합: 자평(子平) 통용 (적천수·자평진전 계통 조견)
 * - 지장간 30일 배분: 자평 통용표. 午의 己 유무는 학파에 따라 갈림(아래 주석).
 * - 대운 순행: 양남음녀 (lunar-javascript getYun sect1과 동일 전통)
 * 이 모듈은 reading.js가 import하지 않는다.
 */

import {
  BRANCH_ELEMENT,
  STEM_ELEMENT,
  branchRelation,
  branchRelationFlags,
  eun,
  euro,
  gwa,
  hasBatchim,
  koGz,
  mainStem,
  stemRelation,
  tenGod,
} from "./ganzhi.js";
import { yongsinSummary } from "./natalChartBoard.js";

export const REFINE_SCHOOL = {
  shishen: "자평 십성(일간 대비 음양·생극)",
  hide: "자평 지장간 30일 배분 통용표",
  hideNote: "午支는 학파에 따라 己를 중기에 넣거나 빼는 차이가 있음. 본 표는 丙·己·丁을 쓴다.",
  daYun: "양남음녀 순행·음남양녀 역행",
  jieqi: "절입 시각은 lunar-javascript 절기표(라이브러리 벽시계 ≈ UTC+8)",
  sources: [
    "자평진전(子平眞詮) 계통 — 월령·용신·격국 후보 구분",
    "적천수(滴天髓) 계통 — 신강신약·억부 서술",
    "궁통보감 — 조후(한난조습) 참고",
    "통용 조견 — 삼합·방합·육충·형파해·원진 글자 짝",
    "12운성 — 화토동생(丙戊 장생 寅). 토장생인신 미채택",
  ],
  disheng: "화토동생. 무토+자=태. 토장생인신(무토+자=제왕)은 쓰지 않음.",
};

/** 지지 → { here, mid, main } 천간. 본기는 BRANCH_MAIN과 같게 맞춤. */
export const HIDE_STEMS = {
  子: { here: "壬", mid: null, main: "癸", days: { here: 9, mid: 0, main: 21 } },
  丑: { here: "癸", mid: "辛", main: "己", days: { here: 9, mid: 3, main: 18 } },
  寅: { here: "戊", mid: "丙", main: "甲", days: { here: 7, mid: 7, main: 16 } },
  卯: { here: "甲", mid: null, main: "乙", days: { here: 10, mid: 0, main: 20 } },
  辰: { here: "乙", mid: "癸", main: "戊", days: { here: 9, mid: 3, main: 18 } },
  巳: { here: "戊", mid: "庚", main: "丙", days: { here: 7, mid: 7, main: 16 } },
  午: { here: "丙", mid: "己", main: "丁", days: { here: 10, mid: 9, main: 11 } },
  未: { here: "丁", mid: "乙", main: "己", days: { here: 9, mid: 3, main: 18 } },
  申: { here: "戊", mid: "壬", main: "庚", days: { here: 7, mid: 7, main: 16 } },
  酉: { here: "庚", mid: null, main: "辛", days: { here: 10, mid: 0, main: 20 } },
  戌: { here: "辛", mid: "丁", main: "戊", days: { here: 9, mid: 3, main: 18 } },
  亥: { here: "戊", mid: "甲", main: "壬", days: { here: 7, mid: 7, main: 16 } },
};

const SANHE = [
  { key: "신자진", members: ["申", "子", "辰"], hua: "수", name: "신자진 삼합(수국)" },
  { key: "인오술", members: ["寅", "午", "戌"], hua: "화", name: "인오술 삼합(화국)" },
  { key: "사유축", members: ["巳", "酉", "丑"], hua: "금", name: "사유축 삼합(금국)" },
  { key: "해묘미", members: ["亥", "卯", "未"], hua: "목", name: "해묘미 삼합(목국)" },
];

/** 삼합 왕지(화·수·금·목의 제왕 지지) */
export const SANHE_WANG = { 인오술: "午", 신자진: "子", 사유축: "酉", 해묘미: "卯" };

export const BANGHAP_GROUPS = [
  { key: "해자축", name: "해자축 방합", dir: "북방", hua: "수", members: ["亥", "子", "丑"] },
  { key: "인묘진", name: "인묘진 방합", dir: "동방", hua: "목", members: ["寅", "卯", "辰"] },
  { key: "사오미", name: "사오미 방합", dir: "남방", hua: "화", members: ["巳", "午", "未"] },
  { key: "신유술", name: "신유술 방합", dir: "서방", hua: "금", members: ["申", "酉", "戌"] },
];
const BANGHAP = BANGHAP_GROUPS;

const SANXING = [
  { name: "인사신 무례지형", members: ["寅", "巳", "申"] },
  { name: "축술미 지세지형", members: ["丑", "戌", "未"] },
];

const LIUPO = [
  ["子", "酉"],
  ["寅", "亥"],
  ["卯", "午"],
  ["辰", "丑"],
  ["巳", "申"],
  ["午", "卯"],
  ["未", "戌"],
  ["申", "巳"],
  ["酉", "子"],
  ["戌", "未"],
  ["亥", "寅"],
  ["丑", "辰"],
];

const WANG_SEASON = {
  寅: "목",
  卯: "목",
  巳: "화",
  午: "화",
  申: "금",
  酉: "금",
  亥: "수",
  子: "수",
  辰: "토",
  戌: "토",
  丑: "토",
  未: "토",
};

function paired(table, a, b) {
  return table.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export function hideDetail(zhi) {
  return HIDE_STEMS[zhi] || null;
}

export function tonggen(dayStem, pillars) {
  const hits = [];
  for (const p of pillars || []) {
    const h = hideDetail(p.zhi);
    if (!h) continue;
    if (h.main === dayStem) hits.push({ pillar: p.label, zhi: p.zhi, layer: "본기", stem: h.main });
    if (h.mid === dayStem) hits.push({ pillar: p.label, zhi: p.zhi, layer: "중기", stem: h.mid });
    if (h.here === dayStem) hits.push({ pillar: p.label, zhi: p.zhi, layer: "여기", stem: h.here });
  }
  return hits;
}

export function tugan(pillars) {
  return (pillars || []).filter((p) => (p.hide || []).includes(koGz(p.gan)) || p.hide?.length);
}

function monthBranch(chart) {
  return chart?.pillars?.find((p) => p.label === "월주")?.zhi || "";
}

export function deungnyeong(chart) {
  const dayEl = STEM_ELEMENT[chart.dayStem];
  const zhi = monthBranch(chart);
  const main = mainStem(zhi);
  const monthEl = BRANCH_ELEMENT[zhi];
  const wang = WANG_SEASON[zhi];
  const mainGod = tenGod(chart.dayStem, main);
  const same = monthEl === dayEl;
  const parent = { 목: "수", 화: "목", 토: "화", 금: "토", 수: "금" }[dayEl];
  const born = monthEl === parent || mainGod === "정인" || mainGod === "편인";
  const peer = mainGod === "비견" || mainGod === "겁재" || same;
  return {
    monthZhi: zhi,
    monthZhiKo: koGz(zhi),
    main,
    mainKo: koGz(main),
    mainGod,
    seasonKing: wang,
    deungnyeong: Boolean(peer || born),
    reason: peer
      ? "월지 본기·오행이 일간과 비겁(같은 오행) 쪽으로 맞음"
      : born
        ? "월지 본기가 일간을 생하는 인성"
        : "월지 본기가 일간을 생조하지 않음(실령·실세는 별도 판단)",
    school: "월령 득령 = 월지 본기가 일간의 인성·비겁. 가중 점수는 부여하지 않음.",
  };
}

export function deukji(chart) {
  const dayEl = STEM_ELEMENT[chart.dayStem];
  const dayZhi = chart.dayBranch;
  const main = mainStem(dayZhi);
  const god = tenGod(chart.dayStem, main);
  return {
    dayZhi,
    main,
    god,
    deukji: BRANCH_ELEMENT[dayZhi] === dayEl || god === "비견" || god === "겁재",
    note: "득지 = 일지 오행이 일간과 같거나 본기가 비겁. 일간 자신과 같은 글자면 비견이지 일원이 아님.",
  };
}

export function analyzeSanhe(zhis, options = {}) {
  const set = new Set(zhis.filter(Boolean));
  const monthZhi = options.monthZhi || "";
  const monthEl = BRANCH_ELEMENT[monthZhi] || "";
  return SANHE.map((g) => {
    const present = g.members.filter((m) => set.has(m));
    const gathered = present.length;
    const chong = g.members.some((m) => (zhis || []).some((z) => z && branchRelation(m, z) === "충"));
    const monthSupports = Boolean(monthEl) && monthEl === g.hua;
    const huaEligible = gathered === 3 && monthSupports && !chong;
    return {
      ...g,
      present,
      gathered,
      lettersMeet: gathered >= 2,
      fullSanhe: gathered === 3,
      monthSupportsHua: monthSupports,
      hasChong: chong,
      huaEligible,
      huaEstablished: false,
      note:
        gathered === 3
          ? `세 글자 모임. 월령 오행=${monthEl || "—"}·합화=${g.hua}. 충파=${chong ? "있음" : "없음"}. 합화 성립은 투출까지 보아 확정하지 않음(후보 적격=${huaEligible}).`
          : gathered === 2
            ? present.includes(SANHE_WANG[g.key])
              ? "유왕 반합(왕지 포함, 세 글자 아님). 국·합화로 보지 않음."
              : `왕지 빠진 반합(왕지 ${koGz(SANHE_WANG[g.key])} 없음). 유왕 반합·합화와 구분.`
            : "미성립",
    };
  }).filter((g) => g.gathered >= 2);
}

export function analyzeBanghap(zhis) {
  const set = new Set(zhis.filter(Boolean));
  return BANGHAP_GROUPS.map((g) => {
    const present = g.members.filter((m) => set.has(m));
    const gathered = present.length;
    return {
      ...g,
      present,
      gathered,
      full: gathered === 3,
      partial: gathered === 2,
      grade: gathered === 3 ? "완전방합" : gathered === 2 ? "부분방합" : "미성립",
      huaEstablished: false,
      note:
        gathered === 3
          ? `${g.dir} ${g.hua}국 세 글자 구성. 방합 구성이며 합화는 확정하지 않음.`
          : gathered === 2
            ? `${g.dir} ${g.hua}국 두 글자. 천기노트는 부분 방합 작용으로 인정. 합화 아님.`
            : "미성립",
    };
  }).filter((g) => g.gathered >= 2);
}

/** 방합 12개 두 글자 조합 (4국 × C(3,2)). */
export function banghapPairCatalog() {
  const pairs = [];
  for (const g of BANGHAP_GROUPS) {
    for (let i = 0; i < g.members.length; i += 1) {
      for (let j = i + 1; j < g.members.length; j += 1) {
        pairs.push({
          a: g.members[i],
          b: g.members[j],
          key: g.key,
          dir: g.dir,
          hua: g.hua,
          grade: "부분방합",
        });
      }
    }
  }
  return pairs;
}

function catalogZhis(zhis, layer, monthZhiForHua = "") {
  const list = (zhis || []).filter(Boolean);
  const sanhe = analyzeSanhe(list, { monthZhi: monthZhiForHua }).map((g) => {
    const wang = SANHE_WANG[g.key];
    const wangPresent = g.present.includes(wang);
    return {
      ...g,
      wang,
      wangPresent,
      grade: g.gathered === 3 ? "삼합구성" : wangPresent ? "유왕반합" : "왕지결반합",
    };
  });
  const banghap = analyzeBanghap(list);
  const xing = analyzeXing(list);
  const pairs = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      if (list[i] === list[j]) continue;
      const flags = branchRelationFlags(list[i], list[j]);
      const kinds = [];
      if (flags.충) kinds.push("충");
      if (flags.합) kinds.push("육합");
      if (flags.원진) kinds.push("원진");
      if (flags.해) kinds.push("해");
      if (flags.자형) kinds.push("자형");
      if (analyzeLiupo(list[i], list[j])) kinds.push("파");
      for (const g of SANXING) {
        if (g.members.includes(list[i]) && g.members.includes(list[j]) && !kinds.includes("형")) kinds.push("형");
      }
      if (kinds.length) {
        pairs.push({ a: list[i], b: list[j], aKo: koGz(list[i]), bKo: koGz(list[j]), kinds });
      }
    }
  }
  return { layer, zhis: list, banghap, sanhe, xing, pairs, huaEstablished: false };
}

function formedVsNatal(natalCat, combinedCat, kind) {
  return formedBeyond(natalCat, combinedCat, kind);
}

function formedBeyond(baseCat, combinedCat, kind) {
  return (combinedCat[kind] || []).filter((g) => {
    const natal = (baseCat[kind] || []).find((n) => (n.key || n.name) === (g.key || g.name));
    if (!natal) return true;
    if (kind === "banghap" || kind === "sanhe") return g.gathered > natal.gathered;
    return false;
  });
}

function pairSig(p) {
  return [p.a, p.b].sort().join("");
}

function formedPairs(baseCat, combinedCat) {
  const base = new Set((baseCat.pairs || []).map(pairSig));
  return (combinedCat.pairs || []).filter((p) => !base.has(pairSig(p)));
}

function formedXing(baseCat, combinedCat) {
  const baseList = baseCat.xing?.sanxing || [];
  return (combinedCat.xing?.sanxing || []).filter((g) => {
    const prev = baseList.find((n) => n.name === g.name);
    if (!prev) return true;
    return (g.present || []).length > (prev.present || []).length;
  });
}

/**
 * 원국 년·월·일·시 지지 전체와 대운·세운·월운의 합충.
 * 운영 점수는 가점하지 않음.
 */
export function analyzeNatalLuckMeet(natalZhis, luck = {}) {
  const natal = catalogZhis(natalZhis, "원국");
  const da = luck.daZhi || "";
  const year = luck.yearZhi || "";
  const month = luck.monthZhi || "";
  const withDa = da ? catalogZhis([...natalZhis, da], "원국+대운") : null;
  const withYear = year ? catalogZhis([...natalZhis, year], "원국+세운") : null;
  const withMonth = month ? catalogZhis([...natalZhis, month], "원국+월운", month) : null;
  const withYearMonth =
    year || month ? catalogZhis([...natalZhis, year, month].filter(Boolean), "원국+세운+월운", month) : null;
  const withAll = catalogZhis(
    [...natalZhis, da, year, month].filter(Boolean),
    "원국+대운+세운+월운",
    month,
  );
  const yearBase = withYear || natal;
  const ym = withYearMonth || withMonth;
  const luckFormed = {
    banghapYearMonth: withYearMonth ? formedVsNatal(natal, withYearMonth, "banghap") : [],
    sanheYearMonth: withYearMonth ? formedVsNatal(natal, withYearMonth, "sanhe") : [],
    banghapMonth: withMonth ? formedVsNatal(natal, withMonth, "banghap") : [],
    sanheMonth: withMonth ? formedVsNatal(natal, withMonth, "sanhe") : [],
    banghapYear: withYear ? formedVsNatal(natal, withYear, "banghap") : [],
    sanheYear: withYear ? formedVsNatal(natal, withYear, "sanhe") : [],
    pairsMonth: withMonth ? formedPairs(natal, withMonth) : [],
    pairsYearMonth: withYearMonth ? formedPairs(natal, withYearMonth) : [],
    xingMonth: withMonth ? formedXing(natal, withMonth) : [],
    monthAdded: {
      banghap: ym && yearBase ? formedBeyond(yearBase, ym, "banghap") : [],
      sanhe: ym && yearBase ? formedBeyond(yearBase, ym, "sanhe") : [],
      pairs: ym && yearBase ? formedPairs(yearBase, ym) : [],
      xing: ym && yearBase ? formedXing(yearBase, ym) : [],
    },
  };
  return {
    natal,
    withDa,
    withYear,
    withMonth,
    withYearMonth,
    withAll,
    luckFormed,
    scorePolicy: "운영 월운 점수는 일지-월지 육합·충·원진만. 방합·삼합 가점 없음. 같은 관계는 중복 가점하지 않음.",
  };
}

/** 일간 오행 대비 모임 오행의 십성 역할(생극). */
export function elementRoleVsDay(dayEl, el) {
  if (!dayEl || !el) return "";
  if (dayEl === el) return "비겁";
  const child = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" }[dayEl];
  const wealth = { 목: "토", 화: "금", 토: "수", 금: "목", 수: "화" }[dayEl];
  const officer = { 목: "금", 화: "수", 토: "목", 금: "화", 수: "토" }[dayEl];
  const parent = { 목: "수", 화: "목", 토: "화", 금: "토", 수: "금" }[dayEl];
  if (el === child) return "식상";
  if (el === wealth) return "재성";
  if (el === officer) return "관성";
  if (el === parent) return "인성";
  return "";
}

/**
 * 방합·삼합으로 모인 오행과 명식표 용신·희신·기신을 연결한 생활 문장.
 * 합=길·충=흉을 쓰지 않음. 3·6·8월은 서로 다른 문장.
 */
export function yongsinGatheredLife(chart, { hua = "", month = 0, grade = "" } = {}) {
  const ys = yongsinSummary(chart);
  const dayEl = STEM_ELEMENT[chart.dayStem];
  const role = elementRoleVsDay(dayEl, hua);
  const m = Number(month);
  if (m === 3 && hua === "목") {
    return "3월에 모이는 목은 무토 일간에게 관성(자리·책임) 쪽입니다. 명식표 용신 화·희신 화·토와 바로 같지 않습니다. 서류·약속이 한꺼번에 오기 쉬운 달이지, 합이 생겼다고 길한 달은 아닙니다. 날짜를 나눠 받는 쪽이 실전에 가깝습니다.";
  }
  if (m === 6 && hua === "화") {
    return "6월에 모이는 화는 명식표 용신·희신과 같은 방향입니다. 그렇다고 재물이 늘어난다고 보지 않습니다. 몸이 덥고 말이 빨라지기 쉬운 달이니, 큰돈 결정만 하루 미루는 정도로 쓰면 됩니다.";
  }
  if (m === 8 && hua === "수") {
    return "8월에 모이는 수는 무토에게 재성이면서 명식표 기신(부담)에도 해당합니다. 돈 이야기가 늘어도 일간이 버거워질 수 있습니다. 들어오는 숫자보다 나가는 날짜를 먼저 적는 달이 맞습니다.";
  }
  const yongHit = ys.yong === hua || (ys.heeList || []).includes(hua);
  const giHit = (ys.gi || "").includes(hua);
  if (yongHit) {
    return `${m || "이"}월에 모이는 ${hua}는 도움 기운 쪽에 가깝습니다(${grade || "구성"}). ${euro(role || "역할")} 읽히나, 합이 곧 길함은 아닙니다. 같은 방향의 약속만 한곳에 모으고 큰 지출은 나누세요.`;
  }
  if (giHit) {
    return `${m || "이"}월에 모이는 ${hua}는 부담 기운 쪽(${role || "역할"})입니다. 충이 곧 흉함은 아니며, 합이 곧 해소도 아닙니다. 일정과 고정 지출만 먼저 정리하세요.`;
  }
  return `${m || "이"}월에 모이는 ${hua}는 일간에게 ${euro(role || "역할")} 읽힙니다. 합·충만으로 길흉을 단정하지 않습니다.`;
}

export function hiddenElementNote(chart) {
  const surface = chart.count || {};
  const fires = [];
  for (const p of chart.pillars || []) {
    const h = hideDetail(p.zhi);
    if (!h) continue;
    for (const [layer, stem] of [
      ["여기", h.here],
      ["중기", h.mid],
      ["본기", h.main],
    ]) {
      if (stem && STEM_ELEMENT[stem] === "화") {
        fires.push(`${p.label} ${koGz(p.zhi)} ${layer} ${koGz(stem)}`);
      }
    }
  }
  const surfaceFire = surface.화 || 0;
  return {
    surfaceFire,
    hiddenFire: fires,
    copy:
      surfaceFire === 0 && fires.length
        ? `겉으로 드러난 여덟 글자에서 화는 0개입니다. 지장간에는 ${fires.join(" · ")}이 있어, 사주 전체에 화가 없다는 뜻은 아닙니다.`
        : surfaceFire === 0
          ? "겉으로 드러난 여덟 글자에서 화가 없습니다. 지장간까지 본 뒤에만 화의 유무를 말합니다."
          : "",
  };
}

let hiddenFireCopyUsed = false;
export function resetMingliCustomerCopy() {
  hiddenFireCopyUsed = false;
}

/** 겉글자 화 0개 안내는 리포트당 1회. 지장간 병화 설명은 첫 문장에 포함. */
export function hiddenElementNoteOnce(chart) {
  const note = hiddenElementNote(chart);
  if (!note.copy) return note;
  if (hiddenFireCopyUsed) return { ...note, copy: "" };
  hiddenFireCopyUsed = true;
  return note;
}

export function natalLuckCustomerLines(pack, { monthLabel = "", yearLabel = "", skipNatal = false, chart = null, month = 0, includeYearLayer = false, seunNote = "" } = {}) {
  const lines = [];
  const natalBang = pack?.natal?.banghap || [];
  const natalSan = pack?.natal?.sanhe || [];
  if (!skipNatal) {
    if (natalBang.length) {
      lines.push(
        `명리 근거(원국): ${natalBang
          .map((g) => `${g.dir} ${g.hua}국 ${g.name} ${g.present.map(koGz).join("·")}(${g.grade})`)
          .join(" · ")}. 합화는 확정하지 않습니다.`,
      );
    }
    if (natalSan.length) {
      lines.push(
        `명리 근거(원국 삼합): ${natalSan
          .map((g) => `${g.name} ${g.present.map(koGz).join("·")}(${g.grade})`)
          .join(" · ")}.`,
      );
    }
    const natalPairs = pack?.natal?.pairs || [];
    if (natalPairs.length) {
      lines.push(
        `명리 근거(원국 짝): ${natalPairs.map((p) => `${p.aKo}·${p.bKo} ${p.kinds.join("·")}`).join(" / ")}. 여러 관계가 겹치면 하나만 고르지 않습니다.`,
      );
    }
  }
  if (seunNote) lines.push(seunNote);
  if (includeYearLayer) {
    for (const g of pack?.luckFormed?.banghapYear || []) {
      lines.push(
        `명리 근거(절입 세운 방합): ${g.dir || ""} ${g.hua || ""}국 ${g.name} ${(g.present || []).map(koGz).join("·")}(${g.grade}). 달력 연 글자와 섞지 않습니다.`,
      );
    }
    for (const g of pack?.luckFormed?.sanheYear || []) {
      lines.push(
        `명리 근거(절입 세운 삼합): ${g.name} ${(g.present || []).map(koGz).join("·")}(${g.grade}). 합화는 확정하지 않습니다.`,
      );
    }
    const yearPairs = formedPairs(pack?.natal || { pairs: [] }, pack?.withYear || { pairs: [] });
    for (const p of yearPairs) {
      lines.push(
        `명리 근거(절입 세운 짝): ${p.aKo}·${p.bKo} ${p.kinds.join("·")} 관계. 입춘 전후 세운 글자가 다르면 이 짝도 달라집니다.`,
      );
    }
  }
  const added = pack?.luckFormed?.monthAdded || {};
  const bang = skipNatal ? added.banghap || [] : added.banghap?.length ? added.banghap : pack?.luckFormed?.banghapMonth || [];
  const san = skipNatal ? added.sanhe || [] : added.sanhe?.length ? added.sanhe : pack?.luckFormed?.sanheMonth || [];
  const pairs = skipNatal ? added.pairs || [] : added.pairs?.length ? added.pairs : pack?.luckFormed?.pairsMonth || [];
  const xing = skipNatal ? added.xing || [] : added.xing || [];
  const addLuck = (items, label, kindWord) => {
    for (const g of items || []) {
      const names = (g.present || []).map((z) => koGz(z));
      const last = names[names.length - 1] || "";
      lines.push(
        `명리 근거(${label}): ${g.dir ? `${g.dir} ` : ""}${g.hua || ""}${g.hua ? "국 " : ""}${g.name} 글자 ${
          names.length > 1 ? `${names.slice(0, -1).join("·")}·${last}` : last
        }${hasBatchim(last) ? "이" : "가"} 모입니다. ${g.grade || kindWord}입니다. 합화는 확정하지 않습니다. 합이 곧 길함은 아닙니다.`,
      );
    }
  };
  addLuck(bang, `${monthLabel || "월운"}이 더해진 방합`, "부분·완전 방합");
  addLuck(
    san.filter((g) => !bang.some((b) => b.key === g.key && b.gathered === g.gathered)),
    `${monthLabel || "월운"}이 더해진 삼합`,
    "반합·삼합 구성",
  );
  for (const p of pairs) {
    lines.push(
      `명리 근거(${monthLabel || "월운"} 추가 짝): ${p.aKo}·${p.bKo}에서 ${p.kinds.join("·")} 관계가 함께 보입니다. 하나만 선택하지 않습니다. 충이 곧 흉함은 아닙니다.`,
    );
  }
  for (const g of xing) {
    lines.push(
      `명리 근거(${monthLabel || "월운"} 형): ${g.name} 글자 ${(g.present || []).map(koGz).join("·")}입니다. ${
        g.full ? "세 글자 형" : "두 글자 부분 형"
      }으로 읽고, 합으로 바꾸지 않습니다.`,
    );
  }
  const huas = [...new Set([...bang, ...san].map((g) => g.hua).filter(Boolean))];
  if (chart && huas.length) {
    const used = new Set();
    for (const hua of huas) {
      if (used.has(hua)) continue;
      used.add(hua);
      const g = [...bang, ...san].find((x) => x.hua === hua);
      lines.push(yongsinGatheredLife(chart, { hua, month: month || Number(String(monthLabel).match(/(\d+)월/)?.[1] || 0), grade: g?.grade || "" }));
    }
  }
  if (skipNatal && !bang.length && !san.length && !pairs.length && !xing.length) {
    lines.push(
      `${monthLabel || "이달"}에 원국·세운에 없던 합충이 새로 붙지는 않았습니다. 원국에 있던 관계는 반복해 가점하지 않습니다.`,
    );
  }
  return lines;
}

export function analyzeXing(zhis) {
  const set = new Set(zhis.filter(Boolean));
  const triples = SANXING.map((g) => ({
    ...g,
    present: g.members.filter((m) => set.has(m)),
    full: g.members.every((m) => set.has(m)),
  })).filter((g) => g.present.length >= 2);
  return { sanxing: triples, school: "인사신·축술미. 자형은 진오유해만(운영 branchRelation과 동일)." };
}

export function analyzeLiupo(a, b) {
  return paired(LIUPO, a, b);
}

/** 득세: 천간 생조 vs 설기·극제의 개수 비교. 월령 가중은 실험 필드만. */
export function deukse(chart) {
  const pillars = chart.pillars || [];
  const gods = pillars.filter((p) => p.label !== "일주").map((p) => tenGod(chart.dayStem, p.gan)).filter(Boolean);
  const support = gods.filter((g) => g === "정인" || g === "편인" || g === "비견" || g === "겁재").length;
  const drain = gods.filter((g) => g === "식신" || g === "상관" || g === "정재" || g === "편재" || g === "정관" || g === "편관").length;
  const month = deungnyeong(chart);
  const monthGod = month.mainGod;
  const monthSupport = monthGod === "정인" || monthGod === "편인" || monthGod === "비견" || monthGod === "겁재";
  const monthDrain = monthGod === "식신" || monthGod === "상관" || monthGod === "정재" || monthGod === "편재" || monthGod === "정관" || monthGod === "편관";
  const supportAll = support + (monthSupport ? 1 : 0);
  const drainAll = drain + (monthDrain ? 1 : 0);
  return {
    supportGan: support,
    drainGan: drain,
    monthGod,
    supportWithMonth: supportAll,
    drainWithMonth: drainAll,
    deukse: supportAll > drainAll,
    monthHelps: month.deungnyeong,
    note: "득세는 천간 생조와 월지 본기 십성을 더해 본다. 가중 점수는 없고 확정 신강 공식이 아니다.",
  };
}

/** 대운·세운·월운 글자의 충·합만 표시. 운영 점수는 바꾸지 않음. */
export function analyzeYunStack(chart, yearGan, yearZhi, monthZhi, year = 2027) {
  const dayZhi = chart.dayBranch;
  const y = Number(year);
  const dae = (chart.daYun?.cycles || []).find(
    (c) => c.gz && Number.isFinite(y) && y >= Number(c.startYear) && y <= Number(c.endYear),
  );
  const daZhi = dae?.gz?.[1] || "";
  const natalZhis = (chart.pillars || []).map((p) => p.zhi).filter(Boolean);
  const dayYearMeet = yearZhi ? describeDayMonthMeet(dayZhi, yearZhi) : null;
  const dayMonthMeet = monthZhi ? describeDayMonthMeet(dayZhi, monthZhi) : null;
  const daeYearMeet = daZhi && yearZhi ? describeDayMonthMeet(daZhi, yearZhi) : null;
  return {
    daYun: dae ? `${dae.gzKo || dae.gz} ${dae.startYear}–${dae.endYear}` : "해당 연 대운 없음",
    natalZhis,
    dayYear: yearZhi ? branchRelation(dayZhi, yearZhi) || "무관" : "세운 지지 없음",
    dayMonth: monthZhi ? branchRelation(dayZhi, monthZhi) || "무관" : "월운 지지 없음",
    daeYear: daZhi && yearZhi ? branchRelation(daZhi, yearZhi) || "무관" : "대운 지지 없음",
    dayYearMeet,
    dayMonthMeet,
    daeYearMeet,
    layered: analyzeNatalLuckMeet(natalZhis, { daZhi, yearZhi, monthZhi }),
    yearGanGod: yearGan ? tenGod(chart.dayStem, yearGan) : "",
    note: "원국·대운·세운·월운을 한 합충으로 합치지 않음. 점수를 합산하지 않음. 원국에 없는 글자는 원국 합충에 넣지 않음. 방합·삼합은 원국 전체와 운 글자를 모아 보되 운영 점수에 가점하지 않음.",
    customerLines: [
      `원국 지지는 ${natalZhis.map(koGz).join("·") || "—"}만입니다. 세운·월운 글자를 원국 합충에 넣지 않습니다.`,
      dae
        ? `대운 ${dae.gzKo || dae.gz}(${dae.startYear}–${dae.endYear})은 10년 층입니다. 세운과 같은 합충으로 읽지 않습니다.`
        : "해당 연 대운 표기가 짧습니다.",
      dayYearMeet
        ? `세운 층: ${dayYearMeet.copy}`
        : "세운 지지가 없어 세운 합충을 만들지 않습니다.",
      dayMonthMeet
        ? `월운 층: ${dayMonthMeet.copy} 다른 달의 월운과 섞지 않습니다.`
        : "특정 월 지지를 지정하지 않았습니다.",
    ],
  };
}

export function analyzeStrengthRefine(chart) {
  const pillars = chart.pillars || [];
  const zhis = pillars.map((p) => p.zhi);
  const legacy = chart.strength || {};
  const month = deungnyeong(chart);
  const dj = deukji(chart);
  const tg = tonggen(chart.dayStem, pillars);
  const dayEl = STEM_ELEMENT[chart.dayStem];
  const wang = WANG_SEASON[month.monthZhi];
  const seasonHelp = wang === dayEl || wang === { 목: "수", 화: "목", 토: "화", 금: "토", 수: "금" }[dayEl];
  const gods = pillars
    .filter((p) => p.label !== "일주")
    .map((p) => tenGod(chart.dayStem, p.gan))
    .filter(Boolean);
  const inseong = gods.filter((g) => g === "정인" || g === "편인").length;
  const bigeop = gods.filter((g) => g === "비견" || g === "겁재").length;
  const siksang = gods.filter((g) => g === "식신" || g === "상관").length;
  const jaeseong = gods.filter((g) => g === "정재" || g === "편재").length;
  const gwanseong = gods.filter((g) => g === "정관" || g === "편관").length;

  const factors = [
    { id: "월령득령", hit: month.deungnyeong, detail: month.reason },
    { id: "득지", hit: dj.deukji, detail: `일지 ${koGz(dj.dayZhi)} 본기 ${koGz(dj.main)} → ${dj.god || "—"}` },
    { id: "통근", hit: tg.length > 0, detail: tg.length ? tg.map((t) => `${t.pillar} ${t.layer}`).join("·") : "일간이 지장간에 없음" },
    { id: "계절왕", hit: seasonHelp, detail: `월지 왕 오행 ${wang || "—"} / 일간 ${dayEl}` },
    { id: "인성생조", hit: inseong > 0, detail: `천간 인성 ${inseong}` },
    { id: "비겁생조", hit: bigeop > 0, detail: `일주 제외 천간 비겁 ${bigeop}` },
    { id: "식상설기", hit: siksang > 0, detail: `천간 식상 ${siksang}` },
    { id: "재성극제", hit: jaeseong > 0, detail: `천간 재성 ${jaeseong}` },
    { id: "관성극제", hit: gwanseong > 0, detail: `천간 관성 ${gwanseong}` },
  ];

  const supportHits = factors.filter((f) => ["월령득령", "득지", "통근", "계절왕", "인성생조", "비겁생조"].includes(f.id) && f.hit).length;
  const drainHits = factors.filter((f) => ["식상설기", "재성극제", "관성극제"].includes(f.id) && f.hit).length;
  let refineLabel = "판단 보류";
  let confidence = "낮음";
  if (month.deungnyeong && (dj.deukji || tg.length)) {
    refineLabel = "신강 후보";
    confidence = "중간";
  } else if (!month.deungnyeong && supportHits <= 1 && drainHits >= 2) {
    refineLabel = "신약 후보";
    confidence = "중간";
  } else if (supportHits >= drainHits + 2) {
    refineLabel = "신강 후보";
    confidence = "낮음";
  } else if (drainHits >= supportHits + 2) {
    refineLabel = "신약 후보";
    confidence = "낮음";
  }

  const experimentalIndex = Math.round(
    50 + supportHits * 6 - drainHits * 5 + (month.deungnyeong ? 8 : -4) + (dj.deukji ? 4 : 0),
  );

  return {
    legacyLabel: legacy.label || "—",
    legacySupport: legacy.support,
    legacyDrain: legacy.drain,
    refineLabel,
    confidence,
    factors,
    sanhe: analyzeSanhe(zhis, { monthZhi: month.monthZhi }),
    banghap: analyzeBanghap(zhis),
    xing: analyzeXing(zhis),
    deungnyeong: month,
    deukji: dj,
    tonggen: tg,
    deukseDetail: deukse(chart),
    experimental: {
      index: experimentalIndex,
      warning: "실험용 가산. 명리 확정 공식이 아님. 운영 점수에 사용 금지.",
    },
    school: REFINE_SCHOOL,
  };
}

/** 글자 개수 신강·신약과 월령·지장간·통근 후보를 한 문장으로 구분. 계산값은 바꾸지 않음. */
export function strengthLayerCopy(chart) {
  const st = analyzeStrengthRefine(chart);
  const letter = String(st.legacyLabel || chart?.strength?.label || "");
  const refine = String(st.refineLabel || "");
  const a = letter.includes("신강") ? "신강" : letter.includes("신약") ? "신약" : "";
  const b = refine.includes("신강") ? "신강" : refine.includes("신약") ? "신약" : "";
  if (a && b && a !== b) {
    return `겉으로 드러난 ${chart?.hourUnknown ? "연·월·일 여섯 글자" : "여덟 글자"}의 개수만 보면 ${a} 쪽에 가깝고, 월령과 지장간·통근까지 보면 ${b} 쪽으로도 읽을 수 있습니다. 글자 개수는 페이스를 고르는 참고로, 월령은 그 시기 힘을 보는 참고로 나누어 쓰시면 됩니다.`;
  }
  if (a) {
    return `겉으로 드러난 ${chart?.hourUnknown ? "연·월·일 여섯 글자" : "여덟 글자"}의 개수만 보면 ${a} 쪽에 가깝습니다. 월령과 지장간·통근도 함께 보며 이번 주 페이스를 정하시면 됩니다.`;
  }
  return "신강·신약은 글자 개수와 월령·지장간·통근을 함께 보며 이번 주 페이스를 고르는 참고입니다.";
}

export function analyzeYongsinRefine(chart, strength = null) {
  const st = strength || analyzeStrengthRefine(chart);
  const dayEl = STEM_ELEMENT[chart.dayStem];
  const month = deungnyeong(chart);
  const wang = WANG_SEASON[month.monthZhi];
  const child = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" }[dayEl];
  const wealth = { 목: "토", 화: "금", 토: "수", 금: "목", 수: "화" }[dayEl];
  const officer = { 목: "금", 화: "수", 토: "목", 금: "화", 수: "토" }[dayEl];
  const parent = { 목: "수", 화: "목", 토: "화", 금: "토", 수: "금" }[dayEl];

  const eokbu =
    st.refineLabel === "신강 후보"
      ? { yong: child, hee: wealth, gi: parent, reason: "억부: 신강 후보이면 설기(식상)·재성이 억부의 중심 후보" }
      : st.refineLabel === "신약 후보"
        ? { yong: parent, hee: dayEl, gi: officer, reason: "억부: 신약 후보이면 인성·비겁이 억부의 중심 후보" }
        : { yong: "—", hee: "—", gi: "—", reason: "억부: 신강·신약 후보가 갈려 용신을 단정하지 않음" };

  let johu = { yong: "—", reason: "조후: 월지가 토왕·중간이면 한난이 뚜렷하지 않아 단정하지 않음" };
  if (wang === "수") johu = { yong: "화", reason: "조후: 겨울·수왕월에는 화로 따뜻하게 하는 조후 후보" };
  if (wang === "화") johu = { yong: "수", reason: "조후: 여름·화왕월에는 수로 식히는 조후 후보" };
  if (wang === "금" && (dayEl === "금" || dayEl === "수")) johu = { yong: "화", reason: "조후: 금·수가 차가운 가을에는 화 조후 후보" };
  if (wang === "목" && dayEl === "목") johu = { yong: "화", reason: "조후: 목왕월 목일간은 화로 설기·조후를 겸하는 후보" };

  const mainGod = month.mainGod;
  const monthMain = month.main;
  const stems = (chart.pillars || []).map((p) => p.gan);
  const tegan = Boolean(monthMain && stems.includes(monthMain));
  const geuk = {
    candidate: mainGod && mainGod !== "일원" ? `${mainGod}격 후보` : "격국 미단정",
    monthMainTegan: tegan,
    established: false,
    reason: tegan
      ? "격국: 월지 본기가 천간에 투출해 격의 출발 조건은 갖춤. 파격·종격·성립 확정은 미판정(자평진전 계통은 월령+투출을 출발로 봄)."
      : "격국: 월지 본기 십성을 출발로만 봄. 본기가 천간에 투출하지 않아 격 성립을 단정하지 않음.",
  };

  const zhis = (chart.pillars || []).map((p) => p.zhi);
  const monthChong = zhis.some((z) => z && z !== month.monthZhi && branchRelation(month.monthZhi, z) === "충");
  geuk.exceptionChong = monthChong;
  geuk.established = false;
  if (monthChong) {
    geuk.reason = `${geuk.reason} 월지 충이 있어 파격 후보로만 본다.`;
  }

  const tongguan =
    st.refineLabel === "신약 후보" && (mainGod === "정재" || mainGod === "편재")
      ? {
          yong: child,
          reason: "통관 후보: 신약인데 월령이 재성이면 식상으로 통하게 한다는 학파가 있음. 성립은 미판정.",
        }
      : { yong: "—", reason: "통관: 격·신강이 확정되지 않아 통관 용신을 정하지 않음." };

  const jehwa =
    (mainGod === "정관" || mainGod === "편관") && stems.some((g) => {
      const god = tenGod(chart.dayStem, g);
      return god === "식신" || god === "상관";
    })
      ? {
          yong: child,
          reason: "제화 후보: 월령이 관성이고 식상이 천간에 있으면 식상으로 제한다는 학파가 있음. 격 미확정이라 제화 용신을 정하지 않음.",
        }
      : { yong: "—", reason: "생극제화: 격이 확정되지 않아 제화 용신을 정하지 않음." };

  const disagree = [];
  if (eokbu.yong !== "—" && johu.yong !== "—" && eokbu.yong !== johu.yong) {
    disagree.push(`억부 용신 후보(${eokbu.yong})와 조후 용신 후보(${johu.yong})가 다름. 하나를 부족한 오행으로 속단하지 않음.`);
  }
  if (st.legacyLabel === "신강" && st.refineLabel === "신약 후보") {
    disagree.push("운영 엔진은 글자 개수로 신강, 개선형은 월령·통근을 더 보아 신약 후보.");
  }
  if (st.legacyLabel === "신약" && st.refineLabel === "신강 후보") {
    disagree.push("운영 엔진은 글자 개수로 신약, 개선형은 월령·통근을 더 보아 신강 후보.");
  }

  return {
    eokbu,
    johu,
    geukguk: geuk,
    tongguan,
    hee: eokbu.hee,
    gi: eokbu.gi,
    saenggeuk: jehwa,
    natalTable: natalYongsinCompare(chart, eokbu),
    disagree,
    school: "억부(적천수 계통 서술)와 조후(궁통보감 계통)를 분리. 부족한 오행 ≠ 용신.",
  };
}

export function natalYongsinCompare(chart, eokbu) {
  const ys = yongsinSummary(chart);
  return {
    tableYong: ys.yong,
    tableHee: ys.hee,
    tableGi: ys.gi,
    eokbuYong: eokbu?.yong || "—",
    sameYong: ys.yong === (eokbu?.yong || ""),
    counselUses: "명식표",
    note: "본문 용신·희신·기신은 명식표 개수법을 따른다. 억부 후보와 달라도 맞추지 않는다.",
  };
}

/** 육합 여섯 짝. 인묘는 여기 없음. */
const LIUHE_PAIRS = [
  ["子", "丑"],
  ["寅", "亥"],
  ["卯", "戌"],
  ["辰", "酉"],
  ["巳", "申"],
  ["午", "未"],
];

/**
 * 두 지지의 모임 종류. 육합·삼합(반합)·방합을 섞지 않음.
 * 우선: 충·육합·원진·해·자형은 branchRelation, 그다음 반합(왕지 유무)·방합.
 */
export function classifyBranchMeet(a, b) {
  if (!a || !b || a === b) return { kind: "none", label: "", isLiuhe: false, isSanheHalf: false, isBanghap: false };
  const liuhe = paired(LIUHE_PAIRS, a, b);
  const sanhe = SANHE.find((g) => g.members.includes(a) && g.members.includes(b));
  const banghap = BANGHAP.find((g) => g.members.includes(a) && g.members.includes(b));
  const kinds = [];
  if (liuhe) kinds.push({ kind: "육합", label: `육합 ${koGz(a)}${koGz(b)}` });
  if (sanhe) {
    const wang = SANHE_WANG[sanhe.key];
    const wangMissing = wang && wang !== a && wang !== b;
    kinds.push({
      kind: wangMissing ? "왕지결반합" : "반합",
      label: wangMissing
        ? `${sanhe.name} 반합(왕지 ${koGz(wang)} 없음)`
        : `${sanhe.name} 반합(글자 둘, 왕지 포함)`,
      group: sanhe.key,
      hua: sanhe.hua,
      wang,
      wangMissing,
    });
  }
  if (banghap) kinds.push({ kind: "방합", label: `${banghap.name} 구성원(글자 둘)`, group: banghap.name });
  if (!kinds.length) return { kind: "none", label: "", isLiuhe: false, isSanheHalf: false, isBanghap: false };
  return { kinds, primary: kinds[0], isLiuhe: liuhe, isSanheHalf: Boolean(sanhe), isBanghap: Boolean(banghap) };
}

/**
 * 일지 대 월운(또는 세운) 지지. 원국 네 글자에 없는 글자를 원국 합충으로 부르지 않음.
 */
export function describeDayMonthMeet(dayZhi, otherZhi) {
  const rel = branchRelation(dayZhi, otherZhi) || "";
  const flags = branchRelationFlags(dayZhi, otherZhi) || {};
  const meet = classifyBranchMeet(dayZhi, otherZhi);
  let kind = "none";
  if (rel === "충" || flags.충) kind = "충";
  else if (rel === "합" || meet.isLiuhe) kind = "육합";
  else if (rel === "원진" || flags.원진) kind = "원진";
  else if (rel === "해" || flags.해) kind = "해";
  else if (rel === "자형" || flags.자형) kind = "자형";
  else if (meet.isSanheHalf) kind = meet.primary?.kind === "왕지결반합" ? "왕지결반합" : "반합";
  else if (meet.isBanghap) kind = "방합";
  const a = koGz(dayZhi);
  const b = koGz(otherZhi);
  const copies = {
    충: `일지 ${gwa(a)} 이 달(또는 세운) ${eun(b)} 충입니다. 육합·반합이 아닙니다.`,
    육합: `일지 ${gwa(a)} ${eun(b)} 육합입니다. 글자가 짝을 이룬 것이며, 합화(오행이 바뀜)는 확정하지 않습니다.`,
    원진: `일지 ${gwa(a)} ${eun(b)} 원진입니다. 육합이 아닙니다.`,
    해: `일지 ${gwa(a)} ${eun(b)} 육해입니다. 육합을 가로막는 관계로 읽습니다.`,
    자형: `일지 ${gwa(a)} ${eun(b)} 자형으로 읽습니다.`,
    반합: `일지 ${gwa(a)} ${eun(b)} ${meet.primary?.label || "삼합 반합"}입니다. 왕지는 있으나 세 글자가 없어 국·합화로 보지 않습니다.`,
    왕지결반합: `일지 ${gwa(a)} ${eun(b)} ${meet.primary?.label || "왕지 빠진 반합"}입니다. 일반 반합·육합·합화와 같지 않습니다.`,
    방합: `일지 ${gwa(a)} ${eun(b)} ${meet.primary?.label || "방합 구성원"}입니다. 육합이 아닙니다.`,
    none: `일지 ${gwa(a)} ${b} 사이에 육합·충·원진은 없습니다.`,
  };
  return {
    kind,
    rel,
    meet,
    dayZhi,
    otherZhi,
    copy: copies[kind] || copies.none,
    huaEstablished: false,
  };
}

export function relationCustomerLines(rel) {
  const lines = [];
  lines.push(
    "육합은 자축·인해·묘술·진유·사신·오미 여섯 짝만입니다. 인(寅)과 묘(卯)는 육합이 아닙니다. 인묘는 인묘진 방합의 이웃 글자입니다.",
  );
  lines.push(
    "삼합은 세 글자가 모일 때 국을 이룬 후보로 보고, 둘만 있으면 반합입니다. 인(寅)과 오(午)는 인오술 삼합의 반합이며, 화국 합화로 보지 않습니다.",
  );
  lines.push(
    "합(글자가 짝을 이룸)과 합화(오행이 바뀜)는 다릅니다. 이 리포트는 합화를 성립으로 확정하지 않습니다.",
  );
  const liuhe = (rel?.branchPairs || []).filter((p) => p.label === "합");
  if (liuhe.length) {
    lines.push(
      `원국 네 기둥 안에서 육합으로 읽히는 짝은 ${liuhe.map((p) => `${p.a}${p.b}`).join(" · ")}입니다. 세운·월운 글자는 이 목록에 넣지 않습니다.`,
    );
  }
  const bang = rel?.banghap || [];
  if (bang.length) {
    lines.push(
      `방합 후보: ${bang
        .map((g) => `${g.name}(${g.present.map((z) => koGz(z)).join("·")}, ${g.full ? "세 글자" : "글자 둘"})`)
        .join(" · ")}. 글자 둘은 부분 방합, 세 글자는 완전 방합 구성입니다. 합화는 확정하지 않습니다.`,
    );
  }
  const san = rel?.sanhe || [];
  for (const g of san) {
    if (g.gathered === 2) {
      lines.push(
        `${g.name}: 글자 ${g.present.map((z) => koGz(z)).join("·")}로 반합입니다. 합화(${g.hua})는 미성립입니다.`,
      );
    } else if (g.gathered === 3) {
      lines.push(
        `${g.name}: 세 글자가 모였습니다. 합화 후보 적격은 ${g.huaEligible ? "월령 조건 해당" : "월령·충파 조건 미충족"}이며, 합화 성립은 확정하지 않습니다.`,
      );
    }
  }
  return lines;
}

export function analyzeRelationsRefine(chart, extraZhis = []) {
  const zhis = [...(chart.pillars || []).map((p) => p.zhi), ...extraZhis].filter(Boolean);
  const stems = (chart.pillars || []).map((p) => p.gan);
  const stemPairs = [];
  for (let i = 0; i < stems.length; i += 1) {
    for (let j = i + 1; j < stems.length; j += 1) {
      const rel = stemRelation(stems[i], stems[j]);
      if (rel) stemPairs.push({ a: koGz(stems[i]), b: koGz(stems[j]), rel, hua: rel === "합" ? "합화는 미판정" : "" });
    }
  }
  const branchPairs = [];
  for (let i = 0; i < zhis.length; i += 1) {
    for (let j = i + 1; j < zhis.length; j += 1) {
      const flags = branchRelationFlags(zhis[i], zhis[j]);
      const rel = branchRelation(zhis[i], zhis[j]);
      const po = analyzeLiupo(zhis[i], zhis[j]);
      if (rel || po) {
        branchPairs.push({
          a: koGz(zhis[i]),
          b: koGz(zhis[j]),
          label: rel || "",
          flags,
          liupo: po,
        });
      }
    }
  }
  return {
    tianGanHe: stemPairs,
    sanhe: analyzeSanhe(zhis, { monthZhi: monthBranch(chart) }),
    banghap: analyzeBanghap(zhis),
    branchPairs,
    note: "글자가 모이는 것(모임)과 합화·방합 성립은 분리. 점수를 올리지 않음.",
  };
}

export function customerRefineParagraphs(chart, yearZhi) {
  const st = analyzeStrengthRefine(chart);
  const yong = analyzeYongsinRefine(chart, st);
  const rel = analyzeRelationsRefine(chart, []);
  const lines = [];
  lines.push(
    `명식표의 ${st.legacyLabel}은 드러난 ${chart?.hourUnknown ? "연·월·일 여섯 글자" : "여덟 글자"}만 센 표시입니다. 나를 받치는 기운 ${st.legacySupport}와 나를 쓰이게 하는 기운 ${st.legacyDrain}을 비교한 값이며, 지장간(기둥 속에 숨은 천간)은 이 숫자에 넣지 않습니다. 글자 개수만으로 신강·신약을 확정하지 않습니다.`,
  );
  lines.push(
    `태어난 달의 힘(월령)·일지의 뿌리(득지)·지지 속 같은 천간(통근)까지 보면 ${st.refineLabel}${hasBatchim(st.refineLabel) ? "으로" : "로"} 읽을 여지도 있습니다. 글자 개수와 월령·통근은 보는 층이 달라, 서로 다른 판단을 하나로 맞추지 않습니다.`,
  );
  const dayHide = hideDetail(chart.dayBranch);
  if (dayHide && chart.dayStem) {
    const bits = [
      dayHide.here ? `여기 ${koGz(dayHide.here)}` : "",
      dayHide.mid ? `중기 ${koGz(dayHide.mid)}` : "",
      dayHide.main ? `본기 ${koGz(dayHide.main)}` : "",
    ].filter(Boolean);
    lines.push(
      `일지 ${koGz(chart.dayBranch)}의 지장간은 ${bits.join(" · ")}입니다.`,
    );
    if (chart.dayStem === dayHide.here && chart.dayStem !== dayHide.main) {
      lines.push(
        `일간 ${eun(koGz(chart.dayStem))} 일지 여기(남은 기운)와 같고, 본기 ${gwa(koGz(dayHide.main))}는 다릅니다. 남은 기운과 본기 뿌리를 같은 무게로 보지 않는 읽기가 있어, 통근이 있다/없다를 하나로 맞추지 않습니다.`,
      );
    } else if (chart.dayStem === dayHide.main) {
      lines.push(`일간 ${koGz(chart.dayStem)}이 일지 본기와 같아 뿌리(본기 통근)로 읽는 학파가 있습니다.`);
    } else if (chart.dayStem === dayHide.mid) {
      lines.push(`일간 ${koGz(chart.dayStem)}은 일지 중기에 해당합니다. 본기 통과는 구분합니다.`);
    }
  }
  const easyFactor = {
    월령득령: "태어난 달의 힘",
    득지: "일지의 뿌리",
    통근: "지지 속 같은 천간",
    계절왕: "계절의 왕성한 오행",
    인성생조: "인성으로 생함",
    비겁생조: "비겁으로 생함",
    식상설기: "식상으로 쓰임",
    재성극제: "재성으로 극함",
    관성극제: "관성으로 극함",
  };
  lines.push(
    st.factors
      .map((f) => `${easyFactor[f.id] || f.id}${f.hit ? " 해당" : " 해당 없음"}`)
      .join(" · ") + ".",
  );
  if (yong.disagree.length) {
    lines.push(
      yong.disagree
        .join(" ")
        .replace(/운영 엔진은 글자 개수로/g, "명식표는 글자 개수로")
        .replace(/개선형은 월령·통근을 더 보아/g, "월의 기운·통근까지 보면")
        .replace(/하나를 부족한 오행으로 속단하지 않음\.?/g, "하나를 부족한 오행이라고 단정하지 않습니다."),
    );
  }
  lines.push(
    `태어난 달의 본기 역할은 ${yong.geukguk.candidate}로만 적습니다. 격으로 확정하지 않습니다. 글자가 모인 것과 합화 성립도 나누어 봅니다.`,
  );
  const vs = natalYongsinCompare(chart, yong.eokbu);
  lines.push(
    `상담에서 쓰는 용신(도움이 된다고 보는 오행 후보)은 명식표 ${vs.tableYong}입니다. 억부(강약을 눌러 맞추는 읽기) 후보는 ${vs.eokbuYong}이며, ${
      vs.sameYong ? "지금은 같은 방향입니다" : "지금은 서로 다릅니다"
    }. 희신(도움이 되는 곁 기운)과 기신(과하면 부담인 기운)도 명식표 기준이며, 검증되지 않은 후보를 확정 용신으로 쓰지 않습니다. 억부·조후를 명식표와 맞추어 바꾸지 않습니다.`,
  );
  lines.push(...relationCustomerLines(rel));
  if (yearZhi) {
    const yun = describeDayMonthMeet(chart.dayBranch, yearZhi);
    lines.push(
      `올해 세운 지지 ${koGz(yearZhi)}는 원국 네 기둥이 아닙니다. 일지와의 관계는 세운 층에서만 봅니다. ${yun.copy}`,
    );
  }
  return { strength: st, yongsin: yong, relations: rel, deukse: deukse(chart), paragraphs: lines };
}
