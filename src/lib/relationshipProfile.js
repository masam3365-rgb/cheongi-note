/**
 * 신청서 선택 항목 — 혼인·자녀·인연 궁금점 (선택 입력).
 * 사주로 실제 혼인·이혼·사별을 확정하지 않으며, 입력값만 문장 톤에 반영한다.
 */

/** @typedef {"single"|"dating"|"married"|"separated"|"divorced"|"remarried"|"widowed"|"solo"|"other"|"undisclosed"} RelationStatus */
/** @typedef {"yes"|"no"|"undisclosed"|""} ChildrenFlag */
/** @typedef {"timing"|"meeting"|"spouse"|"conflict"|"separation"|"remarriage"|"solo_life"|"family"|"other"|""} RelationFocus */

export const RELATION_STATUS_OPTIONS = [
  ["single", "미혼"],
  ["dating", "연애 중"],
  ["married", "기혼"],
  ["separated", "별거 중"],
  ["divorced", "이혼"],
  ["remarried", "재혼"],
  ["widowed", "사별"],
  ["solo", "독신 생활 중"],
  ["other", "기타"],
  ["undisclosed", "응답하지 않음"],
];

export const CHILDREN_OPTIONS = [
  ["", "선택 안 함"],
  ["yes", "자녀 있음"],
  ["no", "자녀 없음"],
  ["undisclosed", "응답하지 않음"],
];

export const RELATION_FOCUS_OPTIONS = [
  ["", "선택 안 함"],
  ["timing", "결혼 시기"],
  ["meeting", "좋은 인연과 만남"],
  ["spouse", "배우자와의 관계"],
  ["conflict", "부부 갈등"],
  ["separation", "이혼 및 관계 변화 고민"],
  ["remarriage", "재혼과 새로운 인연"],
  ["solo_life", "독신 생활"],
  ["family", "자녀 및 가족 관계"],
  ["other", "기타 직접 입력"],
];

const STATUS_ALIAS = {
  single: "single",
  미혼: "single",
  dating: "dating",
  연애: "dating",
  연애중: "dating",
  "연애 중": "dating",
  married: "married",
  기혼: "married",
  separated: "separated",
  별거: "separated",
  별거중: "separated",
  "별거 중": "separated",
  divorced: "divorced",
  이혼: "divorced",
  remarried: "remarried",
  재혼: "remarried",
  widowed: "widowed",
  사별: "widowed",
  solo: "solo",
  독신: "solo",
  "독신생활": "solo",
  "독신 생활": "solo",
  "독신 생활 중": "solo",
  other: "other",
  기타: "other",
  undisclosed: "undisclosed",
  "응답하지않음": "undisclosed",
  "응답하지 않음": "undisclosed",
  none: "undisclosed",
  unknown: "undisclosed",
};

const STATUS_COPY = {
  single: {
    label: "미혼",
    love: "새 만남과 관계의 속도를 봅니다. 확정 전에는 한 사람에게 시간을 쓰세요.",
    chance: "소개와 모임에서는 한 사람과 다음 약속을 정하세요.",
    caution: "여러 대화를 동시에 끌면 오해가 커집니다.",
    lens: "meeting",
  },
  dating: {
    label: "연애 중",
    love: "지금 곁에 있는 사람과의 말투·일정이 운을 가릅니다. 다음 약속 하나를 구체적으로 정하세요.",
    chance: "둘만의 짧은 일정(식사·산책)을 먼저 잡으세요.",
    caution: "비교·추궁보다 사실 확인을 먼저 하세요.",
    lens: "meeting",
  },
  married: {
    label: "기혼",
    love: "새 인연보다 배우자와 생활의 온도를 봅니다. 돈과 일정은 둘이 같이 적으세요.",
    chance: "배우자와 식사 한 끼, 일정 한 줄을 같이 잡으세요.",
    caution: "집안 돈을 혼자 결정하거나 비교하는 말을 피하세요.",
    lens: "spouse",
  },
  separated: {
    label: "별거 중",
    love: "거리 두기와 생활 리듬 회복을 참고로 봅니다. 큰 결정은 하루를 자고 하세요.",
    chance: "서류·생활비·일정 중 하나만 먼저 정리하세요.",
    caution: "감정으로 최종 합의를 서두르지 마세요. 이 안내는 결과를 단정하지 않습니다.",
    lens: "separation",
  },
  divorced: {
    label: "이혼",
    love: "관계의 정리와 생활 리듬 회복을 봅니다. 새 만남은 서두르기보다 경계를 분명히 하세요.",
    chance: "서류·일정·생활비를 한 장으로 정리하는 날이 도움이 됩니다.",
    caution: "감정으로 큰 약속을 서두르지 마세요.",
    lens: "remarriage",
  },
  remarried: {
    label: "재혼",
    love: "새로 꾸린 가정과 생활의 조율을 봅니다. 일정·돈·호칭을 둘이 같이 맞춰 가세요.",
    chance: "배우자와 이번 주 일정 한 줄을 함께 적으세요.",
    caution: "이전과 비교하는 말, 혼자 결정하는 큰돈을 피하세요.",
    lens: "spouse",
  },
  widowed: {
    label: "사별",
    love: "마음의 온도와 일상의 리듬을 소중히 봅니다. 무리한 만남보다 편안한 사람을 우선하세요.",
    chance: "가까운 이와 짧은 안부·산책을 잡는 편이 마음이 편해집니다.",
    caution: "혼자 큰 결정을 밤중에 내리지 마세요.",
    lens: "solo_life",
  },
  solo: {
    label: "독신 생활 중",
    love: "독립적인 삶의 리듬과 가까운 인간관계를 봅니다. 결혼 여부를 단정하지 않습니다.",
    chance: "혼자 지키는 루틴과 가벼운 모임을 균형 있게 잡으세요.",
    caution: "비교·압박으로 큰 결정을 서두르지 마세요.",
    lens: "solo_life",
  },
  other: {
    label: "기타",
    love: "입력하신 상황을 존중하며, 관계의 속도·약속·생활 리듬을 참고로 봅니다.",
    chance: "이번 주 관계에서 확인할 일정·역할 하나만 적어 두세요.",
    caution: "확정되지 않은 이야기를 단정하지 마세요.",
    lens: "meeting",
  },
  undisclosed: {
    label: "응답하지 않음",
    love: "혼인 상태를 특정하지 않습니다. 미혼·기혼·재출발 등 여러 가능성을 조건부로만 참고합니다.",
    chance: "관계의 다음 약속·생활 리듬 중 하나만 달력에 남겨 두세요.",
    caution: "사주만으로 실제 혼인·이혼·사별을 추정·확정하지 않습니다.",
    lens: "meeting",
  },
};

/**
 * 빈 값·미응답은 undisclosed. 레거시 single/married 및 한글 호환.
 * @returns {RelationStatus}
 */
export function normalizeRelationStatus(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!s) return "undisclosed";
  if (STATUS_ALIAS[s]) return STATUS_ALIAS[s];
  if (STATUS_COPY[raw]) return /** @type {RelationStatus} */ (raw);
  return "undisclosed";
}

/** @deprecated use normalizeRelationStatus — profile.js 호환 별칭 */
export function normalizeStatus(raw) {
  return normalizeRelationStatus(raw);
}

export function relationStatusLabel(status) {
  return STATUS_COPY[normalizeRelationStatus(status)]?.label || "응답하지 않음";
}

export function relationStatusCopy(status) {
  return STATUS_COPY[normalizeRelationStatus(status)] || STATUS_COPY.undisclosed;
}

/** 부부·동거 가정 중심 해석 (기혼·재혼) */
export function isPartneredStatus(status) {
  const s = normalizeRelationStatus(status);
  return s === "married" || s === "remarried";
}

/** 혼인 상태를 특정하지 않음 */
export function isStatusUndisclosed(status) {
  return normalizeRelationStatus(status) === "undisclosed";
}

export function normalizeChildrenFlag(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (!s) return "";
  if (["yes", "y", "있음", "자녀 있음", "children", "has"].includes(s)) return "yes";
  if (["no", "n", "없음", "자녀 없음", "none"].includes(s)) return "no";
  if (["undisclosed", "응답하지 않음", "응답하지않음", "unknown"].includes(s)) return "undisclosed";
  return "";
}

export function childrenLabel(flag) {
  const f = normalizeChildrenFlag(flag);
  if (f === "yes") return "자녀 있음";
  if (f === "no") return "자녀 없음";
  if (f === "undisclosed") return "응답하지 않음";
  return "";
}

export function normalizeRelationFocus(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (!s) return "";
  const map = {
    timing: "timing",
    "결혼 시기": "timing",
    meeting: "meeting",
    "좋은 인연과 만남": "meeting",
    spouse: "spouse",
    "배우자와의 관계": "spouse",
    conflict: "conflict",
    "부부 갈등": "conflict",
    separation: "separation",
    "이혼 및 관계 변화 고민": "separation",
    remarriage: "remarriage",
    "재혼과 새로운 인연": "remarriage",
    solo_life: "solo_life",
    "독신 생활": "solo_life",
    family: "family",
    "자녀 및 가족 관계": "family",
    other: "other",
    "기타 직접 입력": "other",
    기타: "other",
  };
  return map[s] || map[String(raw ?? "").trim()] || "";
}

export function relationFocusLabel(focus) {
  const id = normalizeRelationFocus(focus);
  if (!id) return "";
  const hit = RELATION_FOCUS_OPTIONS.find(([value]) => value === id);
  return hit ? hit[1] : "";
}

/**
 * 신청서에서 넘어온 선택 필드를 reading에 붙일 형태로 정규화.
 * children / relationFocus / relationFocusNote 는 기기 저장 대상이 아님.
 */
export function readRelationExtras(raw = {}) {
  const children = normalizeChildrenFlag(raw.children ?? raw.childrenFlag);
  const relationFocus = normalizeRelationFocus(raw.relationFocus ?? raw.marriageFocus);
  const relationFocusNote = String(raw.relationFocusNote || raw.marriageFocusNote || "")
    .trim()
    .slice(0, 200);
  return {
    children,
    childrenLabel: childrenLabel(children),
    relationFocus,
    relationFocusLabel: relationFocusLabel(relationFocus),
    relationFocusNote: relationFocus === "other" ? relationFocusNote : "",
  };
}
