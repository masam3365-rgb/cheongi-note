/**
 * 페이지 편집 전면 점검 — 8k/19k/29k · HTML 미리보기=크롬인쇄=표기쪽수
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf, chromePrintHtmlToPdf } from "./lib/generateReportPdf.mjs";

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

const products = [
  {
    key: "single",
    file: "single-wealth-layout.pdf",
    htmlFile: "single-wealth-layout.html",
    opts: { mode: "single", topicId: "wealth", selected: ["wealth"] },
  },
  {
    key: "triple",
    file: "triple-layout.pdf",
    htmlFile: "triple-layout.html",
    opts: { mode: "triple", selected: ["wealth", "career", "marriage"] },
  },
  {
    key: "full",
    file: "full-layout.pdf",
    htmlFile: "full-layout.html",
    opts: { mode: "full" },
  },
];

function countClass(html, cls) {
  const re = new RegExp(`class="[^"]*\\b${cls}\\b[^"]*"`, "g");
  return (String(html).match(re) || []).length;
}

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

const results = [];
try {
  for (const prod of products) {
    const synced = await generateSyncedReportPdf(browser, reading, prod.opts);
    writeFileSync(resolve(outDir, prod.file), synced.pdfBytes);
    writeFileSync(resolve(outDir, prod.htmlFile), synced.html, "utf8");

    // HTML을 다시 크롬 인쇄해 표기·파일·미리보기 일치 확인
    const reprint = await chromePrintHtmlToPdf(browser, synced.html);
    const reprintPages = (await PDFDocument.load(reprint)).getPageCount();

    const page = await browser.newPage();
    await page.setContent(synced.html, { waitUntil: "domcontentloaded", timeout: 300000 });
    await page.emulateMediaType("print");
    const occupancy = await page.evaluate((limit) => {
      const pxPerMm = 96 / 25.4;
      const lim = limit * pxPerMm;
      return [...document.querySelectorAll(".sheet-root > .page")].map((el, i) => {
        const dense = el.querySelector(".dense") || el;
        const h = dense.getBoundingClientRect().height;
        const text = (dense.innerText || "").replace(/\s+/g, " ").trim();
        const isCover = /cover-page/.test(el.className);
        return {
          i: i + 1,
          ratio: Number((h / lim).toFixed(3)),
          chars: text.length,
          isCover,
          sparse: !isCover && h < lim * 0.42 && text.length < 700,
          overflow: !isCover && h > lim * 1.08,
        };
      });
    }, 263);
    await page.close();

    const sparse = occupancy.filter((r) => r.sparse);
    const overflow = occupancy.filter((r) => r.overflow);
    const row = {
      key: prod.key,
      shownInHtml: synced.shownTotal,
      logicalPages: synced.logicalPages,
      pdfPages: synced.pdfPages,
      chromeReprintPages: reprintPages,
      htmlMatchesPdf: synced.shownTotal === synced.pdfPages,
      htmlMatchesChromeReprint: synced.shownTotal === reprintPages,
      tocSynced: synced.synced,
      coverCount: countClass(synced.html, "cover-page"),
      chapterCover: countClass(synced.html, "chapter-cover"),
      bodyFontOk: /font-size:\s*12\.5pt/.test(synced.html),
      tableFontOk: /\.data-table\s*\{[^}]*font-size:\s*12pt/.test(synced.html),
      sparseLogical: sparse.length,
      overflowLogical: overflow.length,
      sparseSample: sparse.slice(0, 8),
      overflowSample: overflow.slice(0, 8),
    };
    results.push(row);
    console.log(JSON.stringify(row));
  }
} finally {
  await browser.close();
}

writeFileSync(resolve(outDir, "page-edit-qa.json"), JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
const bad = results.filter(
  (r) =>
    !r.htmlMatchesPdf ||
    !r.htmlMatchesChromeReprint ||
    r.coverCount !== 1 ||
    r.chapterCover !== 0 ||
    r.sparseLogical > 3 ||
    r.overflowLogical > 5,
);
console.log(bad.length ? `WARN issues=${bad.length}` : "PASS");
process.exit(bad.length ? 1 : 0);
