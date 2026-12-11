/**
 * 최종 검증 — tmp/ 만 사용. Commit 대상 아님.
 */
import { mkdirSync, writeFileSync, existsSync, rmSync, readFileSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { PDFDocument } from "pdf-lib";
import { createReading } from "../src/lib/reading.js";
import { generateFreeSixPageHtml } from "../src/lib/freeSixPageHtml.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import { PLANS, CUSTOM_CATALOG } from "../src/lib/customFortune.js";
import { matchConcernTopics } from "../src/lib/concernAdvice.js";
import { buildConcernDeepContent } from "../src/lib/concernDeepReport.js";
import { buildFormFromInput } from "../server/reportInput.mjs";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp/final-verify");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function extractToc(html) {
  const start = html.indexOf('<div class="toc">');
  if (start < 0) return "";
  let i = start + '<div class="toc">'.length;
  let depth = 1;
  while (i < html.length && depth > 0) {
    const o = html.indexOf("<div", i);
    const c = html.indexOf("</div>", i);
    if (c < 0) break;
    if (o >= 0 && o < c) {
      depth += 1;
      i = o + 4;
    } else {
      depth -= 1;
      i = c + 6;
    }
  }
  return html.slice(start, i);
}

const form = {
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
  concern: "2027년 금전적으로 안정되고 빚을 갚을 수 있나요?",
};

const reading = createReading(form, { analysisYear: 2027 });
reading.displayName = "김검수";

assert(PLANS.single.price === 8000, "single price");
assert(PLANS.triple.price === 19000, "triple price");
assert(PLANS.full.price === 29000, "full price");
assert(PLANS.dual.price === 55000, "dual price");

const topics = matchConcernTopics(form.concern);
assert(topics[0]?.topicId === "wealth", `wealth topic got ${topics[0]?.topicId}`);

const deep = buildConcernDeepContent(reading, 2027);
assert(deep?.page2?.monthLines?.length >= 12, "concern 12 months");
assert(deep?.outlook?.rangeLabel === "2027~2031년", "5yr range");
assert(/^핵심 답:/.test(deep.page1.conclusion[0] || ""), "direct answer first");
assert(deep.monthly?.axisLabel === "재물 지수", `axis ${deep.monthly?.axisLabel}`);
const bestMs = new Set((deep.monthly.best || []).map((m) => Number(m.month)));
const hardMs = new Set((deep.monthly.hard || []).map((m) => Number(m.month)));
assert([...bestMs].every((m) => !hardMs.has(m)), "best/hard month overlap");

const freeHtml = generateFreeSixPageHtml(reading);
assert((freeHtml.match(/class="page/g) || []).length === 6, "free 6p");

const fullHtml = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });
assert(/개인 맞춤 심층 분석/.test(fullHtml), "has concern");
assert(/맞춤1/.test(fullHtml) && /맞춤2/.test(fullHtml) && /맞춤3/.test(fullHtml), "3 concern");
assert(!/제9부\s*·\s*평생 대운/.test(fullHtml), "no stale 제9부 dayun title");
assert(/제15부\s*·\s*평생 대운/.test(fullHtml), "제15부 dayun title");
assert(!/궁합 다시 계산/.test(fullHtml), "no compat recalculate CTA");
assert(!/2인 궁합 입력란/.test(fullHtml), "no partner input CTA");
assert(/2인 종합/.test(fullHtml) || /정밀 궁합은/.test(fullHtml), "guides to dual pack");
assert(!/사업가으로/.test(fullHtml), "grammar");
assert(!/자획로/.test(fullHtml), "stroke particle");
assert(!/신년운세을/.test(fullHtml), "newyear particle");
assert(!/인생운세을/.test(fullHtml), "life fortune particle");
assert(!/개수\s*0로/.test(fullHtml), "count 0 particle");
assert(!/말전\s*해이/.test(fullHtml), "liuren hai particle");
assert(!/병진는/.test(fullHtml), "gz particle");
assert(!/초년\(1~30세\)와/.test(fullHtml), "early stage particle");
assert(!/61~이후세/.test(fullHtml), "late stage label");
assert(!/평생 총운\s*[·・]\s*평생 총운/.test(fullHtml), "lifetime title dup");
assert(/타고난 배우자운과 인연 궁합 성향/.test(fullHtml), "compat title");
assert(/일지\(배우자궁 참고\)는 (?!—)/.test(fullHtml), "spouse palace not dash");
assert(/계산 근거:/.test(fullHtml), "concern calc basis");
assert(/시기별 대응/.test(fullHtml), "concern timing response");
assert(/핵심 답:/.test(fullHtml), "concern direct answer in html");
assert(!/undefined년/.test(fullHtml), "no undefined year in yeonhwa");

// 월운·세운: 재물 전용과 종합이 라벨로 구분되는지, 주의 달이 세운 본문과 충돌 표현이 없는지
const y2027 = reading.yearFortune?.byYear?.[2027];
assert(y2027?.months?.length === 12, "12 months");
const wealthYearScore = reading.tenYear?.years?.find((y) => Number(y.year) === 2027)?.wealth?.score;
const overallYearScore = reading.tenYear?.years?.find((y) => Number(y.year) === 2027)?.score;
if (wealthYearScore != null && overallYearScore != null && wealthYearScore !== overallYearScore) {
  assert(/재물 전용/.test(fullHtml), "wealth dedicated label when scores differ");
}

const markers = ["타고난 본원", "재물운", "사업운", "직업", "노후", "결혼", "자녀", "가족", "성명", "건강", "여행", "궁합", "대운", "세운", "월운", "개운", "평생 총운", "맺음"];
for (const m of markers) assert(fullHtml.includes(m), `marker ${m}`);

const noConcern = createReading({ ...form, concern: "" }, { analysisYear: 2027 });
noConcern.displayName = "김검수";
const fullNo = generateProductReportHtml(noConcern, { mode: "full", analysisYear: 2027 });
assert(!/맞춤1/.test(fullNo), "no concern without question");

const a = buildFormFromInput({
  ...form,
  surname: "이",
  given: "하나",
  gender: "female",
  year: 1990,
  month: 5,
  day: 1,
  hour: 10,
  status: "married",
  role: "employee",
  concern: "",
});
const b = buildFormFromInput({
  surname: "박",
  given: "준호",
  gender: "male",
  calendar: "solar",
  year: 1987,
  month: 8,
  day: 20,
  hour: 14,
  minute: 30,
  status: "married",
  role: "owner",
  concern: "",
});
const dual = buildDualPackReports(a, b, { analysisYear: 2027 });
assert(dual.reports.length === 3, "dual 3");

writeFileSync(join(outDir, "full-wealth-2027.html"), fullHtml, "utf8");

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
let pdfInfo = null;
let layoutQa = null;
try {
  // preferMerged: 논리 1장=PDF 1쪽·바닥글 하단 고정 (크롬 분할로 인한 누락/겹침 방지)
  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear: 2027 },
    { preferMerged: true },
  );
  const pdfPath = join(outDir, "full-wealth-2027.pdf");
  writeFileSync(pdfPath, synced.pdfBytes);
  writeFileSync(join(outDir, "full-wealth-2027-synced.html"), synced.html, "utf8");
  const pdfLibPages = (await PDFDocument.load(synced.pdfBytes)).getPageCount();

  const imgDir = join(outDir, "pages");
  mkdirSync(imgDir, { recursive: true });
  const probe = await browser.newPage();
  await probe.setViewport({ width: 1240, height: 1754, deviceScaleFactor: 1 });
  try {
    await probe.goto(`file://${join(outDir, "full-wealth-2027-synced.html").replace(/\\/g, "/")}`, {
      waitUntil: "domcontentloaded",
      timeout: 180000,
    });
    const handles = await probe.$$(".page");
    const sparse = [];
    const orphanTitles = [];
    const dayunHits = [];
    const footerIssues = [];
    for (let i = 0; i < handles.length; i += 1) {
      const handle = handles[i];
      const meta = await handle.evaluate((el) => {
        const text = (el.innerText || "").replace(/\s+/g, " ").trim();
        const compact = text.replace(/\s+/g, "");
        const hasHead = !!el.querySelector(".section-head");
        const hasCard = !!el.querySelector(".card, .evidence, .table-block, table");
        const visuals = [...el.querySelectorAll("[data-visual]")].map((n) => n.getAttribute("data-visual"));
        const isCover = el.classList.contains("cover-page");
        const footer = el.querySelector(".footer");
        const pageBox = el.getBoundingClientRect();
        const footBox = footer ? footer.getBoundingClientRect() : null;
        const dense = el.querySelector(".dense");
        const denseBox = dense ? dense.getBoundingClientRect() : null;
        const footerMissing =
          !isCover && (!footer || !String(footer.innerText || "").trim());
        const contentBelowFooter =
          !isCover && footBox && denseBox ? denseBox.bottom > footBox.bottom + 2 : false;
        return {
          textLen: compact.length,
          hasHead,
          hasCard,
          visuals,
          isCover,
          onlyTitle: hasHead && !hasCard && compact.length < 100,
          monthish: /월운|month-pack|\d+\s*~\s*\d+\s*월/.test(text),
          footerMissing,
          contentBelowFooter,
          footerText: footer ? String(footer.innerText || "").trim() : "",
          pageH: Math.round(pageBox.height),
          footBottom: footBox ? Math.round(footBox.bottom - pageBox.top) : null,
        };
      });
      await handle.screenshot({ path: join(imgDir, `p${String(i + 1).padStart(3, "0")}.png`) });
      if (!meta.isCover && meta.textLen < 70) sparse.push({ page: i + 1, ...meta });
      if (meta.onlyTitle) orphanTitles.push({ page: i + 1, textLen: meta.textLen });
      if (meta.monthish && meta.visuals.includes("dayun")) dayunHits.push(i + 1);
      if (meta.footerMissing || meta.contentBelowFooter) {
        footerIssues.push({
          page: i + 1,
          footerMissing: meta.footerMissing,
          contentBelowFooter: meta.contentBelowFooter,
          footerText: meta.footerText,
        });
      }
    }
    layoutQa = {
      renderedPages: handles.length,
      sparseCount: sparse.length,
      sparse: sparse.slice(0, 25),
      orphanTitles,
      dayunOnMonthPages: dayunHits,
      footerIssues,
      coverSays: (await probe.$eval("body", (el) => el.innerText)).match(/전체\s*(\d+)\s*페이지/)?.[1] || null,
    };
  } finally {
    await probe.close();
  }

  pdfInfo = {
    path: pdfPath,
    pdfPages: synced.pdfPages,
    pdfLibPages,
    logicalPages: synced.logicalPages,
    synced: synced.synced,
    exists: existsSync(pdfPath),
    bytes: synced.pdfBytes.length,
  };
} finally {
  await browser.close();
}

assert(pdfInfo?.synced, `pdf synced ${JSON.stringify(pdfInfo)}`);
assert(layoutQa?.orphanTitles?.length === 0, `orphan ${JSON.stringify(layoutQa?.orphanTitles)}`);
assert(layoutQa?.dayunOnMonthPages?.length === 0, `dayun on month ${layoutQa?.dayunOnMonthPages}`);
assert(
  (layoutQa?.footerIssues || []).length === 0,
  `footer issues ${JSON.stringify(layoutQa?.footerIssues)}`,
);
assert(Number(pdfInfo.pdfLibPages) === Number(pdfInfo.logicalPages), `pdf===logical ${JSON.stringify(pdfInfo)}`);
assert(Number(layoutQa?.renderedPages) === Number(pdfInfo.pdfLibPages), "render===pdf");
const syncedHtml = readFileSync(join(outDir, "full-wealth-2027-synced.html"), "utf8");
assert(/재물 전용|재물 지수/.test(syncedHtml || fullHtml), "wealth score labeled");
// 신년 장에 관계 전용 10년 그래프가 끼지 않았는지
assert(
  !/심층 신년운세[\s\S]{0,12000}yeartheme-love/.test(syncedHtml),
  "no love-year chart under newyear section",
);
assert(
  (syncedHtml.match(/상대 생년월일시가 없어/g) || []).length <= 1,
  "partner-missing notice at most once",
);
const tocNos = [...extractToc(syncedHtml).matchAll(/toc-page-no">(\d+)/g)].map((m) => Number(m[1]));
assert(tocNos.length >= 15, "toc nos");
assert(Math.max(...tocNos) === Number(pdfInfo.pdfLibPages), "toc max = pdf");
if (layoutQa?.coverSays) {
  assert(String(layoutQa.coverSays) === String(pdfInfo.pdfLibPages), "cover = pdf");
}
// 토정 세수: 출생 년지 진(辰)=5 (1988) — 엔진 규칙 유지
assert(/세수 5/.test(syncedHtml) || /세수\s*5/.test(fullHtml), "tojeong yearNum 5 for 진");

const report = {
  ok: true,
  prices: {
    single: PLANS.single.price,
    triple: PLANS.triple.price,
    full: PLANS.full.price,
    dual: PLANS.dual.price,
  },
  catalogCount: CUSTOM_CATALOG.length,
  topics,
  freePages: 6,
  fullHtmlPages: (fullHtml.match(/class="page/g) || []).length,
  fullNoConcernPages: (fullNo.match(/class="page/g) || []).length,
  dualKeys: dual.reports.map((r) => r.key),
  concernChecks: {
    directAnswer: deep.page1.conclusion[0],
    axisLabel: deep.monthly.axisLabel,
    bestMonths: (deep.monthly.best || []).map((m) => m.month),
    hardMonths: (deep.monthly.hard || []).map((m) => m.month),
  },
  pdfInfo,
  layoutQa,
};
writeFileSync(join(outDir, "verify-summary.json"), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
