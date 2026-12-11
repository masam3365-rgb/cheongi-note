/**
 * 홈·요금제 비교표 — PLANS/PLAN_DETAILS와 가격·구성 정합.
 * 보장·성공 단정 문구 없이 실제 제공 범위만 표시.
 */
import { PLAN_DETAILS, PLANS, formatWon } from "./customFortune.js";

export const COMPARE_PLANS = [
  {
    id: "single",
    name: "기본운세",
    priceLabel: formatWon(PLANS.single.price),
    badge: PLAN_DETAILS.single.badge,
    pages: PLAN_DETAILS.single.pages,
  },
  {
    id: "triple",
    name: "종합운세",
    priceLabel: formatWon(PLANS.triple.price),
    badge: PLAN_DETAILS.triple.badge,
    pages: PLAN_DETAILS.triple.pages,
  },
  {
    id: "full",
    name: "프리미엄 평생 종합운세",
    priceLabel: formatWon(PLANS.full.price),
    badge: PLAN_DETAILS.full.badge,
    pages: PLAN_DETAILS.full.pages,
  },
  {
    id: "dual",
    name: "2인 종합운세 및 궁합",
    priceLabel: formatWon(PLANS.dual.price),
    badge: PLAN_DETAILS.dual.badge,
    pages: PLAN_DETAILS.dual.pages,
  },
];

/** row: feature label, values per plan id: true | false | string */
export const COMPARE_ROWS = [
  { key: "topicCount", label: "선택 주제 수", values: { single: "1개", triple: "3개", full: "전 주제", dual: "각 1인 전 주제 + 궁합" } },
  { key: "pages", label: "PDF 분량(참고)", values: { single: "약 10쪽", triple: "약 30쪽", full: "통상 100쪽 이상", dual: "개인×2 + 궁합" } },
  { key: "eastWest", label: "동양 역학 + 서양 점성 교차", values: { single: true, triple: true, full: true, dual: true } },
  { key: "newyear", label: "2027년 신년·월별 운세", values: { single: "주제 선택 시", triple: "주제 선택 시", full: true, dual: true } },
  { key: "tenYear", label: "향후 10년 세운", values: { single: "주제 선택 시", triple: "주제 선택 시", full: true, dual: true } },
  { key: "wealth", label: "재물·사업 심층", values: { single: "선택 시", triple: "선택 시", full: true, dual: true } },
  { key: "career", label: "직업·적성 심층", values: { single: "선택 시", triple: "선택 시", full: true, dual: true } },
  { key: "marriage", label: "결혼·배우자·인연", values: { single: "선택 시", triple: "선택 시", full: true, dual: true } },
  { key: "family", label: "가족·자녀", values: { single: "선택 시", triple: "선택 시", full: true, dual: true } },
  { key: "life", label: "평생 총운·대운 흐름", values: { single: false, triple: false, full: true, dual: true } },
  { key: "concern", label: "개인 맞춤 질문 심층 답변", values: { single: "질문 있을 때", triple: "질문 있을 때", full: "질문 있을 때", dual: "질문 있을 때" } },
  { key: "compat", label: "두 사람 정밀 궁합 보고서", values: { single: "궁합 주제 선택 시", triple: "궁합 주제 선택 시", full: "본인 성향 중심", dual: true } },
  { key: "remedy", label: "개운·생활 실천 안내", values: { single: true, triple: true, full: true, dual: true } },
  { key: "delivery", label: "전달 방식", values: { single: "마켓 주문 후 PDF", triple: "마켓 주문 후 PDF", full: "마켓 주문 후 PDF", dual: "마켓 주문 후 PDF 3종" } },
];

export function cellDisplay(value) {
  if (value === true) return "포함";
  if (value === false) return "—";
  return String(value);
}
