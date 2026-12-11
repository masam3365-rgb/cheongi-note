/**
 * 논리 .page 수 vs 크롬(전체 HTML 인쇄) 쪽수 vs 병합 PDF 쪽수 비교
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { htmlPagesToMergedPdf } from "./lib/htmlPagesToPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/paid-report-layout-v4");
mkdirSync(outDir, { recursive: true });

const reading = createReading({
  surname: "이",
  given: "민수",
  surnameHanja: "李",
  givenHanja: "珉洙",
  year: 1990,
  month: 5,
  day: 15,
  hour: 14,
  minute: 30,
  gender: "male",
  calendar: "solar",
  status: "single",
  role: "employee",
  yaja: true,
});

function shownTotal(html) {
  const m =
    String(html).match(/전체\s*(\d+)\s*페이지/) || String(html).match(/총\s*(\d+)\s*페이지/);
  return m ? Number(m[1]) : null;
}

function logicalCount(html) {
  return (String(html).match(/class="page[\s"]/g) || []).length;
}

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});

const modes = [
  { key: "full", opts: { mode: "full" } },
  { key: "triple", opts: { mode: "triple", selected: ["wealth", "career", "marriage"] } },
  { key: "single", opts: { mode: "single", topicId: "wealth", selected: ["wealth"] } },
];

const report = [];
try {
  for (const mode of modes) {
    const html = generateProductReportHtml(reading, mode.opts);
    const logical = logicalCount(html);
    const shown = shownTotal(html);

    // 크롬처럼 전체 HTML 한 번에 인쇄
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.emulateMediaType("print");
    const chromeBuf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
    await page.close();
    const chromePages = (await PDFDocument.load(chromeBuf)).getPageCount();

    // 논리 페이지별 높이 비율(오버플로 원인)
    const probe = await browser.newPage();
    await probe.setContent(html, { waitUntil: "domcontentloaded", timeout: 180000 });
    await probe.emulateMediaType("print");
    const overflow = await probe.evaluate(() => {
      const a4 = (253 * 96) / 25.4;
      const pages = [...document.querySelectorAll(".page")];
      const heavy = [];
      pages.forEach((el, i) => {
        const dense = el.querySelector(".dense") || el;
        const h = dense.getBoundingClientRect().height;
        const ratio = h / a4;
        if (ratio > 1.02) {
          const title =
            el.querySelector("h2")?.textContent?.trim()?.slice(0, 40) ||
            el.innerText.replace(/\s+/g, " ").slice(0, 40);
          heavy.push({ i: i + 1, ratio: Number(ratio.toFixed(3)), title });
        }
      });
      return { heavy, heavyCount: heavy.length };
    });
    await probe.close();

    const merged = await htmlPagesToMergedPdf(browser, html);
    const mergedPages = (await PDFDocument.load(merged)).getPageCount();

    report.push({
      mode: mode.key,
      shown,
      logical,
      chromePrintPages: chromePages,
      mergedPdfPages: mergedPages,
      shownVsChrome: shown - chromePages,
      logicalVsChrome: logical - chromePages,
      overflow,
    });
    console.log(JSON.stringify(report[report.length - 1], null, 2));
  }
} finally {
  await browser.close();
}

writeFileSync(resolve(outDir, "diag-chrome-print-pages.json"), JSON.stringify(report, null, 2), "utf8");
console.log("DONE", JSON.stringify(report.map((r) => ({
  mode: r.mode,
  shown: r.shown,
  logical: r.logical,
  chrome: r.chromePrintPages,
  merged: r.mergedPdfPages,
  overflowHeavy: r.overflow.heavyCount,
})), null, 2));
