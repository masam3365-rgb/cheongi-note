/**
 * 12운성 회귀 — 화토동생 통용표. 운영 chart.js는 수정하지 않음.
 * 戊+子 = 태. 토장생인신(제왕)은 채택하지 않음.
 */
import assert from "node:assert/strict";
import { Solar } from "lunar-javascript";
import { BRANCHES, STEMS, diShiOf, koDiShi, koDiShiOf } from "./ganzhi.js";
import { createReading } from "./reading.js";

/** 지지 子→亥 순서. 화토동생 조견을 고정한 기대값 */
const EXPECTED_KO = {
  甲: ["목욕", "관대", "건록", "제왕", "쇠", "병", "사", "묘", "절", "태", "양", "장생"],
  乙: ["병", "쇠", "제왕", "건록", "관대", "목욕", "장생", "양", "태", "절", "묘", "사"],
  丙: ["태", "양", "장생", "목욕", "관대", "건록", "제왕", "쇠", "병", "사", "묘", "절"],
  丁: ["절", "묘", "사", "병", "쇠", "제왕", "건록", "관대", "목욕", "장생", "양", "태"],
  戊: ["태", "양", "장생", "목욕", "관대", "건록", "제왕", "쇠", "병", "사", "묘", "절"],
  己: ["절", "묘", "사", "병", "쇠", "제왕", "건록", "관대", "목욕", "장생", "양", "태"],
  庚: ["사", "묘", "절", "태", "양", "장생", "목욕", "관대", "건록", "제왕", "쇠", "병"],
  辛: ["장생", "양", "태", "절", "묘", "사", "병", "쇠", "제왕", "건록", "관대", "목욕"],
  壬: ["제왕", "쇠", "병", "사", "묘", "절", "태", "양", "장생", "목욕", "관대", "건록"],
  癸: ["건록", "관대", "목욕", "장생", "양", "태", "절", "묘", "사", "병", "쇠", "제왕"],
};

let fails = 0;
for (const stem of STEMS) {
  BRANCHES.forEach((br, i) => {
    const got = koDiShiOf(stem, br);
    const exp = EXPECTED_KO[stem][i];
    try {
      assert.equal(got, exp, `${stem}+${br}`);
    } catch (err) {
      fails += 1;
      console.error(err.message, "got", got, "exp", exp);
    }
  });
}
assert.equal(fails, 0, "일간×지지 12운성 120칸");
assert.equal(koDiShiOf("戊", "子"), "태");
assert.equal(diShiOf("戊", "子"), "胎");
assert.notEqual(koDiShiOf("戊", "子"), "제왕");

{
  const solar = Solar.fromYmdHms(1960, 4, 20, 22, 0, 0);
  const eight = solar.getLunar().getEightChar();
  eight.setSect(2);
  assert.equal(eight.getDayGan(), "戊");
  const yearZhi = eight.getYearZhi();
  const yearDi = koDiShi(eight.getYearDiShi());
  const local = koDiShiOf("戊", yearZhi);
  assert.equal(yearZhi, "子");
  assert.equal(yearDi, "태");
  assert.equal(local, yearDi);
}

{
  const r = createReading({
    surname: "김",
    given: "영수",
    gender: "male",
    calendar: "solar",
    year: 1960,
    month: 4,
    day: 20,
    hour: 22,
    minute: 0,
    yaja: false,
  });
  const yearP = r.chart.pillars.find((p) => p.label === "년주");
  const dayP = r.chart.pillars.find((p) => p.label === "일주");
  assert.equal(r.chart.dayStem, "戊");
  assert.equal(yearP.zhi, "子");
  assert.equal(yearP.diShi, "태");
  assert.equal(dayP.zhi, "寅");
  assert.equal(dayP.diShi, "장생");
}

console.log("diShiTable.test.mjs ok — 120칸·戊子태·lunar 일치");
