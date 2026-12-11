/**
 * 풀 패키지 PDF 미리보기: 전체 쪽 점유율 검사 + 대표/의심 쪽 래스터
 */
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pdfPath = resolve(__dirname, "../output/paid-report-layout-v4/full-layout.pdf");
const outDir = resolve(__dirname, "../output/paid-report-layout-v4/preview-full");
mkdirSync(outDir, { recursive: true });

const pdf = readFileSync(pdfPath);
const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 920, height: 1280, deviceScaleFactor: 1.25 });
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
const scan = await page.evaluate(async (data) => {
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  // eslint-disable-next-line no-undef
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
  const rows = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const pg = await doc.getPage(n);
    const tc = await pg.getTextContent();
    let text = tc.items.map((it) => it.str).join("");
    text = text.replace(/\s+/g, "");
    text = text
      .replace(/천기노트\|.*?맞춤리포트/g, "")
      .replace(/천기노트—참고용안내자료/g, "")
      .replace(/천기노트.*?참고용안내자료/g, "");
    const ys = tc.items.map((it) => (it.transform ? it.transform[5] : 0)).filter(Boolean);
    const minY = ys.length ? Math.min(...ys) : 0;
    const maxY = ys.length ? Math.max(...ys) : 0;
    const span = maxY - minY;
    rows.push({
      page: n,
      chars: text.length,
      ySpan: Math.round(span),
      emptyish: text.length < 40,
      sparseish: text.length < 220 && span < 220,
    });
  }
  return { total: doc.numPages, rows };
}, b64);

const empty = scan.rows.filter((r) => r.emptyish);
const sparse = scan.rows.filter((r) => r.sparseish && !r.emptyish);
const targets = [
  1,
  2,
  3,
  4,
  5,
  Math.ceil(scan.total / 4),
  Math.ceil(scan.total / 2),
  Math.ceil((scan.total * 3) / 4),
  scan.total - 1,
  scan.total,
  ...empty.slice(0, 5).map((r) => r.page),
  ...sparse.slice(0, 8).map((r) => r.page),
].filter((n, i, a) => n >= 1 && n <= scan.total && a.indexOf(n) === i);

for (const n of targets) {
  const dataUrl = await page.evaluate(
    async (data, pageNo) => {
      const raw = atob(data);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
      // eslint-disable-next-line no-undef
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const pg = await doc.getPage(pageNo);
      const viewport = pg.getViewport({ scale: 1.35 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      await pg.render({ canvasContext: ctx, viewport }).promise;
      return canvas.toDataURL("image/jpeg", 0.82);
    },
    b64,
    n,
  );
  const buf = Buffer.from(dataUrl.split(",")[1], "base64");
  writeFileSync(resolve(outDir, `page-${String(n).padStart(3, "0")}.jpg`), buf);
}

writeFileSync(
  resolve(outDir, "scan.json"),
  JSON.stringify(
    {
      pdfPath,
      total: scan.total,
      emptyCount: empty.length,
      sparseCount: sparse.length,
      empty,
      sparse: sparse.slice(0, 30),
      previewPages: targets,
    },
    null,
    2,
  ),
  "utf8",
);

console.log(
  JSON.stringify(
    {
      total: scan.total,
      emptyCount: empty.length,
      sparseCount: sparse.length,
      empty,
      sparseSample: sparse.slice(0, 12),
      previewPages: targets,
      outDir,
    },
    null,
    2,
  ),
);
await browser.close();
