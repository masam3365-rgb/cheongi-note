/**
 * 육합·삼합·반합·방합 구분. 인묘≠육합, 인오=반합≠합화.
 */
import assert from "node:assert/strict";
import {
  analyzeBanghap,
  analyzeSanhe,
  classifyBranchMeet,
  describeDayMonthMeet,
  relationCustomerLines,
} from "./mingliRefine.js";
import { branchRelation } from "./ganzhi.js";

assert.equal(branchRelation("寅", "卯"), "");
assert.equal(branchRelation("寅", "亥"), "합");
assert.equal(classifyBranchMeet("寅", "卯").isLiuhe, false);
assert.equal(classifyBranchMeet("寅", "卯").isBanghap, true);
assert.equal(classifyBranchMeet("寅", "亥").isLiuhe, true);

const ino = classifyBranchMeet("寅", "午");
assert.equal(ino.isSanheHalf, true);
assert.equal(ino.isLiuhe, false);
assert.equal(ino.primary.hua, "화");

const natal = ["子", "辰", "寅", "亥"];
const san = analyzeSanhe(natal, { monthZhi: "辰" });
const inoSan = san.find((g) => g.key === "인오술");
assert.equal(inoSan, undefined);
const sinja = san.find((g) => g.key === "신자진");
assert.equal(sinja.gathered, 2);
assert.equal(sinja.huaEstablished, false);

const withWu = analyzeSanhe(["寅", "午", "子", "亥"], { monthZhi: "辰" });
const half = withWu.find((g) => g.key === "인오술");
assert.equal(half.gathered, 2);
assert.equal(half.fullSanhe, false);
assert.equal(half.huaEligible, false);
assert.equal(half.huaEstablished, false);

const bang = analyzeBanghap(natal);
const wood = bang.find((g) => g.members.includes("寅"));
assert.ok(wood);
assert.equal(wood.full, false);
assert.deepEqual(wood.present.sort(), ["寅", "辰"].sort());

assert.equal(describeDayMonthMeet("寅", "卯").kind, "방합");
assert.equal(describeDayMonthMeet("寅", "午").kind, "반합");
assert.equal(describeDayMonthMeet("寅", "戌").kind, "왕지결반합");
assert.equal(describeDayMonthMeet("寅", "申").kind, "충");
assert.equal(describeDayMonthMeet("寅", "酉").kind, "원진");
assert.equal(describeDayMonthMeet("寅", "亥").kind, "육합");
assert.equal(describeDayMonthMeet("寅", "亥").huaEstablished, false);
assert.ok(!describeDayMonthMeet("寅", "卯").copy.includes("육합입니다"));

const lines = relationCustomerLines({
  branchPairs: [{ a: "인", b: "해", label: "합" }],
  banghap: bang,
  sanhe: san,
});
assert.ok(lines.some((l) => l.includes("인(寅)과 묘(卯)는 육합이 아닙니다")));
assert.ok(lines.some((l) => l.includes("합화")));

console.log("mingliRelations.test.mjs ok");
