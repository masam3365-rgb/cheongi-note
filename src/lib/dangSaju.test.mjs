/**
 * 당사주 골든 테스트 — 조사·승인된 inclusive 순행 통설만 검증.
 */
import assert from "node:assert/strict";
import { Solar, Lunar } from "lunar-javascript";
import {
  buildDangSaju,
  computeDangSajuStars,
  DANG_SAJU_HOUR_POLICY,
  stepBranchForward,
} from "./dangSaju.js";
import { buildChart } from "./chart.js";

function check(name, cond, detail = "") {
  assert.ok(cond, `${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`PASS ${name}`);
}

// --- 단위: inclusive 순행 ---
check("step 1 stays", stepBranchForward("寅", 1) === "寅");
check("step 8 from 申 → 卯", stepBranchForward("申", 8) === "卯");
check("step 3 from 卯 → 巳", stepBranchForward("卯", 3) === "巳");
check("step 7 from 巳 → 亥", stepBranchForward("巳", 7) === "亥");
check("step 9 from 午 → 寅", stepBranchForward("午", 9) === "寅");
check("step 16 from 寅 → 巳", stepBranchForward("寅", 16) === "巳");
check("step 6 from 巳 → 戌", stepBranchForward("巳", 6) === "戌");

// --- 앵커: 음력 1992-8-3 午시 申띠 (조사 예시) ---
{
  const r = computeDangSajuStars({
    yearBranch: "申",
    lunarMonth: 8,
    lunarDay: 3,
    hourBranch: "午",
    hourUnknown: false,
  });
  check("anchor1992 cho 천고", r.stars.cho.name === "천고성" && r.stars.cho.branch === "申");
  check("anchor1992 jung 천파", r.stars.jung.name === "천파성" && r.stars.jung.branch === "卯");
  check("anchor1992 mal 천문", r.stars.mal.name === "천문성" && r.stars.mal.branch === "巳");
  check("anchor1992 total 천수", r.stars.total.name === "천수성" && r.stars.total.branch === "亥");
}

// --- 국립한글박물관 예시: 양 2014-10-09 09:00 → 음 9/16 午띠 巳시 ---
{
  const lunar = Solar.fromYmdHms(2014, 10, 9, 9, 0, 0).getLunar();
  const eight = lunar.getEightChar();
  eight.setSect(2);
  const yearGz = lunar.getYearInGanZhi();
  const yearBranch = yearGz.slice(-1);
  check("museum lunar 9/16", lunar.getMonth() === 9 && lunar.getDay() === 16);
  check("museum year 午", yearBranch === "午", yearGz);
  check("museum hour 巳", eight.getTimeZhi() === "巳");
  const r = computeDangSajuStars({
    yearBranch,
    lunarMonth: Math.abs(lunar.getMonth()),
    lunarDay: lunar.getDay(),
    hourBranch: eight.getTimeZhi(),
  });
  check("museum cho 천복", r.stars.cho.branch === "午" && r.stars.cho.name === "천복성");
  check("museum jung 천권", r.stars.jung.branch === "寅" && r.stars.jung.name === "천권성");
  check("museum mal 천문", r.stars.mal.branch === "巳" && r.stars.mal.name === "천문성");
  check("museum total 천예", r.stars.total.branch === "戌" && r.stars.total.name === "천예성");
}

// --- 시진: 사이트 EightChar와 동일 (정각대) ---
{
  const at2300 = Solar.fromYmdHms(2014, 10, 9, 23, 0, 0).getLunar().getEightChar();
  at2300.setSect(2);
  const at2259 = Solar.fromYmdHms(2014, 10, 9, 22, 59, 0).getLunar().getEightChar();
  at2259.setSect(2);
  check("hour boundary 23:00 子", at2300.getTimeZhi() === "子");
  check("hour boundary 22:59 亥", at2259.getTimeZhi() === "亥");
  check("hour policy documented", DANG_SAJU_HOUR_POLICY.id === "cheongi_eightchar_same");
}

// --- 생시 미상: 시성 없음 ---
{
  const r = computeDangSajuStars({
    yearBranch: "午",
    lunarMonth: 9,
    lunarDay: 16,
    hourUnknown: true,
  });
  check("unknown time no total", r.stars.total == null && r.hourUnknown === true);
  check("unknown still has 3", r.placement.length === 3);
}

// --- 윤달: 월번호 동일 ---
{
  const r = computeDangSajuStars({
    yearBranch: "子",
    lunarMonth: 5,
    lunarDay: 10,
    hourBranch: "寅",
    leapNormalized: true,
  });
  check("leap flag recorded", r.lunar.leapNormalized === true);
  check("leap month number used", r.calcTrace.month.steps === 5);
}

// --- 남녀 동일 순행 (성별 입력 무시) ---
{
  const base = { yearBranch: "寅", lunarMonth: 7, lunarDay: 26, hourBranch: "午" };
  const a = computeDangSajuStars(base);
  const b = computeDangSajuStars(base);
  check("deterministic", JSON.stringify(a.stars) === JSON.stringify(b.stars));
  check(
    "anchorB 갑인 음7/26 오",
    a.stars.cho.branch === "寅" &&
      a.stars.jung.branch === "申" &&
      a.stars.mal.branch === "酉" &&
      a.stars.total.branch === "卯",
  );
}

// --- buildChart 연동: 음력 연지 ≠ 입춘 명리 년주일 수 있음 ---
{
  const chart = buildChart({
    surname: "김",
    given: "시험",
    year: 2014,
    month: 2,
    day: 3,
    hour: 12,
    minute: 0,
    gender: "female",
    calendar: "solar",
  });
  check("chart exposes lunarYearBranch", Boolean(chart.lunarYearBranch));
  check(
    "설·입춘 전후 연지 분리 가능",
    chart.lunarYearBranch === "午" && chart.pillars[0].zhi === "巳",
  );
  const dang = buildDangSaju(chart);
  check("buildDangSaju uses lunar year", dang.lunar.yearBranch === "午");
  check("engine id", dang.id === "dangsaju");
  check("no absolute death prophecy words", !/사망|수명 단축|반드시 죽|파산 확정/.test(JSON.stringify(dang)));
}

// --- 시미상 차트 ---
{
  const chart = buildChart({
    surname: "이",
    given: "미상",
    year: 1990,
    month: 5,
    day: 15,
    hour: "",
    minute: 0,
    gender: "male",
    calendar: "solar",
    hourUnknown: true,
  });
  const dang = buildDangSaju(chart);
  check("hourUnknown chart no total", dang.stars.total == null && dang.hourUnknown);
}

console.log("dangSaju tests ok");
