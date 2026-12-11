import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pdf = readFileSync(resolve(__dirname, "../output/paid-report-layout-v4/full-layout.pdf"));
const html = readFileSync(resolve(__dirname, "../output/paid-report-layout-v4/full-layout.html"), "utf8");
const chunks = html.split(/(?=<div class="page)/).filter((c) => /class="page/.test(c));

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

const b64 = pdf.toString("base64");
const pdfPages = await page.evaluate(async (data) => {
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  // eslint-disable-next-line no-undef
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
  const rows = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const pg = await doc.getPage(n);
    const tc = await pg.getTextContent();
    let text = tc.items.map((it) => it.str).join(" ");
    const compact = text.replace(/\s+/g, "");
    const clean = compact
      .replace(/천기노트\|.*?맞춤리포트/g, "")
      .replace(/천기노트—참고용안내자료/g, "")
      .replace(/천기노트.*?참고용안내자료/g, "");
    rows.push({
      page: n,
      chars: clean.length,
      hasOheng: /오행/.test(compact),
      hasSipsung: /십성|십신/.test(compact),
      hasSilcheon: /생활\s*속\s*실천|실천\s*조언|실천·리듬|생활 속 실천/.test(text) || /생활속실천|실천조언/.test(compact),
      sample: text.replace(/\s+/g, " ").trim().slice(0, 80),
    });
  }
  return rows;
}, b64);

const logical = chunks.map((c, i) => {
  const dense = (c.match(/<div class="dense">([\s\S]*)<\/div>\s*<div class="footer">/) || [])[1] || "";
  const text = dense.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return {
    i: i + 1,
    chars: text.length,
    title: (dense.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [, ""])[1].replace(/<[^>]+>/g, "").trim(),
    hasOheng: /오행/.test(dense),
    hasSipsung: /십성|십신/.test(dense),
    hasSilcheon: /생활 속 실천|실천·리듬|실천 조언/.test(dense),
    hasArt: /report-art-|data-art=/.test(dense),
  };
});

const candidates = {
  ohengPdf: pdfPages.filter((p) => p.hasOheng).slice(0, 8),
  sipsungPdf: pdfPages.filter((p) => p.hasSipsung).slice(0, 8),
  silcheonPdf: pdfPages.filter((p) => p.hasSilcheon).slice(0, 12),
  ohengLogical: logical.filter((p) => p.hasOheng && /한눈에|오행 균형|용어/.test(p.title + p.chars)),
  sparseOheng: logical.filter((p) => p.hasOheng && p.chars < 1200),
  sparseSipsung: logical.filter((p) => p.hasSipsung && p.chars < 1400),
  sparseSilcheon: logical.filter((p) => p.hasSilcheon && p.chars < 1400),
};

writeFileSync(
  resolve(__dirname, "../output/paid-report-layout-v4/find-sparse-art.json"),
  JSON.stringify({ candidates, logical: logical.filter((l) => l.hasOheng || l.hasSipsung || l.hasSilcheon) }, null, 2),
);
console.log(JSON.stringify(candidates, null, 2));
await browser.close();
