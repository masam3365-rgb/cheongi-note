/**
 * Phase 6 — 4상품 실제 PDF 생성 (synced 경로) + HTML 논리 쪽수 비교
 * output/phase6-verify/pdfs/
 */
import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "output/phase6-verify/pdfs");
await mkdir(outDir, { recursive: true });
void buildDualPackReports;

const personA = {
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
  concern: "올해 재물 흐름과 이직 시기를 알고 싶습니다.",
};

const personB = {
  surname: "김",
  given: "서연",
  surnameHanja: "金",
  givenHanja: "瑞姸",
  year: 1992,
  month: 8,
  day: 3,
  hour: 10,
  minute: 0,
  gender: "female",
  calendar: "solar",
  status: "single",
  role: "employee",
  yaja: true,
};

const readingA = createReading(personA);
const readingB = createReading(personB);

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

function logicalPages(html) {
  return (String(html || "").match(/class="page[\s"]/g) || []).length;
}

const results = [];

async function saveProduct(key, label, price, run) {
  const t0 = Date.now();
  console.log(`… generating ${key}`);
  const rawHtml = run.rawHtml;
  const rawLogical = logicalPages(rawHtml);
  const synced = await run.synced();
  const pdfPath = path.join(outDir, `${key}.pdf`);
  const htmlPath = path.join(outDir, `${key}.html`);
  await writeFile(pdfPath, synced.pdfBytes);
  await writeFile(htmlPath, synced.html, "utf8");
  const size = (await stat(pdfPath)).size;
  const row = {
    key,
    label,
    price,
    rawHtmlLogicalPages: rawLogical,
    syncedLogicalPages: synced.logicalPages,
    pdfPages: synced.pdfPages,
    shownTotal: synced.shownTotal,
    synced: synced.synced,
    pdfBytes: size,
    pdfMB: Number((size / (1024 * 1024)).toFixed(2)),
    ms: Date.now() - t0,
    hasName: synced.html.includes("민수") || synced.html.includes("서연"),
    hasHanja: /李|珉|金|瑞/.test(synced.html),
    hasArt: /report-art|오행|상생|상극/.test(synced.html),
    hasConcern: /이직|재물|질문|고민/.test(synced.html),
  };
  results.push(row);
  console.log(JSON.stringify(row));
  return row;
}

try {
  await saveProduct("single", "기본운세", 8000, {
    rawHtml: generateProductReportHtml(readingA, {
      product: "single",
      mode: "single",
      topicId: "wealth",
      selected: ["wealth"],
      analysisYear: 2027,
      concern: personA.concern,
    }),
    synced: () =>
      generateSyncedReportPdf(browser, readingA, {
        product: "single",
        mode: "single",
        topicId: "wealth",
        selected: ["wealth"],
        analysisYear: 2027,
        concern: personA.concern,
      }),
  });

  await saveProduct("triple", "종합운세", 19000, {
    rawHtml: generateProductReportHtml(readingA, {
      product: "triple",
      mode: "triple",
      selected: ["wealth", "career", "marriage"],
      analysisYear: 2027,
      concern: personA.concern,
    }),
    synced: () =>
      generateSyncedReportPdf(browser, readingA, {
        product: "triple",
        mode: "triple",
        selected: ["wealth", "career", "marriage"],
        analysisYear: 2027,
        concern: personA.concern,
      }),
  });

  await saveProduct("full", "평생운세 풀패키지", 29000, {
    rawHtml: generateProductReportHtml(readingA, {
      product: "full",
      mode: "full",
      analysisYear: 2027,
      concern: personA.concern,
    }),
    synced: () =>
      generateSyncedReportPdf(browser, readingA, {
        product: "full",
        mode: "full",
        analysisYear: 2027,
        concern: personA.concern,
      }),
  });

  const pack = buildDualPackReports(personA, personB, { analysisYear: 2027 });
  const dualMeta = {
    keys: Object.keys(pack || {}),
    reports: (pack?.reports || pack?.items || []).map?.((r) => r.key || r.label) || Object.keys(pack || {}),
  };

  // 2인 상품: 관리자 경로와 동일하게 개인A·개인B 풀 PDF를 synced로 생성
  await saveProduct("dual-personA", "2인종합·개인A 풀", 55000, {
    rawHtml: generateProductReportHtml(readingA, {
      product: "dual",
      mode: "full",
      analysisYear: 2027,
      coverLabel: "2인 종합·궁합(55,000원) · 개인A",
    }),
    synced: () =>
      generateSyncedReportPdf(browser, readingA, {
        product: "dual",
        mode: "full",
        analysisYear: 2027,
        coverLabel: "2인 종합·궁합(55,000원) · 개인A",
      }),
  });

  await saveProduct("dual-personB", "2인종합·개인B 풀", 55000, {
    rawHtml: generateProductReportHtml(readingB, {
      product: "dual",
      mode: "full",
      analysisYear: 2027,
      coverLabel: "2인 종합·궁합(55,000원) · 개인B",
    }),
    synced: () =>
      generateSyncedReportPdf(browser, readingB, {
        product: "dual",
        mode: "full",
        analysisYear: 2027,
        coverLabel: "2인 종합·궁합(55,000원) · 개인B",
      }),
  });

  const summary = {
    generatedAt: new Date().toISOString(),
    outDir,
    dualMeta,
    pageDiffNote:
      "rawHtmlLogicalPages = generateProductReportHtml만 호출한 .page 수. pdfPages = fitReportArtHeights+refit+병합 동기화 PDF. 118 vs 122 차이는 인쇄 맞춤·삽화 여백 보정·빈쪽 정리 과정에서 발생하며, 전달용은 pdfPages·shownTotal 일치본을 사용.",
    results,
  };
  await writeFile(path.join(outDir, "../pdf-report.json"), `${JSON.stringify(summary, null, 2)}\n`);
  console.log("---");
  console.log(JSON.stringify({ ok: true, products: results.length, fullPdfPages: results.find((r) => r.key === "full")?.pdfPages }, null, 2));
} finally {
  await browser.close();
}
