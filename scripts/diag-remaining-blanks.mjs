import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(__dirname, "../output/paid-report-layout-v4/full-layout.html"), "utf8");
const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ""])[1];
const chunks = html.split(/(?=<div class="page)/).filter((c) => /class="page/.test(c));
const running = `<div class="print-running-footer">천기노트 — 참고용 안내 자료</div>`;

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

const bad = [];
for (let i = 0; i < chunks.length; i += 1) {
  const chunk = chunks[i];
  if (/cover-page/.test(chunk)) continue;
  const body = chunk.replace(/class="page([^"]*)"/, 'class="page$1 last-page"');
  const doc = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>${style}</style></head><body><main class="sheet-root">${body}</main>${running}</body></html>`;
  await page.setContent(doc, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.emulateMediaType("print");
  const buf = await page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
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

  if (info.count > 1 || info.pages.some((p) => p.chars < 40)) {
    const dense = (chunk.match(/<div class="dense">([\s\S]*)<\/div>\s*<div class="footer">/) || [])[1] || "";
    const title = (dense.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [, ""])[1].replace(/<[^>]+>/g, "").trim().slice(0, 50);
    bad.push({
      logical: i + 1,
      title,
      chapter: /\bchapter\b/.test(chunk),
      zoom: (chunk.match(/zoom:([0-9.]+)/) || [])[1] || null,
      ...info,
    });
    console.log(JSON.stringify(bad[bad.length - 1]));
  }
}

writeFileSync(resolve(__dirname, "../output/paid-report-layout-v4/diag-remaining-blanks.json"), JSON.stringify(bad, null, 2));
console.log("badCount", bad.length);
await browser.close();
