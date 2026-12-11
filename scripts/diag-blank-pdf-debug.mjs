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

async function test(label, chunk, extraCss = "") {
  const body = chunk.replace(/class="page([^"]*)"/, 'class="page$1 last-page"');
  const doc = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>${style}\n${extraCss}</style></head><body><main class="sheet-root">${body}</main>${running}</body></html>`;
  await page.setContent(doc, { waitUntil: "networkidle0", timeout: 120000 });
  await page.emulateMediaType("print");
  const buf = await page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
  await page.goto("about:blank");
  await page.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" });
  await page.evaluate(() => {
    // eslint-disable-next-line no-undef
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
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
      pages.push({ n, chars: text.length, sample: text.slice(0, 60) });
    }
    return { count: doc.numPages, pages };
  }, Buffer.from(buf).toString("base64"));
  console.log(JSON.stringify({ label, ...info }));
}

const c5 = chunks[4];
await test("p5-baseline", c5);
await test("p5-no-avoid", c5, `
  h1,h2,h3,h4,.section-head,.card-keep { break-inside:auto!important; break-after:auto!important; page-break-inside:auto!important; page-break-after:auto!important; }
  .keep-block > .section-head + * { break-before:auto!important; page-break-before:auto!important; }
  thead { display: table-row-group !important; }
`);
await test("p5-no-header", c5.replace(/<div class="report-header">[\s\S]*?<\/div>/, ""));
await test("p5-no-css-page-size", c5);
// retry without preferCSSPageSize via separate path
{
  const body = c5.replace(/class="page([^"]*)"/, 'class="page$1 last-page"');
  const doc = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>${style}</style></head><body><main class="sheet-root">${body}</main>${running}</body></html>`;
  await page.setContent(doc, { waitUntil: "networkidle0", timeout: 120000 });
  await page.emulateMediaType("print");
  const buf = await page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: false,
    margin: { top: "14mm", right: "14mm", bottom: "20mm", left: "14mm" },
  });
  await page.goto("about:blank");
  await page.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" });
  await page.evaluate(() => {
    // eslint-disable-next-line no-undef
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  });
  const info = await page.evaluate(async (data) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    return doc.numPages;
  }, Buffer.from(buf).toString("base64"));
  console.log(JSON.stringify({ label: "p5-preferCSS-false", count: info }));
}

const c17 = chunks[16];
await test("p17-baseline", c17);
await test("p17-no-avoid", c17, `
  h1,h2,h3,h4,.section-head,.card-keep,.card { break-inside:auto!important; break-after:auto!important; break-before:auto!important; page-break-inside:auto!important; page-break-after:auto!important; page-break-before:auto!important; }
`);

await browser.close();
