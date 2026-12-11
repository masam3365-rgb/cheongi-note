/**
 * 117페이지 풀패키지 — 실제 렌더 여백 측정·보정·PDF·대표 샷
 */
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { listReportArtInventory } from "../src/lib/reportArt.js";
import { fitReportArtHeights } from "./lib/fitReportArtHeights.mjs";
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

const reading = createReading(form, { analysisYear });
let html = generateProductReportHtml(reading, { mode: "full", analysisYear });
writeFileSync(resolve(outDir, "gap-fit-before.html"), html, "utf8");

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

const PX_PER_MM = 96 / 25.4;

async function measureGaps(docHtml) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
    await page.setContent(docHtml, { waitUntil: "domcontentloaded" });
    await page.emulateMediaType("print");
    return await page.evaluate((PX_PER_MM) => {
      const pages = [...document.querySelectorAll(".page")];
      const rows = [];
      pages.forEach((pg, idx) => {
        if (pg.classList.contains("cover-page")) return;
        const footer = pg.querySelector(".footer");
        const dense = pg.querySelector(".dense");
        if (!footer || !dense) return;
        const art = dense.querySelector(".report-art");
        const fr = footer.getBoundingClientRect();
        const pageH = pg.getBoundingClientRect().height || 1;
        let bottom;
        if (art) bottom = art.getBoundingClientRect().bottom;
        else {
          const kids = [...dense.children];
          const last = kids[kids.length - 1];
          bottom = last ? last.getBoundingClientRect().bottom : dense.getBoundingClientRect().bottom;
        }
        const gapPx = fr.top - bottom;
        const gapMm = gapPx / PX_PER_MM;
        rows.push({
          page: idx + 1,
          gapMm: Math.round(gapMm * 10) / 10,
          gapRatio: Math.round((gapPx / pageH) * 1000) / 1000,
          hasArt: Boolean(art),
          artSize: art?.getAttribute("data-art-size") || "",
          artKind: art?.getAttribute("data-art") || "",
          title: (pg.querySelector("h2")?.textContent || "").trim().slice(0, 40),
        });
      });
      const bad = rows.filter((r) => r.gapMm > 22 || (!r.hasArt && r.gapRatio > 0.32));
      return {
        pages: rows.length + 1,
        artCount: rows.filter((r) => r.hasArt).length,
        badCount: bad.length,
        bad: bad.slice(0, 60),
        avgGapArt: (() => {
          const a = rows.filter((r) => r.hasArt);
          if (!a.length) return null;
          return Math.round((a.reduce((s, r) => s + r.gapMm, 0) / a.length) * 10) / 10;
        })(),
      };
    }, PX_PER_MM);
  } finally {
    await page.close();
  }
}

try {
  const before = await measureGaps(html);
  const fitted = await fitReportArtHeights(browser, html);
  html = fitted.html;
  writeFileSync(resolve(outDir, "gap-fit-after.html"), html, "utf8");
  const after = await measureGaps(html);

  // 대표 샷 — 문제였던 페이지 번호대 + hero/large
  const shotPage = await browser.newPage();
  await shotPage.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  await shotPage.setContent(html, { waitUntil: "domcontentloaded" });
  await shotPage.emulateMediaType("print");
  const targets = await shotPage.evaluate(() => {
    const pages = [...document.querySelectorAll(".page")];
    const wantIdx = new Set();
    // 사용자 지정 근처 + 삽화 있는 다양한 장
    [33, 34, 60, 61, 70, 71, 72, 5, 6, 16].forEach((n) => wantIdx.add(n - 1));
    const out = [];
    pages.forEach((pg, i) => {
      const art = pg.querySelector(".report-art");
      const title = (pg.querySelector("h2")?.textContent || "").trim().slice(0, 36);
      if (wantIdx.has(i) || (art && out.length < 12)) {
        out.push({
          i,
          page: i + 1,
          title,
          size: art?.getAttribute("data-art-size") || "",
          kind: art?.getAttribute("data-art") || "",
          hasArt: Boolean(art),
        });
      }
    });
    // 우선순위: 지정 페이지 먼저
    out.sort((a, b) => {
      const pa = wantIdx.has(a.i) ? 0 : 1;
      const pb = wantIdx.has(b.i) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return a.i - b.i;
    });
    const uniq = [];
    for (const row of out) {
      if (uniq.some((u) => u.i === row.i)) continue;
      uniq.push(row);
      if (uniq.length >= 10) break;
    }
    return uniq;
  });

  const shots = [];
  for (let n = 0; n < targets.length; n += 1) {
    const t = targets[n];
    await shotPage.evaluate((idx) => {
      document.querySelectorAll(".page")[idx]?.scrollIntoView({ block: "start" });
    }, t.i);
    await new Promise((r) => setTimeout(r, 60));
    const handle = await shotPage.evaluateHandle(
      (idx) => document.querySelectorAll(".page")[idx],
      t.i,
    );
    const el = handle.asElement();
    const file = resolve(
      outDir,
      `gap-fit-p${t.page}-${t.size || "empty"}-${t.kind || "none"}.png`,
    );
    if (el) await el.screenshot({ path: file });
    shots.push({ ...t, path: file });
  }
  await shotPage.close();

  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear },
    { preferChromePrint: true },
  );
  writeFileSync(resolve(outDir, "gap-fit-full.pdf"), synced.pdfBytes);
  writeFileSync(resolve(outDir, "gap-fit-full-synced.html"), synced.html, "utf8");

  const inv = listReportArtInventory();
  const byEl = {};
  for (const row of inv) byEl[row.element] = (byEl[row.element] || 0) + 1;

  const htmlPages = (html.match(/class="page[\s"]/g) || []).length;
  const checks = {
    inventoryOk: inv.every((r) => r.present) && inv.length >= 28,
    beforeBadHigh: before.badCount >= 10,
    afterImproved: after.badCount < before.badCount,
    afterArtMore: after.artCount >= before.artCount,
    // getBoundingClientRect 갭 + CSS margin-bottom(14mm) ≈ 시각 여백 10~20mm
    avgGapOk: after.avgGapArt != null && after.avgGapArt >= 3 && after.avgGapArt <= 22,
    noOverlap: after.avgGapArt == null || after.avgGapArt >= 0,
    sparseCleared: after.badCount <= 8,
    pageCountOk: htmlPages >= 110 && htmlPages <= 125,
    pdfSynced: synced.synced === true,
    pdfPagesOk: synced.pdfPages >= 110 && synced.pdfPages <= 125,
    guestOk: html.includes("김연화 님") && !html.includes("선생테"),
    concernOk: /가장 궁금한 질문|맞춤 풀이/.test(html),
    shots10: shots.length >= 8,
  };

  const report = {
    ok: Object.values(checks).every(Boolean),
    checks,
    fitStats: fitted.stats,
    before: {
      badCount: before.badCount,
      artCount: before.artCount,
      avgGapArt: before.avgGapArt,
      sampleBad: before.bad.slice(0, 15),
    },
    after: {
      badCount: after.badCount,
      artCount: after.artCount,
      avgGapArt: after.avgGapArt,
      remainingBad: after.bad,
    },
    pages: { html: htmlPages, pdf: synced.pdfPages },
    pdfKb: Math.round(synced.pdfBytes.length / 1024),
    pdfBytes: statSync(resolve(outDir, "gap-fit-full.pdf")).size,
    inventory: { count: inv.length, byEl },
    shots,
  };

  writeFileSync(resolve(outDir, "gap-fit-qa.json"), JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
} finally {
  await browser.close();
}
