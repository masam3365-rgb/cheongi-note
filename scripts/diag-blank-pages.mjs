/**
 * PDF 빈 쪽 + 대응 HTML 논리 페이지 원인 진단
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/paid-report-layout-v4");
const pdfPath = resolve(outDir, "full-layout.pdf");
const htmlPath = resolve(outDir, "full-layout.html");
const targets = [6, 19, 37, 78, 93];

const pdf = readFileSync(pdfPath);
const html = readFileSync(htmlPath, "utf8");
const chunks = String(html)
  .split(/(?=<div class="page)/)
  .filter((c) => /class="page/.test(c));

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.goto("about:blank");
await page.addScriptTag({
  url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
});
await page.evaluate(() => {
  // eslint-disable-next-line no-undef
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
});

const b64 = pdf.toString("base64");
const pdfInfo = await page.evaluate(async (data, want) => {
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  // eslint-disable-next-line no-undef
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
  const out = [];
  for (const n of want) {
    const pg = await doc.getPage(n);
    const tc = await pg.getTextContent();
    const items = tc.items.map((it) => ({
      str: it.str,
      x: it.transform?.[4],
      y: it.transform?.[5],
    }));
    let text = items.map((it) => it.str).join("").replace(/\s+/g, "");
    text = text
      .replace(/천기노트\|.*?맞춤리포트/g, "")
      .replace(/천기노트—참고용안내자료/g, "")
      .replace(/천기노트.*?참고용안내자료/g, "");
    const ops = await pg.getOperatorList();
    out.push({
      page: n,
      chars: text.length,
      textSample: text.slice(0, 80),
      itemCount: items.length,
      opCount: ops.fnArray.length,
      hasDraw: ops.fnArray.some((fn) => fn === 1 || fn === 91 || fn === 92), // constructPath-ish / showText vary
    });
  }
  return { total: doc.numPages, pages: out };
}, b64, targets);

// HTML 논리 페이지별 요약
const logical = chunks.map((c, i) => {
  const dense = (c.match(/<div class="dense">([\s\S]*)<\/div>\s*<div class="footer">/) || [])[1] || "";
  const text = dense.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const zoom = (c.match(/zoom:([0-9.]+)/) || [])[1] || null;
  return {
    i: i + 1,
    cover: /cover-page/.test(c),
    chapter: /\bchapter\b/.test(c),
    zoom,
    chars: text.length,
    title: (dense.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [, ""])[1].replace(/<[^>]+>/g, "").trim().slice(0, 40),
    hasVisual: /data-visual=|data-ornament=|<svg/.test(dense),
    hasCard: /class="card/.test(dense),
    sample: text.slice(0, 100),
  };
});

// 크롬 전체인쇄에서 각 논리 페이지가 몇 장을 만드는지 단독 측정
const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ""])[1];
const running = `<div class="print-running-footer">천기노트 — 참고용 안내 자료</div>`;
const solo = [];
for (const idx of [4, 5, 6, 17, 18, 19, 35, 36, 37, 75, 76, 77, 90, 91, 92]) {
  if (idx < 1 || idx > chunks.length) continue;
  const chunk = chunks[idx - 1];
  const doc = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>${style}</style></head><body><main class="sheet-root">${chunk.replace(/class="page([^"]*)"/, 'class="page$1 last-page"')}</main>${running}</body></html>`;
  await page.setContent(doc, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.emulateMediaType("print");
  const buf = await page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
  // pdf page count via pdf.js
  const info = await page.evaluate(async (data) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const pages = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const pg = await doc.getPage(n);
      const tc = await pg.getTextContent();
      let text = tc.items.map((it) => it.str).join("").replace(/\s+/g, "");
      text = text
        .replace(/천기노트\|.*?맞춤리포트/g, "")
        .replace(/천기노트—참고용안내자료/g, "")
        .replace(/천기노트.*?참고용안내자료/g, "");
      pages.push({ n, chars: text.length });
    }
    return { count: doc.numPages, pages };
  }, Buffer.from(buf).toString("base64"));
  solo.push({ logical: idx, ...logical[idx - 1], pdfSheets: info.count, sheetChars: info.pages });
}

const report = {
  pdfTotal: pdfInfo.total,
  blankPdfPages: pdfInfo.pages,
  logicalCount: logical.length,
  thinLogical: logical.filter((r) => !r.cover && r.chars < 80),
  solo,
};
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "diag-blank-pages.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
