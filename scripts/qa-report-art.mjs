/**
 * 오행 삽화·여백 개선 검증 (4상품)
 */
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import { listReportArtInventory } from "../src/lib/reportArt.js";
import { CONCERN_CUSTOM_TITLE } from "../src/lib/concernDeepReport.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp");
mkdirSync(outDir, { recursive: true });
const analysisYear = 2027;

const form = {
  surname: "박",
  given: "사례",
  gender: "male",
  calendar: "solar",
  year: 1985,
  month: 6,
  day: 18,
  hour: 10,
  minute: 0,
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
  gender: "female",
  calendar: "solar",
  year: 1987,
  month: 2,
  day: 9,
  hour: 8,
  minute: 0,
  unknownTime: false,
  yaja: true,
  status: "married",
  role: "owner",
};

const reading = createReading(form, { analysisYear });
reading.displayName = "박사례";

const inventory = listReportArtInventory();
const invOk = inventory.filter((x) => x.present);
const byEl = {};
for (const row of invOk) {
  byEl[row.element] = (byEl[row.element] || 0) + 1;
}

const products = {
  single: generateProductReportHtml(reading, { mode: "single", topicId: "wealth", analysisYear }),
  triple: generateProductReportHtml(reading, {
    mode: "triple",
    selected: ["wealth", "career", "marriage"],
    analysisYear,
  }),
  full: generateProductReportHtml(reading, { mode: "full", analysisYear }),
};
const dual = buildDualPackReports(form, partner, { analysisYear });
products.dual = dual.reports[0].html;

writeFileSync(resolve(outDir, "art-full.html"), products.full, "utf8");
writeFileSync(resolve(outDir, "art-single.html"), products.single, "utf8");

function artStats(html) {
  const kinds = [...html.matchAll(/data-art="([^"]+)"/g)].map((m) => m[1]);
  const sizes = [...html.matchAll(/data-art-size="([^"]+)"/g)].map((m) => m[1]);
  const pages = (html.match(/class="page/g) || []).length;
  const large = sizes.filter((s) => s === "large").length;
  const medium = sizes.filter((s) => s === "medium").length;
  const small = sizes.filter((s) => s === "small").length;
  const uniq = new Set(kinds);
  const consecutiveDup = kinds.some((k, i) => i > 0 && k === kinds[i - 1]);
  return {
    pages,
    artCount: kinds.length,
    uniqueArts: uniq.size,
    large,
    medium,
    small,
    consecutiveDup,
    hasConcern: html.includes(CONCERN_CUSTOM_TITLE),
    hasWealthDeep: /심층 · 재물|재물운 심층/.test(html),
    coverOk: /book-cover/.test(html) && /guest-name/.test(html),
    kb: Math.round(Buffer.byteLength(html, "utf8") / 1024),
  };
}

const stats = Object.fromEntries(Object.entries(products).map(([k, v]) => [k, artStats(v)]));

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

let pdfMeta = {};
let shots = [];
let coverGaps = { ok: false };
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 980, height: 1400, deviceScaleFactor: 1 });
  await page.setContent(products.full, { waitUntil: "domcontentloaded" });

  // cover overlap quick check
  coverGaps = await page.evaluate(() => {
    const name = document.querySelector(".guest-name");
    const gz = document.querySelector(".cover-meta .gz");
    if (!name || !gz) return { ok: false };
    const a = name.getBoundingClientRect();
    const b = gz.getBoundingClientRect();
    return { ok: a.bottom <= b.top - 2, gap: b.top - a.bottom };
  });

  // find art pages and screenshot 5+
  const artIndexes = await page.evaluate(() =>
    [...document.querySelectorAll(".page")].map((p, i) => ({
      i,
      hasArt: Boolean(p.querySelector("[data-art]")),
      title: (p.querySelector("h2")?.textContent || "").trim().slice(0, 40),
      size: p.querySelector("[data-art-size]")?.getAttribute("data-art-size") || "",
    })),
  );
  const pick = artIndexes.filter((x) => x.hasArt).slice(0, 6);
  for (const row of pick) {
    const handle = await page.evaluateHandle((idx) => document.querySelectorAll(".page")[idx], row.i);
    const el = handle.asElement();
    if (!el) continue;
    const path = resolve(outDir, `art-page-${row.i}-${row.size || "x"}.png`);
    await el.screenshot({ path });
    shots.push({ page: row.i, title: row.title, size: row.size, path });
  }

  // mobile
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.setContent(products.full, { waitUntil: "domcontentloaded" });
  const mobileArt = await page.$("[data-art]");
  if (mobileArt) await mobileArt.screenshot({ path: resolve(outDir, "art-mobile-sample.png") });

  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear },
    { preferChromePrint: true },
  );
  writeFileSync(resolve(outDir, "art-full.pdf"), synced.pdfBytes);
  pdfMeta = {
    synced: synced.synced === true,
    htmlPages: synced.logicalPages,
    pdfPages: synced.pdfPages,
    pdfKb: Math.round(synced.pdfBytes.length / 1024),
    htmlHasArt: /data-art=/.test(synced.html),
  };
} finally {
  await browser.close();
}

const checks = {
  inventoryCount: invOk.length >= 18,
  wood3: (byEl.wood || 0) >= 3,
  fire3: (byEl.fire || 0) >= 3,
  earth3: (byEl.earth || 0) >= 3,
  metal3: (byEl.metal || 0) >= 3,
  water3: (byEl.water || 0) >= 3,
  harmony3: (byEl.harmony || 0) >= 3,
  singleHasArt: stats.single.artCount >= 1,
  tripleHasArt: stats.triple.artCount >= 2,
  fullHasArt: stats.full.artCount >= 6,
  dualHasArt: stats.dual.artCount >= 6,
  fullLargeOrMedium: stats.full.large + stats.full.medium >= 3,
  noConsecutiveDup: !stats.full.consecutiveDup,
  concernKept: stats.full.hasConcern,
  wealthDeepKept: stats.full.hasWealthDeep,
  coverOk: coverGaps.ok,
  pdfSynced: pdfMeta.synced,
  pdfHasArt: pdfMeta.htmlHasArt,
  pageDeltaOk: Math.abs((pdfMeta.pdfPages || 0) - (pdfMeta.htmlPages || 0)) <= 12,
  shotsAtLeast5: shots.length >= 5,
};

const failed = Object.entries(checks).filter(([, v]) => v !== true).map(([k]) => k);
const report = {
  ok: failed.length === 0,
  failed,
  checks,
  byEl,
  inventoryPresent: invOk.length,
  stats,
  pdfMeta,
  coverGaps,
  shots,
  sizeCompare: {
    fullHtmlKb: stats.full.kb,
    fullPdfKb: pdfMeta.pdfKb,
  },
};

writeFileSync(resolve(outDir, "art-qa.json"), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
