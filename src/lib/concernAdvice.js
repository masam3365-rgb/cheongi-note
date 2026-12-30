/**
 * 고객이 선택적으로 적은 ‘가장 궁금한 한 가지’ → 기존 계산·주제 매칭으로만 조언.
 * 외부 AI 없음. 매칭 불가 시 예언·임의 답변 생성 금지.
 * ‘안정’ 단독으로는 직업운으로 분류하지 않음 — 문맥(금전/직업)을 본다.
 */

import { CUSTOM_CATALOG } from "./customFortune.js";

/** 주제별 키워드·구문. phrases는 문맥 가중치가 더 큼. */
const TOPIC_RULES = [
  {
    id: "wealth",
    keys: [
      "재물",
      "금전",
      "재정",
      "돈",
      "빚",
      "부채",
      "상환",
      "대출",
      "수입",
      "지출",
      "저축",
      "투자",
      "통장",
      "월급",
      "미수",
      "부자",
      "가난",
      "경제",
      "갚",
      "빚값",
    ],
    phrases: [
      "금전적 안정",
      "경제적 안정",
      "재정 안정",
      "수입 안정",
      "돈.*안정",
      "빚.*갚",
      "부채.*갚",
      "빚을 갚",
      "대출.*갚",
      "상환",
    ],
  },
  {
    id: "business",
    keys: ["사업", "창업", "개업", "동업", "가게", "자영업", "스타트업", "법인", "장사", "매출", "거래처"],
    phrases: ["사업이 풀", "사업.*풀리", "매출.*늘", "가게.*안정"],
  },
  {
    id: "career",
    keys: ["직장", "이직", "승진", "취업", "면접", "커리어", "회사", "업무", "평가", "퇴사", "연봉", "성공운"],
    phrases: ["직업 안정", "직업의 안정", "직장 안정", "고용 안정", "일자리 안정", "계속 다닐", "직장을 계속", "다닐 수 있"],
    // ‘직업’은 단독 키로도 인정하되 ‘안정’ 단독은 제외
    softKeys: ["직업"],
  },
  {
    // 창작·작품·성과 — career 축(직장 지수)으로 읽되 제목·답변은 창작 전용
    id: "career",
    aliasTitle: "창작·작품·성과",
    creativeTrack: true,
    keys: [
      "시나리오",
      "작가",
      "영화",
      "출판",
      "창작",
      "작품",
      "공모전",
      "각본",
      "소설",
      "원고",
      "제작사",
      "연출",
      "드라마",
      "투고",
      "피칭",
      "시나리",
      "집필",
      "문학",
    ],
    phrases: [
      "작품.*제출",
      "시나리오.*작성",
      "시나리오.*제출",
      "영화.*제작",
      "제작사.*제출",
      "공모.*지원",
      "원고.*마감",
      "작품.*계약",
    ],
  },
  {
    id: "marriage",
    keys: ["결혼", "혼인", "배우자", "연애", "소개팅", "약혼", "예식", "연인", "애정"],
    phrases: ["결혼운", "배우자궁"],
  },
  {
    id: "compatibility",
    keys: ["궁합", "상대", "커플", "남친", "여친", "남편", "아내", "두 사람"],
    phrases: [],
  },
  {
    id: "children",
    keys: ["자녀", "아이", "임신", "육아", "아들", "딸", "학교"],
    phrases: ["자녀.*취업", "자녀.*진로", "아이.*진로"],
  },
  {
    id: "family",
    keys: ["부부", "가족", "시댁", "처가", "부모", "형제", "가정", "갈등"],
    phrases: [],
  },
  {
    id: "moving",
    keys: ["이사", "부동산", "집", "매매", "전세", "월세", "등기", "아파트"],
    phrases: ["집 계약", "전세 계약", "매매 계약"],
  },
  {
    id: "health",
    keys: ["건강", "질병", "체력", "수면", "피로", "병원", "컨디션", "다이어트", "몸"],
    phrases: [],
  },
  {
    id: "travel",
    keys: ["여행", "출장", "해외", "휴가", "비행"],
    phrases: [],
  },
  {
    id: "newyear",
    keys: ["신년", "올해", "내년", "세운", "한 해", "연운", "총운"],
    phrases: [],
  },
  {
    id: "retirement",
    keys: ["노후", "은퇴", "대운"],
    phrases: ["앞으로.*년", "장기.*계획"],
  },
  {
    id: "nameology",
    keys: ["이름", "성명", "한자", "개명", "이름풀이", "작명"],
    phrases: [],
  },
  {
    // 학업·진로 — 카탈로그상 career 계열로 연결하되 제목은 학업·진로
    id: "career",
    aliasTitle: "학업·진로운",
    keys: ["시험", "합격", "공부", "진학", "입시", "수능", "자격증"],
    phrases: ["진로가", "진로.*궁금"],
    studyTrack: true,
  },
];

/** 동점일 때 우선순위(금전 > 사업 > 직업 …) */
const TIE_PRIORITY = [
  "wealth",
  "business",
  "career",
  "children",
  "family",
  "marriage",
  "compatibility",
  "health",
  "moving",
  "travel",
  "retirement",
  "newyear",
  "nameology",
];

export function escapeConcernHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sanitizeConcern(raw) {
  const text = String(raw ?? "")
    .replace(/\0/g, "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, 500);
  return text;
}

function phraseHit(text, phrase) {
  if (!phrase) return false;
  if (phrase.includes(".*")) {
    try {
      return new RegExp(phrase).test(text);
    } catch {
      return text.includes(phrase.replace(/\.\*/g, ""));
    }
  }
  return text.includes(phrase);
}

/**
 * 문맥 점수 — ‘안정’ 단독은 어떤 주제에도 가산하지 않음.
 * 금전/직업 구문과 함께일 때만 해당 주제에 가산.
 */
function scoreTopicRule(text, rule) {
  let score = 0;
  for (const key of rule.keys || []) {
    if (text.includes(key)) score += key.length >= 2 ? 2 : 1;
  }
  for (const key of rule.softKeys || []) {
    if (text.includes(key)) score += 2;
  }
  for (const phrase of rule.phrases || []) {
    if (phraseHit(text, phrase)) score += 4;
  }

  // ‘안정’ 문맥 보정
  if (text.includes("안정")) {
    const moneyContext = /금전|경제|재정|돈|빚|부채|수입|재물|대출|상환/.test(text);
    const jobContext = /직업|직장|고용|이직|취업|승진|회사/.test(text);
    if (rule.id === "wealth" && moneyContext) score += 3;
    if (rule.id === "career" && jobContext && !moneyContext) score += 3;
    // 금전 문맥인데 career만 잡히던 경우 억제
    if (rule.id === "career" && moneyContext && !jobContext) score = Math.max(0, score - 4);
  }

  // 자녀+취업/진로 → children 가산
  if (rule.id === "children" && /자녀|아이|아들|딸/.test(text) && /취업|진로|적성|학교/.test(text)) {
    score += 3;
  }

  // 창작 문맥에서 ‘계약’만으로 이사·부동산(moving)이 이기지 않게
  if (
    rule.id === "moving" &&
    /시나리오|영화|출판|창작|작품|공모|작가|각본|원고|제작사|투고/.test(text) &&
    !/이사|전세|월세|부동산|등기|아파트|매매|집\s*계약/.test(text)
  ) {
    score = Math.max(0, score - 5);
  }

  // 창작 트랙 가산
  if (rule.creativeTrack && /시나리오|영화|출판|창작|작품|공모|작가|각본|제작사/.test(text)) {
    score += 3;
  }

  return score;
}

function catalogTitle(topicId, rule) {
  if (rule?.aliasTitle) return rule.aliasTitle;
  const meta = CUSTOM_CATALOG.find((item) => item.id === topicId);
  return meta?.title || topicId;
}

/**
 * 질문에 매칭되는 주제를 점수 순으로 반환(복수 주제 지원).
 * @returns {Array<{ topicId: string, title: string, score: number }>}
 */
export function matchConcernTopics(concernText, { limit = 3 } = {}) {
  const text = sanitizeConcern(concernText);
  if (!text) return [];

  const byId = new Map();
  for (const rule of TOPIC_RULES) {
    const score = scoreTopicRule(text, rule);
    if (score <= 0) continue;
    const prev = byId.get(rule.id);
    const title = catalogTitle(rule.id, rule);
    const row = {
      topicId: rule.id,
      title,
      score,
      creativeTrack: Boolean(rule.creativeTrack),
      studyTrack: Boolean(rule.studyTrack),
    };
    if (!prev || score > prev.score) {
      byId.set(rule.id, row);
    } else if (score === prev.score && rule.aliasTitle) {
      // 학업·창작 트랙 제목 유지(점수 동점)
      byId.set(rule.id, {
        ...prev,
        title: rule.aliasTitle,
        creativeTrack: prev.creativeTrack || row.creativeTrack,
        studyTrack: prev.studyTrack || row.studyTrack,
      });
    } else if (rule.creativeTrack && score >= prev.score) {
      byId.set(rule.id, { ...row, score: Math.max(score, prev.score) });
    }
  }

  let scored = [...byId.values()];
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return TIE_PRIORITY.indexOf(a.topicId) - TIE_PRIORITY.indexOf(b.topicId);
  });
  scored = scored.map((row) => decorateConcernMatch(text, row));
  scored = suppressOffTopic(text, scored);
  return scored.slice(0, Math.max(1, limit));
}

function decorateConcernMatch(text, row) {
  const next = { ...row };
  if (
    next.topicId === "career" &&
    !next.studyTrack &&
    !next.creativeTrack &&
    /계속\s*다닐|다닐\s*수\s*있|직업의\s*안정|직장\s*안정|고용\s*안정/.test(text)
  ) {
    next.stayTrack = true;
    next.title = "직장 지속";
  }
  if (next.topicId === "marriage" && /애정/.test(text) && !/결혼|혼인|배우자|약혼|예식/.test(text)) {
    next.loveTrack = true;
    next.title = "애정운";
  }
  if (next.topicId === "children" && /관계|사이/.test(text) && !/진로|취업|적성|학교|시험/.test(text)) {
    next.title = "자녀 관계";
  }
  if (next.topicId === "moving" && /이사/.test(text) && !/부동산|매매|전세|월세/.test(text)) {
    next.title = "이사·거처";
  }
  if (next.topicId === "business" && /시작|창업|열어도|해도 될|새로운 사업|새 사업/.test(text)) {
    next.startTrack = true;
  }
  return next;
}

function suppressOffTopic(text, scored) {
  const has = (re) => re.test(text);
  let next = scored;
  const healthHit = next.some((t) => t.topicId === "health");
  if (healthHit) {
    const explicit = {
      wealth: /재물|금전|재정|돈|빚|부채|상환|대출|수입|지출|저축|투자|통장|월급|미수/,
      business: /사업|창업|개업|동업|가게|자영업|장사|매출/,
      career: /직장|이직|승진|취업|면접|회사|업무|퇴사|연봉|직업|시험|합격|공부|진학|입시|수능|자격/,
      moving: /이사|부동산|전세|월세|매매|등기|아파트|집\s*계약|집/,
    };
    next = next.filter((t) => {
      if (t.topicId === "wealth" && !has(explicit.wealth)) return false;
      if (t.topicId === "business" && !has(explicit.business)) return false;
      if (t.topicId === "career" && !has(explicit.career)) return false;
      if (t.topicId === "moving" && !has(explicit.moving)) return false;
      return true;
    });
  }
  const specific = next.filter((t) => t.topicId !== "newyear");
  if (specific.length && next.some((t) => t.topicId === "newyear")) {
    next = specific;
  }
  return next;
}

/**
 * @returns {{ topicId: string, title: string, score: number } | null}
 */
export function matchConcernTopic(concernText) {
  const list = matchConcernTopics(concernText, { limit: 1 });
  return list[0] || null;
}

/**
 * 기존 pack/forecast/yearFortune 결과만 사용해 맞춤 조언 작성.
 * 매칭 실패 시 matched:false — 임의 예언 금지.
 */
export function buildConcernAdvice(reading, concernText, pack = null) {
  const concern = sanitizeConcern(concernText);
  if (!concern) return null;

  const matches = matchConcernTopics(concern, { limit: 2 });
  const match = matches[0];
  if (!match) {
    return {
      matched: false,
      concern,
      message:
        "적어 주신 내용은 주제 키워드와 바로 연결되지 않아, 임의로 예언하거나 답을 만들지 않았습니다. 재물·직장·결혼·이사·건강처럼 관심 분야를 조금 더 구체적으로 적어 주시거나, 아래 맞춤 구성에서 주제를 골라 보세요.",
    };
  }

  const item = pack?.items?.find((row) => row.id === match.topicId);
  const forecast = reading.forecast?.find((row) => row.id === match.topicId);
  const year = reading.yearFortune?.defaultYear;
  const yearPack = year != null ? reading.yearFortune?.byYear?.[year] : null;
  const ten = reading.tenYear;

  const lines = [];
  if (item?.summary) lines.push(item.summary);
  else if (forecast?.summary) lines.push(forecast.summary);

  if (match.topicId === "newyear" && yearPack?.summary) {
    lines.push(yearPack.summary);
    (yearPack.bestMonths || []).slice(0, 2).forEach((m) => {
      lines.push(`${m.month}월 · ${m.level}: ${m.summary}`);
    });
  }
  if (match.topicId === "retirement" && ten?.summary) {
    lines.push(ten.summary);
    (ten.years || []).slice(0, 3).forEach((y) => {
      lines.push(`${y.year}년 ${y.gzLabel || ""} ${y.level}: ${(y.text || "").slice(0, 120)}`);
    });
  }
  if (match.topicId === "nameology" && reading.engines) {
    const nameEng = reading.engines.find((e) => /성명|姓名|name/i.test(String(e.name || e.id || "")));
    if (nameEng?.summary) lines.push(nameEng.summary);
  }
  if (item?.actions?.length) {
    lines.push(`실천: ${item.actions[0]}`);
  } else if (item?.lifePlain?.lines?.[0]) {
    lines.push(item.lifePlain.lines[0]);
  }

  const unique = [...new Set(lines.map((l) => String(l || "").trim()).filter(Boolean))].slice(0, 6);
  if (!unique.length) {
    return {
      matched: false,
      concern,
      topicId: match.topicId,
      title: match.title,
      topics: matches,
      message:
        "주제는 연결되었으나 바로 붙일 계산 요약이 부족해, 임의 답변은 만들지 않았습니다. 맞춤 구성에서 해당 주제를 골라 미리보기를 확인해 주세요.",
    };
  }

  return {
    matched: true,
    concern,
    topicId: match.topicId,
    title: match.title,
    topics: matches,
    lines: unique,
    message:
      matches.length > 1
        ? `적어 주신 고민을 「${matches.map((m) => m.title).join(" · ")}」 주제로 나눠 기존 계산 결과와 연결했습니다.`
        : `적어 주신 고민을 「${match.title}」 주제의 기존 계산 결과와 연결했습니다.`,
  };
}
