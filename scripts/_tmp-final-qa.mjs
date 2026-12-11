import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import puppeteer from "puppeteer";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/paid-report-layout-v4/pdf-raster");
mkdirSync(outDir, { recursive: true });
const pdfBytes = readFileSync(resolve(__dirname, "../output/paid-report-layout-v4/full-layout.pdf"));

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
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
});

const result = await page.evaluate(async (arr) => {
  const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(arr) }).promise;
  const pageTexts = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const pg = await doc.getPage(n);
    const tc = await pg.getTextContent();
    const text = tc.items.map((i) => i.str).join(" ");
    pageTexts.push({ n, text });
  }
  const find = (re) => pageTexts.filter((p) => re.test(p.text)).map((p) => p.n);
  const yearRows = [];
  for (const p of pageTexts) {
    const titles = p.text.match(/\d{4}년 세운 심층 리포트/g) || [];
    if (!titles.length) continue;
    yearRows.push({
      n: p.n,
      titles,
      hasBody: /한 해 총평|명리학적 근거|재물·직업·관계/.test(p.text),
      multi: titles.length > 1,
      orphan: titles.length > 0 && !/한 해 총평|명리학적 근거|재물·직업·관계/.test(p.text),
    });
  }
  const monthRows = pageTexts
    .filter((p) => /\d+~\d+월 운세|\d+월 운세/.test(p.text) && /월운|실천|재물:/.test(p.text))
    .map((p) => ({
      n: p.n,
      title: (p.text.match(/\d{4}년\s*[\d~]+월\s*운세/) || [])[0] || "",
    }));

  // raster key pages
  const canvas = document.createElement("canvas");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const want = [1, 2, ...find(/目次|열 부의 차례/).slice(0, 1), ...find(/2029년 세운/).slice(0, 1), ...find(/1~2월 운세/).slice(0, 1), doc.numPages];
  const shots = [];
  for (const n of [...new Set(want)].filter(Boolean)) {
    if (n < 1 || n > doc.numPages) continue;
    const pg = await doc.getPage(n);
    const vp = pg.getViewport({ scale: 1.25 });
    canvas.width = vp.width;
    canvas.height = vp.height;
    await pg.render({ canvasContext: ctx, viewport: vp }).promise;
    shots.push({ n, dataUrl: canvas.toDataURL("image/png") });
  }

  const p1 = pageTexts[0]?.text || "";
  return {
    pageCount: doc.numPages,
    cover: {
      page: 1,
      hasCheongi: /천기노트/.test(p1),
      hasReportTitle: /맞춤 운세|명리 리포트/.test(p1),
      hasName: /이민수|貴人/.test(p1),
      hasDate: /작성일|20\d{2}/.test(p1),
      looksLikeToc: /目次|제1부/.test(p1),
    },
    tocPages: find(/目次|열 부의 차례/),
    tocHasAllParts: (() => {
      const tocPage = pageTexts.find((p) => /目次|열 부의 차례/.test(p.text));
      if (!tocPage) return false;
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((i) => new RegExp(`제${i}부`).test(tocPage.text));
    })(),
    yearRows,
    monthSample: monthRows.slice(0, 8),
    closingPages: find(/한 권의 정리|맺음/),
    emptyish: pageTexts.filter((p) => p.text.replace(/\s+/g, "").length < 40).map((p) => p.n),
    shots,
  };
}, [...pdfBytes]);

for (const s of result.shots) {
  writeFileSync(resolve(outDir, `final-${String(s.n).padStart(3, "0")}.png`), Buffer.from(s.dataUrl.split(",")[1], "base64"));
}
const { shots, ...summary } = result;
writeFileSync(resolve(outDir, "final-qa.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
await browser.close();
