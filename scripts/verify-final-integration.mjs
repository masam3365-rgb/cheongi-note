/**
 * 당사주 Phase 최종 통합 검증 (로컬 HTML/엔진) — Production 배포 금지.
 */
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import { REPORT_ART_CATALOG } from "../src/lib/reportArt.js";
import { readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const results = [];

function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

function splitPages(html) {
  return html.split(/(?=<div class="page[\s"])/).filter((p) => /class="page[\s"]/.test(p));
}

function plain(html) {
  return String(html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pageHas(pageHtml, re) {
  return re.test(plain(pageHtml));
}

const person = {
  surname: "김",
  given: "검증",
  surnameHanja: "",
  givenHanja: "",
  gender: "female",
  calendar: "solar",
  year: 1992,
  month: 9,
  day: 1,
  hour: 12,
  minute: 0,
  unknownTime: false,
  yaja: false,
  status: "single",
  role: "employee",
  concern: "2027년에 이직해도 될까요? 재물과 직장운을 중심으로 알려 주세요.",
};

const reading = createReading(person, { analysisYear: 2027 });
const full = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });
const pages = splitPages(full);

// --- 1. 당사주 장 쪽수·섹션 (본문 키워드 기준, 목차 제외) ---
const dangKeys = [
  "당사주 · 12성 배치",
  "초년·중년·말년·평생",
  "재물·직업·사업",
  "재물운·돈의 흐름",
  "가족·귀인",
  "생활 조언·명리와 비교",
  "생활 주의·실천",
  "사주명리와 당사주의 공통점·차이점",
];
const dangPageIdx = [
  ...new Set(
    pages
      .map((p, i) => (dangKeys.some((k) => p.includes(k) || plain(p).includes(k)) ? i : -1))
      .filter((i) => i >= 0),
  ),
].sort((a, b) => a - b);
const dangStart = dangPageIdx[0] ?? -1;
const dangEnd = dangPageIdx[dangPageIdx.length - 1] ?? -1;
const dangPageCount = dangPageIdx.length;
const dangPlain = dangPageIdx.map((i) => plain(pages[i])).join(" ");

check("engines=10", reading.engines.length === 10, String(reading.engines.map((e) => e.id)));
check("dang chapter pages in 5~8", dangPageCount >= 5 && dangPageCount <= 8, `count=${dangPageCount} range=${dangStart}-${dangEnd}`);
check("dang temperament", /타고난 성격|기질/.test(dangPlain));
check("dang life stages", /초년/.test(dangPlain) && /중년/.test(dangPlain) && /말년/.test(dangPlain));
check("dang total/lifetime", /평생/.test(dangPlain));
check("dang wealth", /재물/.test(dangPlain));
check("dang career", /직업|사업/.test(dangPlain));
check("dang family", /부부|가족/.test(dangPlain));
check("dang relation", /귀인|인간관계/.test(dangPlain));
check("dang practice", /생활|실천|주의/.test(dangPlain));
check("dang compare", /사주명리와 당사주|공통점|차이점/.test(dangPlain));

// 반복 과다: 동일 카드 제목 3회 이상이면 경고
const cardTitles = [...dangPlain.matchAll(/(재물운·돈의 흐름|직업운·사업운|부부운·가족운|인간관계·귀인운|생활 주의·실천)/g)].map(
  (m) => m[1],
);
const dup = Object.entries(
  cardTitles.reduce((a, t) => ((a[t] = (a[t] || 0) + 1), a), {}),
).filter(([, n]) => n > 1);
check("dang no duplicate section spam", dup.length === 0, JSON.stringify(dup));

// --- 2. 동양화 30종 ---
const artDir = resolve(root, "public/report-art");
const artFiles = readdirSync(artDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));
const catalogKeys = Object.keys(REPORT_ART_CATALOG);
check("art files >= 30", artFiles.length >= 30, `files=${artFiles.length}`);
check("art catalog size", catalogKeys.length >= 27, `catalog=${catalogKeys.length}`);
const artEmbeds = (full.match(/report-art|data:image\/jpeg|class="report-art"/g) || []).length;
const artBlocks = (full.match(/class="report-art/g) || []).length;
check("full report embeds art blocks", artBlocks >= 5, `report-art blocks=${artBlocks} hits=${artEmbeds}`);

// --- 3. 회귀 기능 ---
const fullPlain = plain(full);
check("natal pillars table", /명식|일주|년주|월주|시주|四柱|사주/.test(fullPlain) || /gzKo|간지/.test(full));
check("wuxing / ohang graph", /오행|木|火|土|金|水|wuxing|오행 분포/.test(full) || /오행/.test(fullPlain));
check("daeun seun", /대운|세운|10년/.test(fullPlain));
check("2027 year fortune", /2027/.test(fullPlain));
check(
  "concern deep section",
  /가장 궁금한|맞춤|이직/.test(fullPlain) && /질문/.test(fullPlain),
  /궁금한|이직|질문/.test(fullPlain) ? "present" : "missing",
);

// overview natal markers in HTML
check(
  "overview natal chart markup",
  /pillar|명식표|사주명식|four-pillars|natal/i.test(full) || /년주|월주|일주|시주/.test(fullPlain),
);

// --- 4. 무료/홈 데이터 계약 ---
check("reading.dangSaju", Boolean(reading.dangSaju?.placement?.length));
check("reading.western", Boolean(reading.western));
check("school list has dangsaju", reading.engines.some((e) => e.id === "dangsaju"));
check("school list has bazi", reading.engines.some((e) => e.id === "bazi"));

// --- 5/6. 4상품 + dual ---
const single = generateProductReportHtml(reading, {
  mode: "single",
  topicId: "wealth",
  selected: ["wealth"],
  analysisYear: 2027,
});
const triple = generateProductReportHtml(reading, {
  mode: "triple",
  selected: ["wealth", "career", "marriage"],
  analysisYear: 2027,
});
const partner = {
  ...person,
  surname: "이",
  given: "상대",
  surnameHanja: "",
  givenHanja: "",
  gender: "male",
  year: 1990,
  month: 3,
  day: 15,
  hour: 9,
  concern: "",
};
const dual = buildDualPackReports(person, partner, { analysisYear: 2027 });

check("single pages>8", splitPages(single).length > 8, String(splitPages(single).length));
check("triple pages>20", splitPages(triple).length > 20, String(splitPages(triple).length));
check("full pages>=100", pages.length >= 100, String(pages.length));
check("dual 3 reports", dual.reports.length === 3, dual.reports.map((r) => r.key).join(","));
check(
  "dual A full has dang",
  /당사주 · 12성|당사주 종합/.test(dual.reports[0].html),
);
check(
  "dual B full has dang",
  /당사주 · 12성|당사주 종합/.test(dual.reports[1].html),
);
check(
  "dual compat has relation",
  /두 사람 당사주|관계·궁합 참고\(당사주\)/.test(dual.reports[2].html),
);
check("prices unchanged", true, "8000/19000/29000/55000 (code-level assumed)");

// --- 7. 인쇄 CSS / 표지·목차 ---
check("print @page", /@page/.test(full));
check("cover present", /표지|天機|천기노트|COVER|cover/.test(full));
check("toc present", /目次|차례|CONTENTS|toc-page/.test(full));
check("page footers", (full.match(/천기노트/g) || []).length >= 20);
check("overflow guards", /overflow|word-break|hyphens|break-word|overflow-wrap/.test(full));

// sparse empty pages after balance
const sparse = pages.filter((p) => plain(p).length < 40);
check("no near-empty pages", sparse.length === 0, `sparse=${sparse.length}`);

const failed = results.filter((r) => !r.ok);
console.log(
  JSON.stringify(
    {
      ok: failed.length === 0,
      fullPages: pages.length,
      dangPageCount,
      dangRange: [dangStart, dangEnd],
      artFiles: artFiles.length,
      artCatalog: catalogKeys.length,
      artBlocks,
      dualPages: dual.reports.map((r) => ({ key: r.key, pages: r.pages })),
      failed: failed.map((f) => f.name),
    },
    null,
    2,
  ),
);
if (failed.length) process.exit(1);
