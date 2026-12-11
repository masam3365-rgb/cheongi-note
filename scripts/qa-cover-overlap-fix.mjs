/**
 * 유료 PDF 표지: 이름·원국·일간·작성일 겹침 방지 + 4상품 표지·맞춤질문 검증
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml, coverPlanLabel } from "../src/lib/productReportHtml.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import { CONCERN_CUSTOM_TITLE } from "../src/lib/concernDeepReport.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp");
mkdirSync(outDir, { recursive: true });
const analysisYear = 2027;

const form = {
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
};

const partner = {
  surname: "이",
  given: "상대",
  gender: "male",
  calendar: "solar",
  year: 1986,
  month: 9,
  day: 2,
  hour: 14,
  minute: 0,
  unknownTime: false,
  yaja: true,
  status: "married",
  role: "owner",
};

function rectsOverlap(a, b, pad = 2) {
  if (!a || !b) return false;
  return !(
    a.right <= b.left + pad ||
    b.right <= a.left + pad ||
    a.bottom <= b.top + pad ||
    b.bottom <= a.top + pad
  );
}

async function measureCover(page, html) {
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  await page.emulateMediaType("screen");
  return page.evaluate(() => {
    const cover = document.querySelector(".page.cover-page .book-cover");
    const name = document.querySelector(".guest-name");
    const meta = document.querySelector(".cover-meta-lines");
    const gz = document.querySelector(".cover-meta .gz");
    const note = document.querySelector(".cover-meta .note");
    const foot = document.querySelector(".cover-foot");
    const brand = document.querySelector(".cover-center .brand");
    const product = document.querySelector(".cover-product");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        top: r.top,
        left: r.left,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
        text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80),
      };
    };
    const sparse = [...document.querySelectorAll(".page")].filter((p) => {
      if (p.classList.contains("cover-page")) return false;
      const dense = p.querySelector(".dense");
      const t = (dense?.innerText || p.innerText || "").replace(/\s+/g, "");
      return t.length < 40;
    }).length;
    return {
      cover: box(cover),
      name: box(name),
      meta: box(meta),
      gz: box(gz),
      note: box(note),
      foot: box(foot),
      brand: box(brand),
      product: box(product),
      pageCount: document.querySelectorAll(".page").length,
      sparsePages: sparse,
      nameText: name?.textContent || "",
      gzText: gz?.textContent || "",
      productText: product?.textContent || "",
      hasConcernTitle: (document.body.innerText || "").includes("가장 궁금한 질문에 대한 맞춤 풀이"),
      hasEight:
        (document.body.innerText || "").includes("1. 고객이 직접 작성한 질문") &&
        (document.body.innerText || "").includes("8. 종합 답변"),
    };
  });
}

function assertNoOverlap(m, label) {
  const fails = [];
  if (!m.name || !m.gz || !m.meta || !m.note) fails.push("missing-nodes");
  if (rectsOverlap(m.name, m.gz)) fails.push("name-gz");
  if (rectsOverlap(m.name, m.note)) fails.push("name-note");
  if (rectsOverlap(m.name, m.foot)) fails.push("name-foot");
  if (rectsOverlap(m.meta, m.gz)) fails.push("meta-gz");
  if (rectsOverlap(m.meta, m.note)) fails.push("meta-note");
  if (m.name && m.foot && m.name.bottom > m.foot.top - 1) fails.push("name-below-foot");
  if (m.name && m.name.width > 0 && m.name.height < 20) fails.push("name-clipped");
  if (m.gz && /[\u4e00-\u9fff]/.test(m.gzText) === false && !m.gzText.trim()) fails.push("gz-empty");
  return { label, ok: fails.length === 0, fails, ...m };
}

const reading = createReading(form, { analysisYear });
reading.displayName = `${form.surname}${form.given}`;
reading.hanja = `${form.surnameHanja}${form.givenHanja}`;

const products = {
  single: generateProductReportHtml(reading, {
    mode: "single",
    topicId: "wealth",
    analysisYear,
  }),
  triple: generateProductReportHtml(reading, {
    mode: "triple",
    selected: ["wealth", "career", "marriage"],
    analysisYear,
  }),
  full: generateProductReportHtml(reading, { mode: "full", analysisYear }),
};

const dual = buildDualPackReports(form, partner, { analysisYear });
products.dualA = dual.reports[0].html;
products.dualCompat = dual.reports[2].html;

writeFileSync(resolve(outDir, "cover-fix-single.html"), products.single, "utf8");
writeFileSync(resolve(outDir, "cover-fix-triple.html"), products.triple, "utf8");
writeFileSync(resolve(outDir, "cover-fix-full.html"), products.full, "utf8");
writeFileSync(resolve(outDir, "cover-fix-dual.html"), products.dualA, "utf8");

const labelChecks = {
  single: products.single.includes("8,000원"),
  triple: products.triple.includes("19,000원"),
  full: products.full.includes("29,000원"),
  dual: products.dualA.includes("55,000원"),
  dualCompat: products.dualCompat.includes("55,000원"),
  coverPlanDual: coverPlanLabel("dual").includes("55,000"),
  guestName: products.single.includes("김연화 님") && products.single.includes("金蓮花"),
  noBadHonorific: !products.single.includes("선생테") && !products.single.includes("先生試"),
  dualCompatNames:
    products.dualCompat.includes("김연화 님") && products.dualCompat.includes("이상대 님"),
  concernFull: products.full.includes(CONCERN_CUSTOM_TITLE),
  concernEight: products.full.includes("1. 고객이 직접 작성한 질문") && products.full.includes("8. 종합 답변"),
  sampleBannerAbsent: !products.full.includes("샘플 보고서 · 가상 인물"),
};

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

const overlapResults = {};
try {
  const page = await browser.newPage();

  // PC width
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  for (const [key, html] of Object.entries({
    single: products.single,
    triple: products.triple,
    full: products.full,
    dual: products.dualA,
  })) {
    const m = await measureCover(page, html);
    overlapResults[`pc_${key}`] = assertNoOverlap(m, `pc_${key}`);
    await page.screenshot({
      path: resolve(outDir, `cover-fix-pc-${key}.png`),
      clip: { x: 0, y: 0, width: 800, height: 700 },
    });
  }

  // Mobile width
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  for (const [key, html] of Object.entries({
    single: products.single,
    full: products.full,
  })) {
    const m = await measureCover(page, html);
    overlapResults[`mobile_${key}`] = assertNoOverlap(m, `mobile_${key}`);
    await page.screenshot({
      path: resolve(outDir, `cover-fix-mobile-${key}.png`),
      clip: { x: 0, y: 0, width: 390, height: 640 },
    });
  }

  // Print media A4-ish
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  await page.emulateMediaType("print");
  {
    const m = await measureCover(page, products.full);
    // re-measure under print
    await page.setContent(products.full, { waitUntil: "domcontentloaded" });
    await page.emulateMediaType("print");
    const printM = await page.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
      };
      return {
        name: box(".guest-name"),
        meta: box(".cover-meta-lines"),
        gz: box(".cover-meta .gz"),
        note: box(".cover-meta .note"),
        foot: box(".cover-foot"),
        nameText: document.querySelector(".guest-name")?.textContent || "",
        gzText: document.querySelector(".cover-meta .gz")?.textContent || "",
      };
    });
    overlapResults.print_full = assertNoOverlap(printM, "print_full");
  }

  // PDF sync for full (concern + page count)
  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear },
    { preferChromePrint: true },
  );
  writeFileSync(resolve(outDir, "cover-fix-full-synced.html"), synced.html, "utf8");
  writeFileSync(resolve(outDir, "cover-fix-full.pdf"), synced.pdfBytes);

  labelChecks.pdfSynced = synced.synced === true;
  labelChecks.pdfHasConcern = synced.html.includes(CONCERN_CUSTOM_TITLE);
  labelChecks.pdfPagesPositive = synced.pdfPages > 20;
  labelChecks.screenPages = overlapResults.pc_full?.pageCount || 0;
  labelChecks.pdfPages = synced.pdfPages;
  labelChecks.sparsePcFull = overlapResults.pc_full?.sparsePages ?? -1;
  labelChecks.sparseOk = (overlapResults.pc_full?.sparsePages ?? 99) <= 2;
} finally {
  await browser.close();
}

const overlapFailed = Object.values(overlapResults).filter((r) => !r.ok);
const labelIgnore = new Set(["screenPages", "pdfPages", "sparsePcFull"]);
const labelFailed = Object.entries(labelChecks).filter(([k, v]) => {
  if (labelIgnore.has(k)) return false;
  return v !== true;
});

const report = {
  ok: overlapFailed.length === 0 && labelFailed.length === 0,
  overlapFailed: overlapFailed.map((r) => ({ label: r.label, fails: r.fails })),
  labelFailed: labelFailed.map(([k]) => k),
  labelChecks,
  overlapSummary: Object.fromEntries(
    Object.entries(overlapResults).map(([k, v]) => [
      k,
      { ok: v.ok, fails: v.fails, pages: v.pageCount, sparse: v.sparsePages },
    ]),
  ),
};

writeFileSync(resolve(outDir, "cover-fix-qa.json"), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
