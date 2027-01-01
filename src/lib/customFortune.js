import { buildWesternAstrology, crossAdvice, westernTopicReading } from "./westernAstrology.js";
import { scoreMarriageDay } from "./taegil.js";
import { eul, gwa, hasBatchim, iga, koGz, tenGod } from "./ganzhi.js";
import { strengthLayerCopy } from "./mingliRefine.js";
import { dayMasterPhrase, easeSentence, elementPhrase, favorBundlePhrase, strengthPhrase } from "./plainTerms.js";
import { buildCareerPlaybook } from "./careerRemedyGuide.js";
import { buildCareerLifePlain } from "./careerCopy.js";
import { buildFamilyLifePlain } from "./familyCopy.js";
import { buildHealthLifePlain } from "./healthCopy.js";
import { buildWealthEastern, buildWealthLifePlain, buildWealthVesselLines } from "./wealthCopy.js";
import { buildPlanLifePlain } from "./planCopy.js";
import { isPartneredStatus } from "./profile.js";
import {
  allowsBusinessExpansionCopy,
  allowsExamCopy,
  hourUnknownLimits,
  isRetireeMode,
  resolveLifeSituation,
  situationLabel,
} from "./lifeSituation.js";

/** 원국·신강 리드 문장은 리포트당 1회만 — 이후 주제는 고유 해석만 */
let easternOriginEmitted = false;

export function resetCustomFortuneDedupe() {
  easternOriginEmitted = false;
}

/** 주제별 동양 심층 — 공통 일간·오행 장문 반복을 피하고 역할만 짧게 */
function buildTopicEastern(topicId, chart, title, detailSections) {
  if (topicId === "wealth") return buildWealthEastern(chart);

  const strong = chart.strength.strong;
  const yong = chart.strength.favorable?.[0];
  const gi = chart.strength.unfavorable?.[0];
  const strengthEasy = strong
    ? "방향을 정하면 끝까지 가는 힘이 커 보일 때는, 주변 몫까지 혼자 지지 않도록 역할만 나누세요."
    : "도움을 받을 때 실력이 드러나기 쉬울 때는, 큰 결정을 역할을 나눈 뒤에 고르면 수월합니다.";

  const lead = [];
  if (!easternOriginEmitted) {
    easternOriginEmitted = true;
    lead.push(
      `${eul(title)} 볼 때 기본 본성은 ${dayMasterPhrase(chart.dayMasterKo, chart.dayElement)}입니다. ${strengthLayerCopy(chart)} ${strengthEasy}`,
    );
  } else {
    lead.push(`${title} 관점: ${strengthEasy}`);
  }
  if (yong) {
    lead.push(
      `이 주제에서 우선 도움이 되는 기운은 ${elementPhrase(yong, topicId)}이고, 과하면 부담이 되기 쉬운 기운은 ${elementPhrase(gi || "—", topicId)}입니다.`,
    );
  }

  const extras = (detailSections || []).flatMap((section) => (section.lines || []).slice(0, 2));
  return [...lead, ...extras].slice(0, 5);
}

const TOPIC_ACTIONS = {
  marriage: [
    "후보 해·계절이 정해지면 양가 일정 조율 1회와 주거·예산 메모 1장만 먼저 적어두세요.",
    "예식·혼인신고·상견례는 날짜를 하루로 몰지 말고, 택일 가이드의 길일 후보에서 각각 하루씩 고르세요.",
    "상대와 “화났을 때 바로 톡할지, 하루 쉴지”처럼 갈등 복구 규칙 하나만 정해 두세요.",
  ],
  compatibility: [
    "세 번째 만남에서 수면·연락 빈도·돈 씀씀이 차이를 자연스럽게 확인해 보세요.",
    "합이 강하면 결정을 너무 오래 미루지 말고, 충·원진이 보이면 큰일 전에 역할·일정을 문장으로 나누세요.",
    "공동 길일 후보가 있으면 상견례·예식·혼인신고 중 하나만 그날에 넣고 나머지는 여유를 두세요.",
  ],
  children: [
    "주 1회 같은 시간에 짧은 산책이나 함께 식사하는 약속을 하나만 만드세요.",
    "훈계가 길어질 때는 문장을 한 줄로 줄이고, 양육자 본인의 수면부터 챙기세요.",
  ],
  wealth: [
    "입금이 보이는 날과 생활비 이체 날을 같은 요일로 맞춰 보세요.",
    "보증·당일 큰 송금은 ‘하지 않을 일’로 메모에 적어 두세요.",
  ],
  wealthRetiree: [
    "이미 들어오는 이체 날짜를 확인하고, 가벼운 일거리에 쓸 시간만 한 줄로 적으세요.",
    "초기 비용이 큰 일보다, 이미 아는 일을 한 번만 시험하세요.",
  ],
  career: [
    "추천 계열에서 관심 분야 2~3개만 고르고, 관련 자격·포트폴리오 목록을 한 장으로 만드세요.",
    "서류·면담은 점수가 열리는 달에 두고, 주의 달에는 이력서의 부족한 점을 보완하세요.",
    "이번 분기에 남길 결과 파일 하나를 정해 주간 보고·자격 증빙으로 남기세요.",
  ],
  careerSeeker: [
    "추천 계열에서 관심 직종 2~3개만 고르고, 관련 자격·포트폴리오 목록을 한 장으로 만드세요.",
    "원서·접수·면접은 점수가 열리는 달에 두고, 주의 달에는 오답 정리·모의 면접으로 부족한 점을 보완하세요.",
    "이번 분기에 남길 결과 파일 하나를 정해 지원 증빙으로 남기세요.",
  ],
  careerJobChange: [
    "지금 경력에서 옮길 수 있는 역할 2~3개만 고르고, 근무 조건·급여 범위를 한 장으로 적으세요.",
    "이직 서류와 면담은 점수가 열리는 달에 두고, 주의 달에는 경력기술서의 부족한 점을 보완하세요.",
    "이번 분기에 남길 성과 기록 하나를 정해 이직 증빙으로 남기세요.",
  ],
  careerEmployee: [
    "지금 맡은 일의 적성과 평가 포인트를 한 장으로 정리하세요.",
    "면담·평가 서류는 점수가 열리는 달에 두고, 주의 달에는 새 보직보다 현재 마감을 지키세요.",
    "이번 분기에 남길 결과 파일 하나를 정해 주간 보고로 남기세요.",
  ],
  careerSenior: [
    "이번 달 고정 수입과 컨디션을 먼저 맞추고, 남는 시간에 경력을 나눌 일만 적으세요.",
    "부업은 생활비를 흔들지 않는 범위에서만 시험하고, 재취업은 무리하지 않는 시간부터 보세요.",
    "배우자·성인 자녀와 역할·돌봄을 나눠 적고, 건강 습관을 수입보다 앞에 두세요.",
  ],
  business: [
    "확장·채용·광고는 한 번에 하나만 열고, 장부·역할은 같은 주에 손대지 마세요.",
    "동업이라면 지분·역할·종료 조건을 계약서 첫 장에 적으세요.",
  ],
  moving: [
    "현장 확인 날과 계약·등기 날을 하루 이상 나누세요.",
    "계약금은 현장 확인 전에 보내지 마세요.",
  ],
  health: [
    "몸이 신호를 보내면 일정을 하나 줄이는 것을 첫 조절로 삼으세요.",
    "검진과 치료 시기는 의료진 판단을 따릅니다.",
  ],
  travel: [
    "목적이 하나인 2박 내외 일정부터 잡고, 출국 전 이틀 수면을 지키세요.",
    "점수 낮은 달에는 장거리보다 근교 회복을 고르세요.",
  ],
};

export const CUSTOM_CATALOG = [
  {
    id: "newyear",
    title: "심층 신년운세",
    blurb: "기준연도 세운·월운 심층",
    preview: "선택한 기준연도의 한 해 총운과 월별 흐름, 힘이 실리는 달·주의 달을 깊게 풀어 드립니다.",
  },
  {
    id: "wealth",
    title: "재물운과 돈의 흐름",
    blurb: "재물 그릇·금전 주의",
    preview: "돈이 모이는 그릇과 새기 쉬운 구멍, 대운에서 재물이 움직이는 시기를 봅니다.",
  },
  {
    id: "business",
    title: "사업·창업·개업운",
    blurb: "창업·동업 유불리",
    preview: "창업·확장 적기와 동업·단독 중 어디에 힘이 실리는지 알려 드립니다.",
  },
  {
    id: "career",
    title: "직장·이직·승진운",
    blurb: "적성·이직·승진 타이밍",
    preview: "맞는 일의 방향과 이직·승진·시험이 수월한 시기를 풀어 드립니다.",
  },
  {
    id: "retirement",
    title: "노후 10년 인생운세",
    blurb: "향후 10년 큰 흐름",
    preview: "앞으로 10년 세운의 온도를 보고, 노후·인생 설계에 참고할 시기를 짚어 드립니다.",
  },
  {
    id: "marriage",
    title: "결혼·인연운",
    blurb: "결혼 적기와 배우자운",
    preview: "혼담이 열리기 쉬운 해와, 배우자·인연과의 생활 리듬을 쉬운 말로 풀어 드립니다.",
  },
  {
    id: "children",
    title: "자녀 적성·진로",
    blurb: "자녀 인연·적성 성향",
    preview: "아이와의 인연 시기와 적성·진로·양육에서 힘이 되는 태도를 짚어 드립니다.",
  },
  {
    id: "family",
    title: "부부·가족운",
    blurb: "가정 화목·가족 일정",
    preview: "부부·부모·형제와의 거리와 가정 일정을 조율하기 좋은 때를 읽습니다.",
  },
  {
    id: "moving",
    title: "이사·부동산운",
    blurb: "문서운·길한 방위",
    preview: "계약·등기 문서가 열리는 때와 이사·매매에 편한 방향을 안내합니다.",
  },
  {
    id: "nameology",
    title: "성명학 이름 풀이",
    blurb: "한글·한자 획수 풀이",
    preview: "입력하신 이름·한자(있을 때)의 획수·오행 결을 성명학으로 풀어 드립니다. 임의 한자는 만들지 않습니다.",
  },
  {
    id: "health",
    title: "건강운",
    blurb: "월별 생활 리듬 점검",
    preview: "오행으로 약한 기운을 보고, 몇 월에 생활 리듬을 어떻게 챙길지 월별로 표시합니다.",
  },
  {
    id: "travel",
    title: "여행운",
    blurb: "길한 방향·추천 시기",
    preview: "기운을 북돋우는 방향과, 떠나기 좋은 달을 고르는 법을 알려 드립니다.",
  },
  {
    id: "compatibility",
    title: "타고난 배우자운과 인연 궁합 성향",
    blurb: "본인 배우자·인연 성향(상대 있으면 정밀 궁합)",
    preview: "상대 생시가 없으면 본인 명식의 배우자·인연 성향을, 있으면 두 사람 합·충을 함께 읽습니다.",
    needsPartner: true,
  },
];

export const PLANS = {
  single: { id: "single", label: "1가지 개별", price: 8000, max: 1, desc: "원하는 1개 항목만" },
  triple: { id: "triple", label: "3가지 맞춤", price: 19000, max: 3, desc: "원하는 3개 항목" },
  full: {
    id: "full",
    label: "전체운·평생운 풀 패키지",
    price: 29000,
    max: CUSTOM_CATALOG.length,
    desc: "전 주제 + 평생 총운 + 10년 세운 + PDF 리포트",
  },
  dual: {
    id: "dual",
    label: "2인 종합운세 및 궁합",
    price: 55000,
    max: 0,
    desc: "두 사람 풀 패키지 각 1부 + 정밀 궁합 1부",
  },
};

/** 요금제별 상세 구성·포함 내역 (UI 안내 박스용) */
export const PLAN_DETAILS = {
  single: {
    badge: "단품 · 약 10페이지",
    headline: "1가지 개별 운세 — 선택한 주제만 깊게",
    lead: "결혼·궁합·자녀·재물·직업·사업·이사·건강·여행 중 원하는 1가지만 골라, 근거와 행동 지침을 자세히 풀어 드립니다.",
    pages: "A4 기준 약 10페이지 분량의 주제 집중 PDF 리포트",
    includes: [
      "선택한 1개 개별운 심층 풀이 무제한 열람",
      "동양 역학 풀이 + 서양 점성학 풀이 + 동서양 교차 종합 조언 (3단 구조)",
      "선택 주제 관련 당사주(12성) 참고 풀이",
      "해당 주제의 시기·주의점·생활 행동 지침",
      "건강운 선택 시 월별 생활 리듬 점검 / 궁합 선택 시 상대 생시 입력 연동",
      "약 10페이지 주제 집중 PDF(결제 확인 후 이메일 전달)",
    ],
    tip: "아래 카드에서 보고 싶은 운세 1개를 고른 뒤 신청 및 결제하기로 이동하세요. PDF는 결제 확인 후 이메일로 받습니다.",
  },
  triple: {
    badge: "맞춤 3종 · 약 30페이지",
    headline: "맞춤 운세 3종 패키지 — 필요한 세 갈래만",
    lead: "관심 있는 운세 3개를 골라 동서양 융합 분석을 묶음으로 받아 보세요. 가장 먼저 고른 항목부터 채워지며, 4개를 누르면 안내와 함께 교체됩니다.",
    pages: "선택한 3주제 합산 약 30페이지 분량의 맞춤 PDF 리포트",
    includes: [
      "원하는 개별운 3종 심층 풀이",
      "각 주제마다 동양 역학 + 서양 점성학 + 교차 종합 3단 분석",
      "선택 주제별 당사주(12성) 참고 풀이",
      "주제별 행동 지침과 시기 요약",
      "정밀 궁합 포함 시 상대 생년월일시 반영",
      "3종 묶음 PDF(결제 확인 후 이메일 전달)",
    ],
    tip: "아래 카드에서 3개까지 고른 뒤 신청하세요. 실제 PDF는 래피드 결제 확인 후 이메일로 전달됩니다.",
  },
  full: {
    badge: "풀 패키지 · 심층 분량",
    headline: "전체운·평생운 풀 패키지 — 한 권으로 끝내는 심층 리포트",
    lead: "주제별 심층 운세와 평생 총운, 10년 세운, 12개월 월운, 개운법까지 담은 소장용 패키지입니다. 선택 시 메뉴 전체가 자동 선택됩니다.",
    pages: "100페이지 이상의 맞춤형 종합 운세 분석서. 개인별 분석 내용과 인쇄 설정에 따라 페이지 수가 달라질 수 있습니다.",
    includes: [
      "심층 신년·재물·사업·직장·노후10년·결혼·자녀·가족·이사·성명·건강·여행·정밀궁합",
      "당사주 종합 분석(12성 배치·초중말·평생 · 약 5~8쪽 별도 장)",
      "동양 10대 역학 + 서양 점성학 3단 교차 정밀 분석",
      "평생 총운 + 향후 10년 대운·세운 + 12개월 월별 운세",
      "심층 소장용 PDF(결제 확인 후 이메일 전달 · 100페이지 이상의 맞춤형 종합 운세 분석서, 개인별 분석 내용과 인쇄 설정에 따라 페이지 수가 달라질 수 있음)",
      "맞춤 개운법(음식·색·습관) 안내",
    ],
    tip: "풀 패키지는 신청 후 카드결제(래피드) 또는 현금·계좌이체로 결제합니다. 결제 확인 뒤 이메일로 PDF를 전달합니다.",
  },
  dual: {
    badge: "2인 · 55,000원",
    headline: "2인 종합운세 및 궁합 — 두 사람 풀 + 궁합",
    lead: "첫 번째·두 번째 사람 각각의 풀 패키지 전체 보고서와, 두 사람의 정밀 궁합 보고서를 함께 구성합니다. 기준연도는 두 사람에게 동일하게 적용됩니다.",
    pages: "검증 기준 예시: 개인 종합 약 100쪽 이상×2 + 궁합 약 10쪽대(명식·구성에 따라 상이)",
    includes: [
      "1인 풀 패키지 전체 보고서(당사주 종합 장 포함)",
      "2인 풀 패키지 전체 보고서(당사주 종합 장 포함)",
      "별도 정밀 궁합 보고서(성격·오행·재물·생활·가족·갈등·관계 개선·기준연도 흐름)",
      "두 사람 당사주 종합·관계·궁합 참고 풀이",
      "관리자 화면에서 두 사람 출생정보·성별·이름·한자·혼인·역할을 각각 입력",
      "PDF 3종을 각각 저장(통합 PDF는 안정성 위해 미포함)",
    ],
    tip: "두 사람 정보를 신청 화면에 입력한 뒤 카드결제(래피드) 또는 현금·계좌이체로 55,000원을 결제합니다.",
  },
};

export function formatWon(value) {
  return `${value.toLocaleString("ko-KR")}원`;
}

/** 홈페이지에 보이는 상품명. 무료 PDF 카드의 plan.label 은 그대로 둔다. */
export function customerPlanName(planOrId) {
  const id = typeof planOrId === "string" ? planOrId : planOrId?.id;
  if (id === "triple") return "맞춤 운세 3종 패키지";
  const plan = typeof planOrId === "object" && planOrId ? planOrId : PLANS[id];
  return plan?.label || "";
}

/** 첫 화면·바로 신청에 쓰는 고객용 상품명. 서버 상품 라벨과 가격은 바꾸지 않는다. */
export const HOME_PLAN_CARDS = [
  {
    id: "single",
    name: "기본 운세",
    price: PLANS.single.price,
    desc: "원하는 주제 1가지를 깊게 풀어 드립니다.",
    pages: PLAN_DETAILS.single.pages,
    items: "선택 주제 1가지 · 동양 10대 역학과 서양 점성학",
    delivery: "결제 및 신청정보 확인 후 24시간 이내 PDF 이메일",
  },
  {
    id: "triple",
    name: "종합 운세",
    price: PLANS.triple.price,
    desc: "관심 있는 운세 3가지를 묶어 신청합니다.",
    pages: PLAN_DETAILS.triple.pages,
    items: "선택 주제 3가지 · 동양 10대 역학과 서양 점성학",
    delivery: "결제 및 신청정보 확인 후 24시간 이내 PDF 이메일",
  },
  {
    id: "full",
    name: "프리미엄 평생운세",
    price: PLANS.full.price,
    desc: "평생 총운, 2027년 신년운세와 월별 운세, 주제별 심층 풀이를 한 권으로 받습니다.",
    pages: "100페이지 이상의 맞춤형 종합 운세 분석서. 개인별 분석 내용과 인쇄 설정에 따라 페이지 수가 달라질 수 있습니다.",
    items: "재물운·직업운·가족운·건강운 등 전체 주제 · 동양 10대 역학과 서양 점성학",
    delivery: "결제 및 신청정보 확인 후 24시간 이내 PDF 이메일",
  },
  {
    id: "dual",
    name: "2인 종합운세 및 궁합",
    price: PLANS.dual.price,
    desc: "두 사람의 종합운세와 궁합을 함께 신청합니다.",
    pages: PLAN_DETAILS.dual.pages,
    items: "두 사람 종합운세 + 정밀 궁합 · 동양 10대 역학과 서양 점성학",
    delivery: "결제 및 신청정보 확인 후 24시간 이내 PDF 이메일",
  },
];

export function homePlanName(planOrId) {
  const id = typeof planOrId === "string" ? planOrId : planOrId?.id;
  return HOME_PLAN_CARDS.find((item) => item.id === id)?.name || customerPlanName(planOrId);
}

export function priceFor(planId, selectedCount) {
  if (planId === "full") return PLANS.full.price;
  if (planId === "triple" || selectedCount >= 2) return PLANS.triple.price;
  return PLANS.single.price;
}

function byId(list, id) {
  return list?.find((item) => item.id === id);
}

function loveYearRows(forecast, limit = 4) {
  const love = byId(forecast, "love");
  return (love?.years || []).filter((item) => item.score >= 68).slice(0, limit);
}

function isMarried(reading) {
  return isPartneredStatus(reading.profile?.status);
}

function marriageSeasonHint(chart, married) {
  const fill = chart.strength.favorable[0];
  if (fill === "목" || fill === "화") {
    return married
      ? { seasons: "봄(3~5월)·초여름", reason: "목·화 기운이 도움이라 따뜻한 계절의 가족 행사·기념일이 몸에 덜 부담입니다." }
      : { seasons: "봄(3~5월)·초여름", reason: "목·화 기운이 도움이라 따뜻한 계절 예식이 몸에 덜 부담입니다." };
  }
  if (fill === "금" || fill === "수") {
    return married
      ? { seasons: "가을(9~11월)·초겨울", reason: "금·수 기운이 도움이라 선선한 계절의 가족 행사·기념일이 리듬에 잘 맞습니다." }
      : { seasons: "가을(9~11월)·초겨울", reason: "금·수 기운이 도움이라 선선한 계절 예식이 리듬에 잘 맞습니다." };
  }
  return married
    ? { seasons: "봄·가을", reason: "가족 행사·기념일·집안 대소사는 무더위·한파를 피한 봄·가을이 조율하기 쉽습니다." }
    : { seasons: "봄·가을", reason: "예식·상견례는 무더위·한파를 피한 봄·가을이 조율하기 쉽습니다." };
}

function bestMonthsForLove(reading) {
  const year = reading.yearFortune?.defaultYear || new Date().getFullYear();
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  return months
    .filter((item) => item.score >= 68)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => `${item.month}월(${item.level} ${item.score}점)`);
}

function decadeMarriageHint(reading) {
  return (reading.guide?.decades || [])
    .filter((cycle) => cycle.score >= 68)
    .slice(0, 2)
    .map((cycle) => `${cycle.startYear}–${cycle.endYear}년 ${cycle.gzKo}(${cycle.level})`);
}

function formatPick(day) {
  const meta = day.purposes?.marriage || {};
  const flags = [];
  if (day.emptyHand || meta.emptyHand) flags.push("손 없는 날");
  if (meta.rel === "합") flags.push("일지 합");
  if (meta.rel === "충") flags.push("일지 충(주의)");
  if (meta.rel === "원진") flags.push("원진(주의)");
  if (meta.rel === "해") flags.push("육해(참고)");
  if (meta.rel === "자형") flags.push("자형(주의)");
  return `${day.year || ""}.${day.month}.${day.day}(${day.weekday}) ${day.gzKo} · ${meta.level || ""} ${meta.score || ""}점${flags.length ? ` · ${flags.join("·")}` : ""}`;
}

function buildMarriageTaegilGuide(reading, partnerChart = null) {
  const married = isMarried(reading);
  const chart = reading.chart;
  const picks = reading.taegil?.picks?.marriage || [];
  const clashBranch = chart.dayBranch;
  const lines = married
    ? [
        "일정 조율은 ‘부부 소통과 가정 화목이 무난한 시기’ 안에서 가족 행사·기념일·집안 대소사를 서로 다른 날에 나누는 일입니다. 하루에 몰아넣지 마세요.",
        `피하면 좋은 날: ① 본인 일지(${koGz(clashBranch)} 계열)와 강하게 충·원진·자형으로 부딪히는 날 ② 감정이 예민해지기 쉬운 원진일 ③ 가족 일정이 겹쳐 서류·체력이 무너지는 날.`,
        "민속 기준으로 ‘손 없는 날’(음력으로 손이 쉬는 날)은 집안 대소사·이사에 자주 쓰입니다. 손 없는 날이라도 일지 충이 세면 후보에서 빼는 편이 안전합니다.",
        "날을 고르는 실전 순서: ① 가정 화목이 무난한 해·계절 안에서 후보 달을 고른다 → ② 그달에서 손 없는 날·일지 합이 겹치는 날을 우선한다 → ③ 가족 행사 / 기념일 / 집안 대소사를 서로 다른 날에 배치한다.",
      ]
    : [
        "택일(날짜 고르기)은 ‘길한 해’ 안에서 예식·혼인신고·상견례 날짜를 나누어 고르는 일입니다. 세 가지를 하루에 몰아넣지 마세요.",
        `피하면 좋은 날: ① 본인 일지(${koGz(clashBranch)} 계열)와 강하게 충·원진·자형으로 부딪히는 날 ② 감정이 예민해지기 쉬운 원진일 ③ 양가·하객 일정이 겹쳐 서류·체력이 무너지는 날.`,
        "민속 기준으로 ‘손 없는 날’(음력으로 손이 쉬는 날)은 혼사·이사에 자주 쓰입니다. 손 없는 날이라도 일지 충이 세면 후보에서 빼는 편이 안전합니다.",
        "길일을 고르는 실전 순서: ① 결혼 적기 해·계절 안에서 후보 달을 고른다 → ② 그달에서 손 없는 날·일지 합이 겹치는 날을 우선한다 → ③ 예식 / 혼인신고 / 상견례를 서로 다른 날에 배치한다.",
      ];
  if (picks.length) {
    lines.push(
      married
        ? `가까운 가족 행사·기념일 후보: ${picks.slice(0, 3).map(formatPick).join(" / ")}`
        : `가까운 결혼·상견례 길일 후보: ${picks.slice(0, 3).map(formatPick).join(" / ")}`,
    );
  } else {
    lines.push(
      married
        ? "택일 달력에서도 같은 기준으로 가족 일정 후보일을 더 볼 수 있습니다."
        : "택일 탭의 ‘결혼’ 목적에서도 같은 기준으로 후보일을 더 볼 수 있습니다.",
    );
  }

  let jointPicks = [];
  if (partnerChart && reading.taegil?.days?.length) {
    jointPicks = [...reading.taegil.days]
      .map((day) => {
        const self = day.purposes.marriage;
        const partner = scoreMarriageDay(partnerChart, day.gan, day.zhi, day.emptyHand);
        const score = Math.round((self.score + partner.score) / 2);
        return { ...day, jointScore: score, partnerRel: partner.rel, selfRel: self.rel };
      })
      .filter((day) => !["충", "자형"].includes(day.selfRel) && !["충", "자형"].includes(day.partnerRel))
      .sort((a, b) => b.jointScore - a.jointScore)
      .slice(0, 3);
    if (jointPicks.length) {
      lines.push(
        `두 사람 사주를 함께 보면, 양쪽 일지와 크게 충·자형하지 않으면서 점수가 고른 날: ${jointPicks
          .map((day) => `${day.year}.${day.month}.${day.day}(${day.gzKo}, 공동 ${day.jointScore}점${day.emptyHand ? ", 손 없는 날" : ""})`)
          .join(" / ")}`,
      );
      lines.push(
        married
          ? "같이 고른 날에도 가족 행사·기념일·집안 대소사를 하루에 몰지 마세요. 한쪽만 편한 날은 가벼운 기념일에, 둘 다 고른 날에 큰 집안 대소사를 두세요."
          : "공동 길일에도 예식·신고·상견례를 하루에 몰지 마세요. 한쪽만 편한 날은 상견례처럼 가벼운 일정에, 둘 다 고른 날에 예식·신고를 두세요.",
      );
    }
  }

  return {
    title: married ? "가족 일정 가이드(기념일·집안 대소사)" : "택일 가이드(예식·혼인신고·상견례)",
    lines,
    picks,
    jointPicks,
  };
}

function buildMarriageTiming(reading) {
  const married = isMarried(reading);
  const peaks = loveYearRows(reading.forecast);
  const season = marriageSeasonHint(reading.chart, married);
  const months = bestMonthsForLove(reading);
  const decades = decadeMarriageHint(reading);
  const love = byId(reading.forecast, "love");
  const yearLine = peaks.length
    ? married
      ? `세운(그해의 흐름)으로 부부 소통과 가정 화목이 무난한 시기: ${peaks.map((item) => `${item.year}년(${item.gzKo}, ${item.level})`).join(", ")}`
      : `세운(그해의 흐름)으로 혼담·예식 준비가 비교적 수월한 해: ${peaks.map((item) => `${item.year}년(${item.gzKo}, ${item.level})`).join(", ")}`
    : married
      ? "앞으로 몇 해는 큰 가족 행사를 급히 잡기보다, 부부 소통과 생활 리듬을 먼저 다지는 편이 맞습니다."
      : "앞으로 몇 해는 새 혼담을 급히 열기보다, 관계의 약속·생활 리듬을 먼저 다지는 편이 맞습니다.";
  const decadeLine = decades.length
    ? `대운(대략 10년 큰 흐름)에서 인연·생활이 움직이기 쉬운 구간: ${decades.join(", ")}`
    : married
      ? "대운에서는 큰 행사보다 주거·재정 기반이 잡히는 구간을 우선하세요."
      : "대운에서는 ‘화려한 예식’보다 주거·재정 기반이 잡히는 구간을 우선하세요.";
  const monthLine = months.length
    ? `올해(${reading.yearFortune?.defaultYear || "올해"}) 안에서 조율이 수월한 달: ${months.join(", ")}. 그중에서 ${season.seasons}를 우선 후보로 두세요.`
    : `계절 후보로는 ${season.seasons}가 무난합니다. ${season.reason}`;
  const closing = married
    ? "이 흐름은 부부 소통과 가정 화목이 무난한 시기이자, 가족 행사·기념일·집안 대소사를 조율하기 좋은 시기입니다."
    : love?.timingNote || love?.summary || "적기는 ‘사람’보다 ‘준비가 되는 때’로 읽습니다. 서류·주거·양가 일정이 열리는 해를 고르세요.";
  return {
    title: married ? "가정 화목 시기(부부 소통·가족 행사가 무난한 때)" : "결혼 적기(유리한 연도·계절/월)",
    lines: [yearLine, decadeLine, monthLine, season.reason, closing],
  };
}

function buildMarriage(reading) {
  const married = isMarried(reading);
  const timing = buildMarriageTiming(reading);
  const taegilGuide = buildMarriageTaegilGuide(reading, reading.partner?.chart || null);
  const peaks = loveYearRows(reading.forecast);
  const summary = married
    ? peaks.length
      ? `${reading.profile.statusLabel} 기준입니다. 부부 소통과 가정 화목이 무난한 시기는 ${peaks.map((item) => `${item.year}년`).join(", ")}이며, 가족 행사·기념일·집안 대소사는 그 안에서 나누어 조율하세요.`
      : `${reading.profile.statusLabel} 기준입니다. 당분간은 큰 행사보다 부부 소통과 가정 화목을 다지는 시기에 가깝습니다.`
    : peaks.length
      ? `${reading.profile.statusLabel} 기준 결혼·배우자 흐름입니다. 적기 후보는 ${peaks.map((item) => `${item.year}년`).join(", ")}이며, 날짜는 택일 가이드로 나누어 고르세요.`
      : `${reading.profile.statusLabel} 기준 결혼·배우자 흐름입니다. 당분간은 새 혼담보다 관계의 뼈대를 다지는 시기에 가깝습니다.`;
  return {
    summary,
    sections: [
      {
        title: "배우자운(어떤 사람과 어떻게 살면 편한가)",
        lines: [
          isPartneredStatus(reading.profile.status)
            ? "이미 배우자가 있다면, 새 인연보다 일정·돈 이야기·쉬는 시간을 같이 맞추는 능력이 배우자운을 살립니다."
            : "배우자는 화려한 말보다 세 번째 약속의 시간을 지키는 사람 쪽에서 인연이 깊어집니다. ‘재미있는 사람’과 ‘같이 살 사람’을 메모로 나눠 보세요.",
          `사회 태도(월주·십신)는 ${reading.chart.monthGod}에 가깝습니다. 바깥일·집안일·돈 정산의 역할 분담도 이 태도를 닮기 쉽습니다.`,
        ],
      },
    ],
    timing,
    taegilGuide,
    lifePlain: buildFamilyLifePlain("marriage", reading.chart, reading.guide, { married }),
  };
}

function buildCompatibility(reading) {
  const married = isMarried(reading);
  if (!reading.compat) {
    const chart = reading.chart;
    // pillars[2]는 일주 — zhiKo/zhi 사용 (branchKo는 없어 — 표기의 원인)
    const dayBranch =
      chart.pillars?.[2]?.zhiKo ||
      (chart.pillars?.[2]?.zhi ? koGz(chart.pillars[2].zhi) : "") ||
      (chart.dayBranch ? koGz(chart.dayBranch) : "") ||
      "—";
    const monthGod = chart.monthGod || "—";
    const spouseTone = married
      ? "이미 곁에 있는 사람과는 ‘누가 맞는지’보다 일정·돈 이야기·쉬는 시간을 같이 맞추는 태도가 관계를 살립니다."
      : "함께 살기 편한 사람은 화려한 말보다 세 번째 약속의 시간을 지키는 쪽에 가깝습니다. ‘재미있는 사람’과 ‘같이 살 사람’을 메모로 나눠 보세요.";
    return {
      title: "타고난 배우자운과 인연 궁합 성향",
      summary:
        "상대 생년월일시가 없어 두 사람을 겹친 정밀 궁합 점수는 산출하지 않았습니다. 아래는 본인 명식 기준의 배우자·인연 성향 풀이이며, 실제 상대와의 합·충은 ‘2인 종합운세 및 궁합’에서 확인합니다.",
      sections: [
        {
          title: "타고난 배우자·인연 성향",
          lines: [
            spouseTone,
            `일지(배우자궁 참고)는 ${dayBranch} 결, 사회·바깥에서의 태도(월주)는 ${monthGod}에 가깝습니다. 가까운 관계에서도 이 결이 ‘역할 분담·말투’로 드러나기 쉽습니다.`,
            "합이 잘 맞는 사람과는 일정이 자연스럽게 붙고, 충·원진이 보이면 말보다 사실 확인을 먼저 하는 편이 싸움을 줄입니다.",
          ],
        },
        {
          title: "관계에서 주의할 점",
          lines: [
            "감정적인 결정은 하루 미루고, 약속·금액·역할은 한 문장으로 남겨 두세요.",
          ],
        },
      ],
      waitingPartner: true,
      lifePlain: buildFamilyLifePlain("compatibility", reading.chart, reading.guide, {
        married,
        hasCompat: false,
      }),
    };
  }

  const partnerChart = reading.partner?.chart || null;
  const timing = buildMarriageTiming(reading);
  const taegilGuide = buildMarriageTaegilGuide(reading, partnerChart);
  const jointYears = loveYearRows(reading.forecast, 3);
  const jointLine = jointYears.length
    ? married
      ? `두 사람 기준으로도 부부 소통과 가정 화목이 무난한 시기: ${jointYears.map((item) => `${item.year}년(${item.level})`).join(", ")}. 가족 행사·기념일·집안 대소사를 조율하기 좋은 해입니다.`
      : `두 사람 기준으로도 혼담·예식 조율이 수월한 해 후보: ${jointYears.map((item) => `${item.year}년(${item.level})`).join(", ")}. 한쪽만 좋은 해보다, 양쪽 일정이 열리는 해를 고르세요.`
    : married
      ? "당장은 큰 가족 행사보다 생활 리듬(수면·연락·돈)을 맞추는 기간으로 두는 편이 안전합니다."
      : "당장은 예식 날짜보다 생활 리듬(수면·연락·돈)을 맞추는 기간으로 두는 편이 안전합니다.";

  return {
    summary: `${reading.compat.pair} 궁합 ${reading.compat.score}점 · ${reading.compat.level}`,
    sections: [
      {
        title: "두 사람의 온도",
        lines: reading.compat.lines,
      },
    ],
    timing: {
      title: married ? "함께 맞추기 좋은 시기" : "공동 결혼·예식 적기",
      lines: [jointLine, ...timing.lines.slice(1, 4)],
    },
    taegilGuide: {
      ...taegilGuide,
      title: married ? "가족 일정 가이드(두 사람 기준)" : "공동 택일 가이드(두 사람 기준)",
      lines: [
        married
          ? "두 사람 사주를 겹쳐 볼 때는 ‘한쪽만 편한 날’보다 ‘양쪽 일지와 크게 충·자형하지 않는 날’에 가족 행사·기념일·집안 대소사를 두세요."
          : "두 사람 사주를 겹쳐 볼 때는 ‘한쪽만 좋은 날’보다 ‘양쪽 일지와 크게 충·자형하지 않는 날’을 우선합니다.",
        ...taegilGuide.lines.slice(1),
      ],
    },
    lifePlain: buildFamilyLifePlain("compatibility", reading.chart, reading.guide, {
      married,
      hasCompat: true,
    }),
  };
}

/** 월별 생활 리듬 힌트 — 장기·질병 진단 표현 금지 */
const RHYTHM_MONTH = {
  목: ["움직임·스트레칭", "일정 밀도", "새 일과 휴식 균형", "야외 보행", "목·어깨 풀기", "아침 기상 리듬"],
  화: ["수면·자극 조절", "대화·감정 소모", "쉬는 시간 확보", "화면 노출 줄이기", "저녁 온도", "낮잠·휴식 칸"],
  토: ["식사 리듬", "생활 루틴", "여유 있는 페이스", "소화·식사 간격", "주간 정리", "집 안 동선"],
  금: ["일정 정리", "마감·긴장 완화", "숨 고르기", "할 일 줄이기", "호흡·스트레칭", "마감 전 점검"],
  수: ["수분·휴식", "생각 정리 시간", "취침 전 여유", "따뜻한 물", "일기·메모", "저녁 산책"],
};

const SEASON_FOCUS = [
  "환절기 수면",
  "실내 환기",
  "가벼운 스트레칭",
  "아침 수분",
  "일정 밀도 조절",
  "야외 보행",
  "더위·냉방 균형",
  "수분·휴식",
  "환절기 리듬",
  "취침 전 여유",
  "따뜻한 식사",
  "연말 페이스 낮추기",
];

const DIR = { 목: "동쪽", 화: "남쪽", 토: "중앙·남서", 금: "서쪽", 수: "북쪽" };

function healthMonths(chart, yearPack) {
  const weak = chart.strength.unfavorable[0] || chart.dayElement;
  const parts = RHYTHM_MONTH[weak] || RHYTHM_MONTH.토;
  const monthRows = yearPack?.months || [];
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const part = parts[index % parts.length];
    const season = SEASON_FOCUS[index];
    const row = monthRows.find((m) => Number(m.month) === month);
    const score = row?.score;
    const level = row?.level;
    let tip;
    const last = [...String(part)].pop() || "";
    const code = last.charCodeAt(0);
    const partBatchim = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
    const partWa = `${part}${partBatchim ? "과" : "와"}`;
    const dir = DIR[weak] || "밝은 쪽";
    const walkHints = [
      `${dir} 짧은 산책`,
      "실내 스트레칭 5분",
      "저녁 창가 환기",
      "따뜻한 물 한 잔",
      "취침 전 화면 끄기",
      "점심 후 가벼운 보행",
    ];
    const walk = walkHints[index % walkHints.length];
    if (score != null && score >= 70) {
      tip = `${month}월은 종합 월운이 비교적 여유(${level || `${score}점`})이니 ${partWa} ${eul(season)} 달력에 고정하고, ${eul(walk)} 루틴에 붙이세요.`;
    } else if (score != null && score < 55) {
      tip = `${month}월은 페이스를 낮출 때(${level || `${score}점`})입니다. ${gwa(`${part}·${season}`)} 무리한 일정을 하나 줄이세요.`;
    } else if (month % 4 === 0) {
      tip = `${month}월은 ${eul(part)} 조금 더 챙기면 좋습니다. ${eul(season)} 기준으로 ${eul(walk)} 같이 지키면 하루가 한결 편해집니다.`;
    } else {
      tip = `${month}월은 ${eul(part)} 한 가지 규칙으로 정해 보세요. ${gwa(season)} ${iga(walk)} 생활 페이스를 고르게 합니다.`;
    }
    return { month, body: `${part} · ${season}`, tip };
  });
}

function buildChildren(reading) {
  const family = byId(reading.forecast, "family");
  const child = reading.dashboard?.character?.children;
  const married = isMarried(reading);
  const sit = resolveLifeSituation(reading);
  const hourNotes = hourUnknownLimits(sit);
  const senior = isRetireeMode(sit) && (sit.asked.family || married);
  if (sit.hourUnknown) {
    return {
      summary:
        "출생 시각이 없어 시주에 기대는 자녀운·말년운 세부는 확정하지 않습니다. 자녀 수·성별은 입력하지 않으셨다면 추정하지 않습니다.",
      sections: [
        {
          title: "제한 사항",
          lines: [
            ...hourNotes,
            "양육·연락은 입력하신 가족 질문 범위만 참고합니다.",
          ],
        },
      ],
      lifePlain: buildFamilyLifePlain("children", reading.chart, reading.guide, { married }),
    };
  }
  if (senior) {
    return {
      summary:
        "60대 이후의 자녀운은 어린 아이 훈육보다, 이미 자란 자녀와의 거리·연락·역할 나누기로 읽습니다. 자녀 수·혼인·동거 여부는 입력하지 않으셨다면 단정하지 않습니다.",
      sections: [
        {
          title: "성인 자녀와의 관계",
          lines: [
            "연락은 길게 훈계하기보다, 안부와 필요한 도움 한 가지만 짧게 나누는 편이 온도를 지킵니다.",
            "돈·돌봄·방문 일정은 한쪽에만 기대지 말고 서로 가능한 날을 달력에 맞춰 적으세요.",
            "자녀의 혼인·독립·손주를 사주가 확정하지 않습니다. 입력하신 가족 상황만 참고합니다.",
          ],
        },
        {
          title: "실천",
          lines: [
            "이번 달 자녀와 나눌 일 하나(안부 전화, 식사, 서류 도움)만 날짜로 옮기세요.",
            "재산·보증 이야기는 감정 좋은 날보다 숫자와 역할을 적어 둔 뒤에 하세요.",
          ],
        },
      ],
      lifePlain: buildFamilyLifePlain("children", reading.chart, reading.guide, { married }),
    };
  }
  return {
    summary: child?.summary || family?.summary || "자녀운은 완벽한 훈육법보다, 양육자의 생활 습관과 감정 안정에서 먼저 풀립니다.",
    sections: [
      {
        title: "자녀 인연과 성향",
        lines: [
          ...([child?.detail, child?.timing].filter(Boolean)),
          "사주에서 자녀·양육은 ‘키우고 표현하는 기운’과 가족 흐름이 닿는 자리로 봅니다. 시기가 열려도 양육자 본인이 지쳐 있으면 인연의 온도가 먼저 식습니다.",
          "자녀 수·성별·혼인 여부는 입력하지 않으셨다면 추정하지 않습니다.",
        ],
      },
      {
        title: "양육 태도(실제로 무엇을 하면 좋은가)",
        lines: [
          child?.tip || "아이와는 긴 훈계보다 짧은 칭찬과 함께하는 식사 한 끼가 인연을 깊게 합니다. 주 1회라도 같은 시간에 산책·식사를 약속해 보세요.",
          "당신이 충분히 자고 먹은 날의 말투가, 아이와의 관계를 가장 크게 바꿉니다. 양육운의 첫 단추는 양육자의 수면입니다.",
        ],
      },
    ],
    lifePlain: buildFamilyLifePlain("children", reading.chart, reading.guide, { married }),
  };
}

function buildWealth(reading) {
  const wealth = byId(reading.forecast, "wealth");
  const decades = (reading.guide?.decades || [])
    .filter((cycle) => cycle.score >= 70)
    .slice(0, 3)
    .map((cycle) => `${cycle.startYear}–${cycle.endYear}년 ${cycle.gzKo}(${cycle.level})`);
  const vessel = buildWealthVesselLines(reading.chart);
  const lifePlain = buildWealthLifePlain(reading.chart, reading.guide);
  return {
    summary: wealth?.summary || reading.profile.wealth,
    sections: [
      {
        title: "재물 그릇(돈이 모이는 방식)",
        lines: [
          ...vessel,
        ],
      },
      {
        title: "대운(10년 흐름) 재물 시기 · 금전 주의",
        lines: [
          decades.length
            ? `재물이 움직이기 쉬운 대략 10년 단위 구간(대운): ${decades.join(", ")}. 이 구간에는 입금이 보이는 일만 남기고, 구두 약속은 문장으로 남기세요.`
            : "대운에서는 화려한 확장보다 정리와 청구가 먼저인 해가 이득인 경우가 많습니다.",
          "보증·당일 큰 송금·말로만 한 돈 약속은 새기 쉽습니다. 좋은 소식일수록 금액·날짜·역할을 문장으로 남기는 편이 안전합니다. 손실이 생긴다고 단정하지는 않습니다.",
          "큰돈은 구두 약속이 아니라 문서와 함께 움직이세요. 방위는 주소와 현장을 보기 전에는 확정하지 않습니다.",
        ],
      },
    ],
    lifePlain,
  };
}

const MAJOR_TRACKS = {
  목: {
    stream: "문과·예체능(기획·표현)에 힘이 실립니다",
    strength: "표현·기획·사람을 키우는 힘",
    majors: ["신문방송·미디어커뮤니케이션", "광고홍보·콘텐츠기획", "교육학·유아교육", "시각디자인·산업디자인", "경영학(마케팅·브랜드)"],
    tip: "글·기획안·발표로 성과가 보이는 전공이 잘 맞습니다.",
  },
  화: {
    stream: "문과·예체능(대인·무대)과 돌봄·상담 계열에 힘이 실립니다",
    strength: "표현·설득·분위기 만들기",
    majors: ["방송연예·공연예술", "심리상담·사회복지", "간호·보건행정", "호텔관광·이벤트", "마케팅·소비자학"],
    tip: "사람 앞에서 말하고 관계를 데우는 현장이 적성에 가깝습니다.",
  },
  토: {
    stream: "실무·경영·관리 계열에 힘이 실립니다",
    strength: "운영·신뢰·현장 조율",
    majors: ["경영학·행정학", "부동산학·도시계획", "호텔관광경영", "회계학·세무학", "물류·유통관리"],
    tip: "숫자와 사람 사이를 받치는 전공·직무가 오래갑니다.",
  },
  금: {
    stream: "이과·법무·금융처럼 기준이 분명한 계열에 힘이 실립니다",
    strength: "분석력·기준·품질 관리",
    majors: ["법학·경찰행정", "회계·금융·보험", "산업공학·품질경영", "정보보안·사이버", "건축·토목(시공·감리)"],
    tip: "규칙·서류·정확도가 점수인 전공이 강점을 살립니다.",
  },
  수: {
    stream: "이과·공학·연구(분석·IT) 계열에 힘이 실립니다",
    strength: "분석력·수리·흐름 설계",
    majors: ["컴퓨터공학·소프트웨어", "데이터사이언스·통계", "전자·전기공학", "화학·생명과학", "경제학·산업공학(전략·분석)"],
    tip: "데이터·실험·코드처럼 ‘읽고 설계하는’ 전공이 잘 맞습니다.",
  },
};

const GOD_MAJOR_TILT = {
  식신: { label: "표현·창작 기운(식신)", add: ["문예창작·스토리텔링", "요리·식품영양(실무 창작)"] },
  상관: { label: "기획·돌파 기운(상관)", add: ["창업·벤처경영", "UX·서비스디자인"] },
  정인: { label: "학업·문서 기운(정인)", add: ["문헌정보·기록관리", "교육학·교직 과정"] },
  편인: { label: "연구·특수 전문 기운(편인)", add: ["대학원·연구 트랙", "전문자격(세무·노무·변리) 연계 전공"] },
  정관: { label: "조직·합격 기운(정관)", add: ["행정고시·공공인재", "인사조직·노사관계"] },
  편관: { label: "현장·도전 기운(편관)", add: ["군사·경호·안전공학", "스포츠지도·체육학"] },
  정재: { label: "경영·실무 재물 기운(정재)", add: ["무역학·국제통상", "부동산·자산관리"] },
  편재: { label: "유통·기회 재물 기운(편재)", add: ["무역·물류", "영업관리·유통학"] },
  비견: { label: "동료·협업 기운(비견)", add: ["팀 프로젝트형 전공(공학설계·경영컨설팅)"] },
  겁재: { label: "경쟁·순발력 기운(겁재)", add: ["스포츠·e스포츠", "영업·경쟁 입시 트랙"] },
};

const SIGN_STREAM = {
  양: "이과·실무 현장에서 속도를 내는 쪽",
  황소: "실무·기술·감각 품질을 쌓는 쪽",
  쌍둥이: "문과·미디어·정보 전달 쪽",
  게: "돌봄·상담·교육·의료 보조 쪽",
  사자: "예체능·무대·브랜드 표현 쪽",
  처녀: "이과·분석·의료·품질 관리 쪽",
  천칭: "문과·법무·디자인·협상 쪽",
  전갈: "연구·심리·의료·심층 분석 쪽",
  사수: "문과·국제·교육·여행·법학 쪽",
  염소: "경영·법무·행정·장기 자격 쪽",
  물병: "이과·IT·혁신·네트워크 쪽",
  물고기: "예체능·상담·돌봄·치유 쪽",
};

function buildCareerMajors(reading) {
  const chart = reading.chart;
  const western = reading.western;
  const play = buildCareerPlaybook(chart, { situation: resolveLifeSituation(reading) });
  const track = MAJOR_TRACKS[chart.dayElement] || MAJOR_TRACKS.토;
  const tilt = GOD_MAJOR_TILT[chart.monthGod];
  const sun = western?.sun?.name;
  const mercury = western?.planets?.find((item) => item.id === "mercury");
  const mercurySign = mercury?.sign || sun;
  const westStream = SIGN_STREAM[mercurySign] || SIGN_STREAM[sun] || "본인 강점이 드러나는 실무 쪽";
  const pick = (play.majorTips || track.majors).slice(0, 6);
  const topJobs = (play.primaryFields || [])
    .map((f) => `【${f.name}】 ${(f.jobs || []).slice(0, 4).join(" · ")}`)
    .join(" / ");
  const sit = resolveLifeSituation(reading);
  const exam = allowsExamCopy(sit);
  return {
    title: exam ? "맞춤 학과·전공·현대 직종 추천" : "맞춤 직종·일 방향 추천",
    lines: [
      `${dayMasterPhrase(chart.dayMasterKo, chart.dayElement)} · ${strengthPhrase(chart.strength.label)} 기준으로 보면, 핵심은 ${play.topGroupLabel}과 용신·희신 ${play.yong}${play.hee?.length ? `·${play.hee.join("·")}` : ""} 기운입니다. ${play.primaryIntro || track.stream}`,
      `${situationLabel(sit)}에 맞춘 1순위 요약: ${topJobs || track.strength}. ${play.primaryFields?.[0]?.reason || ""}`,
      exam
        ? `추천 학과·전공: ① ${pick[0] || "관련 전공"} ② ${pick[1] || "관련 전공"} ③ ${pick[2] || "관련 전공"} ④ ${pick[3] || "관련 전공"}${pick[4] ? ` ⑤ ${pick[4]}` : ""}${pick[5] ? ` ⑥ ${pick[5]}` : ""}. ${play.majorTipText}`
        : play.majorTipText || "전공·입시 목록은 현재 역할에 두지 않습니다.",
      tilt
        ? `월주 태도(${tilt.label})${hasBatchim(tilt.label) ? "을" : "를"} 더하면 ${tilt.add.join("·")}도 후보에 올릴 만합니다. 관심 분야에 맞춰 한 걸음씩 준비해 보세요.`
        : `월주 태도(${chart.monthGod})는 일터에서 성과를 인정받는 방식과도 맞닿아, 같은 계열을 고를 때 참고하세요.`,
      `서양 점성학의 수성(${mercurySign || "학습"}자리)과 태양(${sun || "—"}자리)을 겹치면 ${westStream}에도 관심이 자연스럽습니다. 서류와 실무 경험을 쌓아 가시면 다음 기회가 열립니다.`,
    ],
  };
}

function buildCareerExamTiming(reading) {
  const study = byId(reading.forecast, "study");
  const career = byId(reading.forecast, "career");
  const year = reading.yearFortune?.defaultYear || reading.analysisYear || new Date().getFullYear();
  const inTen = (item) => Number(item.year) >= year && Number(item.year) <= year + 9;
  const studyPeaks = (study?.years || [])
    .filter(inTen)
    .filter((item) => item.score >= 70)
    .slice(0, 3)
    .map((item) => `${item.year}년(${item.level}${item.gzKo ? `, ${item.gzKo}` : ""})`);
  const careerPeaks = (career?.years || [])
    .filter(inTen)
    .filter((item) => item.score >= 72)
    .slice(0, 3)
    .map((item) => `${item.year}년(${item.level})`);
  const studyCaution = (study?.years || [])
    .filter(inTen)
    .filter((item) => item.score > 0 && item.score < 55)
    .slice(0, 2)
    .map((item) => `${item.year}년(${item.level})`);
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  const goodMonths = [...months]
    .filter((item) => item.score >= 70)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => `${item.month}월(${item.level})`);
  const cautionMonths = [...months]
    .filter((item) => item.score > 0 && item.score < 58)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((item) => `${item.month}월(${item.level})`);
  const western = reading.western;
  const mercury = western?.planets?.find((item) => item.id === "mercury");
  const saturn = western?.planets?.find((item) => item.id === "saturn");

  const sit = resolveLifeSituation(reading);
  if (isRetireeMode(sit)) {
    return {
      title: "앞으로 10년의 일 속도",
      lines: [
        "노후 자산 정리와 부업 일정을 같은 날에 몰아 서명하지 마세요.",
        "생활비와 고정 이체 날짜를 먼저 맞추고, 가벼운 부업은 그다음입니다.",
        goodMonths.length
          ? `${year}년 리듬을 맞추기 쉬운 달: ${goodMonths.join(", ")}. ${goodMonths.map((m) => String(m).replace(/\(.*$/, "")).join("·")}에는 고정 수입·건강 약속만 달력에 두세요.`
          : `${year}년은 새 직함보다 하루 리듬을 고정하는 쪽이 맞습니다.`,
        "새 직함보다 생활 약속과 고정 수입 날짜를 먼저 두세요.",
        `수성(${mercury?.sign || "학습"}자리)은 서류 실수, 토성(${saturn?.sign || "책임"}자리)은 장기 준비력을 봅니다. 생활 약속과 고정 수입 날짜를 먼저 맞추면 하루가 한결 안정됩니다.`,
      ],
    };
  }
  const jobChange = sit.mode === "jobChange";
  const seeker = sit.mode === "seeker" || sit.mode === "student";
  return {
    title: seeker ? "진학·입시·시험·이직 유리한 시기 및 주의점" : jobChange ? "이직·근무 조건 시기" : "평가·경력 시기",
    lines: [
      seeker && studyPeaks.length
        ? `합격·학업·문서운이 비교적 강하게 들어오는 해: ${studyPeaks.join(", ")}. 이 해에 원서 접수·자격 필기·논문·포트폴리오 제출을 우선 배치하세요.`
        : seeker
          ? "당장 학업 점수가 크게 열리는 해보다, 자격·서류 노트를 쌓는 준비 해로 읽는 편이 실속을 남깁니다."
          : jobChange
            ? careerPeaks.length
              ? `이직 서류·면담이 비교적 열리는 해: ${careerPeaks.join(", ")}. 이직과 큰 지출 서명을 같은 해에 몰지 마세요.`
              : "이직은 경력 증빙과 근무 조건을 한 장으로 남기고, 맞는 자리에는 자신 있게 지원해 보세요."
            : careerPeaks.length
              ? `평가·보고가 비교적 열리는 해: ${careerPeaks.join(", ")}. 보직 이동과 큰 지출을 같은 해에 몰지 마세요.`
              : "평가는 지원 수를 늘리기보다, 맡은 일의 결과 파일을 남기는 해가 먼저입니다.",
      goodMonths.length
        ? seeker
          ? `${year}년 유리한 달(집중·서류·시험): ${goodMonths.join(", ")}. 원서 마감·필기·면접처럼 점수에 직결되는 일정을 ${goodMonths.map((m) => String(m).replace(/\(.*$/, "")).join("·")}에 두세요.`
          : jobChange
            ? `${year}년 이직 서류를 다듬기 쉬운 달: ${goodMonths.join(", ")}. ${goodMonths.map((m) => String(m).replace(/\(.*$/, "")).join("·")}에 경력기술서와 근무 조건만 맞추세요.`
            : `${year}년 보고·평가 서류를 다듬기 쉬운 달: ${goodMonths.join(", ")}.`
        : `${year}년은 큰 피크보다 매주 같은 시간대에 서류 시간을 고정하는 쪽이 유리합니다.`,
      cautionMonths.length || (seeker && studyCaution.length)
        ? seeker
          ? `준비·시험·면접 주의 시기: ${[...cautionMonths, ...studyCaution].slice(0, 4).join(", ")}. 이때는 신규 원서보다 오답 정리·모의 면접에 쓰세요.`
          : jobChange
            ? `이직 주의 시기: ${cautionMonths.slice(0, 4).join(", ")}. 이때는 충동 지원보다 경력기술서 퇴고에 쓰세요.`
            : `평가 주의 시기: ${cautionMonths.slice(0, 4).join(", ")}. 이때는 새 보직보다 현재 마감에 쓰세요.`
        : "주의 달이 뚜렷하지 않아도, 수면이 깨진 주에는 큰 면담을 하루 미루는 편이 안전합니다.",
      `수성(${mercury?.sign || "학습"}자리)은 서류 실수, 토성(${saturn?.sign || "책임"}자리)은 장기 준비력을 봅니다. 서류와 평가 기록을 차근차근 준비하시면 다음 기회가 열립니다.`,
    ],
  };
}

function isSeniorReading(reading) {
  return isRetireeMode(resolveLifeSituation(reading));
}

function buildCareer(reading) {
  const career = byId(reading.forecast, "career");
  const nature = reading.dashboard?.cards?.find((card) => card.id === "aptitude")?.nature;
  const senior = isSeniorReading(reading);
  const majors = senior
    ? {
        title: "은퇴 후 일거리 참고",
        lines: [
          "생활비와 고정 수입을 먼저 맞추고, 남는 시간에 경력을 나누는 일부터 보세요.",
          "기존 경력을 나누는 부업은 생활비를 흔들지 않는 범위만 시험하세요.",
          "재취업은 전일제보다 무리하지 않는 시간·역할부터 보시면 됩니다.",
        ],
      }
    : buildCareerMajors(reading);
  const timing = senior
    ? {
        title: "앞으로 10년의 일 속도",
        lines: [
          "앞으로 10년은 새 직함보다 고정 이체와 건강 약속이 끊기지 않는 속도가 먼저입니다.",
          "점수 높은 해에도 부업과 자산 정리를 같은 주에 몰아 서명하지 마세요.",
          "점수 낮은 해에는 새 일보다 이미 정한 생활 리듬만 지키면 됩니다.",
        ],
      }
    : buildCareerExamTiming(reading);
  const peakHint = (career?.years || []).filter((item) => item.score >= 72).slice(0, 2);
  const summary = senior
    ? `${career?.summary || reading.profile.career} 아래는 생활비·부업·재취업 참고입니다.`
    : peakHint.length
      ? `${career?.summary || reading.profile.career} 아래 ‘맞춤 학과·전공 추천’과 ‘진학·입시·시험·이직 시기’를 함께 보세요.`
      : `${career?.summary || reading.profile.career} 아래 학과·전공 추천과 시험·이직 시기를 함께 보세요.`;
  const lifePlain = buildCareerLifePlain(reading.chart, reading.guide, nature, reading.profile);
  return {
    summary,
    sections: [
      {
        title: "적성·잘 맞는 일의 방식",
        lines: [
          nature
            ? `잘 맞는 일의 방향은 ${nature.fit}입니다. ${nature.trait}`
            : reading.profile.career,
          senior
            ? `사회 태도(월주·십신)는 ${reading.chart.monthGod}에 가깝습니다. 은퇴 뒤에는 승진보다 경력을 나누는 페이스로 읽습니다.`
            : `사회 태도(월주·십신)는 ${reading.chart.monthGod}에 가깝습니다. 상사·동료에게 보이는 인상과 일을 밀어가는 방식이 이 태도를 닮기 쉽습니다.`,
          nature?.slip
            ? `발목을 잡기 쉬운 습관은 ${nature.slip}입니다. 문서로 보완하면 평가가 또렷해집니다.`
            : "맡은 범위·마감·성과를 짧게 남겨 두면 평가가 선명해집니다.",
        ],
      },
    ],
    majors,
    timing,
    lifePlain,
  };
}

function buildBusiness(reading) {
  const wealth = byId(reading.forecast, "wealth");
  const sit = resolveLifeSituation(reading);
  const expandOk = allowsBusinessExpansionCopy(sit);
  const strong = reading.chart.strength.strong;
  const solo = strong || sit.mode === "owner";
  const analysisStart = reading.yearFortune?.defaultYear || reading.analysisYear || new Date().getFullYear();
  const expandYears = (reading.tenYear?.years || [])
    .filter((item) => Number(item.year) >= analysisStart && Number(item.year) <= analysisStart + 9)
    .filter((item) => item.wealth.score >= 72)
    .slice(0, 3)
    .map((item) => `${item.year}년`);
  if (!expandOk) {
    return {
      summary: isRetireeMode(sit)
        ? "지금은 가게를 키우기보다 생활비와 무리하지 않는 부업 리듬을 먼저 맞추는 편이 편합니다."
        : sit.mode === "jobChange"
          ? "이직 준비에서는 가게 확장보다 경력 증빙과 근무 조건을 한 장에 맞추는 일이 본체입니다."
          : "재물은 수입이 들어오는 날과 나가는 날을 나누어 보는 결입니다.",
      sections: [
        {
          title: isRetireeMode(sit) ? "생활비·가벼운 일거리" : sit.mode === "jobChange" ? "이직과 수입 리듬" : "수입·지출 리듬",
          lines: [
            isRetireeMode(sit)
              ? "경험을 나누는 짧은 일거리는 생활비를 흔들지 않는 범위만 시험하세요."
              : sit.mode === "jobChange"
                ? "옮길 자리의 급여·시간·역할을 적어 두고, 큰 지출 서명과 이직 결정을 같은 날에 몰지 마세요."
                : "이번 주 들어올 돈과 나갈 돈을 한 줄로 맞춰 두면 일의 페이스가 흔들릴 때 기준이 됩니다.",
            "고정비 확인은 재물 장에서 이어서 보시면 됩니다.",
          ],
        },
        {
          title: "역할 나누기",
          lines: [
            isRetireeMode(sit)
              ? "배우자·가족과 돌봄·생활비 역할을 짧게 나눠 적으면 갈등이 줄어듭니다."
              : "같이 쓰는 돈일수록 금액·날짜·역할을 문장으로 남겨 두세요.",
            "입력하지 않은 가게나 직원은 있는 것처럼 읽지 않습니다.",
          ],
        },
      ],
      lifePlain: buildPlanLifePlain("business", reading),
    };
  }
  return {
    summary: solo
      ? "단독으로 밀고 나갈 힘이 있는 편입니다. 다만 장부·세무처럼 숫자로 잠그는 부분은 한 사람에게 더 보여 주세요."
      : "동업·파트너와 역할을 나눌 때 사업이 안정됩니다. 시작 전에 지분·역할·종료 조건을 먼저 적어 두세요.",
    sections: [
      {
        title: "창업·확장 적기",
        lines: [
          wealth?.summary ||
            "매출 숫자보다 입금일과 미수금이 사업운의 본체입니다. ‘팔렸다’보다 ‘통장에 들어왔다’를 기준으로 보세요.",
          expandYears.length
            ? `확장·투자가 비교적 수월한 해: ${expandYears.join(", ")}. 그해에도 점포·채용·광고를 한 번에 늘리기보다 하나만 선택하세요.`
            : "앞으로 몇 해는 판을 키우기보다 현금 흐름과 단골을 남기는 해가 맞습니다.",
          "새 점포·신규 채용·큰 광고는 한 번에 하나만 여세요. 확장의 해에도 고정비를 먼저 정리한 장부가 있어야 돈이 남습니다.",
        ],
      },
      {
        title: "동업 / 단독",
        lines: [
          solo
            ? "단독이 유리한 편입니다. 다만 계약·세무·재고 숫자는 외부 전문가와 한 번만 대조하면 실수가 줄어듭니다."
            : "동업이 숨을 틔우는 편입니다. 역할·지분·출구(언제 어떻게 끝낼지) 조항을 계약서 첫 장에 두세요.",
          "친구와의 구두 동업은 손재수의 입구입니다. 사이가 좋을수록 금액·날짜·역할을 문서로 남겨 관계를 지키세요.",
        ],
      },
    ],
    lifePlain: buildPlanLifePlain("business", reading),
  };
}

function buildMoving(reading) {
  const move = byId(reading.forecast, "move");
  const qimen = reading.engines.find((item) => item.id === "qimen");
  const doors = qimen?.doors;
  const picks = reading.taegil?.picks?.move?.slice(0, 3) || [];
  const fill = reading.chart.strength.favorable[0];
  return {
    summary: move?.summary || "이사와 매매는 ‘좋은 집’보다 서류·등기가 깔끔히 열리는 날을 고르는 것이 절반입니다.",
    sections: [
      {
        title: "문서운·길한 시기",
        lines: [
          move?.summary || "등기·계약 서류가 깨끗한 날에 움직이세요. 현장 흥분이 큰 날과 계약 조건을 읽는 날을 하루 이상 나누면 실수가 줄어듭니다.",
          picks.length
            ? `가까운 이사·계약 후보일: ${picks.map((item) => `${item.month}월 ${item.day}일(${item.gzKo})`).join(", ")}. 후보일에도 현장 확인 전에는 계약금을 보내지 마세요.`
            : "택일 탭에서 이사·계약 길일(비교적 움직임이 수월한 날)을 함께 보세요.",
          "계약금은 현장 확인 전에 보내지 마세요. 문서운이 좋아도 ‘확인하지 않은 돈’은 위험을 키웁니다.",
        ],
      },
      {
        title: "방위·집 안 배치 안내",
        lines: [
          doors
            ? `방위·동선으로 보면, 정돈하면 수월한 쪽은 ${doors.생문}, 일과 만남이 수월한 쪽은 ${doors.개문}, 피하면 좋은 쪽은 ${doors.사문}입니다.`
            : `집 안에서는 ${DIR[fill] || "밝은 쪽"}을 비우고 밝히면 마음이 편해집니다.`,
          `도움이 되는 기운은 ${fill}이라, ${DIR[fill] || "그 방향"}의 채광·통풍을 우선하세요. 낮뿐 아니라 저녁 소음·분위기까지 상상해 보면 ‘쉬는 집’인지 판단이 쉬워집니다.`,
          "침대는 문 바로 앞과 날카로운 모서리를 피하세요. 잠자리가 편해야 이사 후에도 운이 몸으로 느껴집니다.",
        ],
      },
    ],
    lifePlain: buildPlanLifePlain("moving", reading),
  };
}

function buildHealth(reading) {
  const health = byId(reading.forecast, "health");
  const year = reading.yearFortune?.defaultYear;
  const yearPack = year ? reading.yearFortune?.byYear?.[year] : null;
  const months = healthMonths(reading.chart, yearPack);
  const weak = reading.chart.strength.unfavorable[0];
  const lifePlain = buildHealthLifePlain(reading.chart, reading.guide);
  return {
    summary: `나의 중심 기운은 ${dayMasterPhrase(reading.chart.dayMasterKo, reading.chart.dayElement)}입니다. ${weak} 기운이 과할 때 생활 리듬이 먼저 흔들리기 쉽습니다. 병명을 맞히기보다 페이스가 무너지는 달을 먼저 보세요.`,
    sections: [
      {
        title: "오행으로 보는 생활 리듬",
        lines: [
          `당신의 중심은 ${dayMasterPhrase(reading.chart.dayMasterKo, reading.chart.dayElement)}입니다. ${strengthLayerCopy(reading.chart)} 하루 리듬의 참고입니다.`,
          `과하면 부담이 되기 쉬운 기운은 ${favorBundlePhrase((reading.chart.strength.unfavorable || []).slice(0, 2).join("·"), "health")}, 채우면 편한 기운은 ${favorBundlePhrase((reading.chart.strength.favorable || []).slice(0, 2).join("·"), "health")}입니다. 거창한 처방보다 하루 순서를 그 온도에 맞게 맞추는 편이 현실적입니다.`,
          reading.guide?.table?.habit ||
            "피곤이 오면 일정을 하나 줄이는 것이 가장 빠른 조절입니다. 검진과 치료 시기는 의료진 판단을 따릅니다.",
          "이 장은 생활 페이스 참고용이며, 사주로 질병·장기 이상·발병 시기를 진단하지 않습니다.",
        ],
      },
      {
        title: "월별 생활 리듬 점검",
        lines: months.map((item) => `${item.month}월 · ${item.body} — ${item.tip}`),
      },
    ],
    months,
    lifePlain,
  };
}

function buildTravel(reading) {
  const fill = reading.chart.strength.favorable[0];
  const qimen = reading.engines.find((item) => item.id === "qimen");
  const bestMonths = (reading.yearFortune?.byYear?.[reading.yearFortune.defaultYear]?.months || [])
    .filter((item) => item.score >= 70)
    .slice(0, 4)
    .map((item) => `${item.month}월`);
  return {
    summary: `이번 여행은 ${DIR[fill] || "채광 좋은 쪽"} 방향을 우선하고, 목적이 하나인 짧은 일정부터 고르세요. ‘멀리 가는 것’보다 잠과 몸이 회복되는지가 체감입니다.`,
    sections: [
      {
        title: "길한 방향",
        lines: [
          `${fill} 기운이 도움이 되니, 여행·출장은 ${DIR[fill] || "채광 좋은 쪽"}을 우선하세요. 같은 거리라도 방향이 맞으면 피로가 덜한 경우가 많습니다.`,
          qimen?.doors
            ? `방위·동선으로 보면 일과 만남이 열리는 쪽은 ${qimen.doors.개문}, 휴식이 편한 쪽은 ${qimen.doors.휴문}입니다. 숙소·일정 방향을 고를 때 참고해 보세요.`
            : "숙소는 조용하고 밝은 방을 고르세요. 창이 있는 방이 회복에 유리합니다.",
          "피하면 좋은 흐름이 끼는 어두운 끝방·지하 숙소는 피하세요. 여행운이 좋아도 잠이 안 오면 체감이 떨어집니다.",
        ],
      },
      {
        title: "추천 시기",
        lines: [
          bestMonths.length
            ? `올해 떠나기 좋은 달(월운 점수 기준): ${bestMonths.join(", ")}. 목적이 하나인 2박 내외 여행이 잘 맞습니다.`
            : "점수 높은 달을 골라 2박 이내 짧은 여행부터 시작하세요.",
          "합·충이 센 달(서로 끌어당기거나 부딪히기 쉬운 달)에는 장거리·환승보다 근교에서 쉬는 편이 맞습니다.",
          "여행 전날·전전날 수면만 지켜도 여행운이 한 단계 올라갑니다. 출국·예약 전에 몸부터 맞춰 두세요.",
        ],
      },
    ],
    lifePlain: buildPlanLifePlain("travel", reading),
  };
}

const LIFE_BANDS = [
  { title: "초년", from: 1, to: 30, hint: "배움·체력·생활 습관이 이후의 바닥이 됩니다." },
  { title: "중년", from: 31, to: 50, hint: "수입·가정·역할의 균형을 보는 구간입니다." },
  { title: "후반기", from: 51, to: 60, hint: "벌리기보다 지키는 선택이 이득인 구간입니다." },
  { title: "노후", from: 61, to: 120, hint: "정리·전수·건강 리듬이 우선입니다." },
];

function clipDaYunToBand(cycle, from, to) {
  const a0 = Number(cycle.startAge);
  const b0 = Number(cycle.endAge);
  const y0 = Number(cycle.startYear);
  if (![a0, b0, y0].every(Number.isFinite) || !cycle.gz) return null;
  const a = Math.max(a0, from);
  const b = Math.min(b0, to);
  if (b < a) return null;
  return {
    gzKo: cycle.gzKo || cycle.gz,
    ageFrom: a,
    ageTo: b,
    yearFrom: y0 + (a - a0),
    yearTo: y0 + (b - a0),
    spanned: a > a0 || b < b0,
  };
}

const DAEUN_NATURE = {
  비견: "스스로 몫을 정하고 주체적으로 서는 결이 돋보입니다.",
  겁재: "나눔과 경쟁이 함께 오니, 내 경계를 분명히 두는 편이 편합니다.",
  식신: "만들어 내고 표현하는 일에 마음이 먼저 갑니다.",
  상관: "말과 아이디어가 앞서고, 마감이 뒤를 받치면 길이 열립니다.",
  편재: "움직이는 기회에 눈이 밝아지는 때입니다.",
  정재: "고정된 장부와 약속을 지키는 결이 힘이 됩니다.",
  편관: "책임과 압박이 자리로 오니, 범위를 글로 남기는 편이 안전합니다.",
  정관: "규칙과 자리가 생활을 묶어 주는 때입니다.",
  편인: "우회와 특수 배움이 필요한 결입니다.",
  정인: "배우고 돌보는 마음이 바탕이 됩니다.",
};

const DAEUN_RELATION = {
  비견: "인간관계는 비슷한 처지의 사람과 역할을 나누면 숨이 트입니다.",
  겁재: "인간관계는 가까운 이들과 이해득실을 짧게 맞춰 두면 오해가 줄어듭니다.",
  식신: "인간관계는 만든 것을 보여 주는 자리에서 온기가 생깁니다.",
  상관: "인간관계는 말이 빨라지니 약속은 짧게 남기는 편이 편합니다.",
  편재: "인간관계는 새 얼굴이 늘어도 깊이보다 일정만 맞추면 됩니다.",
  정재: "인간관계는 오래된 약속과 고정된 만남이 힘이 됩니다.",
  편관: "인간관계는 책임 있는 자리의 말투가 온도를 좌우합니다.",
  정관: "인간관계는 예의와 규칙을 맞출 때 신뢰가 쌓입니다.",
  편인: "인간관계는 한두 사람과 우회로 통하는 대화가 맞습니다.",
  정인: "인간관계는 가르침과 돌봄을 주고받는 사람이 힘이 됩니다.",
};

function lifetimeBandLine(band, decades, retiree, chart) {
  const clips = (decades || [])
    .map((c) => {
      const hit = clipDaYunToBand(c, band.from, band.to);
      if (!hit) return null;
      const gan = c.gan || String(c.gz || "")[0];
      const god = tenGod(chart?.dayStem, gan);
      return { ...hit, god, gan };
    })
    .filter(Boolean);
  const range = band.to >= 120 ? `${band.from}세 이후` : `${band.from}~${band.to}세`;
  if (!clips.length) return `${band.title}(${range}): 이 나이대에 해당하는 대운 표기가 짧습니다. ${band.hint}`;
  const bits = clips.map((c) => {
    const span = c.spanned ? " (이 대운의 일부)" : "";
    const godBit = c.god ? ` · 대운 십성 ${c.god}` : "";
    return `${c.gzKo} ${c.yearFrom}–${c.yearTo}년 · ${c.ageFrom}–${c.ageTo}세${span}${godBit}`;
  });
  const gods = [...new Set(clips.map((c) => c.god).filter(Boolean))];
  const leadGod = gods[0];
  const money =
    gods.some((g) => /재/.test(g))
      ? "재물은 들어오는 속도보다 새는 지출을 먼저 보는 구간입니다."
      : gods.some((g) => /관/.test(g))
        ? "재물은 자리·규칙이 잡힌 뒤에 붙는 구간입니다."
        : gods.some((g) => /인/.test(g))
          ? "재물은 자격·문서·도움이 쌓인 뒤에 붙는 구간입니다."
          : "재물은 한 해의 점수보다 이 구간의 십성 결을 참고합니다.";
  const work =
    band.title === "초년"
      ? "일은 배움과 습관이 바닥이 됩니다. 직함은 적어 주신 상황으로만 읽습니다."
      : band.title === "중년"
        ? "일은 수입과 역할의 균형을 봅니다. 이직·승진은 확정하지 않습니다."
        : band.title === "후반기"
          ? "일은 벌리기보다 지키는 선택이 편합니다. 은퇴는 나이만으로 단정하지 않습니다."
          : retiree
            ? "일은 경험을 나누되 컨디션과 약속을 앞세웁니다. 가벼운 부업은 시간과 금액을 작게 시험할 수 있습니다."
            : "일은 정리와 전수가 우선입니다.";
  const family =
    band.title === "초년"
      ? "가족은 집안의 온도와 생활 습관이 이후의 바탕이 됩니다."
      : band.title === "중년"
        ? "가족은 적어 주신 혼인·자녀를 기준으로, 일정과 역할을 나누면 숨이 트입니다."
        : "가족은 연락과 돌봄을 서로 나누면 마음이 한결 편해집니다.";
  const relation = DAEUN_RELATION[leadGod] || "인간관계는 일정과 말투를 짧게 맞추는 정도로만 봅니다.";
  const prep =
    band.title === "노후"
      ? "준비는 고정비·건강 약속·경험을 나누는 순서입니다. 성공을 보장하지 않습니다."
      : "준비는 이 구간의 십성에 맞춰 한 가지 습관만 남기는 일입니다.";
  const nature = DAEUN_NATURE[leadGod]
    ? `이 시기의 성향은 ${DAEUN_NATURE[leadGod]}`
    : "이 시기의 성향은 해당 대운 간지의 결로 읽습니다.";
  return `${band.title}(${range})에는 ${bits.join(", ")}가 해당합니다. ${band.hint} ${nature} ${money} ${work} ${family} ${relation} ${prep}`;
}

function buildLifetime(reading) {
  const decades = reading.guide?.decades || [];
  const role = reading.profile?.role;
  const q = String(reading.profile?.concern || reading.concern || "");
  const retiree = role === "retiree" || /은퇴|생활비/.test(q);
  const yearNow = Number(reading.analysisYear) || Number(reading.yearFortune?.defaultYear) || 2027;
  const flow = (decades || [])
    .filter((c) => c.gz)
    .slice(0, 8)
    .map((c) => {
      const when =
        Number(c.endYear) < yearNow ? "과거" : Number(c.startYear) > yearNow ? "미래" : "현재";
      return `${when} ${c.gzKo || c.gz}(${c.startAge}–${c.endAge}세, ${c.startYear}–${c.endYear}년)`;
    })
    .join(" → ");
  return {
    summary: retiree
      ? "나이는 겹치지 않게 초년(1~30세), 중년(31~50세), 후반기(51~60세), 노후(61세 이후)로 나눕니다. 한 대운이 경계를 지나면 그 대운을 나이 구간으로 나눠 읽습니다."
      : "나이는 겹치지 않게 초년(1~30세), 중년(31~50세), 후반기(51~60세), 노후(61세 이후)로 나눕니다. 대운은 10년 물줄기이고, 경계에 걸치면 나눠 읽습니다.",
    sections: [
      {
        title: "걸어오신 대운의 물줄기",
        lines: [
          flow
            ? `${flow}. 어린 시절의 배움이 지금의 생활로 이어지고, 지금은 지키는 선택이 노후의 숨이 됩니다. 앞으로의 일을 확정하지 않습니다.`
            : "대운 표기가 짧아 물줄기를 한 줄로 잇지 못했습니다.",
        ],
      },
      ...LIFE_BANDS.map((band) => ({
        title: band.to >= 120 ? `${band.title}(${band.from}세 이후)` : `${band.title}(${band.from}~${band.to}세)`,
        lines: [lifetimeBandLine(band, decades, retiree, reading.chart)],
      })),
    ],
  };
}

function buildNewyear(reading) {
  const year = reading.yearFortune?.defaultYear || new Date().getFullYear();
  const pack = reading.yearFortune?.byYear?.[year];
  const months = pack?.months || [];
  const best = pack?.bestMonths || [];
  const hard = pack?.hardMonths || [];
  // 좋은 달·주의 달은 월별 종합 점수 순위와 동일 소스
  const rankedBest = [...months].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 3);
  const rankedHard = [...months].sort((a, b) => (a.score ?? 99) - (b.score ?? 99)).slice(0, 3);
  const showBest = best.length ? best : rankedBest.map((m) => ({ month: m.month, level: m.level, summary: m.summary }));
  const showHard = hard.length ? hard : rankedHard.map((m) => ({ month: m.month, level: m.level, summary: m.summary }));
  const wealthHard = [...months]
    .sort((a, b) => (a.wealthScore ?? a.score ?? 99) - (b.wealthScore ?? b.score ?? 99))
    .slice(0, 2);
  // 10년 세운 동일 연도 종합 점수 — 불일치 방지용 교차 확인
  const tenSame = (reading.tenYear?.years || []).find((y) => Number(y.year) === Number(year));
  const yearScoreLine =
    pack?.score != null
      ? `${year}년 종합 세운 ${pack.score}점(${pack.level || "—"})${
          tenSame?.score != null && Number(tenSame.score) !== Number(pack.score)
            ? ""
            : tenSame?.score != null
              ? " · 10년 세운 표와 동일 지표"
              : ""
        }. 월별 점수는 같은 해 안의 페이스이며, 연간 온도와 달이 달라도 모순이 아닙니다.`
      : "";
  return {
    summary: pack?.summary || `${year}년 세운은 명식과 그해 간지를 겹쳐 읽습니다. 기준연도는 관리자·세션 정책에 따릅니다.`,
    sections: [
      {
        title: `${year}년 한 해 총운`,
        lines: [
          pack?.summary,
          pack?.basisNote,
          yearScoreLine,
          ...(pack?.focus || []).slice(0, 3),
        ].filter(Boolean),
      },
      {
        title: "힘이 실리는 달 · 주의 달",
        lines: [
          ...showBest.slice(0, 4).map((m) => {
            const full = months.find((row) => Number(row.month) === Number(m.month));
            const score = full?.score ?? m.score;
            return `${m.month}월(${m.level}${score != null ? ` · ${score}점` : ""}): ${m.summary}`;
          }),
          ...showHard.slice(0, 3).map((m) => {
            const full = months.find((row) => Number(row.month) === Number(m.month));
            const score = full?.score ?? m.score;
            return `주의 ${m.month}월(${m.level}${score != null ? ` · ${score}점` : ""}): ${m.summary}`;
          }),
          wealthHard.length
            ? `재물 페이스를 낮출 달(월 재물 지수): ${wealthHard
                .map((m) => `${m.month}월(${m.wealthScore ?? m.score ?? "—"})`)
                .join("·")}. 종합 주의 달과 겹치면 서명·송금을 특히 하루 미루세요.`
            : "",
          showBest.length || showHard.length
            ? "위 달 배치는 아래 월별 종합 점수 순위와 같습니다."
            : "월별 점수가 아직 비어 있으면 연도·월별 탭에서 기준연도를 확인하세요.",
        ].filter(Boolean),
      },
    ],
    actions: [
      showBest[0]
        ? `${showBest[0].month}월에 ${year}년 핵심 일정(청구·면담·서명 중 하나)을 먼저 구체 날짜로 옮기세요.`
        : `${year}년 월별 표에서 힘이 실리는 달 하나를 골라 핵심 일정을 넣으세요.`,
      showHard[0]
        ? `${showHard[0].month}월에는 신규 계약·보증보다 기존 서류·고정비 점검만 하세요.`
        : "주의 달에는 큰 결정을 하루 미루는 규칙을 정해 두세요.",
      "월초·월말에 ‘할 일 하나·하지 않을 일 하나’만 같은 메모에 남기세요.",
    ],
    lifePlain: {
      title: "생활 속 신년 풀이",
      lines: [
        pack?.summary || `${year}년 흐름을 달력에 옮길 때는 청구·서명·큰 결정을 주의 달에서 하루 미뤄 보세요.`,
        showBest[0] ? `우선 ${showBest[0].month}월 일정부터 구체적으로 잡으세요.` : "월별 장에서 힘이 실리는 달을 확인하세요.",
        showHard[0]
          ? `${showHard[0].month}월은 속도를 낮추는 달로 두고, 새 약속보다 미룬 일의 마감을 우선하세요.`
          : "점수가 낮아 보이는 달에는 확장보다 점검 일정을 넣으세요.",
        "연간 등급이 ‘신중’이어도 월별로 비교적 수월한 달이 있으면, 그달에 준비를 몰아 두면 됩니다.",
        "이 안내는 세운·월운 참고용이며, 건강·재물·사건의 확정 예언이 아닙니다.",
      ],
    },
    // 주제 장 보조 — 본 월별 상세는 productReportHtml 월운 장에서 제공
    months: months.map((m) => ({
      month: m.month,
      body: `종합 ${m.score ?? "—"}점(${m.level || ""}) · ${m.summary || ""}`,
      tip: m.practice || m.remedy || "",
    })),
  };
}

function buildRetirement(reading) {
  const ten = reading.tenYear;
  const years = ten?.years || [];
  const yearNow = Number(reading.yearFortune?.defaultYear || reading.analysisYear) || 2027;
  const decades = reading.guide?.decades || [];
  const currentDa = decades.find((c) => Number(c.startYear) <= yearNow && Number(c.endYear) >= yearNow);
  const ranked = [...years].filter((y) => y.score != null).sort((a, b) => b.score - a.score);
  const bestYears = ranked.slice(0, 2);
  const softYears = [...ranked].reverse().slice(0, 2);
  return {
    summary:
      "노후·향후 10년은 한 해의 점수보다 대운·세운의 큰 온도로 읽습니다. 연도별 세운 문장은 다음 장에 있고, 여기서는 높은 해·낮은 해만 가릅니다.",
    sections: [
      {
        title: "향후 10년 세운 요약",
        lines: [
          "열 해의 점수·간지는 이어지는 연도별 세운 장과 같습니다. 여기서 해를 다시 풀어 쓰지 않습니다.",
          bestYears.length
            ? `상대적으로 준비가 붙기 쉬운 해: ${bestYears
                .map((y) => `${y.year}년(${y.level || y.score})`)
                .join("·")}. 서류·가족 합의·고정비 점검을 이 해에 맞추면 부담이 덜합니다.`
            : "",
          softYears.length
            ? `속도를 낮출 해: ${softYears
                .map((y) => `${y.year}년(${y.level || y.score})`)
                .join("·")}. 신규 확장보다 점검·정리 일정을 넣으세요.`
            : "",
        ].filter(Boolean),
      },
      {
        title: "대운으로 보는 인생 구간",
        lines: currentDa
          ? [
              `지금 구간은 ${currentDa.gzKo || currentDa.gz} ${currentDa.startYear}–${currentDa.endYear}년입니다. 이전·이후 대운 풀이는 평생 흐름 장에 있습니다.`,
            ]
          : ["대운 문장은 평생 흐름 장에서 이어집니다."],
      },
    ],
    actions: [
      "올해 손댈 노후 항목을 주거·의료·가족 돌봄·고정비 중 하나만 고르세요.",
      softYears[0]
        ? `${softYears[0].year}년에는 신규 투자·동업보다 기존 계약·보험·장부 점검만 하세요.`
        : "점수 낮은 해에는 확장보다 점검 일정을 우선하세요.",
      bestYears[0]
        ? `${bestYears[0].year}년에 미룬 서류·가족 합의·주거 점검을 구체 날짜로 옮기세요.`
        : "비교적 열린 해에 큰 결정을 몰아 두지 말고, 분기별로 나눠 진행하세요.",
    ],
    lifePlain: {
      title: "생활 속 노후·10년 풀이",
      lines: [
        "향후 10년은 확장보다 고정비·건강·관계 리듬을 먼저 정리하는 편이 편합니다.",
        "큰 계약·이직·이사는 세운이 무난한 해에 서류부터 정리하세요.",
        "은퇴·이사·상속을 같은 해에 겹치지 않게 달력에 분산해 두면, 한 해의 흔들림이 생활에서 줄어듭니다.",
        "10년 표의 높은 점수 해는 ‘대박’이 아니라 준비·합의가 붙기 쉬운 때로 읽고, 낮은 점수 해는 정리·휴식 칸으로 쓰세요.",
        "이 안내는 장기 흐름 참고용이며, 노후·재산의 결과를 예언하지 않습니다.",
      ],
    },
  };
}

function buildFamily(reading) {
  const family = byId(reading.forecast, "family");
  const love = byId(reading.forecast, "love");
  const married = isMarried(reading);
  return {
    summary:
      family?.summary ||
      love?.summary ||
      (married
        ? "부부·가족운은 새 인연보다 일정·돈·말투의 온도로 읽습니다."
        : "가족운은 부모·형제와의 거리와 독립 시점, 가까운 이들과의 약속으로 읽습니다."),
    sections: [
      {
        title: married ? "부부·가정 화목" : "가족·가까운 관계",
        lines: [
          married
            ? "배우자와는 일정·돈·말투를 한 메모에 맞추는 쪽이 화목에 가깝습니다. 자녀·동거 여부는 입력하신 내용만 쓰고 추정하지 않습니다."
            : "부모·형제와의 약속은 날짜와 역할을 한 줄로 남기면 오해가 줄어듭니다. 혼인·자녀 상태를 입력하지 않으셨다면 단정하지 않습니다.",
        ].filter(Boolean),
      },
      {
        title: "시기가 무난한 때",
        lines: [
          "해별 온도는 10년 세운 장과 같습니다. 여기서 연도를 다시 풀어 쓰지 않습니다.",
          married
            ? "부부 일정·생활비 이야기는 같은 날에 몰아 서명하지 마세요."
            : "가까운 이들과의 약속은 날짜와 역할만 한 줄로 남기면 충분합니다.",
        ].filter(Boolean),
      },
    ],
    lifePlain: buildFamilyLifePlain(married ? "marriage" : "family", reading.chart, reading.guide, { married }),
  };
}

function buildNameologyTopic(reading) {
  const nameEng = (reading.engines || []).find((e) => /성명|姓名|name/i.test(String(e.name || e.id || "")));
  const name = reading.name || nameEng;
  const grids = name?.main?.grids || name?.hangul?.grids || [];
  return {
    summary:
      nameEng?.summary ||
      name?.summary ||
      (reading.hanja
        ? "입력하신 한자 성명을 획수·오행 결로 읽습니다. 임의 한자는 만들지 않았습니다."
        : "한자 미입력 시 한글 자획만으로 참고 풀이합니다. 임의의 한자·획수를 추정하지 않습니다."),
    sections: [
      {
        title: "성명 수리 요약",
        lines: [
          nameEng?.summary || name?.summary,
          reading.hanja ? `적용 한자: ${reading.hanja}` : "한자 미입력 — 한글 자획 참고",
          reading.notices?.hanjaSuggested
            ? "추천 한자가 반영된 항목은 참고용입니다."
            : "",
        ].filter(Boolean),
      },
      {
        title: "격국·획수 참고",
        lines: grids.length
          ? grids.slice(0, 6).map((g) => `${g.name} ${g.number}수 ${g.luck} — ${g.meaning}`)
          : (nameEng?.points || []).slice(0, 5),
      },
    ],
    lifePlain: {
      title: "생활 속 성명학 풀이",
      lines: [
        reading.hanja
          ? "호칭·문서에 쓰는 이름을 한 가지로 통일하면 관계·업무 모두 덜 헷갈립니다."
          : "한자를 확인하신 뒤 다시 넣으면 성명학 풀이가 더 또렷해집니다. 임의 한자는 만들지 않습니다.",
        "개명·작명은 법적·행정 절차와 함께 보세요. 이 안내는 참고용입니다.",
      ],
    },
  };
}

const BUILDERS = {
  newyear: buildNewyear,
  wealth: buildWealth,
  business: buildBusiness,
  career: buildCareer,
  retirement: buildRetirement,
  marriage: buildMarriage,
  children: buildChildren,
  family: buildFamily,
  moving: buildMoving,
  nameology: buildNameologyTopic,
  health: buildHealth,
  travel: buildTravel,
  compatibility: buildCompatibility,
};

function topicActions(id, married, senior, sit) {
  if (id === "career" && senior) {
    return TOPIC_ACTIONS.careerSenior;
  }
  if (id === "career" && sit?.mode === "seeker") {
    return TOPIC_ACTIONS.careerSeeker;
  }
  if (id === "career" && sit?.mode === "jobChange") {
    return TOPIC_ACTIONS.careerJobChange;
  }
  if (id === "career" && sit?.mode === "employee") {
    return TOPIC_ACTIONS.careerEmployee;
  }
  if (id === "wealth" && sit && (sit.mode === "retiree" || sit.mode === "seniorCare")) {
    return TOPIC_ACTIONS.wealthRetiree;
  }
  if (id === "business" && sit && !allowsBusinessExpansionCopy(sit)) {
    return [
      "이번 주 수입·지출 날짜만 한 줄로 확인하세요.",
      "고정 수입과 이번 주 할 일 하나만 적으세요.",
    ];
  }
  if (id === "marriage" && married) {
    return [
      "부부 소통과 가정 화목이 무난한 시기에는 일정·돈 이야기·기념일 하나만 같이 적어 두세요.",
      "가족 행사·기념일·집안 대소사는 하루에 몰지 말고, 서로 다른 날에 나누어 조율하세요.",
      "배우자와 “화났을 때 바로 말할 일, 하루 쉬고 말할 일”을 한 줄로 정해 두세요.",
    ];
  }
  if (id === "compatibility" && married) {
    return [
      "수면·연락·돈 씀씀이 차이를 가족 행사 전에 짧게 맞춰 보세요.",
      "의견이 부딪히면 큰 집안 대소사 전에 역할·일정을 문장으로 나누세요.",
      "가족 행사·기념일·집안 대소사는 같은 날에 몰아넣지 마세요.",
    ];
  }
  return TOPIC_ACTIONS[id];
}

function easeItem(item, wealth) {
  if (!item) return item;
  const line = (value) => easeSentence(value, { wealth });
  const lines = (list) => (list || []).map((entry) => line(entry));
  return {
    ...item,
    blurb: line(item.blurb),
    preview: line(item.preview),
    summary: line(item.summary),
    sections: (item.sections || []).map((section) => ({
      ...section,
      title: line(section.title),
      lines: lines(section.lines),
    })),
    timing: item.timing
      ? { ...item.timing, title: line(item.timing.title), lines: lines(item.timing.lines) }
      : item.timing,
    majors: item.majors
      ? { ...item.majors, title: line(item.majors.title), lines: lines(item.majors.lines) }
      : item.majors,
    taegilGuide: item.taegilGuide
      ? { ...item.taegilGuide, title: line(item.taegilGuide.title), lines: lines(item.taegilGuide.lines) }
      : item.taegilGuide,
    eastern: item.eastern
      ? { ...item.eastern, title: line(item.eastern.title), paragraphs: lines(item.eastern.paragraphs) }
      : item.eastern,
    western: item.western
      ? { ...item.western, title: line(item.western.title), paragraphs: lines(item.western.paragraphs) }
      : item.western,
    bridge: item.bridge
      ? { ...item.bridge, title: line(item.bridge.title), paragraphs: lines(item.bridge.paragraphs) }
      : item.bridge,
    lifePlain: item.lifePlain
      ? { title: line(item.lifePlain.title), lines: lines(item.lifePlain.lines) }
      : item.lifePlain,
    actions: lines(item.actions),
  };
}

export function buildCustomFortunePack(reading) {
  resetCustomFortuneDedupe();
  const western = reading.western || buildWesternAstrology(reading.chart);
  const enriched = { ...reading, western };
  const married = isMarried(reading);
  const items = CUSTOM_CATALOG.map((meta) => {
    const deep = BUILDERS[meta.id](enriched);
    const detailSections = (deep.sections || []).filter(
      (section) => !/적기|택일|가이드|시기|학과|전공/.test(section.title),
    );
    const sectionKeys = new Set(
      (deep.sections || []).flatMap((section) =>
        (section.lines || []).map((line) => String(line || "").replace(/\s+/g, "").slice(0, 48)),
      ),
    );
    const eastLines = buildTopicEastern(meta.id, reading.chart, meta.title, detailSections).filter(
      (line) => !sectionKeys.has(String(line || "").replace(/\s+/g, "").slice(0, 48)),
    );
    const housesOk =
      Array.isArray(western.houses) &&
      western.houses.length >= 12 &&
      western.houses.every((h) => h && h.sign && h.sign !== "미확정");
    const west = housesOk
      ? westernTopicReading(western, meta.id, reading.profile)
      : {
          lens: "태양·달 태도 참고(상승·하우스 미확정)",
          paragraphs: [
            "출생 시각이 없어 상승궁과 하우스로 이 주제를 확정하지 않습니다.",
            `태양 ${western.sun?.name || "미확정"}자리와 달 ${western.moon?.name || "미확정"}자리만 목표와 휴식의 참고입니다.`,
          ],
        };
    const bridge = crossAdvice(reading.chart, western, meta.id);
    const majors =
      meta.id === "career" ? deep.majors || buildCareerMajors(enriched) : deep.majors || null;
    const timing =
      meta.id === "career"
        ? deep.timing || buildCareerExamTiming(enriched)
        : deep.timing || null;
    const wealth = meta.id === "wealth";
    const copy =
      meta.id === "marriage" && married
        ? {
            blurb: "부부 소통과 가정 화목",
            preview: "부부 소통과 가정 화목이 무난한 시기, 가족 행사·기념일·집안 대소사를 조율하기 좋은 때를 풀어 드립니다.",
          }
        : meta.id === "compatibility" && married
          ? {
              blurb: "부부 생활 리듬",
              preview: "두 사람의 합·충을 보고, 가정 화목과 가족 행사를 조율하기 좋은 때를 함께 읽습니다.",
            }
          : meta.id === "career" && isSeniorReading(enriched)
            ? {
                title: "직업·일거리 참고",
                blurb: "생활비·부업·재취업",
                preview: "은퇴 이후 생활비와 무리하지 않는 일거리를 중심으로 풀어 드립니다.",
              }
          : { blurb: meta.blurb, preview: meta.preview };
    return easeItem({
      ...meta,
      ...copy,
      summary: deep.summary,
      sections: deep.sections,
      months: deep.months,
      timing,
      majors,
      taegilGuide: deep.taegilGuide || null,
      lifePlain: deep.lifePlain || null,
      waitingPartner: deep.waitingPartner || false,
      eastern: {
        title: "상세 원인 풀이 · 동양 역학",
        paragraphs: eastLines,
      },
      western: {
        title: "상세 원인 풀이 · 서양 점성학",
        paragraphs: [`이 주제의 관점: ${west.lens}`, ...west.paragraphs],
      },
      bridge: {
        title: "동서양을 함께 보기",
        paragraphs: bridge,
      },
      actions: topicActions(meta.id, married, isSeniorReading(enriched), resolveLifeSituation(enriched)) || [
        `${meta.title}에서 이번 주에 할 일 하나만 남기세요.`,
      ],
    }, wealth);
  });
  const lifetime = buildLifetime(enriched);
  return {
    items,
    western,
    lifetime: {
      ...lifetime,
      summary: easeSentence(lifetime.summary),
      sections: (lifetime.sections || []).map((section) => ({
        ...section,
        title: easeSentence(section.title),
        lines: (section.lines || []).map((entry) => easeSentence(entry)),
      })),
      lifeFlow: lifetime.lifeFlow
        ? {
            title: easeSentence(lifetime.lifeFlow.title),
            lines: (lifetime.lifeFlow.lines || []).map((entry) => easeSentence(entry)),
          }
        : null,
    },
    tenYearSummary: easeSentence(reading.tenYear?.summary || ""),
    tenYearPeaks: (reading.tenYear?.years || [])
      .slice(0, 3)
      .map((item) => easeSentence(`${item.year}년 ${item.gzLabel} ${item.level}`)),
  };
}


export function toggleCustomSelection(selected, id, planId) {
  const plan = PLANS[planId] || PLANS.single;
  const max = plan.max;
  const exists = selected.includes(id);
  if (exists) {
    return { selected: selected.filter((item) => item !== id), notice: "" };
  }
  if (planId === "full") {
    return { selected: CUSTOM_CATALOG.map((item) => item.id), notice: "" };
  }
  if (selected.length < max) {
    return { selected: [...selected, id], notice: "" };
  }
  if (max === 1) {
    return { selected: [id], notice: "1가지 모드에서는 선택한 항목이 교체됩니다." };
  }
  const next = [...selected.slice(1), id];
  return {
    selected: next,
    notice: `3가지까지 고를 수 있어, 가장 먼저 고른 항목을 내리고 ${CUSTOM_CATALOG.find((item) => item.id === id)?.title || "새 항목"}을 넣었습니다.`,
  };
}
