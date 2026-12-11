/**
 * 고객 성명·호칭 표기 QA — 「김연화 님」통일, 선생테/호칭 중복 금지, PDF 출력 확인
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import {
  plainGuestName,
  guestHonorific,
  coverGuestNameBlock,
  plainGuestHanja,
} from "../src/lib/guestName.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp");
mkdirSync(outDir, { recursive: true });
const analysisYear = 2027;

// —— unit ——
assert.equal(plainGuestName("김연화"), "김연화");
assert.equal(plainGuestName("김연화님"), "김연화");
assert.equal(plainGuestName("김연화 님"), "김연화");
assert.equal(plainGuestName("김연화선생님"), "김연화");
assert.equal(plainGuestName("김연화선생"), "김연화");
assert.equal(plainGuestName("손님"), "손님"); // 이름 자체가 님으로 끝남
assert.equal(guestHonorific("김연화"), "김연화 님");
assert.equal(guestHonorific("김연화님"), "김연화 님");
assert.equal(guestHonorific("김연화선생님"), "김연화 님");
assert.equal(plainGuestHanja("金蓮花"), "金蓮花");
assert.equal(
  coverGuestNameBlock({ displayName: "김연화", hanja: "金蓮花" }, (s) => s),
  `<span class="guest-name-text">김연화 님</span><span class="guest-hanja">金蓮花</span>`,
);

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
  surnameHanja: "李",
  givenHanja: "相對",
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
  role: "employee",
};

const reading = createReading(form, { analysisYear });
assert.equal(reading.displayName, "김연화");
assert.equal(reading.hanja, "金蓮花");

const single = generateProductReportHtml(reading, {
  mode: "single",
  topicId: "wealth",
  analysisYear,
});
const full = generateProductReportHtml(reading, { mode: "full", analysisYear });
const dual = buildDualPackReports(form, partner, { analysisYear });
const dualCompat = dual.reports[2].html;

const checks = {
  readingName: reading.displayName === "김연화",
  readingHanja: reading.hanja === "金蓮花",
  coverHonorific: /guest-name-text">김연화 님</.test(full),
  coverHanjaSeparate: /guest-hanja">金蓮花</.test(full),
  headerHonorific: full.includes("천기노트 | 김연화 님 맞춤 리포트"),
  noBadTe: !full.includes("선생테") && !full.includes("先生試") && !full.includes("연화선생테"),
  noDoubleNim: !full.includes("님 님") && !/김연화님\s*님/.test(full),
  concernUsesName: full.includes("김연화 님"),
  singleOk: single.includes("김연화 님") && single.includes("金蓮花"),
  dualCompatBoth:
    dualCompat.includes("김연화 님") && dualCompat.includes("이상대 님"),
  dualCompatNoPlus: !dualCompat.includes("김연화+이상대"),
};

writeFileSync(resolve(outDir, "guest-name-full.html"), full, "utf8");
writeFileSync(resolve(outDir, "guest-name-compat.html"), dualCompat, "utf8");

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  await page.setContent(full, { waitUntil: "domcontentloaded" });
  const coverText = await page.evaluate(() => document.querySelector(".guest-name")?.textContent || "");
  const headerText = await page.evaluate(() => document.querySelector(".report-header")?.textContent || "");
  checks.coverTextOk = /김연화\s*님/.test(coverText) && /金蓮花/.test(coverText) && !/선생테/.test(coverText);
  checks.headerTextOk = /김연화\s*님/.test(headerText) && !/선생테/.test(headerText);
  await page.screenshot({
    path: resolve(outDir, "guest-name-cover.png"),
    clip: { x: 0, y: 0, width: 794, height: 700 },
  });

  await page.setContent(dualCompat, { waitUntil: "domcontentloaded" });
  const compatCover = await page.evaluate(() => document.querySelector(".guest-name")?.textContent || "");
  checks.compatCoverOk =
    /김연화\s*님/.test(compatCover) && /이상대\s*님/.test(compatCover) && !/선생테/.test(compatCover);
  await page.screenshot({
    path: resolve(outDir, "guest-name-compat-cover.png"),
    clip: { x: 0, y: 0, width: 794, height: 700 },
  });

  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear },
    { preferChromePrint: true },
  );
  writeFileSync(resolve(outDir, "guest-name-full.pdf"), synced.pdfBytes);
  writeFileSync(resolve(outDir, "guest-name-full-synced.html"), synced.html, "utf8");
  checks.pdfSynced = synced.synced === true;
  checks.pdfHasHonorific = synced.html.includes("김연화 님");
  checks.pdfNoBadTe = !synced.html.includes("선생테") && !synced.html.includes("先生試");
  checks.pdfPages = synced.pdfPages;
} finally {
  await browser.close();
}

const failed = Object.entries(checks).filter(([k, v]) => {
  if (k === "pdfPages") return typeof v !== "number" || v < 1;
  return v !== true;
});

const report = { ok: failed.length === 0, failed: failed.map(([k]) => k), checks };
writeFileSync(resolve(outDir, "guest-name-qa.json"), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
