/**
 * 고객이 선택적으로 적은 ‘가장 궁금한 한 가지’ → 기존 계산·주제 매칭으로만 조언.
 * 외부 AI 없음. 매칭 불가 시 예언·임의 답변 생성 금지.
 */

import { CUSTOM_CATALOG } from "./customFortune.js";

const TOPIC_KEYWORDS = [
  {
    id: "wealth",
    keys: ["재물", "돈", "수입", "저축", "투자", "빚", "통장", "월급", "매출", "미수", "부자", "가난", "경제"],
  },
  {
    id: "career",
    keys: ["직장", "이직", "승진", "취업", "면접", "커리어", "직업", "회사", "업무", "평가", "퇴사", "연봉", "안정"],
  },
  {
    id: "business",
    keys: ["사업", "창업", "개업", "동업", "가게", "자영업", "스타트업", "법인", "풀리"],
  },
  {
    id: "marriage",
    keys: ["결혼", "혼인", "배우자", "연애", "소개팅", "약혼", "예식", "인연"],
  },
  {
    id: "compatibility",
    keys: ["궁합", "상대", "커플", "남친", "여친", "남편", "아내", "두 사람"],
  },
  {
    id: "children",
    keys: ["자녀", "아이", "임신", "육아", "적성", "진로", "아들", "딸", "학교"],
  },
  {
    id: "family",
    keys: ["부부", "가족", "시댁", "처가", "부모", "형제", "가정", "갈등"],
  },
  {
    id: "moving",
    keys: ["이사", "부동산", "집", "매매", "전세", "월세", "계약", "등기", "아파트"],
  },
  {
    id: "health",
    keys: ["건강", "몸", "수면", "피로", "병원", "컨디션", "다이어트"],
  },
  {
    id: "travel",
    keys: ["여행", "출장", "해외", "휴가", "비행"],
  },
  {
    id: "newyear",
    keys: ["신년", "올해", "내년", "세운", "한 해", "연운", "총운"],
  },
  {
    id: "retirement",
    keys: ["노후", "은퇴", "10년", "앞으로", "인생", "대운", "장기"],
  },
  {
    id: "nameology",
    keys: ["이름", "성명", "한자", "개명", "이름풀이", "작명"],
  },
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

function scoreTopicRow(text, row) {
  let score = 0;
  for (const key of row.keys) {
    if (text.includes(key)) score += key.length >= 2 ? 2 : 1;
  }
  return score;
}

/**
 * 질문에 매칭되는 주제를 점수 순으로 반환(복수 주제 지원).
 * @returns {Array<{ topicId: string, title: string, score: number }>}
 */
export function matchConcernTopics(concernText, { limit = 3 } = {}) {
  const text = sanitizeConcern(concernText);
  if (!text) return [];
  const scored = [];
  for (const row of TOPIC_KEYWORDS) {
    const score = scoreTopicRow(text, row);
    if (score <= 0) continue;
    const meta = CUSTOM_CATALOG.find((item) => item.id === row.id);
    scored.push({
      topicId: row.id,
      title: meta?.title || row.id,
      score,
    });
  }
  scored.sort((a, b) => b.score - a.score || a.topicId.localeCompare(b.topicId));
  return scored.slice(0, Math.max(1, limit));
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

  const match = matchConcernTopic(concern);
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
      message:
        "주제는 연결되었으나 바로 붙일 계산 요약이 부족해, 임의 답변은 만들지 않았습니다. 맞춤 구성에서 해당 주제를 골라 미리보기를 확인해 주세요.",
    };
  }

  return {
    matched: true,
    concern,
    topicId: match.topicId,
    title: match.title,
    lines: unique,
    message: `적어 주신 고민을 「${match.title}」 주제의 기존 계산 결과와 연결했습니다.`,
  };
}
