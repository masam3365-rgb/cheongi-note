/**
 * 무료 화면 fingerprint ≡ 유료 PDF 명식표 원국 (동일 createReading)
 */
import assert from "node:assert/strict";
import { createReading } from "../src/lib/reading.js";
import { natalChartFingerprint, buildNatalChartBoardHtml } from "../src/lib/natalChartBoard.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

const samples = [
  {
    surname: "김",
    given: "테스트",
    year: 1990,
    month: 5,
    day: 15,
    hour: 14,
    minute: 30,
    gender: "female",
    calendar: "solar",
    status: "single",
    role: "employee",
  },
  {
    surname: "이",
    given: "검증",
    year: 1985,
    month: 11,
    day: 3,
    hour: 9,
    minute: 0,
    gender: "male",
    calendar: "solar",
    status: "married",
    role: "self",
  },
  {
    surname: "박",
    given: "비교",
    year: 2001,
    month: 2,
    day: 28,
    hour: "",
    minute: "",
    gender: "female",
    calendar: "lunar",
    leap: false,
    status: "dating",
    role: "student",
  },
];

for (const form of samples) {
  const reading = createReading(form, { analysisYear: 2027 });
  const fp = natalChartFingerprint(reading.chart);
  assert.equal(fp.pillars.length, 4, "시일월년 4주");
  assert.ok(fp.dayMasterKo, "일간");
  assert.ok(fp.strength, "신강신약");
  assert.ok(fp.yong, "용신");

  const board = buildNatalChartBoardHtml(reading.chart, { includeWuxingSvg: true });
  assert.match(board, /data-natal-chart="1"/);
  assert.match(board, /사주명식표/);
  for (const p of fp.pillars) {
    assert.match(board, new RegExp(p.gan));
    assert.match(board, new RegExp(p.zhi));
  }

  const html = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });
  assert.match(html, /data-natal-chart="1"/, "유료 HTML에 명식표");
  assert.match(html, /제1부 · 타고난 본원/);
  // 동일 원국 간지가 유료 HTML에 존재
  const gz = fp.pillars.map((p) => p.gz).join("");
  assert.ok(gz.length >= 8);
  for (const p of fp.pillars) {
    assert.ok(html.includes(p.gan) && html.includes(p.zhi), `paid has ${p.label}`);
  }

  const pages = (html.match(/class="page[\s"]/g) || []).length;
  assert.ok(pages >= 80, `full pages ${pages}`);
  console.log(
    JSON.stringify({
      name: reading.displayName,
      pages,
      day: `${fp.dayMasterKo}${fp.dayElement}`,
      strength: fp.strength,
      yong: fp.yong,
      pillars: fp.pillars.map((p) => `${p.label}:${p.gz}`).join("|"),
    }),
  );
}

// 가장 궁금한 한 가지 → 유료 풀패키지 별도 항목
{
  const form = {
    ...samples[0],
    concern: "올해 이직이 맞을지, 재물 흐름이 궁금합니다.",
  };
  const reading = createReading(form, { analysisYear: 2027 });
  assert.ok(reading.concern, "concern sanitized");
  const { hasConcernDeepSection } = await import("../src/lib/concernDeepReport.js");
  assert.equal(hasConcernDeepSection(reading), true);
  const html = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });
  assert.match(html, /고객님이 가장 궁금해하신 질문에 대한 답변/);
  assert.match(html, /질문의 핵심 답변/);
  assert.ok(html.includes("이직") || html.includes(reading.concern.slice(0, 8)), "concern text in paid html");
  console.log("concern-deep-in-full-pdf: ok");
}

console.log("natal-chart-parity: ok");
