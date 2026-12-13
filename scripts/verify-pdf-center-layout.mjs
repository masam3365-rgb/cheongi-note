/**
 * A4 좌우 여백 대칭·zoom 없음·TOC 쪽수 검증
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/layout-center");
mkdirSync(outDir, { recursive: true });

const person = {
  surname: "김",
  given: "레이",
  surnameHanja: "",
  givenHanja: "",
  gender: "female",
  calendar: "solar",
  year: 1992,
  month: 9,
  day: 1,
  hour: 12,
  minute: 0,
  unknownTime: false,
  yaja: false,
  status: "single",
  role: "employee",
  concern: "2027년 이직 시기를 알고 싶습니다.",
};

const reading = createReading(person, { analysisYear: 2027 });
const html = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });

if (/style="zoom:/.test(html) || /zoom:\s*0\./.test(html)) {
  console.error("FAIL html still contains zoom");
  process.exit(1);
}
if (!/\.page\s*\{[^}]*padding:\s*15mm/.test(html) && !/padding:\s*15mm\s*!important/.test(html)) {
  console.error("FAIL missing 15mm page padding in CSS");
  process.exit(1);
}

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  const result = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear: 2027 },
    { preferChromePrint: true },
  );
  writeFileSync(resolve(outDir, "full-centered.pdf"), result.pdfBytes);
  writeFileSync(resolve(outDir, "full-centered.html"), result.html, "utf8");

  if (/style="zoom:/.test(result.html)) {
    console.error("FAIL synced html still has zoom");
    process.exit(1);
  }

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

  const b64 = Buffer.from(result.pdfBytes).toString("base64");
  const samplePages = [2, 3, 4, 11, 12, 27, 37].filter((n) => n <= result.pdfPages);
  const analysis = await page.evaluate(async (data, samples) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const out = [];
    for (const n of samples) {
      if (n > doc.numPages) continue;
      const pg = await doc.getPage(n);
      const viewport = pg.getViewport({ scale: 1 });
      const tc = await pg.getTextContent();
      let minX = Infinity;
      let maxX = -Infinity;
      let text = "";
      for (const it of tc.items) {
        const str = String(it.str || "").trim();
        if (!str) continue;
        text += str;
        const x = it.transform?.[4] ?? 0;
        const w = it.width || 0;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x + w);
      }
      const pageW = viewport.width;
      const leftGap = minX;
      const rightGap = pageW - maxX;
      const imbalance = Math.abs(leftGap - rightGap);
      out.push({
        n,
        pageW: Math.round(pageW),
        leftGap: Math.round(leftGap * 10) / 10,
        rightGap: Math.round(rightGap * 10) / 10,
        imbalance: Math.round(imbalance * 10) / 10,
        // ~15mm at 72dpi ≈ 42.5pt; allow 20–70pt (~7–25mm)
        okGaps: leftGap >= 28 && rightGap >= 28 && imbalance <= 28,
        textLen: text.replace(/\s+/g, "").length,
      });
    }
    return { out, numPages: doc.numPages };
  }, b64, samplePages);

  await page.close();

  const tocOk = /data-toc-part="당사주"/.test(result.html);
  const dangOk = (result.html.match(/당사주 · 12성 배치|초년·중년·말년·평생|재물·직업·사업|가족·귀인|생활 조언·명리와 비교/g) || []).length >= 5;
  const gapFails = analysis.out.filter((r) => !r.okGaps);

  const ok =
    result.synced &&
    result.pdfPages === result.shownTotal &&
    gapFails.length === 0 &&
    tocOk &&
    dangOk &&
    !/style="zoom:/.test(result.html);

  console.log(
    JSON.stringify(
      {
        ok,
        pdfPages: result.pdfPages,
        shownTotal: result.shownTotal,
        synced: result.synced,
        sampleGaps: analysis.out,
        gapFails: gapFails.map((g) => g.n),
        dangOk,
        tocOk,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exit(1);
} finally {
  await browser.close();
}
