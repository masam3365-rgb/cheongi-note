import { koreaCivilCalendarDate } from "./koreaCivilTime.js";

/** 관리자 유료 보고서 — 운세 분석 기준연도 선택 범위 */
export const ANALYSIS_YEAR_MIN = 2026;
export const ANALYSIS_YEAR_MAX = 2050;

/**
 * 기본 기준연도 (한국 Asia/Seoul 민정시):
 * - 1~10월 → 해당 연도
 * - 11~12월 → 다음 연도
 * 예: 2026-10 → 2026, 2026-11/12 → 2027, 2027-01 → 2027.
 */
export function defaultAnalysisYear(now = new Date()) {
  const civil = koreaCivilCalendarDate(now);
  const focus = civil.month >= 11 ? civil.year + 1 : civil.year;
  return clampAnalysisYear(focus);
}

export function clampAnalysisYear(year) {
  const n = Number(year);
  if (!Number.isFinite(n)) return defaultAnalysisYear();
  return Math.min(ANALYSIS_YEAR_MAX, Math.max(ANALYSIS_YEAR_MIN, Math.round(n)));
}

export function listAnalysisYears() {
  const out = [];
  for (let y = ANALYSIS_YEAR_MIN; y <= ANALYSIS_YEAR_MAX; y += 1) out.push(y);
  return out;
}

/** 빠른 선택용 — 한국 민정 현재 연도·다음 연도(범위 안) */
export function analysisYearQuickPicks(now = new Date()) {
  const civilYear = koreaCivilCalendarDate(now).year;
  const current = clampAnalysisYear(civilYear);
  const next = clampAnalysisYear(civilYear + 1);
  return { current, next, defaultYear: defaultAnalysisYear(now) };
}
