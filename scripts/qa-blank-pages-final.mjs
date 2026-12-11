/**
 * 빈 쪽 제거 후 8k/19k/29k 재생성·전수 검사·쪽수 동기화
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf, chromePrintHtmlToPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/paid-report-layout-v4");
mkdirSync(outDir, { recursive: true });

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

const products = [
  {
    key: "single",
    file: "single-wealth-layout.pdf",
    htmlFile: "single-wealth-layout.html",
    opts: { mode: "single", topicId: "wealth", selected: ["wealth"] },
    before: { pdfPages: 13, empty: null },
  },
  {
    key: "triple",
    file: "triple-layout.pdf",
    htmlFile: "triple-layout.html",
    opts: { mode: "triple", selected: ["wealth", "career", "marriage"] },
    before: { pdfPages: 31, empty: null },
  },
  {
    key: "full",
    file: "full-layout.pdf",
    htmlFile: "full-layout.html",
    opts: { mode: "full" },
    before: { pdfPages: 108, empty: [6, 19, 37, 78, 93] },
  },
];

async function scanEmpty(browser, pdfBytes) {
  const probe = await browser.newPage();
  try {
    await probe.goto("about:blank");
    await probe.addScriptTag({
      url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
    });
    await probe.evaluate(() => {
      // eslint-disable-next-line no-undef
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    });
    const b64 = Buffer.from(pdfBytes).toString("base64");
    return probe.evaluate(async (data) => {
      const raw = atob(data);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
      // eslint-disable-next-line no-undef
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const empty = [];
      for (let n = 1; n <= doc.numPages; n += 1) {
        const pg = await doc.getPage(n);
        const tc = await pg.getTextContent();
        let text = tc.items.map((it) => it.str).join("").replace(/\s+/g, "");
        text = text
          .replace(/천기노트\|.*?맞춤리포트/g, "")
          .replace(/천기노트—참고용안내자료/g, "")
          .replace(/천기노트.*?참고용안내자료/g, "");
        if (text.length < 40) empty.push({ page: n, chars: text.length });
      }
      return { total: doc.numPages, empty };
    }, b64);
  } finally {
    await probe.close();
  }
}

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

const results = [];
try {
  for (const prod of products) {
    const synced = await generateSyncedReportPdf(browser, reading, prod.opts);
    writeFileSync(resolve(outDir, prod.file), synced.pdfBytes);
    writeFileSync(resolve(outDir, prod.htmlFile), synced.html, "utf8");

    const reprint = await chromePrintHtmlToPdf(browser, synced.html);
    const reprintPages = (await PDFDocument.load(reprint)).getPageCount();
    const scan = await scanEmpty(browser, synced.pdfBytes);
    const counselOk =
      prod.key !== "full" ||
      ["원인 분석", "타고난 성향", "현재 상황", "향후 흐름", "주의할 점", "생활 속 실천"].every((s) =>
        synced.html.includes(s),
      );

    const row = {
      key: prod.key,
      beforePages: prod.before.pdfPages,
      beforeEmpty: prod.before.empty,
      afterPages: synced.pdfPages,
      shownInHtml: synced.shownTotal,
      chromeReprintPages: reprintPages,
      htmlMatchesPdf: synced.shownTotal === synced.pdfPages,
      htmlMatchesChrome: synced.shownTotal === reprintPages,
      emptyCount: scan.empty.length,
      emptyPages: scan.empty.map((e) => e.page),
      coverCount: (synced.html.match(/class="page cover-page"/g) || []).length,
      counselOk,
      contentKept:
        /오행/.test(synced.html) && (/십성|십신/.test(synced.html) || prod.key === "single"),
    };
    results.push(row);
    console.log(JSON.stringify(row));
  }
} finally {
  await browser.close();
}

writeFileSync(
  resolve(outDir, "blank-pages-qa.json"),
  JSON.stringify({ at: new Date().toISOString(), results }, null, 2),
  "utf8",
);

const bad = results.filter(
  (r) =>
    r.emptyCount !== 0 ||
    !r.htmlMatchesPdf ||
    !r.htmlMatchesChrome ||
    r.coverCount !== 1 ||
    !r.counselOk,
);
console.log(bad.length ? `FAIL ${bad.length}` : "PASS empty=0 synced");
process.exit(bad.length ? 1 : 0);
