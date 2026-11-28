/**
 * 풀 패키지 재생성 + 오행/십성/실천 삽화 페이지 미리보기
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/paid-report-layout-v4");
const previewDir = resolve(outDir, "art-preview");
mkdirSync(previewDir, { recursive: true });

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

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  const synced = await generateSyncedReportPdf(browser, reading, { mode: "full" });
  writeFileSync(resolve(outDir, "full-layout.pdf"), synced.pdfBytes);
  writeFileSync(resolve(outDir, "full-layout.html"), synced.html, "utf8");

  const arts = {
    wuxing: (synced.html.match(/data-art="wuxing"/g) || []).length,
    pine: (synced.html.match(/data-art="pine"/g) || []).length,
    sunrise: (synced.html.match(/data-art="sunrise"/g) || []).length,
  };

  const page = await browser.newPage();
  await page.goto("about:blank");
  await page.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" });
  await page.evaluate(() => {
    // eslint-disable-next-line no-undef
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  });

  const b64 = Buffer.from(synced.pdfBytes).toString("base64");
  const found = await page.evaluate(async (data) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const hits = { wuxing: [], pine: [], sunrise: [], empty: [] };
    for (let n = 1; n <= doc.numPages; n += 1) {
      const pg = await doc.getPage(n);
      const tc = await pg.getTextContent();
      const text = tc.items.map((it) => it.str).join(" ");
      const compact = text.replace(/\s+/g, "");
      const clean = compact
        .replace(/천기노트\|.*?맞춤리포트/g, "")
        .replace(/천기노트—참고용안내자료/g, "")
        .replace(/천기노트.*?참고용안내자료/g, "");
      if (clean.length < 40) hits.empty.push(n);
      if (/상생의고리|오행균형을읽는나침반/.test(compact)) hits.wuxing.push(n);
      if (/소나무처럼|십성은나와세상/.test(compact)) hits.pine.push(n);
      if (/산길을따라|실천은한걸음/.test(compact)) hits.sunrise.push(n);
    }
    return { total: doc.numPages, ...hits };
  }, b64);

  const targets = [...new Set([...(found.wuxing || []), ...(found.pine || []), ...(found.sunrise || [])])].sort(
    (a, b) => a - b,
  );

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
        await pg.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
        return canvas.toDataURL("image/jpeg", 0.85);
      },
      b64,
      n,
    );
    writeFileSync(resolve(previewDir, `page-${String(n).padStart(3, "0")}.jpg`), Buffer.from(dataUrl.split(",")[1], "base64"));
  }

  const summary = {
    shownInHtml: synced.shownTotal,
    pdfPages: synced.pdfPages,
    synced: synced.synced,
    artsInHtml: arts,
    artPdfPages: { wuxing: found.wuxing, pine: found.pine, sunrise: found.sunrise },
    emptyCount: found.empty.length,
    emptyPages: found.empty,
    previewPages: targets,
  };
  writeFileSync(resolve(previewDir, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
}
