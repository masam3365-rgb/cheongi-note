/**
 * 당사주(唐四柱) — 음력 생년월일시로 12성 네 자리를 뽑는 독립 모듈.
 *
 * 채택 판본 (승인 고정):
 * - 한국 민간 통설, 남녀 모두 순행, inclusive(출발자리=1)
 * - 음력 연·월·일, 윤달은 평달과 동일 월번호
 * - 시진은 천기노트(lunar-javascript EightChar)와 동일 — 전통 정각 경계
 * - 생시 미상 시 시성 미생성
 *
 * 사주명리(간지·오행·대운)와 재료·판단을 혼합하지 않음.
 * 해석문은 백과 길/흉·전통 상징을 바탕으로 자체 작성(현대 저서 복제 없음).
 *
 * 출처 메모:
 * - 한국민족문화대백과사전 「당사주」(점법) — 12성·세는 법·길7/흉5
 * - 국립한글박물관 한박웃음(2021-11) — 음력 변환 후 배치 예시
 */

import { BRANCHES, koGz, eul } from "./ganzhi.js";

/** @typedef {"子"|"丑"|"寅"|"卯"|"辰"|"巳"|"午"|"未"|"申"|"酉"|"戌"|"亥"} Branch */

/** 지지 → 12성 (자=천귀 … 해=천수) */
export const DANG_SAJU_STARS = Object.freeze({
  子: { id: "cheon-gwi", name: "천귀성", hanja: "天貴", fortune: "길", animal: "쥐" },
  丑: { id: "cheon-aek", name: "천액성", hanja: "天厄", fortune: "흉", animal: "소" },
  寅: { id: "cheon-gwon", name: "천권성", hanja: "天權", fortune: "길", animal: "호랑이" },
  卯: { id: "cheon-pa", name: "천파성", hanja: "天破", fortune: "흉", animal: "토끼" },
  辰: { id: "cheon-gan", name: "천간성", hanja: "天奸", fortune: "길", animal: "용" },
  巳: { id: "cheon-mun", name: "천문성", hanja: "天文", fortune: "길", animal: "뱀" },
  午: { id: "cheon-bok", name: "천복성", hanja: "天福", fortune: "길", animal: "말" },
  未: { id: "cheon-yeok", name: "천역성", hanja: "天驛", fortune: "흉", animal: "양" },
  申: { id: "cheon-go", name: "천고성", hanja: "天孤", fortune: "흉", animal: "원숭이" },
  酉: { id: "cheon-in", name: "천인성", hanja: "天刃", fortune: "흉", animal: "닭" },
  戌: { id: "cheon-ye", name: "천예성", hanja: "天藝", fortune: "길", animal: "개" },
  亥: { id: "cheon-su", name: "천수성", hanja: "天壽", fortune: "길", animal: "돼지" },
});

const HOUR_INDEX = Object.freeze({
  子: 1,
  丑: 2,
  寅: 3,
  卯: 4,
  辰: 5,
  巳: 6,
  午: 7,
  未: 8,
  申: 9,
  酉: 10,
  戌: 11,
  亥: 12,
});

/**
 * 시진 경계 정책 기록.
 * 천기노트는 lunar-javascript EightChar 시지를 쓰며, 관측상 전통 정각 경계
 * (子≈23:00–01:00)에 가깝다. 일부 민간 :30 보정표(23:30–01:30)와는 다를 수 있다.
 */
export const DANG_SAJU_HOUR_POLICY = Object.freeze({
  id: "cheongi_eightchar_same",
  label: "천기노트 시진표(lunar-javascript EightChar)와 동일",
  traditionalNote:
    "한국민족문화대백과·국립한글박물관 사례는 전통 2시간 시진(정각대)을 전제합니다. 본 서비스는 기존 명식 시주와 같은 시지를 쓰므로 당사주·명리 시진이 어긋나지 않습니다. 민간 :30 보정표와는 경계 시각이 다를 수 있습니다.",
});

/** inclusive 순행: 출발 지지를 1로 세어 steps칸째 */
export function stepBranchForward(startBranch, steps) {
  const start = BRANCHES.indexOf(startBranch);
  if (start < 0) throw new Error(`지원하지 않는 지지: ${startBranch}`);
  const n = Number(steps);
  if (!Number.isFinite(n) || n < 1) throw new Error("세는 횟수는 1 이상이어야 합니다.");
  const idx = (start + (Math.floor(n) - 1)) % 12;
  return BRANCHES[idx];
}

function starAt(branch) {
  const meta = DANG_SAJU_STARS[branch];
  if (!meta) throw new Error(`12성 배속 없음: ${branch}`);
  return {
    branch,
    branchKo: koGz(branch),
    ...meta,
  };
}

function slot(period, periodLabel, branch, role) {
  const star = starAt(branch);
  return {
    period,
    periodLabel,
    role,
    ...star,
  };
}

/**
 * 순수 계산 — 음력 연지·월·일·시지(또는 미상)
 * @param {{ yearBranch: Branch, lunarMonth: number, lunarDay: number, hourBranch?: Branch|null, hourUnknown?: boolean, leapNormalized?: boolean }} input
 */
export function computeDangSajuStars(input) {
  const yearBranch = input.yearBranch;
  if (!DANG_SAJU_STARS[yearBranch]) throw new Error("음력 생년 띠(지지)가 올바르지 않습니다.");
  const lunarMonth = Number(input.lunarMonth);
  const lunarDay = Number(input.lunarDay);
  if (!Number.isFinite(lunarMonth) || lunarMonth < 1 || lunarMonth > 12) {
    throw new Error("음력 월이 올바르지 않습니다.");
  }
  if (!Number.isFinite(lunarDay) || lunarDay < 1 || lunarDay > 30) {
    throw new Error("음력 일이 올바르지 않습니다.");
  }

  const yearStarBranch = yearBranch;
  const monthStarBranch = stepBranchForward(yearStarBranch, lunarMonth);
  const dayStarBranch = stepBranchForward(monthStarBranch, lunarDay);

  const hourUnknown = Boolean(input.hourUnknown || !input.hourBranch);
  let hourStarBranch = null;
  let hourIndex = null;
  if (!hourUnknown) {
    hourIndex = HOUR_INDEX[input.hourBranch];
    if (!hourIndex) throw new Error("생시 지지가 올바르지 않습니다.");
    hourStarBranch = stepBranchForward(dayStarBranch, hourIndex);
  }

  const cho = slot("cho", "초년운", yearStarBranch, "년성");
  const jung = slot("jung", "중년운", monthStarBranch, "월성");
  const mal = slot("mal", "말년운", dayStarBranch, "일성");
  const total = hourStarBranch ? slot("total", "평생 총운", hourStarBranch, "시성") : null;

  return {
    method: {
      edition: "korean_folk_inclusive_forward",
      inclusive: true,
      direction: "forward_both_genders",
      calendar: "lunar",
      leapMonth: "same_month_number",
      hourPolicy: DANG_SAJU_HOUR_POLICY,
    },
    lunar: {
      month: lunarMonth,
      day: lunarDay,
      leapNormalized: Boolean(input.leapNormalized),
      yearBranch,
      yearBranchKo: koGz(yearBranch),
    },
    hourUnknown,
    hourBranch: hourUnknown ? null : input.hourBranch,
    hourIndex,
    stars: {
      cho,
      jung,
      mal,
      total,
    },
    calcTrace: {
      year: { from: null, steps: 0, to: yearStarBranch, note: "음력 생년 띠 자리" },
      month: { from: yearStarBranch, steps: lunarMonth, to: monthStarBranch, note: "띠를 1로 음력 생월까지" },
      day: { from: monthStarBranch, steps: lunarDay, to: dayStarBranch, note: "월성 자리를 1로 음력 생일까지" },
      hour: hourUnknown
        ? { from: dayStarBranch, steps: null, to: null, note: "생시 미상 — 시성 미생성" }
        : {
            from: dayStarBranch,
            steps: hourIndex,
            to: hourStarBranch,
            note: "일성 자리를 자시=1로 생시까지",
          },
    },
    placement: [cho, jung, mal, ...(total ? [total] : [])],
  };
}

/** 12성별 성격·주제 상징 (자체 작성, 확정 예언·저서 복제 없음) */
const STAR_VOICE = Object.freeze({
  子: {
    temperament: "사람 사이에서 호감을 얻기 쉽고, 분위기 메이커가 되기 쉬운 결입니다.",
    wealth: "인연·소개를 통한 기회와 잘 맞습니다. 체면 소비만 한 번 더 점검하세요.",
    career: "대외 업무·서비스·조율 역할이 잘 맞습니다.",
    family: "정이 깊고, 집안의 분위기를 밝게 만드려고 합니다.",
    relation: "귀인·소개가 따라오기 쉬운 편입니다. 가벼운 약속도 성실히 지키면 신뢰가 쌓입니다.",
    caution: "호감에 기대 결정을 서두르지 말고, 중요한 일은 하루 쉬어 다시 보세요.",
  },
  丑: {
    temperament: "참을성이 있고 현실을 차분히 보는 편입니다. 속마음을 늦게 드러내기도 합니다.",
    wealth: "천천히 쌓는 저축·반복 수입과 잘 맞습니다. 한꺼번에 크게 벌려 하지 마세요.",
    career: "실무·관리·꾸준한 장인형 일이 안정적입니다.",
    family: "책임감이 크지만, 걱정이 표정으로 남을 수 있습니다. 짧은 대화로 풀어 주세요.",
    relation: "오래 가는 인연을 선호합니다. 새 만남은 속도를 낮추면 편합니다.",
    caution: "몸이 무거울 때는 일정을 줄이고, 혼자 짐을 과도하게 지지 마세요.",
  },
  寅: {
    temperament: "추진력과 리더십이 돋보입니다. 방향을 정하면 앞장서기 쉽습니다.",
    wealth: "목표를 세우면 수입 통로를 넓히기 쉽습니다. 권한과 책임을 문서화하세요.",
    career: "관리·기획·현장 지휘처럼 주도권이 있는 자리가 잘 맞습니다.",
    family: "가족을 지키려는 마음이 큽니다. 지시 톤보다 상의 톤이 관계를 부드럽게 합니다.",
    relation: "영향력 있는 사람과 인연이 닿기 쉽습니다. 예의와 경계를 함께 지키세요.",
    caution: "성급함이 실수로 이어질 수 있으니, 큰일 전에는 하루의 냉각기를 두세요.",
  },
  卯: {
    temperament: "감각이 빠르고 변화를 즐기는 편입니다. 형식을 깨는 아이디어가 나옵니다.",
    wealth: "흐름이 빠른 수입·지출이 생기기 쉽습니다. 고정비를 먼저 고정하세요.",
    career: "기획·마케팅·창작처럼 변화가 있는 일이 잘 맞습니다.",
    family: "자유로운 분위기를 좋아합니다. 약속 시간은 미리 맞춰 두면 갈등이 줄습니다.",
    relation: "인연의 시작과 끝이 분명한 편입니다. 중요한 관계는 정기 연락으로 잇세요.",
    caution: "흩어지기 쉬운 집중력을 한 가지 목표에 묶어 두면 성과가 안정됩니다.",
  },
  辰: {
    temperament: "눈치와 순발력이 좋습니다. 상황을 읽고 임기응변하는 힘이 있습니다.",
    wealth: "기회 포착이 빠릅니다. 계약·보증은 문구를 천천히 확인하세요.",
    career: "협상·영업·문제 해결형 역할이 잘 맞습니다.",
    family: "가족을 위해 머리를 많이 씁니다. 속마음을 짧게라도 공유하면 오해가 줄습니다.",
    relation: "복잡한 관계도 조율할 수 있습니다. 이중 약속은 피하세요.",
    caution: "잔걱정이 늘면 수면과 식사 리듬부터 단순화하세요.",
  },
  巳: {
    temperament: "배우려는 마음과 표현력이 있습니다. 지식을 나누는 자리에서 빛이 납니다.",
    wealth: "전문성·자격·콘텐츠로 가치가 쌓이기 쉽습니다.",
    career: "교육·연구·글·상담·전문직이 잘 맞습니다.",
    family: "대화와 가르침으로 가족을 돕습니다. 설교 톤만 피하면 따뜻해집니다.",
    relation: "스승·선배·지적 동료가 귀인이 되기 쉽습니다.",
    caution: "머릿속 계획이 과하면 실행 목록을 세 줄로 줄이세요.",
  },
  午: {
    temperament: "복록과 여유를 느끼기 쉬운 밝은 기운입니다. 사람을 끌어당기는 온기가 있습니다.",
    wealth: "안정된 수입·식복·생활 여유와 잘 맞습니다. 과시는 한 단계만 낮추세요.",
    career: "대외 신뢰가 중요한 일, 손님을 맞는 일이 잘 맞습니다.",
    family: "집안의 중심이 되기 쉽습니다. 쉴 시간도 권리로 인정하세요.",
    relation: "도움을 주고받는 인연이 많습니다. 받은 호의는 작은 감사로 돌려주세요.",
    caution: "편안함에 안주하면 목표가 흐려집니다. 분기마다 한 가지 도전을 두세요.",
  },
  未: {
    temperament: "움직이고 현장을 다니는 에너지가 있습니다. 앉아만 있으면 답답해질 수 있습니다.",
    wealth: "이동·유통·현장 매출과 잘 맞습니다. 출장비·교통비를 따로 관리하세요.",
    career: "영업·물류·현장·외근형 업무가 잘 맞습니다.",
    family: "집을 비우는 시간이 길 수 있습니다. 짧은 안부라도 정해진 리듬을 만드세요.",
    relation: "멀리 있는 인연·여행 중 만남이 열리기 쉽습니다.",
    caution: "이사·큰 이동을 너무 자주 겹치지 말고, 한 번에 하나만 움직이세요.",
  },
  申: {
    temperament: "독립심이 강하고 혼자만의 시간이 필요합니다. 군중 속에서도 중심을 지킵니다.",
    wealth: "자기 전문성으로 벌면 안정적입니다. 무리한 공동 투자는 신중히.",
    career: "전문 기술·연구·프리랜스처럼 자율성이 있는 일이 잘 맞습니다.",
    family: "정이 있어도 표현이 적을 수 있습니다. 짧은 관심 한 줄이 관계를 지킵니다.",
    relation: "소수의 깊은 인연이 소중합니다. 억지 네트워킹보다 품질을 택하세요.",
    caution: "고립감이 오면 산책·취미로 몸을 움직이고, 가까운 사람과 짧게 이야기하세요.",
  },
  酉: {
    temperament: "결단이 빠르고 원칙이 분명합니다. 날카로운 시선으로 허점을 잘 봅니다.",
    wealth: "정리·마감·회수에 강합니다. 칼 같은 지출 통제가 도움이 됩니다.",
    career: "감사·품질·수술적 개선·분석 업무가 잘 맞습니다.",
    family: "바른말을 하려다 날이 설 수 있습니다. 칭찬을 먼저 한 줄 붙이세요.",
    relation: "선명하고 솔직한 사람이 귀인입니다. 모호한 약속은 거절해도 됩니다.",
    caution: "긴장·날카로움이 몸에 남으면 스트레칭과 수면을 우선하세요.",
  },
  戌: {
    temperament: "손재주·감각·표현력이 있습니다. 만드는 일에서 보람을 느끼기 쉽습니다.",
    wealth: "기술·작품·서비스 품질로 값이 붙습니다. 단가를 너무 낮추지 마세요.",
    career: "예능·디자인·기술·공방·실습형 직업이 잘 맞습니다.",
    family: "재능을 가족과 나누면 분위기가 밝아집니다. 완벽주의만 살짝 내려놓으세요.",
    relation: "같은 취미·기술을 가진 동료가 귀인이 됩니다.",
    caution: "재능을 흩뿌리지 말고, 한 시즌에 대표작 하나만 완성하세요.",
  },
  亥: {
    temperament: "끈기와 자기 세계가 뚜렷합니다. 한번 정한 방향을 오래 붙잡습니다.",
    wealth: "장기 저축·꾸준한 적립과 잘 맞습니다. 단기 유행 투자는 거리를 두세요.",
    career: "오래 가는 전문성·보살핌·연구 지속형 일이 잘 맞습니다.",
    family: "가족에 대한 책임감이 큽니다. 고집이 세게 느껴지면 선택지를 두 개만 제시하세요.",
    relation: "오래 곁에 두는 인연을 선호합니다. 새 인연은 천천히 열어도 됩니다.",
    caution: "고집이 길을 막으면, ‘이번만 다르게’ 실험 하루를 정해 보세요.",
  },
});

function fortuneTone(fortune) {
  return fortune === "길"
    ? "흐름이 비교적 수월한 별입니다. 기회를 잡되 자만은 금물입니다."
    : "점검이 필요한 별입니다. 나쁜 예언이 아니라, 속도와 경계를 조절하라는 신호로 읽습니다.";
}

function buildTemperament(placement) {
  const lines = placement.map((s) => {
    const voice = STAR_VOICE[s.branch];
    return `${s.periodLabel}(${s.name}): ${voice.temperament}`;
  });
  const gil = placement.filter((s) => s.fortune === "길").length;
  const hyung = placement.length - gil;
  lines.push(
    `네 자리 중 길성 ${gil}·주의 신호 ${hyung}입니다. 한 별만으로 인생을 단정하지 말고, 네 시기의 결을 이어서 보세요.`,
  );
  return lines;
}

function buildLifeStages(stars) {
  const order = [stars.cho, stars.jung, stars.mal, stars.total].filter(Boolean);
  return order.map((s) => {
    const voice = STAR_VOICE[s.branch];
    return {
      period: s.period,
      periodLabel: s.periodLabel,
      starName: s.name,
      branchKo: s.branchKo,
      fortune: s.fortune,
      lines: [
        `${s.periodLabel}의 별은 ${s.name}(${s.hanja}, ${s.branchKo})입니다. ${fortuneTone(s.fortune)}`,
        s.name === "천권성" && s.period === "mal"
          ? "말년의 천권성은 앞에서 끌기보다, 쌓아 온 판단력을 작은 역할로 나누는 결입니다."
          : s.name === "천권성" && s.period === "jung"
            ? "중년의 천권성은 방향과 책임을 맡기 쉬운 결입니다. 문서와 역할이 힘이 됩니다."
            : voice.temperament,
        `실천: ${
          s.name === "천권성" && s.period === "mal"
            ? "큰 권한보다 시간·금액이 보이는 일 하나만 남기세요."
            : voice.caution
        }`,
      ],
    };
  });
}

function topicBundle(placement, key) {
  return placement.map((s) => {
    const voice = STAR_VOICE[s.branch];
    let bit = voice[key];
    if (s.name === "천권성" && key === "wealth") {
      bit =
        s.period === "mal"
          ? "이미 아는 역할·조언을 작은 규모로 나누는 쪽이 맞습니다. 권한은 문서와 시간 한도로 남기세요."
          : s.period === "jung"
            ? "한창 일할 때는 목표와 역할을 문서로 남기며 수입 길을 넓히기 쉽습니다. 권한을 말로만 두지 마세요."
            : bit;
    } else if (s.name === "천권성" && key === "career") {
      bit =
        s.period === "mal"
          ? "지휘를 키우기보다 경험을 짧게 나누는 자리가 맞습니다. 새 직함을 나이로 막지는 않습니다."
          : s.period === "jung"
            ? "관리·기획처럼 주도권이 있는 자리에서 힘이 나기 쉽습니다."
            : bit;
    }
    return `${s.periodLabel}·${s.name}: ${bit}`;
  });
}

/** 주제 도입 한 줄 — 별별 문장과 겹치지 않는 읽기 안내 */
function topicLead(placement, theme) {
  const names = placement.map((s) => `${s.periodLabel} ${s.name}`).join(" · ");
  const leads = {
    wealth: `돈의 흐름은 ${names}의 결을 시기별로 나눠 읽습니다. ‘크게 번다/잃는다’가 아니라, 모으기·쓰기·기다리기의 리듬 참고입니다.`,
    career: `일과 사업의 적성은 ${eul(names)} 이어서 봅니다. 직함보다 ‘어떤 페이스의 일자리’가 오래가는지에 초점을 둡니다.`,
    family: `부부·가족 분위기는 ${names}의 온도로 가늠합니다. 점수나 길흉 한마디로 관계를 단정하지 않습니다.`,
    relation: `인간관계·귀인은 ${names}에서 누가 힘이 되는지 힌트를 줍니다. 만남의 성패보다 신뢰·연락 리듬을 점검하세요.`,
  };
  return leads[theme] || "";
}

function buildCompareWithBazi() {
  return [
    "공통점: 둘 다 태어난 연·월·일·시를 재료로 삶의 리듬을 참고합니다. 결정은 본인의 선택과 준비가 최종입니다.",
    "차이점: 사주명리는 간지·오행·십신·대운으로 세밀히 보고, 당사주는 12성의 만남으로 초·중·말·평생의 결을 단순하게 봅니다.",
    "당사주 연지는 음력 해의 띠를 쓰고, 명리 년주는 입춘 절기 기준일 수 있어 설 전후·입춘 전후에 글자가 다를 수 있습니다. 서로 틀린 것이 아니라 체계가 다릅니다.",
    "시진은 명식과 같은 출생시각·시지를 재료로 씁니다. 다만 당사주 시성은 일성에서 시진 칸만큼 순행해 ‘별이 앉은 지지’를 구하므로, 명식 시지와 글자가 다를 수 있습니다. 서로 틀린 계산이 아니라 세는 법이 다릅니다.",
  ];
}

function buildPractice(placement) {
  const tips = placement.map((s) => STAR_VOICE[s.branch].caution);
  return [
    "당사주는 참고용 민간 점법입니다. 건강·법률·투자 판단을 대신하지 않습니다.",
    ...tips.slice(0, 4),
    "길성이 많아도 준비가 없으면 기회가 스치고, 주의 신호가 있어도 리듬을 조절하면 일상이 안정됩니다.",
  ];
}

/**
 * @param {object} chart buildChart 결과(또는 strip 후 lunarYearBranch 등 포함)
 */
export function buildDangSaju(chart) {
  if (!chart) throw new Error("명식이 없습니다.");
  const yearBranch =
    chart.lunarYearBranch ||
    (chart.lunarYearGanZhi ? String(chart.lunarYearGanZhi).slice(-1) : "") ||
    null;
  if (!yearBranch || !DANG_SAJU_STARS[yearBranch]) {
    throw new Error("음력 생년 띠를 구할 수 없습니다.");
  }
  const lunarMonth = Number(chart.lunarMonth);
  const lunarDay = Number(chart.lunarDay);
  const hourUnknown = Boolean(chart.hourUnknown);
  const hourBranch = hourUnknown ? null : chart.pillars?.[3]?.zhi || null;

  const core = computeDangSajuStars({
    yearBranch,
    lunarMonth,
    lunarDay,
    hourBranch,
    hourUnknown,
    leapNormalized: Boolean(chart.lunarLeap),
  });

  const placement = core.placement;
  const focus = core.stars.total || core.stars.jung || core.stars.cho;
  const summary = hourUnknown
    ? `당사주 초년 ${core.stars.cho.name} · 중년 ${core.stars.jung.name} · 말년 ${core.stars.mal.name}입니다. 출생 시각이 없어 평생 총운(시성)은 계산하지 않았습니다.`
    : `당사주 초년 ${core.stars.cho.name} · 중년 ${core.stars.jung.name} · 말년 ${core.stars.mal.name} · 평생 ${core.stars.total.name}입니다. 네 별의 결을 시기별로 이어 읽습니다.`;

  const topics = {
    wealth: topicBundle(placement, "wealth"),
    career: topicBundle(placement, "career"),
    business: topicBundle(placement, "career"),
    marriage: topicBundle(placement, "family"),
    family: topicBundle(placement, "family"),
    children: topicBundle(placement, "family"),
    compatibility: topicBundle(placement, "relation"),
    health: placement.map((s) => `${s.periodLabel}·${s.name}: ${STAR_VOICE[s.branch].caution}`),
    moving: topicBundle(placement, "relation"),
    travel: topicBundle(placement, "relation"),
    newyear: [
      `올해를 볼 때 당사주 중년 자리(${core.stars.jung.name})와 평생 자리(${
        core.stars.total?.name || "시성 미상"
      })의 결을 함께 참고하세요.`,
      ...topicBundle(placement, "caution").slice(0, 2),
    ],
    general: buildTemperament(placement),
  };

  return {
    id: "dangsaju",
    name: "당사주",
    summary,
    points: [
      `배치: ${placement.map((s) => `${s.periodLabel} ${s.name}(${s.branchKo})`).join(" · ")}`,
      `음력 ${core.lunar.month}월 ${core.lunar.day}일 · 생년 띠 ${core.lunar.yearBranchKo}${
        core.lunar.leapNormalized ? " · 윤달(월번호 동일 적용)" : ""
      }`,
      hourUnknown
        ? "출생 시각 미입력 — 시성(평생 총운)은 만들지 않았습니다."
        : `시진 ${koGz(core.hourBranch)} (시수 ${core.hourIndex}) · ${DANG_SAJU_HOUR_POLICY.label}`,
      STAR_VOICE[focus.branch].temperament,
    ],
    ...core,
    temperament: buildTemperament(placement),
    lifeStages: buildLifeStages(core.stars),
    wealth: [topicLead(placement, "wealth"), ...topicBundle(placement, "wealth")],
    career: [topicLead(placement, "career"), ...topicBundle(placement, "career")],
    family: [topicLead(placement, "family"), ...topicBundle(placement, "family")],
    relation: [topicLead(placement, "relation"), ...topicBundle(placement, "relation")],
    practice: buildPractice(placement),
    compareWithBazi: [
      ...buildCompareWithBazi(),
      hourUnknown || !core.stars.total
        ? ""
        : `이 명식: 사주명식 시주는 ${chart.pillars?.[3]?.gzKo || "—"}(시지 ${chart.pillars?.[3]?.zhiKo || "—"})입니다. 당사주 시성 ${core.stars.total.name}의 지지 ${core.stars.total.branchKo}는 일성에서 시진 ${core.hourIndex}칸을 순행해 별이 앉은 자리입니다.`,
    ].filter(Boolean),
    topics,
    /** 엔진 탭·렌즈용 */
    cells: BRANCHES.map((b) => ({
      branch: b,
      branchKo: koGz(b),
      ...DANG_SAJU_STARS[b],
      activePeriods: placement.filter((s) => s.branch === b).map((s) => s.periodLabel),
    })),
  };
}

/** 두 사람 당사주 관계 참고 (확정 궁합 단정 금지) */
export function buildDangSajuRelation(a, b) {
  if (!a?.stars || !b?.stars) return null;
  const pairs = [
    ["cho", "초년"],
    ["jung", "중년"],
    ["mal", "말년"],
    ["total", "평생"],
  ];
  const lines = [];
  let same = 0;
  for (const [key, label] of pairs) {
    const sa = a.stars[key];
    const sb = b.stars[key];
    if (!sa || !sb) {
      lines.push(`${label}: 한쪽 시성이 없어 비교하지 않습니다.`);
      continue;
    }
    if (sa.branch === sb.branch) {
      same += 1;
      lines.push(
        `${label}: 둘 다 ${sa.name}이라 비슷한 리듬을 탈 수 있습니다. 역할만 나누면 충돌이 줄습니다.`,
      );
    } else {
      lines.push(
        `${label}: ${sa.name}(본인) · ${sb.name}(상대). 속도·표현이 다를 수 있으니 일정과 감정을 말로 맞추세요.`,
      );
    }
  }
  lines.push(
    same >= 2
      ? "겹치는 별이 있어 공감대가 생기기 쉽습니다. 그래도 사주명리 궁합·생활 습관을 함께 보세요."
      : "별이 고르게 달라 서로 보완하거나 속도 조절이 필요할 수 있습니다. 참고용이며 만남을 단정하지 않습니다.",
  );
  return { sameCount: same, lines };
}

export function dangSajuEngineFromChart(chart) {
  const built = buildDangSaju(chart);
  return {
    id: built.id,
    name: built.name,
    summary: built.summary,
    points: built.points,
    cells: built.cells,
    placement: built.placement,
    stars: built.stars,
    hourUnknown: built.hourUnknown,
    method: built.method,
    calcTrace: built.calcTrace,
    lunar: built.lunar,
  };
}
