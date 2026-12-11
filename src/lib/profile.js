/**
 * 생활 환경(혼인·역할) — 해석 문장용.
 * 사주 원국·대운·세운·월운·일진 점수 공식과는 분리된다.
 */

import {
  MONEY_FOCUS_OPTIONS,
  WORK_ROLE_COPY,
  WORK_ROLE_OPTIONS,
  normalizeMoneyFocus,
  normalizeWorkRole,
  readEconomyExtras,
  workRoleCopy,
} from "./economyProfile.js";
import {
  RELATION_STATUS_OPTIONS,
  isPartneredStatus,
  normalizeRelationStatus,
  readRelationExtras,
  relationStatusCopy,
} from "./relationshipProfile.js";

export {
  RELATION_STATUS_OPTIONS,
  CHILDREN_OPTIONS,
  RELATION_FOCUS_OPTIONS,
  normalizeRelationStatus,
  normalizeChildrenFlag,
  normalizeRelationFocus,
  isPartneredStatus,
  isStatusUndisclosed,
  readRelationExtras,
  relationStatusLabel,
  childrenLabel,
  relationFocusLabel,
} from "./relationshipProfile.js";

export {
  WORK_ROLE_OPTIONS,
  MONEY_FOCUS_OPTIONS,
  normalizeWorkRole,
  normalizeMoneyFocus,
  moneyFocusLabel,
  isRetiredRole,
  isBusinessRole,
  isSeekingRole,
  readEconomyExtras,
} from "./economyProfile.js";

/** @deprecated 내부 호환 — WORK_ROLE_COPY 사용 */
export const ROLES = WORK_ROLE_COPY;

/** UI·관리자 공통 선택 목록 */
export const STATUS_OPTIONS = RELATION_STATUS_OPTIONS;

/** 직업·경제활동 상태 (선택). 학생은 레거시 호환용으로 유지하지 않고 UI는 WORK_ROLE_OPTIONS 사용 */
export const ROLE_OPTIONS = [
  ["", "미입력(일반 생활)"],
  ...WORK_ROLE_OPTIONS,
];

/**
 * 레거시 single/married 및 한글 표기 호환.
 * 빈 값·미응답은 undisclosed (미혼으로 추정하지 않음).
 */
export function normalizeStatus(raw) {
  return normalizeRelationStatus(raw);
}

/**
 * 역할 정규화. 공란 → general(기존 호환). '응답하지 않음' → undisclosed.
 */
export function normalizeRole(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "general";
  return normalizeWorkRole(raw);
}

export function readProfile(raw) {
  const statusKey = normalizeRelationStatus(raw?.status);
  const roleKey = normalizeRole(raw?.role);
  const role = workRoleCopy(roleKey);
  const status = relationStatusCopy(statusKey);
  if (!role) throw new Error("역할(직장인·사업가 등)을 골라 주세요.");
  const extras = readRelationExtras(raw);
  const economy = readEconomyExtras(raw);
  return {
    role: roleKey,
    status: statusKey,
    roleLabel: role.label,
    statusLabel: status.label,
    wealth: role.wealth,
    career: role.career,
    love: status.love,
    wealthChance: role.chance,
    wealthCaution: role.caution,
    careerChance: role.chance,
    careerCaution: role.caution,
    loveChance: status.chance,
    loveCaution: status.caution,
    partnered: isPartneredStatus(statusKey),
    statusLens: status.lens,
    roleLens: role.lens,
    children: extras.children,
    childrenLabel: extras.childrenLabel,
    relationFocus: extras.relationFocus,
    relationFocusLabel: extras.relationFocusLabel,
    relationFocusNote: extras.relationFocusNote,
    moneyFocus: economy.moneyFocus,
    moneyFocusLabel: economy.moneyFocusLabel,
    moneyFocusNote: economy.moneyFocusNote,
  };
}
