/**
 * 풀 패키지 Chromium 인쇄 PDF: 표기 쪽수=실쪽수, 당사주 장, 희소 페이지
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/final-integration");
mkdirSync(outDir, { recursive: true });

const reading = createReading(
  {
    surname: "김",
    given: "검증",
    surnameHanja: "",
    givenHanja: "",
    year: 1992,
    month: 9,
    day: 1,
    hour: 12,
    minute: 0,
    gender: "female",
    calendar: "solar",
    status: "single",
    role: "employee",
    yaja: false,
    concern: "2027년에 이직해도 될까요?",
  },
  { analysisYear: 2027 },
);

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
  const pdf = result.pdfBytes;
  writeFileSync(resolve(outDir, "full-dang.pdf"), pdf);
  writeFileSync(resolve(outDir, "full-dang.synced.html"), result.html, "utf8");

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
  const b64 = Buffer.from(pdf).toString("base64");
  const scan = await page.evaluate(async (data) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const dangPages = [];
    const empty = [];
    let hasToc = false;
    let artCaptionHits = 0;
    for (let n = 1; n <= doc.numPages; n += 1) {
      const pg = await doc.getPage(n);
      const tc = await pg.getTextContent();
      const text = tc.items.map((it) => it.str || "").join(" ").replace(/\s+/g, " ").trim();
      if (/目次|차례|CONTENTS/.test(text)) hasToc = true;
      if (/당사주/.test(text) && /12성|초년|재물운|생활 주의|공통점|배치/.test(text)) dangPages.push(n);
      if (/풍경입니다|수묵화|기운을/.test(text)) artCaptionHits += 1;
      if (text.length < 25) empty.push(n);
    }
    return { dangPages, empty, hasToc, artCaptionHits, numPages: doc.numPages };
  }, b64);
  await page.close();

  const ok =
    result.synced &&
    result.pdfPages === result.shownTotal &&
    scan.dangPages.length >= 5 &&
    scan.dangPages.length <= 8 &&
    scan.empty.length === 0 &&
    scan.hasToc;

  console.log(
    JSON.stringify(
      {
        ok,
        pdfPages: result.pdfPages,
        shownTotal: result.shownTotal,
        synced: result.synced,
        dangPdfPages: scan.dangPages,
        dangCount: scan.dangPages.length,
        emptyPages: scan.empty,
        hasToc: scan.hasToc,
        artCaptionHits: scan.artCaptionHits,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exit(1);
} finally {
  await browser.close();
}
