/**
 * 풀패키지 · ‘가장 궁금한 한 가지’ 심층 분석 E2E
 * 테스트 질문 + 기준연도 2027 → HTML·PDF 동일 경로 검증
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { matchConcernTopics, sanitizeConcern } from "../src/lib/concernAdvice.js";
import { buildConcernDeepContent, hasConcernDeepSection } from "../src/lib/concernDeepReport.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp");
mkdirSync(outDir, { recursive: true });

const CONCERN = "사업이 언제 풀리고 직업의 안정이 이루어지나요?";
const analysisYear = 2027;
const TITLE = "가장 궁금한 질문에 대한 맞춤 풀이";

const form = {
  surname: "김",
  given: "테스트",
  surnameHanja: "",
  givenHanja: "",
  gender: "male",
  calendar: "solar",
  year: 1988,
  month: 3,
  day: 14,
  hour: 9,
  minute: 30,
  unknownTime: false,
  yaja: true,
  status: "married",
  role: "owner",
  concern: CONCERN,
};

const readingWith = createReading(form, { analysisYear });
readingWith.displayName = "김테스트";

const readingWithout = createReading({ ...form, concern: "" }, { analysisYear });
readingWithout.displayName = "김테스트";

const topics = matchConcernTopics(CONCERN);
const deep = buildConcernDeepContent(readingWith, analysisYear);

const htmlWith = generateProductReportHtml(readingWith, { mode: "full", analysisYear });
const htmlWithout = generateProductReportHtml(readingWithout, { mode: "full", analysisYear });

const checks = {
  concernSanitized: sanitizeConcern(CONCERN) === CONCERN,
  hasAdvice: Boolean(readingWith.concernAdvice?.concern),
  hasDeepFlag: hasConcernDeepSection(readingWith),
  noDeepWithout: !hasConcernDeepSection(readingWithout),
  topicsIncludeBusiness: topics.some((t) => t.topicId === "business"),
  topicsIncludeCareer: topics.some((t) => t.topicId === "career"),
  deepYear: deep?.analysisYear === 2027,
  deepHasCore: (deep?.coreAnswer || []).length >= 3,
  deepHasMonthly: (deep?.monthly?.lines || []).length >= 2,
  deepHasOutlook: (deep?.outlook?.opportunities || []).length >= 1,
  deepHasActions: (deep?.actions || []).length >= 2,
  deepHasYeonhwa: (deep?.yeonhwa || []).length >= 2,
  htmlHasTitle: htmlWith.includes(TITLE),
  htmlHasQuestion: htmlWith.includes(CONCERN),
  htmlHas2027: /2027/.test(htmlWith),
  htmlHasToc: htmlWith.includes(TITLE),
  htmlHasYeonhwa: htmlWith.includes("따뜻한 조언") || htmlWith.includes("연화선생"),
  htmlHasCoreHeading: htmlWith.includes("질문의 핵심 내용"),
  htmlHasEight: (deep?.eight || []).length === 8,
  htmlHasSection3: htmlWith.includes("관련 사주 원국"),
  htmlHasCaution: htmlWith.includes("주의해야 할 부분"),
  htmlHasPractice: htmlWith.includes("현실적으로 실천할 수 있는 방법"),
  htmlWithoutOmits: !htmlWithout.includes(TITLE),
  closingAfterConcern: (() => {
    const iConcern = htmlWith.indexOf(TITLE);
    const iClosing = htmlWith.indexOf(">맺음<");
    return iConcern > 0 && iClosing > iConcern;
  })(),
  morePagesWithConcern: (htmlWith.match(/class="page[\s"]/g) || []).length >
    (htmlWithout.match(/class="page[\s"]/g) || []).length,
  pageCountWith: (htmlWith.match(/class="page[\s"]/g) || []).length,
  pageCountWithout: (htmlWithout.match(/class="page[\s"]/g) || []).length,
};

writeFileSync(resolve(outDir, "qa-concern-deep-2027.html"), htmlWith, "utf8");

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  const synced = await generateSyncedReportPdf(
    browser,
    readingWith,
    { mode: "full", analysisYear },
    { preferChromePrint: true },
  );
  const pdfPath = resolve(outDir, "qa-concern-deep-2027.pdf");
  writeFileSync(pdfPath, synced.pdfBytes);
  writeFileSync(resolve(outDir, "qa-concern-deep-2027-synced.html"), synced.html, "utf8");

  checks.pdfSynced = synced.synced === true;
  checks.pdfPages = synced.pdfPages;
  checks.pdfLogical = synced.logicalPages;
  checks.pdfHtmlHasTitle = synced.html.includes(TITLE);
  checks.pdfHtmlHasQuestion = synced.html.includes(CONCERN);
  checks.pdfPath = pdfPath;

  const probe = await browser.newPage();
  try {
    await probe.goto("about:blank");
    await probe.addScriptTag({
      url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
    });
    await probe.evaluate(() => {
      // eslint-disable-next-line no-undef
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    });
    const b64 = Buffer.from(synced.pdfBytes).toString("base64");
    const textScan = await probe.evaluate(async (data) => {
      const raw = atob(data);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
      // eslint-disable-next-line no-undef
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      let all = "";
      for (let n = 1; n <= doc.numPages; n += 1) {
        const pg = await doc.getPage(n);
        const tc = await pg.getTextContent();
        all += tc.items.map((it) => it.str).join("") + "\n";
      }
      const compact = all.replace(/\s+/g, "");
      return {
        pages: doc.numPages,
        hasTitle:
          compact.includes("가장궁금한질문에대한맞춤풀이") ||
          compact.includes("가장궁금한한가지") ||
          compact.includes("개인맞춤심층분석") ||
          compact.includes("맞춤풀이"),
        hasQuestion: compact.includes("사업이언제풀리고") || compact.includes("직업의안정"),
        hasYeonhwa: compact.includes("연화선생") || compact.includes("따뜻한조언"),
        has2027: compact.includes("2027"),
      };
    }, b64);
    checks.pdfTextHasTitle = textScan.hasTitle;
    checks.pdfTextHasQuestion = textScan.hasQuestion;
    checks.pdfTextHasYeonhwa = textScan.hasYeonhwa;
    checks.pdfTextHas2027 = textScan.has2027;
    checks.pdfTextPages = textScan.pages;
  } finally {
    await probe.close();
  }
} finally {
  await browser.close();
}

const ignoreKeys = new Set([
  "pageCountWith",
  "pageCountWithout",
  "pdfPages",
  "pdfLogical",
  "pdfPath",
  "pdfTextPages",
]);

const failed = Object.entries(checks)
  .filter(([k, v]) => {
    if (ignoreKeys.has(k)) return false;
    return v !== true;
  })
  .map(([k]) => k);

const report = {
  ok: failed.length === 0,
  failed,
  topics,
  deltaPages: checks.pageCountWith - checks.pageCountWithout,
  checks,
};

console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
