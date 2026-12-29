export const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
export const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const STEM_KO = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const BRANCH_KO = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];

export const STEM_ELEMENT = {
  甲: "목",
  乙: "목",
  丙: "화",
  丁: "화",
  戊: "토",
  己: "토",
  庚: "금",
  辛: "금",
  壬: "수",
  癸: "수",
};

export const BRANCH_ELEMENT = {
  子: "수",
  亥: "수",
  寅: "목",
  卯: "목",
  巳: "화",
  午: "화",
  申: "금",
  酉: "금",
  辰: "토",
  戌: "토",
  丑: "토",
  未: "토",
};

const BRANCH_MAIN = {
  子: "癸",
  丑: "己",
  寅: "甲",
  卯: "乙",
  辰: "戊",
  巳: "丙",
  午: "丁",
  未: "己",
  申: "庚",
  酉: "辛",
  戌: "戊",
  亥: "壬",
};

const SHISHEN_KO = {
  比肩: "비견",
  劫财: "겁재",
  食神: "식신",
  伤官: "상관",
  偏财: "편재",
  正财: "정재",
  七杀: "편관",
  偏官: "편관",
  正官: "정관",
  偏印: "편인",
  枭神: "편인",
  正印: "정인",
  日主: "일원",
};

const DISHI_KO = {
  长生: "장생",
  沐浴: "목욕",
  冠带: "관대",
  临官: "건록",
  帝旺: "제왕",
  衰: "쇠",
  病: "병",
  死: "사",
  墓: "묘",
  绝: "절",
  胎: "태",
  养: "양",
};

const NAYIN_KO = {
  海中金: "해중금",
  炉中火: "노중화",
  大林木: "대림목",
  路旁土: "노방토",
  剑锋金: "검봉금",
  山头火: "산두화",
  涧下水: "간하수",
  城头土: "성두토",
  白蜡金: "백랍금",
  杨柳木: "양류목",
  泉中水: "천중수",
  屋上土: "옥상토",
  霹雳火: "벽력화",
  松柏木: "송백목",
  长流水: "장류수",
  沙中金: "사중금",
  山下火: "산하화",
  平地木: "평지목",
  壁上土: "벽상토",
  金箔金: "금박금",
  覆灯火: "복등화",
  天河水: "천하수",
  大驿土: "대역토",
  钗钏金: "채천금",
  桑柘木: "상자목",
  大溪水: "대계수",
  沙中土: "사중토",
  天上火: "천상화",
  石榴木: "석류목",
  大海水: "대해수",
};

const ELEMENT_KO = { 木: "목", 火: "화", 土: "토", 金: "금", 水: "수" };

const CLASH = [
  ["子", "午"],
  ["丑", "未"],
  ["寅", "申"],
  ["卯", "酉"],
  ["辰", "戌"],
  ["巳", "亥"],
];

const COMBINE = [
  ["子", "丑"],
  ["寅", "亥"],
  ["卯", "戌"],
  ["辰", "酉"],
  ["巳", "申"],
  ["午", "未"],
];

/** 원진(怨嗔) — 전통 조견: 자미·축오·인유·묘신·진해·사술 */
const WONJIN = [
  ["子", "未"],
  ["丑", "午"],
  ["寅", "酉"],
  ["卯", "申"],
  ["辰", "亥"],
  ["巳", "戌"],
];

/** 육해(六害·상천) — 전통 조견: 자미·축오·인사·묘진·신해·유술 (원진과 별도) */
const YUKHAE = [
  ["子", "未"],
  ["丑", "午"],
  ["寅", "巳"],
  ["卯", "辰"],
  ["申", "亥"],
  ["酉", "戌"],
];

/** 자형 — 진진·오오·유유·해해만 (동일 지지 전부를 자형으로 보지 않음) */
const SELF_PUNISH = new Set(["辰", "午", "酉", "亥"]);

const STEM_COMBINE = [
  ["甲", "己"],
  ["乙", "庚"],
  ["丙", "辛"],
  ["丁", "壬"],
  ["戊", "癸"],
];

const STEM_CLASH = [
  ["甲", "庚"],
  ["乙", "辛"],
  ["丙", "壬"],
  ["丁", "癸"],
];

const MUNCHANG = {
  甲: "巳",
  乙: "午",
  丙: "申",
  丁: "酉",
  戊: "申",
  己: "酉",
  庚: "亥",
  辛: "子",
  壬: "寅",
  癸: "卯",
};

export function eun(word) {
  return `${word}${hasBatchim(word) ? "은" : "는"}`;
}

export function eul(word) {
  return `${word}${hasBatchim(word) ? "을" : "를"}`;
}

export function iga(word) {
  return `${word}${hasBatchim(word) ? "이" : "가"}`;
}

/** 과/와 — 받침 있으면 과, 없으면 와 (대운 임오와, 대운 갑자와) */
export function gwa(word) {
  return `${word}${hasBatchim(word) ? "과" : "와"}`;
}

/** 로/으로 — 받침 없거나 ㄹ이면 로, 그 외 으로 */
export function euro(word) {
  const ch = lastHangul(word);
  if (!ch) return `${word}로`;
  const jong = (ch.charCodeAt(0) - 0xac00) % 28;
  return `${word}${jong === 0 || jong === 8 ? "로" : "으로"}`;
}

export function lastHangul(word) {
  const chars = [...String(word || "")];
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const code = chars[i].charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return chars[i];
  }
  return "";
}

export function hasBatchim(word) {
  const ch = lastHangul(word);
  if (!ch) return false;
  return (ch.charCodeAt(0) - 0xac00) % 28 !== 0;
}

export function mod(n, m) {
  return ((n % m) + m) % m;
}

export function koChar(ch) {
  const s = STEMS.indexOf(ch);
  if (s >= 0) return STEM_KO[s];
  const b = BRANCHES.indexOf(ch);
  if (b >= 0) return BRANCH_KO[b];
  return ch;
}

export function koGz(value) {
  return [...String(value ?? "")].map(koChar).join("");
}

export function koShiShen(value) {
  return SHISHEN_KO[value] || value || "";
}

export function koDiShi(value) {
  return DISHI_KO[value] || value || "";
}

/**
 * 일간 기준 장생 기점(양순·음역).
 * 통용 화토동생(火土同生): 丙·戊 장생 寅, 丁·己 장생 酉.
 * 토장생인신(土長生在申) 학파는 쓰지 않음 — 戊+子는 이 표에서 胎(태).
 */
export const CHANG_SHENG_START = {
  甲: "亥",
  乙: "午",
  丙: "寅",
  丁: "酉",
  戊: "寅",
  己: "酉",
  庚: "巳",
  辛: "子",
  壬: "申",
  癸: "卯",
};

export const DISHI_SCHOOL = {
  name: "화토동생(火土同生) 통용표",
  sources: ["자평 통용 12운성 조견", "lunar-javascript EightChar.get*DiShi 동일 기점"],
  wuZi: "태",
  wuZiCn: "胎",
  altSchool: "토장생인신 — 戊 장생 申이면 戊+子는 제왕. 본 계산은 이 학파를 쓰지 않음.",
};

const DISHI_ORDER_CN = ["长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养"];

/**
 * 일간 대비 지지의 12운성(한자).
 * lunar-javascript get*DiShi()는 해당 순간의 일간 기준이므로,
 * 세운·월운처럼 ‘다른 날’의 간지를 볼 때는 반드시 원국 일간으로 다시 계산한다.
 */
export function diShiOf(dayStem, branch) {
  const start = CHANG_SHENG_START[dayStem];
  if (!start || !branch) return "";
  const startIdx = BRANCHES.indexOf(start);
  const branchIdx = BRANCHES.indexOf(branch);
  if (startIdx < 0 || branchIdx < 0) return "";
  const yang = stemIndex(dayStem) % 2 === 0;
  const offset = yang ? mod(branchIdx - startIdx, 12) : mod(startIdx - branchIdx, 12);
  return DISHI_ORDER_CN[offset] || "";
}

/** 일간 대비 지지의 12운성(한글) */
export function koDiShiOf(dayStem, branch) {
  return koDiShi(diShiOf(dayStem, branch));
}

export function koNaYin(value) {
  return NAYIN_KO[value] || [...String(value ?? "")].map((ch) => ELEMENT_KO[ch] || ch).join("");
}

export function koWuXingPair(value) {
  return [...String(value ?? "")].map((ch) => ELEMENT_KO[ch] || ch).join("");
}

export function branchIndex(branch) {
  return BRANCHES.indexOf(branch);
}

export function stemIndex(stem) {
  return STEMS.indexOf(stem);
}

export function jiaZiIndex(gz) {
  for (let i = 0; i < 60; i += 1) {
    if (STEMS[i % 10] === gz[0] && BRANCHES[i % 12] === gz[1]) return i;
  }
  return 0;
}

export function mainStem(branch) {
  return BRANCH_MAIN[branch];
}

export function tenGod(dayStem, otherStem) {
  if (!dayStem || !otherStem) return "";
  if (dayStem === otherStem) return "비견";
  const samePolarity = stemIndex(dayStem) % 2 === stemIndex(otherStem) % 2;
  const mine = STEM_ELEMENT[dayStem];
  const theirs = STEM_ELEMENT[otherStem];
  const child = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" };
  const wealth = { 목: "토", 화: "금", 토: "수", 금: "목", 수: "화" };
  const officer = { 목: "금", 화: "수", 토: "목", 금: "화", 수: "토" };
  const parent = { 목: "수", 화: "목", 토: "화", 금: "토", 수: "금" };
  if (mine === theirs) return samePolarity ? "비견" : "겁재";
  if (child[mine] === theirs) return samePolarity ? "식신" : "상관";
  if (wealth[mine] === theirs) return samePolarity ? "편재" : "정재";
  if (officer[mine] === theirs) return samePolarity ? "편관" : "정관";
  if (parent[mine] === theirs) return samePolarity ? "편인" : "정인";
  return "";
}

function paired(table, a, b) {
  return table.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/**
 * 일대일 지지 관계(우선순위: 자형 → 충 → 합 → 원진 → 해).
 * 자미·축오는 원진∩육해이므로 점수·표기 호환을 위해 주라벨은「원진」.
 * 육해 단독(인사·묘진·신해·유술)은「해」로 반환하되, 일진 점수 가중치는 붙이지 않는다.
 */
export function branchRelation(a, b) {
  if (!a || !b) return "";
  if (a === b) return SELF_PUNISH.has(a) ? "자형" : "";
  if (paired(CLASH, a, b)) return "충";
  if (paired(COMBINE, a, b)) return "합";
  if (paired(WONJIN, a, b)) return "원진";
  if (paired(YUKHAE, a, b)) return "해";
  return "";
}

/** 원진·육해 동시 성립 여부 등 해석용 플래그(점수 공식과 분리) */
export function branchRelationFlags(a, b) {
  if (!a || !b) {
    return { 자형: false, 충: false, 합: false, 원진: false, 해: false };
  }
  return {
    자형: a === b && SELF_PUNISH.has(a),
    충: paired(CLASH, a, b),
    합: paired(COMBINE, a, b),
    원진: paired(WONJIN, a, b),
    해: paired(YUKHAE, a, b),
  };
}

export function stemRelation(a, b) {
  if (!a || !b || a === b) return "";
  if (paired(STEM_COMBINE, a, b)) return "합";
  if (paired(STEM_CLASH, a, b)) return "충";
  return "";
}

export function groupKey(branch) {
  if ("申子辰".includes(branch)) return "신자진";
  if ("寅午戌".includes(branch)) return "인오술";
  if ("巳酉丑".includes(branch)) return "사유축";
  if ("亥卯未".includes(branch)) return "해묘미";
  return "";
}

const DOHWA = { 신자진: "酉", 인오술: "卯", 사유축: "午", 해묘미: "子" };
const YEOKMA = { 신자진: "寅", 인오술: "申", 사유축: "亥", 해묘미: "巳" };

export function specialBranches(dayStem, dayBranch) {
  const key = groupKey(dayBranch);
  return {
    munchang: MUNCHANG[dayStem],
    dohwa: DOHWA[key],
    yeokma: YEOKMA[key],
  };
}

export function elementBalance(pillars) {
  const count = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  pillars.forEach((pillar) => {
    count[STEM_ELEMENT[pillar.gan]] += 1;
    count[BRANCH_ELEMENT[pillar.zhi]] += 1;
  });
  return count;
}

export function judgeStrength(dayStem, count) {
  const mine = STEM_ELEMENT[dayStem];
  const parent = { 목: "수", 화: "목", 토: "화", 금: "토", 수: "금" }[mine];
  const child = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" }[mine];
  const wealth = { 목: "토", 화: "금", 토: "수", 금: "목", 수: "화" }[mine];
  const officer = { 목: "금", 화: "수", 토: "목", 금: "화", 수: "토" }[mine];
  const support = count[mine] + count[parent];
  const drain = count[child] + count[wealth] + count[officer];
  const strong = support >= drain;
  return {
    strong,
    label: strong ? "신강" : "신약",
    support,
    drain,
    favorable: strong ? [child, wealth, officer] : [parent, mine],
    unfavorable: strong ? [parent, mine] : [child, wealth, officer],
    roles: { mine, parent, child, wealth, officer },
  };
}

export function levelFromScore(score) {
  if (score >= 85) return "대길";
  if (score >= 74) return "길";
  if (score >= 62) return "평";
  if (score >= 50) return "신중";
  return "흉";
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, Math.round(n)));
}
