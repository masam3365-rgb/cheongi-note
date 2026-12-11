/**
 * 명식표·한자 풀이 앞부분 보강 검증 + 서로 다른 명식 PDF + 1~12p 미리보기
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { orderedPillarsForBoard } from "../src/lib/myeongsikBoard.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp/myeongsik-front");
mkdirSync(outDir, { recursive: true });
const analysisYear = 2027;

const forms = [
  {
    id: "a-kim",
    label: "김연화",
    form: {
      surname: "김",
      given: "연화",
      surnameHanja: "金",
      givenHanja: "蓮花",
      gender: "female",
      calendar: "solar",
      year: 1988,
      month: 3,
      day: 14,
      hour: 9,
      minute: 30,
      unknownTime: false,
      yaja: true,
      status: "married",
      role: "employee",
      moneyFocus: "save",
      concern: "올해 저축과 직장 안정을 어떻게 조율하면 좋을까요?",
    },
  },
  {
    id: "b-park",
    label: "박준호(시주미상)",
    form: {
      surname: "박",
      given: "준호",
      surnameHanja: "朴",
      givenHanja: "俊浩",
      gender: "male",
      calendar: "solar",
      year: 1975,
      month: 11,
      day: 3,
      hour: "",
      minute: 0,
      hourUnknown: true,
      unknownTime: true,
      yaja: true,
      status: "single",
      role: "business",
      moneyFocus: "invest",
      concern: "사업 확장 시기와 현금 흐름을 어떻게 보면 좋을까요?",
    },
  },
];

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

const results = [];

try {
  for (const sample of forms) {
    const reading = createReading(sample.form, { analysisYear });
    const htmlQuick = generateProductReportHtml(reading, { mode: "full", analysisYear });
    const checks = {
      grandTitle: htmlQuick.includes("나의 타고난 사주팔자"),
      dayMaster: htmlQuick.includes("is-day-master"),
      glyphStem: htmlQuick.includes("사주 여덟 글자 · 천간 풀이"),
      glyphBranch: htmlQuick.includes("사주 여덟 글자 · 지지 풀이"),
      cycle: htmlQuick.includes('data-visual="wuxing-cycle"'),
      relations: htmlQuick.includes('data-visual="wuxing-relations"'),
      balance: htmlQuick.includes('data-visual="wuxing"'),
      shishen: htmlQuick.includes('data-visual="shishen"'),
      hideTable: htmlQuick.includes('data-visual="hidden-stems"'),
      detail: htmlQuick.includes("명식표 상세 정보"),
    };

    const boardCols = orderedPillarsForBoard(reading.chart);
    const hourOk = sample.form.unknownTime
      ? boardCols[0]?.unknown === true && boardCols[0]?.gzKo === "미상" && htmlQuick.includes("시주는 미상")
      : boardCols[0]?.unknown !== true && !htmlQuick.includes("시주는 미상");

    const synced = await generateSyncedReportPdf(
      browser,
      reading,
      { mode: "full", analysisYear },
      { preferChromePrint: true },
    );
    writeFileSync(resolve(outDir, `${sample.id}-full.pdf`), synced.pdfBytes);
    writeFileSync(resolve(outDir, `${sample.id}-full.html`), synced.html, "utf8");

    if (sample.id === "a-kim") {
      const shotPage = await browser.newPage();
      await shotPage.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1.25 });
      await shotPage.setContent(synced.html, { waitUntil: "domcontentloaded" });
      await shotPage.emulateMediaType("print");
      const pages = await shotPage.$$(".page");
      const max = Math.min(12, pages.length);
      for (let i = 0; i < max; i += 1) {
        await pages[i].screenshot({
          path: resolve(outDir, `p${String(i + 1).padStart(2, "0")}.png`),
          type: "png",
        });
      }
      await shotPage.close();
    }

    results.push({
      id: sample.id,
      label: sample.label,
      pillars: (reading.chart.pillars || []).map((p) => p.gzKo).join(" "),
      boardLeftToRight: boardCols.map((p) => (p.unknown ? "미상" : p.gzKo)).join(" · "),
      hourOk,
      checks,
      htmlPages: (synced.html.match(/class="page[\s"]/g) || []).length,
      pdfPages: synced.pdfPages,
      synced: synced.synced,
      pdfKb: Math.round(synced.pdfBytes.length / 1024),
    });
  }
} finally {
  await browser.close();
}

const summary = {
  ok: results.every((r) => r.hourOk && r.synced && Object.values(r.checks).every(Boolean)),
  analysisYear,
  previewDir: outDir,
  results,
};
writeFileSync(resolve(outDir, "qa.json"), JSON.stringify(summary, null, 2), "utf8");
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.ok ? 0 : 1);
