import { readFileSync } from "node:fs";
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

for (const idx of [5, 17]) {
  const chunk = chunks[idx - 1];
  const doc = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>${style}</style></head><body><main class="sheet-root">${chunk.replace(/class="page([^"]*)"/, 'class="page$1 last-page"')}</main>${running}</body></html>`;
  await page.setContent(doc, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.emulateMediaType("print");
  const info = await page.evaluate((limitPx) => {
    const pageEl = document.querySelector(".page");
    const dense = document.querySelector(".dense");
    const kids = [...(dense?.children || [])].map((el, i) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        i,
        tag: el.tagName,
        cls: el.className?.toString?.().slice(0, 80),
        h: Math.round(r.height),
        breakBefore: cs.breakBefore,
        breakAfter: cs.breakAfter,
        breakInside: cs.breakInside,
        pageBreakBefore: cs.pageBreakBefore,
        pageBreakInside: cs.pageBreakInside,
      };
    });
    const pageH = pageEl?.getBoundingClientRect().height || 0;
    return {
      pageH: Math.round(pageH),
      denseH: Math.round(dense?.getBoundingClientRect().height || 0),
      limitPx: Math.round(limitPx),
      kids,
      htmlHead: dense?.innerHTML?.slice(0, 500),
    };
  }, (263 * 96) / 25.4);
  console.log(JSON.stringify({ logical: idx, ...info }, null, 2));
}
await browser.close();
