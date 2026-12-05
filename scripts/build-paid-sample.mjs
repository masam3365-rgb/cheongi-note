/**
 * 가상 인물 유료 보고서 샘플 HTML → public/samples/
 * 실제 고객 데이터 없음. 관리자 API 없이 정적 파일로만 제공.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { defaultAnalysisYear } from "../src/lib/analysisYear.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../public/samples");
mkdirSync(outDir, { recursive: true });

const analysisYear = defaultAnalysisYear();

/** 가상 인물 — 실제 고객 아님 */
const form = {
  surname: "김",
  given: "서연",
  surnameHanja: "",
  givenHanja: "",
  gender: "female",
  calendar: "solar",
  year: 1990,
  month: 5,
  day: 18,
  hour: 10,
  minute: 30,
  unknownTime: false,
  yaja: true,
  status: "dating",
  role: "employee",
};

const reading = createReading(form, { analysisYear });
reading.displayName = "김서연(샘플)";

const html = generateProductReportHtml(reading, {
  mode: "single",
  topicId: "wealth",
  selected: ["wealth"],
  analysisYear,
  isSample: true,
});

const stamped = html.replace(
  /<title>([^<]*)<\/title>/,
  "<title>천기노트 유료 보고서 샘플(가상 인물)</title>",
);

const outPath = resolve(outDir, "paid-report-sample.html");
writeFileSync(outPath, stamped, "utf8");
const pages = (stamped.match(/class="page[\s"]/g) || []).length;
console.log(JSON.stringify({ ok: true, outPath, pages, analysisYear, name: reading.displayName }, null, 2));
