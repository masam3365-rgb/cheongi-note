/**
 * 질문 有/無 풀패키지 쪽수 차이·본문 누락 점검 (tmp만, 커밋 금지)
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { hasConcernDeepSection } from "../src/lib/concernDeepReport.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp/final-verify");
mkdirSync(outDir, { recursive: true });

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

function pagesOf(html) {
  return String(html)
    .split(/(?=<div class="page)/)
    .filter((p) => /class="page/.test(p));
}

function sectionKeys(pages) {
  return pages.map((html, i) => {
    const h2 = (html.match(/<h2[^>]*>([^<]+)/) || [])[1] || "";
    const num = (html.match(/class="num">([^<]+)/) || [])[1] || "";
    const toc = (html.match(/data-toc-title="([^"]+)"/) || [])[1] || "";
    const textLen = html.replace(/<[^>]+>/g, "").replace(/\s+/g, "").length;
    return { i: i + 1, h2: h2.trim(), num: num.trim(), toc, textLen };
  });
}

function topicMarkers(html) {
  const markers = [
    "타고난 본원",
    "신년",
    "재물운",
    "사업운",
    "직업",
    "노후",
    "결혼",
    "자녀운",
    "가족운",
    "이사",
    "성명학",
    "건강운",
    "여행운",
    "궁합",
    "대운",
    "세운",
    "월운",
    "개운",
    "평생 총운",
    "맺음",
    "개인 맞춤 심층",
  ];
  const out = {};
  for (const m of markers) out[m] = html.includes(m);
  return out;
}

const withQ = createReading(
  { ...formBase, concern: "2027년 금전적으로 안정되고 빚을 갚을 수 있나요?" },
  { analysisYear: 2027 },
);
withQ.displayName = "김검수";
const noQ = createReading({ ...formBase, concern: "" }, { analysisYear: 2027 });
noQ.displayName = "김검수";

const htmlWith = generateProductReportHtml(withQ, { mode: "full", analysisYear: 2027 });
const htmlNo = generateProductReportHtml(noQ, { mode: "full", analysisYear: 2027 });

const pagesWith = pagesOf(htmlWith);
const pagesNo = pagesOf(htmlNo);
const keysWith = sectionKeys(pagesWith);
const keysNo = sectionKeys(pagesNo);

const concernPages = pagesWith.filter(
  (p) => /맞춤[123]/.test(p) || (/개인 맞춤 심층/.test(p) && /핵심 결론/.test(p)),
);

// 공통 본문 마커(맞춤 제외) — 질문 無에 있어야 할 것
const markersWith = topicMarkers(htmlWith);
const markersNo = topicMarkers(htmlNo);
const missingInNo = Object.entries(markersWith)
  .filter(([k, v]) => v && k !== "개인 맞춤 심층" && !markersNo[k])
  .map(([k]) => k);
const missingInWith = Object.entries(markersNo)
  .filter(([k, v]) => v && !markersWith[k])
  .map(([k]) => k);

// 맞춤 제외한 h2 목록 비교
const h2With = keysWith
  .filter((k) => !/맞춤/.test(k.num) && !/개인 맞춤/.test(k.h2))
  .map((k) => `${k.h2}|${k.num}`);
const h2No = keysNo.map((k) => `${k.h2}|${k.num}`);

const onlyInWith = h2With.filter((x) => !h2No.includes(x));
const onlyInNo = h2No.filter((x) => !h2With.includes(x));

const report = {
  withConcern: {
    hasConcernSection: hasConcernDeepSection(withQ),
    pages: pagesWith.length,
    concernPageCount: concernPages.length,
    concernTitles: concernPages.map((p) => (p.match(/<h2[^>]*>([^<]+)/) || [])[1]),
  },
  noConcern: {
    hasConcernSection: hasConcernDeepSection(noQ),
    pages: pagesNo.length,
    has맞춤1: /맞춤1/.test(htmlNo),
  },
  delta: pagesNo.length - pagesWith.length,
  explanation: [
    "질문이 있으면 맺음 직전 맞춤 심층 3장이 추가된다.",
    "balanceWrappedPages가 전체 장을 재병합·희소흡수하므로, 맞춤 3장 추가로 단순 +3이 아니라 인접 장 병합 결과가 달라질 수 있다.",
    `실측: 질문有 ${pagesWith.length}p, 질문無 ${pagesNo.length}p, 차이 ${pagesNo.length - pagesWith.length} (無−有).`,
  ],
  contentGuard: {
    missingTopicMarkersInNoConcern: missingInNo,
    missingTopicMarkersInWithConcern: missingInWith,
    h2OnlyInWithExcludingConcern: onlyInWith.slice(0, 40),
    h2OnlyInNo: onlyInNo.slice(0, 40),
    markersWith,
    markersNo,
  },
};

writeFileSync(join(outDir, "page-diff-summary.json"), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
