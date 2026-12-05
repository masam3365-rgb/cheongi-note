/**
 * 배포 전 최종 검증 (P0~P3 + 보호 항목)
 */
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createReading } from "../src/lib/reading.js";
import { generateFreeSixPageHtml } from "../src/lib/freeSixPageHtml.js";
import {
  normalizeStatus,
  normalizeRole,
  isPartneredStatus,
  STATUS_OPTIONS,
  ROLE_OPTIONS,
  readProfile,
} from "../src/lib/profile.js";
import { CUSTOM_CATALOG, PLANS, PLAN_DETAILS } from "../src/lib/customFortune.js";
import { buildDualPackReports, assertDistinctPersons } from "../src/lib/dualPackReport.js";
import { buildFormFromInput } from "../server/reportInput.mjs";
import { buildPaidReport } from "../server/buildPaidReport.mjs";
import { sanitizeConcern } from "../src/lib/concernAdvice.js";
import { YEONHWA_VIDEOS } from "../src/lib/yeonhwaVideos.js";
import { BIRTH_MEMORY_KEY } from "../src/lib/birthMemory.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const outDir = resolve(root, "output/final-deploy-qa");
mkdirSync(outDir, { recursive: true });

const results = [];
function check(id, cond, detail = "") {
  results.push({ id, ok: Boolean(cond), detail });
  if (!cond) console.error(`FAIL ${id}: ${detail}`);
  else console.log(`OK   ${id}${detail ? ` — ${detail}` : ""}`);
}

// 1–3 prices & dual catalog
check("price-8k", PLANS.single.price === 8000);
check("price-19k", PLANS.triple.price === 19000);
check("price-29k", PLANS.full.price === 29000);
check("price-55k", PLANS.dual.price === 55000);
check("dual-label", /2인 종합/.test(PLANS.dual.label));
check("dual-detail", Boolean(PLAN_DETAILS.dual?.lead));

// Customer UI source contains 55k
const paidCta = readFileSync(resolve(root, "src/components/PaidPdfCta.jsx"), "utf8");
const shop = readFileSync(resolve(root, "src/components/CustomFortuneSystem.jsx"), "utf8");
check("cta-55k", paidCta.includes("55,000") || paidCta.includes("dual"), "PaidPdfCta dual");
check("cta-market", /당근/.test(paidCta) && /크몽/.test(paidCta));
check("shop-55k", shop.includes("PLANS.dual") && shop.includes("55,000"));
check("sample-link", paidCta.includes("/samples/paid-report-sample.html"));

// 4 free 6p PDF
const form = {
  surname: "김",
  given: "민수",
  gender: "male",
  calendar: "solar",
  year: 1988,
  month: 3,
  day: 12,
  hour: 9,
  minute: 0,
  status: "dating",
  role: "student",
  concern: "올해 이직이 맞을지 궁금합니다",
};
const reading = createReading(form);
const freeHtml = generateFreeSixPageHtml(reading, { analysisYear: reading.yearFortune.defaultYear });
const freePages = (freeHtml.match(/class="page/g) || []).length;
check("free-6p", freePages === 6, `${freePages} pages`);
check("free-charset", freeHtml.includes('charset="UTF-8"') || freeHtml.includes("charset=UTF-8"));
check("free-hangul", /천기노트|성격|오행|신년|재물/.test(freeHtml));
check("free-no-mojibake", !/Ã.|Â.|ì.|ê.|ë./.test(freeHtml.slice(0, 2000)));
writeFileSync(resolve(outDir, "free-six.html"), freeHtml, "utf8");

// 5 sample
const samplePath = resolve(root, "public/samples/paid-report-sample.html");
check("sample-exists", existsSync(samplePath));
if (existsSync(samplePath)) {
  const sample = readFileSync(samplePath, "utf8");
  check("sample-banner", sample.includes("샘플"));
  check("sample-pages", (sample.match(/class="page/g) || []).length >= 5);
}

// 6–7 dual pack 2027 distinct
const a = buildFormFromInput({
  surname: "이",
  given: "하나",
  surnameHanja: "李",
  givenHanja: "荷娜",
  gender: "female",
  calendar: "solar",
  year: 1990,
  month: 5,
  day: 18,
  hour: 10,
  minute: 30,
  status: "married",
  role: "employee",
});
const b = buildFormFromInput({
  surname: "박",
  given: "준호",
  surnameHanja: "朴",
  givenHanja: "俊浩",
  gender: "male",
  calendar: "solar",
  year: 1987,
  month: 8,
  day: 20,
  hour: 14,
  minute: 30,
  status: "single",
  role: "owner",
});
let dualOk = false;
try {
  assertDistinctPersons(a, b);
  const dual = buildDualPackReports(a, b, { analysisYear: 2027 });
  dualOk = dual.reports.length === 3;
  check("dual-3", dualOk, dual.reports.map((r) => `${r.key}:${r.pages}`).join(", "));
  check("dual-year", dual.analysisYear === 2027);
  check("dual-names", dual.reports[0].displayName.includes("하나") && dual.reports[1].displayName.includes("준호"));
  check("dual-pillars-diff", dual.reports[0].pillars !== dual.reports[1].pillars);
  check(
    "dual-html-no-mix-a",
    dual.reports[0].html.includes("이하나") && !dual.reports[0].html.includes("박준호"),
  );
  check(
    "dual-html-no-mix-b",
    dual.reports[1].html.includes("박준호") && !dual.reports[1].html.includes("이하나"),
  );
  // 성명학 한자 분리
  check("dual-hanja-a", dual.reports[0].html.includes("李") || dual.reports[0].html.includes("荷"));
  check("dual-hanja-b-not-in-a", !dual.reports[0].html.includes("朴俊浩"));
  writeFileSync(resolve(outDir, "dual-a.html"), dual.reports[0].html, "utf8");
  writeFileSync(resolve(outDir, "dual-b.html"), dual.reports[1].html, "utf8");
  writeFileSync(resolve(outDir, "dual-compat.html"), dual.reports[2].html, "utf8");
} catch (e) {
  check("dual-3", false, e.message);
}

// same person rejected
let rejected = false;
try {
  assertDistinctPersons(a, a);
} catch {
  rejected = true;
}
check("dual-reject-same", rejected);

// 8 concern advice + not in birth memory fields
check("concern-matched", reading.concernAdvice?.matched === true, reading.concernAdvice?.title);
check("concern-maxlen", sanitizeConcern("가".repeat(600)).length === 500);
check(
  "concern-escape-helper",
  readFileSync(resolve(root, "src/lib/concernAdvice.js"), "utf8").includes("escapeConcernHtml"),
);
const memSrc = readFileSync(resolve(root, "src/lib/birthMemory.js"), "utf8");
check("concern-not-memory", !memSrc.includes('"concern"') && memSrc.includes("BIRTH_MEMORY_KEY"));
check("memory-key", BIRTH_MEMORY_KEY.includes("birth"));

// 9 status 6 + student
check("status-6", STATUS_OPTIONS.length === 6);
check("role-student", ROLE_OPTIONS.some(([id]) => id === "student"));
const statuses = ["single", "dating", "married", "divorced", "widowed", "remarried"];
for (const s of statuses) {
  const p = readProfile({ status: s, role: "student" });
  check(`status-${s}`, p.status === s && p.statusLabel && p.love, p.statusLabel);
}
check("partnered-married", isPartneredStatus("married") && isPartneredStatus("remarried"));
check("not-partnered-dating", !isPartneredStatus("dating"));
const studentReading = createReading({ ...form, role: "student", status: "single" });
check("student-role", studentReading.profile.role === "student" && /학생/.test(studentReading.profile.roleLabel));

// 10 product switch — paid report modes distinct
const full = buildPaidReport({ ...a, product: "full", analysisYear: 2027 });
const single = buildPaidReport({ ...a, product: "single", topicId: "wealth", selected: ["wealth"], analysisYear: 2027 });
check("product-full", full.mode === "full" && full.pages > 50);
check("product-single", single.mode === "single" && single.pages < full.pages);
check("product-labels-diff", full.productLabel !== single.productLabel);
const adminPanel = readFileSync(resolve(root, "src/components/AdminReportPanel.jsx"), "utf8");
check("clear-on-product", adminPanel.includes("clearGeneratedReport") && adminPanel.includes("chooseProduct"));

// 11 protect
check("yeonhwa-6", Object.keys(YEONHWA_VIDEOS).length === 6, String(Object.keys(YEONHWA_VIDEOS)));
check("free-fortune", Boolean(reading.today && reading.forecast?.length));
check("legacy-status", normalizeStatus("기혼") === "married" && normalizeStatus("single") === "single");
check("legacy-role", normalizeRole("직장인") === "employee");

// 12 auth guard in handlers
const handlers = readFileSync(resolve(root, "server/adminHandlers.mjs"), "utf8");
check("admin-auth", handlers.includes("requireAdmin") && handlers.includes("401"));

// 13 responsive hints in free pdf + forms
check("free-mobile-css", freeHtml.includes("@media") && freeHtml.includes("max-width"));
const formSrc = readFileSync(resolve(root, "src/components/ReadingForm.jsx"), "utf8");
check("form-status-options", formSrc.includes("STATUS_OPTIONS") && formSrc.includes("ROLE_OPTIONS"));

// 15 regression pillars
const r1 = createReading(form, { analysisYear: 2026 });
const r2 = createReading(form, { analysisYear: 2027 });
const pillars = (r) => (r.chart.pillars || []).map((p) => p.gz).join("|");
check("pillars-stable", pillars(r1) === pillars(r2), pillars(r1));
check("year-focus", r1.yearFortune.defaultYear === 2026 && r2.yearFortune.defaultYear === 2027);

// catalog topics
check("catalog-13", CUSTOM_CATALOG.length >= 12);
check("catalog-newyear", CUSTOM_CATALOG.some((c) => c.id === "newyear"));
check("catalog-nameology", CUSTOM_CATALOG.some((c) => c.id === "nameology"));

const failed = results.filter((r) => !r.ok);
writeFileSync(resolve(outDir, "results.json"), JSON.stringify({ failed: failed.length, results }, null, 2));
console.log(JSON.stringify({ ok: failed.length === 0, failed: failed.length, total: results.length }, null, 2));
if (failed.length) process.exit(1);
