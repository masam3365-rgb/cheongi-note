/**
 * 8,000 / 19,000 / 29,000원 상품 PDF+HTML 생성
 * HTML 표기 쪽수 = 크롬 인쇄 쪽수 동기화 검사
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { PLANS } from "../src/lib/customFortune.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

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
    price: PLANS.single.price,
    file: "single-wealth-layout.pdf",
    htmlFile: "single-wealth-layout.html",
    opts: { mode: "single", topicId: "wealth", selected: ["wealth"] },
  },
  {
    key: "triple",
    price: PLANS.triple.price,
    file: "triple-layout.pdf",
    htmlFile: "triple-layout.html",
    opts: { mode: "triple", selected: ["wealth", "career", "marriage"] },
  },
  {
    key: "full",
    price: PLANS.full.price,
    file: "full-layout.pdf",
    htmlFile: "full-layout.html",
    opts: { mode: "full" },
  },
];

function shownTotal(html) {
  const m = String(html).match(/전체\s*(\d+)\s*페이지/) || String(html).match(/총\s*(\d+)\s*페이지/);
  return m ? Number(m[1]) : null;
}

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

async function scanPdfSparse(page, pdfBytes) {
  const b64 = Buffer.from(pdfBytes).toString("base64");
  return page.evaluate(async (data) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const empty = [];
    const sparse = [];
    let roomyPage = null;
    for (let n = 1; n <= doc.numPages; n += 1) {
      const pg = await doc.getPage(n);
      const tc = await pg.getTextContent();
      const text = tc.items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim();
      const compact = text.replace(/\s+/g, "");
      const clean = compact
        .replace(/천기노트\|.*?맞춤리포트/g, "")
        .replace(/천기노트—참고용안내자료/g, "")
        .replace(/천기노트.*?참고용안내자료/g, "");
      if (clean.length < 40) empty.push(n);
      else if (clean.length < 160) sparse.push({ n, len: clean.length, text: text.slice(0, 120) });
      if (/상생의고리|오행균형을읽는나침반/.test(compact) && /지금실천할일한가지/.test(compact)) {
        roomyPage = n;
      }
    }
    return { total: doc.numPages, empty, sparse, roomyPage };
  }, b64);
}

const results = [];
const previewDir = resolve(outDir, "art-preview");
mkdirSync(previewDir, { recursive: true });
try {
  const probe = await browser.newPage();
  await probe.goto("about:blank");
  await probe.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" });
  await probe.evaluate(() => {
    // eslint-disable-next-line no-undef
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  });

  for (const prod of products) {
    const synced = await generateSyncedReportPdf(browser, reading, prod.opts);
    const pdfPath = resolve(outDir, prod.file);
    const htmlPath = resolve(outDir, prod.htmlFile);
    writeFileSync(pdfPath, synced.pdfBytes);
    writeFileSync(htmlPath, synced.html, "utf8");

    const shown = shownTotal(synced.html);
    const count = (await PDFDocument.load(synced.pdfBytes)).getPageCount();
    const scan = await scanPdfSparse(probe, synced.pdfBytes);

    if (prod.key === "full" && scan.roomyPage) {
      const dataUrl = await probe.evaluate(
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
          return canvas.toDataURL("image/jpeg", 0.88);
        },
        Buffer.from(synced.pdfBytes).toString("base64"),
        scan.roomyPage,
      );
      writeFileSync(
        resolve(previewDir, `page-${String(scan.roomyPage).padStart(3, "0")}.jpg`),
        Buffer.from(dataUrl.split(",")[1], "base64"),
      );
    }

    const footerNums = [...synced.html.matchAll(/참고용 안내 자료 &nbsp;\|&nbsp; (\d+)/g)].map((m) =>
      Number(m[1]),
    );
    // 표지는 번호 footer 없음 → 본문은 보통 2…N 연속
    const footerSeqOk =
      footerNums.length >= Math.max(1, count - 1) &&
      footerNums.every((n, i) => n === footerNums[0] + i) &&
      footerNums[footerNums.length - 1] === count;

    results.push({
      key: prod.key,
      price: prod.price,
      pdfPath,
      htmlPath,
      shownInHtml: shown,
      pdfPages: count,
      tocSynced: synced.synced,
      htmlMatchesPdf: shown === count,
      fontOk: /font-size:\s*12\.5pt/.test(synced.html),
      logicalPages: synced.logicalPages,
      sewoonYears: [...synced.html.matchAll(/(\d{4})년\s*세운\s*심층/g)].map((m) => Number(m[1])),
      emptyPages: scan.empty,
      sparsePages: scan.sparse,
      roomyArtPage: scan.roomyPage,
      footerSeqOk,
      hasRoomyCenter: /has-roomy-art/.test(synced.html),
    });
    console.log(JSON.stringify(results[results.length - 1]));
  }
  await probe.close();
} finally {
  await browser.close();
}

const summary = {
  prices: results.map((r) => r.price),
  results,
  ok: results.every(
    (r) =>
      r.htmlMatchesPdf &&
      r.fontOk &&
      r.pdfPages === r.shownInHtml &&
      r.tocSynced &&
      r.emptyPages.length === 0 &&
      r.footerSeqOk,
  ),
};
writeFileSync(resolve(outDir, "qa-pagesync-all.json"), JSON.stringify(summary, null, 2), "utf8");
console.log(JSON.stringify(summary, null, 2));
if (!summary.ok) process.exitCode = 1;
