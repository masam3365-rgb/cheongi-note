/**
 * 논리 .page 높이·크롬 인쇄 쪽수·병합 PDF 쪽수 진단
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

const html = generateProductReportHtml(reading, { mode: "full" });
const logical = (html.match(/class="page[\s"]/g) || []).length;
const shown =
  Number((html.match(/총\s*(\d+)\s*페이지/) || html.match(/전체\s*(\d+)\s*페이지/) || [])[1]) || null;

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 300000 });
  await page.emulateMediaType("print");

  const A4_MM = 297;
  const marginTop = 16;
  const marginBottom = 28;
  const contentMm = A4_MM - marginTop - marginBottom; // 253

  const heights = await page.evaluate((contentMm) => {
    const pxPerMm = 96 / 25.4;
    const limit = contentMm * pxPerMm;
    return [...document.querySelectorAll(".sheet-root > .page")].map((el, i) => {
      const dense = el.querySelector(".dense") || el;
      const h = dense.getBoundingClientRect().height;
      const text = (dense.innerText || "").replace(/\s+/g, " ").trim();
      const isCover = /cover-page/.test(el.className);
      const isChapter = /\bchapter\b/.test(el.className);
      const title = (el.querySelector("h2,h1")?.innerText || "").slice(0, 40);
      return {
        i: i + 1,
        h: Math.round(h),
        limit: Math.round(limit),
        ratio: Number((h / limit).toFixed(3)),
        chars: text.length,
        isCover,
        isChapter,
        title,
        sparse: !isCover && h < limit * 0.45 && text.length < 900,
        overflow: h > limit * 1.02,
      };
    });
  }, contentMm);

  const chromeBuf = await page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
  await page.close();

  const chromePages = (await PDFDocument.load(chromeBuf)).getPageCount();
  const mergedBuf = await htmlPagesToMergedPdf(browser, html);
  const mergedPages = (await PDFDocument.load(mergedBuf)).getPageCount();

  const sparse = heights.filter((r) => r.sparse);
  const overflow = heights.filter((r) => r.overflow);

  const report = {
    logical,
    shown,
    chromePages,
    mergedPages,
    sparseCount: sparse.length,
    overflowCount: overflow.length,
    sparse: sparse.slice(0, 40),
    overflow: overflow.slice(0, 40),
    tallest: [...heights].sort((a, b) => b.ratio - a.ratio).slice(0, 15),
    shortestNonCover: [...heights]
      .filter((r) => !r.isCover)
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, 20),
  };
  writeFileSync(resolve(outDir, "diag-page-sparse.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    logical,
    shown,
    chromePages,
    mergedPages,
    sparseCount: sparse.length,
    overflowCount: overflow.length,
  }, null, 2));
  console.log("sparse sample", sparse.slice(0, 12));
  console.log("overflow sample", overflow.slice(0, 12));
} finally {
  await browser.close();
}
