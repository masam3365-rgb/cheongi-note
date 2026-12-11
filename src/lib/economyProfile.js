/**
 * 직업·경제활동 상태 / 경제적 관심사 (선택 입력).
 * 사주로 실제 직업·소득·투자 성과를 확정하지 않는다.
 */

/** @typedef {"employee"|"self_employed"|"owner"|"freelance"|"seeker"|"job_change"|"homemaker"|"retiree"|"student"|"other"|"undisclosed"|"general"} WorkRole */

export const WORK_ROLE_OPTIONS = [
  ["employee", "직장인"],
  ["self_employed", "자영업자"],
  ["owner", "사업가"],
  ["freelance", "프리랜서"],
  ["seeker", "취업 준비 중"],
  ["job_change", "이직 준비 중"],
  ["homemaker", "전업주부"],
  ["retiree", "은퇴 및 퇴직"],
  ["other", "기타"],
  ["undisclosed", "응답하지 않음"],
];

export const MONEY_FOCUS_OPTIONS = [
  ["", "선택 안 함"],
  ["save", "재물 축적"],
  ["expand", "사업 확장"],
  ["startup", "창업"],
  ["job", "취업 및 이직"],
  ["side", "부업 및 추가 수입"],
  ["debt", "부채 및 지출 관리"],
  ["estate", "부동산"],
  ["invest", "주식 및 투자"],
  ["retire", "은퇴 및 노후 준비"],
  ["other", "기타"],
];

const ROLE_ALIAS = {
  employee: "employee",
  직장인: "employee",
  self_employed: "self_employed",
  자영업: "self_employed",
  자영업자: "self_employed",
  owner: "owner",
  사업가: "owner",
  사업: "owner",
  freelance: "freelance",
  프리랜서: "freelance",
  seeker: "seeker",
  취업준비생: "seeker",
  "취업 준비 중": "seeker",
  "취업준비": "seeker",
  job_change: "job_change",
  "이직 준비 중": "job_change",
  이직: "job_change",
  homemaker: "homemaker",
  전업주부: "homemaker",
  retiree: "retiree",
  은퇴자: "retiree",
  "은퇴 및 퇴직": "retiree",
  은퇴: "retiree",
  퇴직: "retiree",
  student: "student",
  학생: "student",
  other: "other",
  기타: "other",
  undisclosed: "undisclosed",
  "응답하지 않음": "undisclosed",
  "응답하지않음": "undisclosed",
  general: "general",
  일반: "general",
};

export const WORK_ROLE_COPY = {
  general: {
    label: "일반",
    wealth: "수입·지출·고정비를 한 장에 모아 보는 리듬이 중심입니다. 큰돈은 하루 자고 결정하세요.",
    career:
      "직장·사업으로 단정하지 않고, 창작·개인활동·돌봄·학습처럼 지금 맡은 일의 일정·역할·마감 균형이 본체입니다. 이번 주 할 일 하나만 분명히 하세요.",
    chance: "미뤄 둔 일정·서류·창작 마감 중 하나를 구체 날짜로 옮기면 흐름이 정리됩니다.",
    caution: "급한 약속과 큰 결정을 같은 날에 몰아넣지 마세요.",
    lens: "balance",
  },
  employee: {
    label: "직장인",
    wealth: "월급, 성과급, 승진에 묶인 돈이 중심입니다. 부업은 회사 규정을 확인한 뒤에만 여세요.",
    career: "보고, 평가, 팀 역할이 올해 직업운의 본체입니다. 문서로 남긴 성과가 점수가 됩니다.",
    chance: "회의와 평가 전에 성과를 한 장으로 정리하세요.",
    caution: "메신저로만 한 약속은 메일로 한 줄 더 남기세요.",
    lens: "employed",
  },
  self_employed: {
    label: "자영업자",
    wealth: "매출보다 입금일·고정비·재고가 중심입니다. 확장 전에 받는 돈부터 잠그세요.",
    career: "영업·운영·마감을 혼자 묶지 말고, 이번 달 역할 하나만 덜어 내세요.",
    chance: "단골·기존 거래에서 추가 주문을 만드는 달이 이득입니다.",
    caution: "외상과 재고를 같은 달에 늘리지 마세요.",
    lens: "business",
  },
  owner: {
    label: "사업가",
    wealth: "매출보다 입금일과 미수금이 중심입니다. 판을 키우기 전에 받는 돈부터 잠그세요.",
    career: "사람을 더 쓰기 전에 이번 달 고정비와 역할을 적으세요. 대표의 시간이 곧 사업의 속도입니다.",
    chance: "단골과 기존 계약에서 추가 주문을 만드는 달이 이득입니다.",
    caution: "외상과 재고를 같은 달에 늘리지 마세요.",
    lens: "business",
  },
  freelance: {
    label: "프리랜서",
    wealth: "프로젝트 입금·세금·공백 달을 한 장에 두면 흔들림이 줄어듭니다.",
    career: "단가·범위·마감을 문장으로 남기는 것이 본체입니다. 무료 수정 범위를 먼저 정하세요.",
    chance: "기존 클라이언트 추가 의뢰를 먼저 보세요.",
    caution: "선입금 없이 큰 작업을 시작하지 마세요.",
    lens: "independent",
  },
  seeker: {
    label: "취업 준비 중",
    wealth: "합격 전의 재물운은 큰 투자가 아니라 시험·면접 비용과 첫 월급의 시점입니다.",
    career: "많이 지원하기보다 맞는 세 곳에 깊게 쓰세요. 자격과 포트폴리오가 소개를 대신합니다.",
    chance: "서류와 면접 일정을 이번 주에 확정하면 기회가 붙습니다.",
    caution: "결과 대기 중의 충동 소비와 야식 약속을 줄이세요.",
    lens: "seek",
  },
  job_change: {
    label: "이직 준비 중",
    wealth: "이직 전후의 공백·세금·퇴직 정산을 먼저 적으세요. 큰 소비는 합격·입사 뒤로 미루세요.",
    career: "이직은 ‘더 좋은 곳’보다 ‘대체 가능한 실무 증빙’이 본체입니다. 지원 전에 성과 한 장을 만드세요.",
    chance: "면접·레퍼런스 일정을 한 주에 몰지 마세요.",
    caution: "현 직장 인수인계와 새 지원을 같은 날에 겹치지 않게 하세요.",
    lens: "seek",
  },
  homemaker: {
    label: "전업주부",
    wealth: "가정 고정비·공동 지출·비상금 리듬이 중심입니다. 큰 소비는 가족과 날짜를 맞춰 보세요.",
    career: "가정·돌봄·자기 일정의 균형이 본체입니다. 무리한 ‘직장형 성과’ 문장으로 읽지 마세요.",
    chance: "이번 주 가정 일정·자기 시간 한 칸을 달력에 비워 두세요.",
    caution: "비교·압박으로 큰 결정을 서두르지 마세요.",
    lens: "home",
  },
  retiree: {
    label: "은퇴 및 퇴직",
    wealth: "생활비·연금·고정 지출의 리듬이 중심입니다. 큰 투자보다 나가는 돈을 먼저 잠그세요.",
    career: "새 직함·승진보다 하루 루틴과 건강·관계의 균형이 본체입니다. 취업·승진 문장으로 읽지 마세요.",
    chance: "가벼운 모임과 산책처럼, 몸과 마음이 편해지는 약속을 먼저 잡으세요.",
    caution: "충동적인 큰 계약과 밤늦은 걱정 전화를 피하세요.",
    lens: "retire",
  },
  student: {
    label: "학생",
    wealth: "용돈·학비·아르바이트 수입의 리듬이 중심입니다. 큰 소비보다 시험·과제 비용을 먼저 잡으세요.",
    career: "성적·과제·동아리·인턴처럼 ‘지금 쌓는 기록’이 본체입니다. 한 가지를 포트폴리오로 남기세요.",
    chance: "이번 주 과제·시험 일정 하나를 달력에 확정하면 흐름이 정리됩니다.",
    caution: "밤늦은 충동 소비와 비교 쇼핑을 줄이세요.",
    lens: "study",
  },
  other: {
    label: "기타",
    wealth: "수입·지출을 한 장에 모아 보는 리듬이 중심입니다. 큰돈은 하루 자고 결정하세요.",
    career: "지금 맡은 일의 일정·역할·마감 균형이 본체입니다. 한 가지만 분명히 하세요.",
    chance: "미뤄 둔 일정 하나를 구체 날짜로 옮기세요.",
    caution: "급한 약속과 큰 결정을 같은 날에 몰아넣지 마세요.",
    lens: "balance",
  },
  undisclosed: {
    label: "응답하지 않음",
    wealth: "직업·소득 형태를 특정하지 않습니다. 수입·지출·고정비를 조건부로만 참고합니다.",
    career: "직장·사업·돌봄 등 여러 가능성을 조건부로만 읽습니다. 사주로 실제 직업을 추정하지 않습니다.",
    chance: "이번 주 할 일·점검 일정 하나만 달력에 남기세요.",
    caution: "한 가지 직업 시나리오만으로 단정하지 마세요.",
    lens: "open",
  },
};

/**
 * @returns {WorkRole}
 */
export function normalizeWorkRole(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!s) return "undisclosed";
  if (ROLE_ALIAS[s]) return ROLE_ALIAS[s];
  if (WORK_ROLE_COPY[raw]) return /** @type {WorkRole} */ (raw);
  return "undisclosed";
}

/** @deprecated profile 호환 — 빈 값은 general(기존)이 아니라 undisclosed로 통일하려면 normalizeWorkRole 사용 */
export function normalizeRole(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "general";
  const mapped = normalizeWorkRole(raw);
  // 레거시: 공란만 general 유지 (기존 필수 흐름 호환)
  if (mapped === "undisclosed" && !s) return "general";
  if (mapped === "undisclosed" && s && !ROLE_ALIAS[s.toLowerCase()] && !WORK_ROLE_COPY[raw]) {
    return "general";
  }
  return mapped === "undisclosed" && /응답|미입력|none|unknown/i.test(s) ? "undisclosed" : mapped;
}

export function workRoleCopy(role) {
  return WORK_ROLE_COPY[normalizeWorkRole(role)] || WORK_ROLE_COPY.undisclosed;
}

export function isRetiredRole(role) {
  return normalizeWorkRole(role) === "retiree";
}

export function isBusinessRole(role) {
  const r = normalizeWorkRole(role);
  return r === "owner" || r === "self_employed";
}

export function isSeekingRole(role) {
  const r = normalizeWorkRole(role);
  return r === "seeker" || r === "job_change";
}

export function normalizeMoneyFocus(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (!s) return "";
  const map = {
    save: "save",
    "재물 축적": "save",
    expand: "expand",
    "사업 확장": "expand",
    startup: "startup",
    창업: "startup",
    job: "job",
    "취업 및 이직": "job",
    side: "side",
    "부업 및 추가 수입": "side",
    debt: "debt",
    "부채 및 지출 관리": "debt",
    estate: "estate",
    부동산: "estate",
    invest: "invest",
    "주식 및 투자": "invest",
    retire: "retire",
    "은퇴 및 노후 준비": "retire",
    other: "other",
    기타: "other",
  };
  return map[s] || map[String(raw ?? "").trim()] || "";
}

export function moneyFocusLabel(focus) {
  const id = normalizeMoneyFocus(focus);
  if (!id) return "";
  const hit = MONEY_FOCUS_OPTIONS.find(([value]) => value === id);
  return hit ? hit[1] : "";
}

export function readEconomyExtras(raw = {}) {
  const moneyFocus = normalizeMoneyFocus(raw.moneyFocus ?? raw.economyFocus);
  const moneyFocusNote = String(raw.moneyFocusNote || "")
    .trim()
    .slice(0, 200);
  return {
    moneyFocus,
    moneyFocusLabel: moneyFocusLabel(moneyFocus),
    moneyFocusNote: moneyFocus === "other" ? moneyFocusNote : "",
  };
}
