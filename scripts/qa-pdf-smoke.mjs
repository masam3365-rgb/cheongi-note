/**
 * 배포 전 PDF 스모크. HTML 게이트만으로 통과시키지 않는다.
 * 김래환 하드코딩 상담이 아니라 공통 생성 경로를 한 부 인쇄한다.
 */
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { inspectReportHtml } from "../src/lib/reportQualityGate.js";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";
import { inspectHtmlLayout, inspectPdfBytes } from "./lib/inspectPageLayout.mjs";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { FLAGS, kimForm } from "./lib/qaPersonas78.mjs";

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  protocolTimeout: 180000,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const reading = createReading(kimForm, { analysisYear: 2027 });
  const pdf = await generateSyncedReportPdf(browser, reading, {
    mode: "single",
    topicId: "business",
    complimentary: true,
    orderType: "free_trial",
    ...FLAGS,
  });
  const gate = inspectReportHtml(pdf.html, {
    reading,
    form: kimForm,
    mode: "single",
    topicId: "business",
    complimentary: true,
    analysisYear: 2027,
    concern: kimForm.concern,
  });
  const layout = await inspectHtmlLayout(browser, pdf.html);
  const scan = await inspectPdfBytes(browser, pdf.pdfBytes);
  const layoutBad = (layout.hits || []).filter((h) => h.kind !== "toolbar");
  const ok =
    gate.ok &&
    layoutBad.length === 0 &&
    pdf.pdfPages === scan.pdfPages &&
    pdf.pdfPages === (pdf.html.match(/class="page[\s"]/g) || []).length;
  console.log(
    JSON.stringify({
      ok,
      pages: pdf.pdfPages,
      gate: gate.findings,
      layout: layoutBad.slice(0, 8),
    }),
  );
  if (!ok) process.exit(1);
} finally {
  await browser.close();
}
