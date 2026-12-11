import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { chromePrintHtmlToPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/paid-report-layout-v4");

const products = [
  { key: "single", beforePages: 13, beforeEmpty: "?", pdf: "single-wealth-layout.pdf", html: "single-wealth-layout.html" },
  { key: "triple", beforePages: 31, beforeEmpty: "?", pdf: "triple-layout.pdf", html: "triple-layout.html" },
  { key: "full", beforePages: 108, beforeEmpty: [6, 19, 37, 78, 93], pdf: "full-layout.pdf", html: "full-layout.html" },
];

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.goto("about:blank");
await page.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" });
await page.evaluate(() => {
  // eslint-disable-next-line no-undef
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
});

async function scanPdf(pdfBytes) {
  const b64 = Buffer.from(pdfBytes).toString("base64");
  return page.evaluate(async (data) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const empty = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const pg = await doc.getPage(n);
      const tc = await pg.getTextContent();
      let text = tc.items.map((it) => it.str).join("").replace(/\s+/g, "");
      text = text
        .replace(/천기노트\|.*?맞춤리포트/g, "")
        .replace(/천기노트—참고용안내자료/g, "")
        .replace(/천기노트.*?참고용안내자료/g, "");
      if (text.length < 40) empty.push({ page: n, chars: text.length, sample: text.slice(0, 30) });
    }
    return { total: doc.numPages, empty };
  }, b64);
}

const results = [];
for (const prod of products) {
  const pdfBytes = readFileSync(resolve(outDir, prod.pdf));
  const html = readFileSync(resolve(outDir, prod.html), "utf8");
  const scan = await scanPdf(pdfBytes);
  const shown =
    Number((html.match(/총\s*(\d+)\s*페이지/) || html.match(/전체\s*(\d+)\s*페이지/) || [])[1]) || null;
  const reprint = await chromePrintHtmlToPdf(browser, html);
  const reprintPages = (await PDFDocument.load(reprint)).getPageCount();
  const reprintScan = await scanPdf(reprint);
  results.push({
    key: prod.key,
    beforePages: prod.beforePages,
    beforeEmpty: prod.beforeEmpty,
    afterPages: scan.total,
    shownInHtml: shown,
    chromeReprintPages: reprintPages,
    emptyCount: scan.empty.length,
    emptyPages: scan.empty,
    reprintEmptyCount: reprintScan.empty.length,
    reprintEmptyPages: reprintScan.empty,
    synced: shown === scan.total && shown === reprintPages,
    counselOk:
      prod.key !== "full" ||
      ["원인 분석", "타고난 성향", "현재 상황", "향후 흐름", "주의할 점", "생활 속 실천"].every((s) =>
        html.includes(s),
      ),
  });
  console.log(JSON.stringify(results[results.length - 1]));
}

writeFileSync(resolve(outDir, "blank-pages-qa.json"), JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
const bad = results.filter((r) => r.emptyCount !== 0 || r.reprintEmptyCount !== 0 || !r.synced || !r.counselOk);
console.log(bad.length ? `FAIL ${bad.length}` : "PASS");
await browser.close();
process.exit(bad.length ? 1 : 0);
