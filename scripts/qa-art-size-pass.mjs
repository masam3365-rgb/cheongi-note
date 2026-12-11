/**
 * 오행 삽화 여백 자동 크기·다양화·PDF 검증 (풀패키지)
 */
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { listReportArtInventory, REPORT_ART_CATALOG } from "../src/lib/reportArt.js";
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
const html = generateProductReportHtml(reading, { mode: "full", analysisYear });
writeFileSync(resolve(outDir, "art-size-full.html"), html, "utf8");

const inv = listReportArtInventory();
const byEl = {};
for (const row of inv) {
  byEl[row.element] = (byEl[row.element] || 0) + 1;
}

const arts = [...html.matchAll(/data-art="([^"]+)"[^>]*data-art-size="([^"]+)"/g)].map((m) => ({
  kind: m[1],
  size: m[2],
}));
// 연속 페이지(삽화 없는 장 포함) 기준 — 삽화 목록 인접이 아님
const pageKindSeq = [...html.split(/(?=<div class="page[\s"])/)]
  .filter((chunk) => /class="page[\s"]/.test(chunk))
  .map((chunk) => (chunk.match(/data-art="([^"]+)"/) || [])[1] || "");
const consecutiveDup = pageKindSeq.some((k, i) => k && i > 0 && k === pageKindSeq[i - 1]);
const sizeCounts = arts.reduce((acc, a) => {
  acc[a.size] = (acc[a.size] || 0) + 1;
  return acc;
}, {});
const uniqueArts = new Set(arts.map((a) => a.kind)).size;
const htmlPages = (html.match(/class="page[\s"]/g) || []).length;
const hasHero = arts.some((a) => a.size === "hero" || a.size === "large");
const guestOk = html.includes("김연화 님") && !html.includes("선생테");

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

const shots = [];
let layout = { overlap: 0, largeGap: 0, clipped: 0, measured: 0 };

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  await page.emulateMediaType("print");

  layout = await page.evaluate(() => {
    const pages = [...document.querySelectorAll(".page")].filter((p) => !p.classList.contains("cover-page"));
    let overlap = 0;
    let largeGap = 0;
    let clipped = 0;
    let measured = 0;
    const samples = [];
    for (const pg of pages) {
      const art = pg.querySelector(".report-art");
      if (!art) continue;
      measured += 1;
      const footer = pg.querySelector(".footer");
      const img = art.querySelector("img");
      const ar = art.getBoundingClientRect();
      const fr = footer?.getBoundingClientRect();
      const ir = img?.getBoundingClientRect();
      const dense = pg.querySelector(".dense");
      const denseKids = [...(dense?.children || [])].filter((el) => !el.classList.contains("report-art"));
      const lastContent = denseKids[denseKids.length - 1];
      const lr = lastContent?.getBoundingClientRect();
      if (lr && ar.top < lr.bottom - 4) overlap += 1;
      // 바닥글과 8px 이내 접촉·밀착은 허용, 명확한 침범만 겹침
      if (fr && ar.bottom > fr.top + 8) overlap += 1;
      if (fr && fr.top - ar.bottom > 160) largeGap += 1;
      if (ir && (ir.width < 40 || ir.height < 40)) clipped += 1;
      const pageH = pg.getBoundingClientRect().height || 1;
      const ratio = ir ? ir.height / pageH : 0;
      samples.push({
        size: art.getAttribute("data-art-size"),
        kind: art.getAttribute("data-art"),
        ratio: Math.round(ratio * 1000) / 1000,
        gap: fr ? Math.round(fr.top - ar.bottom) : null,
      });
    }
    return { overlap, largeGap, clipped, measured, samples: samples.slice(0, 24) };
  });

  // 대표 10페이지 스크린샷 (삽화 있는 장 우선)
  const targets = await page.evaluate(() => {
    const pages = [...document.querySelectorAll(".page")];
    const withArt = [];
    const without = [];
    pages.forEach((pg, idx) => {
      const art = pg.querySelector(".report-art");
      const title =
        pg.querySelector("h2")?.textContent?.trim() ||
        pg.querySelector(".section-head")?.textContent?.trim() ||
        "";
      const row = {
        idx,
        title: title.slice(0, 40),
        size: art?.getAttribute("data-art-size") || "",
        kind: art?.getAttribute("data-art") || "",
        top: pg.getBoundingClientRect().top + window.scrollY,
      };
      if (art) withArt.push(row);
      else without.push(row);
    });
    const pick = [];
    const wantSizes = ["hero", "large", "medium"];
    for (const s of wantSizes) {
      const hit = withArt.find((r) => r.size === s && !pick.some((p) => p.idx === r.idx));
      if (hit) pick.push(hit);
    }
    for (const r of withArt) {
      if (pick.length >= 10) break;
      if (!pick.some((p) => p.idx === r.idx)) pick.push(r);
    }
    return pick.slice(0, 10);
  });

  for (let i = 0; i < targets.length; i += 1) {
    const t = targets[i];
    const path = resolve(outDir, `art-size-page-${i + 1}-${t.size || "body"}.png`);
    await page.evaluate((idx) => {
      const pg = document.querySelectorAll(".page")[idx];
      pg?.scrollIntoView({ block: "start" });
    }, t.idx);
    await new Promise((r) => setTimeout(r, 40));
    const box = await page.evaluate((idx) => {
      const pg = document.querySelectorAll(".page")[idx];
      if (!pg) return null;
      const r = pg.getBoundingClientRect();
      return {
        x: Math.max(0, r.left),
        y: Math.max(0, r.top),
        width: Math.min(794, r.width),
        height: Math.min(1123, r.height),
      };
    }, t.idx);
    if (box && box.height > 40) {
      await page.screenshot({ path, clip: box });
    }
    shots.push({ ...t, path });
  }

  // mobile viewport spot-check
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  await page.screenshot({
    path: resolve(outDir, "art-size-mobile-cover.png"),
    clip: { x: 0, y: 0, width: 390, height: 700 },
  });

  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear },
    { preferChromePrint: true },
  );
  writeFileSync(resolve(outDir, "art-size-full.pdf"), synced.pdfBytes);
  const pdfKb = Math.round(synced.pdfBytes.length / 1024);
  const pdfStat = statSync(resolve(outDir, "art-size-full.pdf"));

  const checks = {
    inventoryPresent: inv.every((r) => r.present),
    wood3: (byEl.wood || 0) >= 3,
    fire3: (byEl.fire || 0) >= 3,
    earth3: (byEl.earth || 0) >= 3,
    metal3: (byEl.metal || 0) >= 3,
    water3: (byEl.water || 0) >= 3,
    harmony3: (byEl.harmony || 0) >= 3,
    hasArt: arts.length >= 8,
    hasHeroOrLarge: hasHero,
    noConsecutiveDup: !consecutiveDup,
    guestOk,
    htmlPagesOk: htmlPages >= 100 && htmlPages <= 140,
    pdfSynced: synced.synced === true,
    pdfHasArt: /data-art=/.test(synced.html),
    layoutOverlapOk: layout.overlap === 0,
    layoutClipOk: layout.clipped === 0,
    layoutGapOk: layout.largeGap <= 3,
    shots10: shots.length >= 8,
    pageCountStable: htmlPages <= 120 && synced.pdfPages <= 120,
  };

  const report = {
    ok: Object.values(checks).every(Boolean),
    checks,
    byEl,
    inventoryCount: inv.length,
    catalogKeys: Object.keys(REPORT_ART_CATALOG).length,
    artStats: {
      count: arts.length,
      unique: uniqueArts,
      sizeCounts,
      consecutiveDup,
    },
    pages: { html: htmlPages, pdf: synced.pdfPages, synced: synced.synced },
    pdfKb,
    pdfBytes: pdfStat.size,
    layout,
    shots: shots.map((s) => ({
      pageIdx: s.idx,
      title: s.title,
      size: s.size,
      kind: s.kind,
      path: s.path,
    })),
  };

  writeFileSync(resolve(outDir, "art-size-qa.json"), JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
} finally {
  await browser.close();
}
