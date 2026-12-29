/**
 * 방합 12쌍·완전 방합 4국, 원국+세운+월운 복합. 점수 가점 없음.
 */
import assert from "node:assert/strict";
import {
  analyzeBanghap,
  analyzeNatalLuckMeet,
  banghapPairCatalog,
  BANGHAP_GROUPS,
  natalLuckCustomerLines,
} from "./mingliRefine.js";
import { createReading } from "./reading.js";
import { jieqiLuckAtMidMonth } from "./jieqiPrecise.js";

const pairs = banghapPairCatalog();
assert.equal(pairs.length, 12);
for (const p of pairs) {
  const hit = analyzeBanghap([p.a, p.b]);
  assert.equal(hit.length, 1, `${p.a}${p.b}`);
  assert.equal(hit[0].partial, true);
  assert.equal(hit[0].full, false);
  assert.equal(hit[0].grade, "부분방합");
  assert.equal(hit[0].huaEstablished, false);
  assert.equal(hit[0].key, p.key);
}

for (const g of BANGHAP_GROUPS) {
  const hit = analyzeBanghap(g.members);
  assert.equal(hit.length, 1);
  assert.equal(hit[0].full, true);
  assert.equal(hit[0].grade, "완전방합");
  assert.equal(hit[0].huaEstablished, false);
}

const natal = ["子", "辰", "寅", "亥"];
const mar = analyzeNatalLuckMeet(natal, { yearZhi: "未", monthZhi: "卯" });
const woodBang = mar.luckFormed.banghapMonth.find((g) => g.key === "인묘진");
assert.ok(woodBang, "3월 인묘진 운 형성");
assert.equal(woodBang.full, true);
assert.deepEqual(woodBang.present.sort(), ["寅", "卯", "辰"].sort());
const woodSan = mar.luckFormed.sanheYearMonth.find((g) => g.key === "해묘미");
assert.ok(woodSan, "세운 미+월운 묘+원국 해 해묘미");
assert.equal(woodSan.gathered, 3);
assert.equal(woodSan.huaEstablished, false);

const jun = analyzeNatalLuckMeet(natal, { yearZhi: "未", monthZhi: "午" });
const fireHalf = jun.luckFormed.sanheMonth.find((g) => g.key === "인오술") || jun.withMonth.sanhe.find((g) => g.key === "인오술");
assert.ok(fireHalf);
assert.equal(fireHalf.gathered, 2);
assert.equal(fireHalf.wangPresent, true);
assert.equal(fireHalf.grade, "유왕반합");

const r = createReading(
  {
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
  },
  { analysisYear: 2027 },
);
const zhis = r.chart.pillars.map((p) => p.zhi);
assert.deepEqual(zhis, natal);
const months = r.yearFortune?.byYear?.[2027]?.months || [];
const m3 = months.find((m) => Number(m.month) === 3);
const m6 = months.find((m) => Number(m.month) === 6);
assert.equal(m3?.zhi, "卯");
assert.equal(m6?.zhi, "午");
assert.equal(r.yearFortune.byYear[2027].zhi, "未");

const skipNatal = natalLuckCustomerLines(mar, { skipNatal: true, monthLabel: "3월" });
assert.ok(!skipNatal.some((l) => l.includes("명리 근거(원국)")));
assert.ok(skipNatal.some((l) => /인묘진|동방/.test(l)));

function hitKinds(pack) {
  const a = pack.luckFormed.monthAdded || {};
  const bang = [...(a.banghap || []), ...(pack.luckFormed.banghapMonth || [])];
  const san = [...(a.sanhe || []), ...(pack.luckFormed.sanheMonth || [])];
  const pairs = [...(a.pairs || []), ...(pack.luckFormed.pairsMonth || [])];
  const xing = a.xing || [];
  return { bang, san, pairs, xing };
}

const yearZhi = r.yearFortune.byYear[2027].zhi;
const byM = Object.fromEntries(months.map((m) => [Number(m.month), m.zhi]));

const jan = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[1] });
assert.ok(hitKinds(jan).bang.some((g) => g.key === "해자축" && g.full), "1월 해자축 완전방합");

const mar2 = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[3] });
assert.ok(hitKinds(mar2).bang.some((g) => g.key === "인묘진" && g.full), "3월 인묘진");
assert.ok(
  (mar2.luckFormed.sanheYearMonth || []).some((g) => g.key === "해묘미" && g.gathered === 3) ||
    hitKinds(mar2).san.some((g) => g.key === "해묘미"),
  "3월 해묘미",
);

const may = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[5] });
assert.ok(hitKinds(may).bang.some((g) => g.key === "사오미"), "5월 사미 부분방합");
assert.ok(hitKinds(may).pairs.some((p) => p.kinds.includes("충") && [p.a, p.b].includes("巳") && [p.a, p.b].includes("亥")), "5월 사해충");
assert.ok(hitKinds(may).pairs.some((p) => p.kinds.includes("형") || p.kinds.includes("해")), "5월 인사 형·해");

const jun2 = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[6] });
assert.ok(hitKinds(jun2).san.some((g) => g.key === "인오술" && g.grade === "유왕반합") || jun2.luckFormed.sanheMonth.some((g) => g.key === "인오술"), "6월 인오 반합");
assert.ok(hitKinds(jun2).bang.some((g) => g.key === "사오미"), "6월 오미 부분방합");
assert.ok(hitKinds(jun2).pairs.some((p) => p.kinds.includes("육합") && [p.a, p.b].sort().join("") === "午未"), "6월 오미 육합");
assert.ok(hitKinds(jun2).pairs.some((p) => p.kinds.includes("충") && [p.a, p.b].includes("子") && [p.a, p.b].includes("午")), "6월 자오충");

const aug = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[8] });
assert.ok(
  (aug.luckFormed.sanheMonth || []).some((g) => g.key === "신자진" && g.gathered === 3) ||
    hitKinds(aug).san.some((g) => g.key === "신자진"),
  "8월 신자진",
);
assert.ok(hitKinds(aug).pairs.some((p) => p.kinds.includes("충") && [p.a, p.b].includes("寅") && [p.a, p.b].includes("申")), "8월 인신충");

const sep = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[9] });
assert.ok(hitKinds(sep).pairs.some((p) => p.kinds.includes("원진") && [p.a, p.b].includes("寅") && [p.a, p.b].includes("酉")), "9월 인유 원진");
assert.ok(hitKinds(sep).pairs.some((p) => p.kinds.includes("육합") && [p.a, p.b].includes("辰") && [p.a, p.b].includes("酉")), "9월 진유 육합");

const oct = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[10] });
assert.ok(
  (oct.luckFormed.sanheMonth || []).some((g) => g.key === "인오술") ||
    hitKinds(oct).san.some((g) => g.key === "인오술"),
  "10월 인술 삼합 구성",
);
assert.ok(hitKinds(oct).pairs.some((p) => p.kinds.includes("충") && [p.a, p.b].includes("辰") && [p.a, p.b].includes("戌")), "10월 진술충");

const natalMeet = analyzeNatalLuckMeet(natal, {});
assert.ok((natalMeet.natal.banghap || []).some((g) => g.key === "해자축" && g.partial), "원국 해자 부분방합");
assert.ok((natalMeet.natal.banghap || []).some((g) => g.key === "인묘진" && g.partial), "원국 인진 부분방합");
assert.ok((natalMeet.natal.sanhe || []).some((g) => g.key === "신자진" && g.gathered === 2), "원국 자진 반합");
assert.ok((natalMeet.natal.pairs || []).some((p) => p.kinds.includes("육합") && [p.a, p.b].includes("寅") && [p.a, p.b].includes("亥")), "원국 인해 육합");

for (let n = 1; n <= 12; n += 1) {
  const pack = analyzeNatalLuckMeet(natal, { yearZhi, monthZhi: byM[n] });
  assert.equal(pack.luckFormed.banghapMonth.every((g) => g.huaEstablished === false), true);
}

const janJ = jieqiLuckAtMidMonth(2027, 1);
assert.equal(janJ.yearZhi, "午", "2027-01-15 절입 세운 오");
assert.equal(janJ.monthZhi, "丑");
assert.equal(janJ.beforeLichun, true);
const janExact = analyzeNatalLuckMeet(natal, { yearZhi: janJ.yearZhi, monthZhi: janJ.monthZhi });
assert.equal(
  (janExact.luckFormed.monthAdded.pairs || []).some((p) => [p.a, p.b].includes("丑") && [p.a, p.b].includes("未")),
  false,
  "입춘 전 축미충 금지",
);
assert.ok(janExact.luckFormed.banghapMonth.some((g) => g.key === "해자축" && g.full), "1월 해자축은 월지 축");
const marJ = jieqiLuckAtMidMonth(2027, 3);
assert.equal(marJ.yearZhi, "未");
assert.equal(marJ.beforeLichun, false);

console.log("banghapSanhe.test.mjs ok — 12쌍·4국·김영수 12개월 합충·절입 세운");
