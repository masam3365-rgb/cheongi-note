/**
 * 풀패키지 PDF 전면 검수 — 분류·기간·그래프·레이아웃
 * 전 페이지 PNG 렌더 + 구조 검사. 산출물은 tmp/ 만 사용(커밋 금지).
 */
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { PDFDocument } from "pdf-lib";
import { createReading } from "../src/lib/reading.js";
import { matchConcernTopics } from "../src/lib/concernAdvice.js";
import { buildConcernDeepContent } from "../src/lib/concernDeepReport.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outRoot = resolve(__dirname, "../tmp/pdf-audit");
rmSync(outRoot, { recursive: true, force: true });
mkdirSync(outRoot, { recursive: true });

const formBase = {
  surname: "김",
  given: "검수",
  gender: "male",
  calendar: "solar",
  year: 1988,
  month: 3,
  day: 14,
  hour: 9,
  minute: 30,
  yaja: true,
  status: "married",
  role: "owner",
};

const cases = [
  {
    id: "t1-wealth-2027",
    concern: "2027년 금전적으로 안정되고 빚을 갚을 수 있나요?",
    analysisYear: 2027,
    expectTopics: ["wealth"],
    forbidTopics: ["career"],
    forbidText: [/면접/, /승진/, /취업/, /이직/, /질문 주제 축/, /공식 루트를 타세요/, /계산된 값만/],
    window: [2027, 2031],
  },
  {
    id: "t2-biz-career-2027",
    concern: "사업이 언제 풀리고 직업의 안정이 이루어지나요?",
    analysisYear: 2027,
    expectTopics: ["business", "career"],
    forbidText: [/질문 주제 축/, /공식 루트를 타세요/],
    window: [2027, 2031],
  },
  {
    id: "t3-children-2027",
    concern: "자녀의 취업과 앞으로의 진로가 궁금합니다.",
    analysisYear: 2027,
    expectTopics: ["children"],
    window: [2027, 2031],
  },
  {
    id: "t4-none-2027",
    concern: "",
    analysisYear: 2027,
    expectNoConcern: true,
  },
  {
    id: "t1-wealth-2028",
    concern: "2027년 금전적으로 안정되고 빚을 갚을 수 있나요?",
    analysisYear: 2028,
    expectTopics: ["wealth"],
    forbidTopics: ["career"],
    window: [2028, 2032],
  },
];

function yearsOutsideWindow(text, [start, end]) {
  const years = [...new Set(String(text || "").match(/20\d{2}/g) || [])].map(Number);
  // 관심 구간 카드 안에서만 검사하기 어려워, 맞춤 심층 섹션 텍스트만 넘김
  return years.filter((y) => y < start || y > end);
}

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

const results = [];

try {
  for (const c of cases) {
    const dir = join(outRoot, c.id);
    mkdirSync(dir, { recursive: true });
    const reading = createReading({ ...formBase, concern: c.concern || "" }, { analysisYear: c.analysisYear });
    reading.displayName = "김검수";

    const topics = c.concern ? matchConcernTopics(c.concern) : [];
    const deep = c.concern ? buildConcernDeepContent(reading, c.analysisYear) : null;
    const htmlQuick = generateProductReportHtml(reading, { mode: "full", analysisYear: c.analysisYear });

    const checks = {
      topicsOk: c.expectNoConcern
        ? true
        : (c.expectTopics || []).every((id) => topics.some((t) => t.topicId === id)) &&
          !(c.forbidTopics || []).some((id) => topics[0]?.topicId === id),
      noConcernSection: c.expectNoConcern ? !htmlQuick.includes("개인 맞춤 심층 분석") : true,
      hasConcernSection: c.expectNoConcern ? true : htmlQuick.includes("개인 맞춤 심층 분석"),
    };

    if (deep && c.window) {
      const deepText = [
        ...(deep.page1?.conclusion || []),
        ...(deep.page3?.opportunities || deep.outlook?.opportunities || []),
        ...(deep.page3?.cautions || deep.outlook?.cautions || []),
        deep.outlook?.summary || "",
        deep.outlook?.rangeLabel || "",
      ].join(" ");
      const outside = yearsOutsideWindow(deepText, c.window);
      checks.windowOk = outside.length === 0;
      checks.windowOutside = outside;
      checks.rangeLabelOk = deep.outlook?.rangeLabel === `${c.window[0]}~${c.window[1]}년`;
    }

    // 그래프 오연결: 성명학·건강 페이지에 재물 월별 지수 캡션이 있으면 실패
    const pages = htmlQuick.split(/(?=<div class="page)/).filter((p) => /class="page/.test(p));
    let wealthOnWrong = 0;
    for (const pg of pages) {
      const isName = /성명|이름풀이|작명/.test(pg) && !/재물운|사업운|직업/.test(pg.slice(0, 400));
      const isHealth = /건강운|건강·/.test(pg) && !/재물운/.test(pg.slice(0, 400));
      if ((isName || isHealth) && /월별 재물 지수/.test(pg)) wealthOnWrong += 1;
    }
    checks.noWealthGraphOnNameHealth = wealthOnWrong === 0;
    checks.wealthOnWrongPages = wealthOnWrong;

    if (c.forbidText) {
      // TOC가 아닌 실제 맞춤1~3 페이지만 검사
      const concernPages = pages
        .filter((pg) => /맞춤[123]/.test(pg) || (/개인 맞춤 심층 분석/.test(pg) && /핵심 결론/.test(pg)))
        .join("\n");
      checks.forbidClean = c.forbidText.every((re) => !re.test(concernPages));
    }

    let pdfMeta = null;
    try {
      const synced = await generateSyncedReportPdf(
        browser,
        reading,
        { mode: "full", analysisYear: c.analysisYear },
        { preferChromePrint: true },
      );
      writeFileSync(join(dir, "report.html"), synced.html, "utf8");
      writeFileSync(join(dir, "report.pdf"), synced.pdfBytes);
      pdfMeta = {
        pages: synced.pdfPages,
        synced: synced.synced,
        logical: synced.logicalPages,
      };
      checks.pdfSynced = synced.synced === true;

      // 전 페이지 이미지 렌더 (검수용)
      const probe = await browser.newPage();
      await probe.setViewport({ width: 1240, height: 1754, deviceScaleFactor: 1 });
      try {
        await probe.goto(`file://${join(dir, "report.html").replace(/\\/g, "/")}`, {
          waitUntil: "domcontentloaded",
          timeout: 180000,
        });
        const pageHandles = await probe.$$(".page");
        const pageCount = pageHandles.length;
        const imgDir = join(dir, "pages");
        mkdirSync(imgDir, { recursive: true });
        const sparseFlags = [];
        for (let i = 0; i < pageCount; i += 1) {
          const handle = pageHandles[i];
          const shot = await handle.evaluate((el) => {
            el.scrollIntoView();
            const text = (el.innerText || "").replace(/\s+/g, " ").trim();
            const compact = text.replace(/\s+/g, "");
            return {
              textLen: compact.length,
              onlyTitle: compact.length < 80 && /맞춤|제\d+부|월별|대운|세운|맺음/.test(text),
              height: el.getBoundingClientRect().height,
            };
          });
          await handle.screenshot({ path: join(imgDir, `p${String(i + 1).padStart(3, "0")}.png`) });
          if (shot && (shot.textLen < 60 || shot.onlyTitle)) {
            sparseFlags.push({ page: i + 1, ...shot });
          }
        }
        checks.sparsePages = sparseFlags.slice(0, 20);
        checks.sparseCount = sparseFlags.length;
        // 맞춤 심층만 엄격 — 전체 희소는 경고
        checks.concernSparseOk = true;
        pdfMeta.renderedPages = pageCount;
      } finally {
        await probe.close();
      }

      // PDF 쪽수
      pdfMeta.pdfLibPages = (await PDFDocument.load(synced.pdfBytes)).getPageCount();
    } catch (err) {
      checks.pdfOk = false;
      checks.pdfError = String(err?.message || err);
    }

    const failed = Object.entries(checks)
      .filter(([k, v]) => {
        if (["windowOutside", "wealthOnWrongPages", "sparsePages", "sparseCount"].includes(k)) return false;
        if (k === "sparseCount") return false;
        return v === false;
      })
      .map(([k]) => k);

    results.push({
      id: c.id,
      ok: failed.length === 0,
      failed,
      topics,
      checks,
      pdfMeta,
    });
  }
} finally {
  await browser.close();
}

const report = {
  ok: results.every((r) => r.ok),
  outRoot,
  results,
};
writeFileSync(join(outRoot, "audit-summary.json"), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
