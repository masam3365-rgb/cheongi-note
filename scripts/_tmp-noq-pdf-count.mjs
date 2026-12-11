/** 질문 없는 풀 PDF 쪽수만 측정 (tmp, 커밋 금지) */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp/final-verify");
mkdirSync(outDir, { recursive: true });

const form = {
  surname: "김",
  given: "검수",
  gender: "male",
  calendar: "solar",
  year: 1988,
  month: 3,
  day: 14,
  hour: 9,
  minute: 30,
  yaja: true,
  status: "married",
  role: "owner",
  concern: "",
};

const reading = createReading(form, { analysisYear: 2027 });
reading.displayName = "김검수";
const htmlPages = (generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 }).match(/class="page/g) || []).length;

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
try {
  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear: 2027 },
    { preferChromePrint: true },
  );
  const pdfPath = join(outDir, "full-no-concern-2027.pdf");
  writeFileSync(pdfPath, synced.pdfBytes);
  const pdfLibPages = (await PDFDocument.load(synced.pdfBytes)).getPageCount();
  const out = {
    htmlPages,
    pdfPages: synced.pdfPages,
    pdfLibPages,
    logicalPages: synced.logicalPages,
    synced: synced.synced,
    path: pdfPath,
  };
  writeFileSync(join(outDir, "no-concern-pdf-summary.json"), JSON.stringify(out, null, 2), "utf8");
  console.log(JSON.stringify(out, null, 2));
} finally {
  await browser.close();
}
