/**
 * 생활 환경(혼인·역할) — 해석 문장용.
 * 사주 원국·대운·세운·월운·일진 점수 공식과는 분리된다.
 */

export const ROLES = {
  general: {
    label: "일반",
    wealth: "수입·지출·고정비를 한 장에 모아 보는 리듬이 중심입니다. 큰돈은 하루 자고 결정하세요.",
    career:
      "직장·사업으로 단정하지 않고, 창작·개인활동·돌봄·학습처럼 지금 맡은 일의 일정·역할·마감 균형이 본체입니다. 이번 주 할 일 하나만 분명히 하세요.",
    chance: "미뤄 둔 일정·서류·창작 마감 중 하나를 구체 날짜로 옮기면 흐름이 정리됩니다.",
    caution: "급한 약속과 큰 결정을 같은 날에 몰아넣지 마세요.",
  },
  employee: {
    label: "직장인",
    wealth: "월급, 성과급, 승진에 묶인 돈이 중심입니다. 부업은 회사 규정을 확인한 뒤에만 여세요.",
    career: "보고, 평가, 팀 역할이 올해 직업운의 본체입니다. 문서로 남긴 성과가 점수가 됩니다.",
    chance: "회의와 평가 전에 성과를 한 장으로 정리하세요.",
    caution: "메신저로만 한 약속은 메일로 한 줄 더 남기세요.",
  },
  owner: {
    label: "사업가",
    wealth: "매출보다 입금일과 미수금이 중심입니다. 판을 키우기 전에 받는 돈부터 잠그세요.",
    career: "사람을 더 쓰기 전에 이번 달 고정비와 역할을 적으세요. 대표의 시간이 곧 사업의 속도입니다.",
    chance: "단골과 기존 계약에서 추가 주문을 만드는 달이 이득입니다.",
    caution: "외상과 재고를 같은 달에 늘리지 마세요.",
  },
  student: {
    label: "학생",
    wealth: "용돈·학비·아르바이트 수입의 리듬이 중심입니다. 큰 소비보다 시험·과제 비용을 먼저 잡으세요.",
    career: "성적·과제·동아리·인턴처럼 ‘지금 쌓는 기록’이 본체입니다. 한 가지를 포트폴리오로 남기세요.",
    chance: "이번 주 과제·시험 일정 하나를 달력에 확정하면 흐름이 정리됩니다.",
    caution: "밤늦은 충동 소비와 비교 쇼핑을 줄이세요.",
  },
  seeker: {
    label: "취업준비생",
    wealth: "합격 전의 재물운은 큰 투자가 아니라 시험·면접 비용과 첫 월급의 시점입니다.",
    career: "많이 지원하기보다 맞는 세 곳에 깊게 쓰세요. 자격과 포트폴리오가 소개를 대신합니다.",
    chance: "서류와 면접 일정을 이번 주에 확정하면 기회가 붙습니다.",
    caution: "결과 대기 중의 충동 소비와 야식 약속을 줄이세요.",
  },
  retiree: {
    label: "은퇴자",
    wealth: "생활비와 고정 이체의 리듬이 중심입니다. 큰 투자보다 불필요한 지출을 줄이세요.",
    career: "새 직함보다 하루 루틴과 건강·관계의 균형이 올해의 본체입니다. 무리한 일정은 줄이세요.",
    chance: "가벼운 모임과 산책처럼, 몸과 마음이 편해지는 약속을 먼저 잡으세요.",
    caution: "충동적인 큰 계약과 밤늦은 걱정 전화를 피하세요.",
  },
};

/** UI·관리자 공통 선택 목록 (값 유지: single/married 호환) */
export const STATUS_OPTIONS = [
  ["single", "미혼"],
  ["dating", "연애 중"],
  ["married", "기혼"],
  ["divorced", "이혼"],
  ["widowed", "사별"],
  ["remarried", "재혼"],
];

export const ROLE_OPTIONS = [
  ["", "미입력(일반 생활)"],
  ["employee", "직장인"],
  ["owner", "사업가"],
  ["student", "학생"],
  ["seeker", "취업준비생"],
  ["retiree", "은퇴자"],
];

const STATUSES = {
  single: {
    label: "미혼",
    love: "새 만남과 관계의 속도를 봅니다. 확정 전에는 한 사람에게 시간을 쓰세요.",
    chance: "소개와 모임에서는 한 사람과 다음 약속을 정하세요.",
    caution: "여러 대화를 동시에 끌면 오해가 커집니다.",
  },
  dating: {
    label: "연애 중",
    love: "지금 곁에 있는 사람과의 말투·일정이 운을 가릅니다. 다음 약속 하나를 구체적으로 정하세요.",
    chance: "둘만의 짧은 일정(식사·산책)을 먼저 잡으세요.",
    caution: "비교·추궁보다 사실 확인을 먼저 하세요.",
  },
  married: {
    label: "기혼",
    love: "새 인연보다 배우자와 생활의 온도를 봅니다. 돈과 일정은 둘이 같이 적으세요.",
    chance: "배우자와 식사 한 끼, 일정 한 줄을 같이 잡으세요.",
    caution: "집안 돈을 혼자 결정하거나 비교하는 말을 피하세요.",
  },
  divorced: {
    label: "이혼",
    love: "관계의 정리와 생활 리듬 회복을 봅니다. 새 만남은 서두르기보다 경계를 분명히 하세요.",
    chance: "서류·일정·생활비를 한 장으로 정리하는 날이 도움이 됩니다.",
    caution: "감정으로 큰 약속을 서두르지 마세요.",
  },
  widowed: {
    label: "사별",
    love: "마음의 온도와 일상의 리듬을 소중히 봅니다. 무리한 만남보다 편안한 사람을 우선하세요.",
    chance: "가까운 이와 짧은 안부·산책을 잡는 편이 마음이 편해집니다.",
    caution: "혼자 큰 결정을 밤중에 내리지 마세요.",
  },
  remarried: {
    label: "재혼",
    love: "새로 꾸린 가정과 생활의 조율을 봅니다. 일정·돈·호칭을 둘이 같이 맞춰 가세요.",
    chance: "배우자와 이번 주 일정 한 줄을 함께 적으세요.",
    caution: "이전과 비교하는 말, 혼자 결정하는 큰돈을 피하세요.",
  },
};

/**
 * 레거시 single/married 및 한글 표기 호환.
 * 알 수 없는 값은 single로 두지 않고, married 계열만 기혼으로 인식.
 */
export function normalizeStatus(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase();
  const map = {
    single: "single",
    미혼: "single",
    dating: "dating",
    "연애": "dating",
    "연애중": "dating",
    "연애 중": "dating",
    married: "married",
    기혼: "married",
    divorced: "divorced",
    이혼: "divorced",
    widowed: "widowed",
    사별: "widowed",
    remarried: "remarried",
    재혼: "remarried",
  };
  if (map[s]) return map[s];
  if (STATUSES[raw]) return raw;
  return "single";
}

export function normalizeRole(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase();
  // 미입력·공란은 직장인으로 단정하지 않음
  if (!s) return "general";
  const map = {
    general: "general",
    일반: "general",
    employee: "employee",
    직장인: "employee",
    owner: "owner",
    사업가: "owner",
    사업: "owner",
    student: "student",
    학생: "student",
    seeker: "seeker",
    취업준비생: "seeker",
    retiree: "retiree",
    은퇴자: "retiree",
  };
  if (map[s]) return map[s];
  if (ROLES[raw]) return raw;
  return "general";
}

/** 부부·가정 중심 해석 (기혼·재혼) */
export function isPartneredStatus(status) {
  const s = normalizeStatus(status);
  return s === "married" || s === "remarried";
}

export function readProfile(raw) {
  const statusKey = normalizeStatus(raw?.status);
  const roleKey = normalizeRole(raw?.role);
  const role = ROLES[roleKey];
  const status = STATUSES[statusKey];
  if (!status) throw new Error("혼인 상태를 골라 주세요.");
  if (!role) throw new Error("역할(직장인·사업가·학생·취업준비생·은퇴자)을 골라 주세요.");
  const concern = String(raw?.concern || "");
  const businessAsk = /사업|창업|개업|가게|전환/.test(concern);
  const hiringAsk = /취업|이력서|면접|채용공고/.test(concern);
  const startupCopy =
    roleKey === "owner" || (businessAsk && !hiringAsk && roleKey !== "seeker") ? ROLES.owner : role;
  return {
    role: roleKey,
    status: statusKey,
    roleLabel: startupCopy === ROLES.owner && roleKey !== "owner" ? "창업 전환" : role.label,
    statusLabel: status.label,
    wealth: startupCopy.wealth,
    career: startupCopy.career,
    love: status.love,
    wealthChance: startupCopy.chance,
    wealthCaution: startupCopy.caution,
    careerChance: startupCopy.chance,
    careerCaution: startupCopy.caution,
    loveChance: status.chance,
    loveCaution: status.caution,
    partnered: isPartneredStatus(statusKey),
  };
}
