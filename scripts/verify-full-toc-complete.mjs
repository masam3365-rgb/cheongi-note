/**
 * 풀 패키지 목차: 제17부~맺음 포함, 필요 시 2페이지, 쪽수 동기화
 */
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

const person = {
  surname: "김",
  given: "레이",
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
  concern: "2027년 이직 시기를 알고 싶습니다.",
};

const reading = createReading(person, { analysisYear: 2027 });
const html = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });
const pages = html.split(/(?=<div class="page)/).filter((c) => /class="page/.test(c));
const tocPages = pages.filter((p) => /toc-page|目次/.test(p) && !/cover-page/.test(p));

function tocEntriesFrom(htmlChunk) {
  const start = htmlChunk.indexOf('<div class="toc">');
  if (start < 0) return [];
  let i = start;
  let depth = 0;
  let end = -1;
  while (i < htmlChunk.length) {
    const open = htmlChunk.indexOf("<div", i);
    const close = htmlChunk.indexOf("</div>", i);
    if (close < 0) break;
    if (open >= 0 && open < close) {
      depth += 1;
      i = open + 4;
    } else {
      depth -= 1;
      i = close + 6;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const block = end > start ? htmlChunk.slice(start, end) : "";
  const parts = [...block.matchAll(/class="part">([^<]+)/g)].map((m) => m[1]);
  const titles = [...block.matchAll(/class="topic">([^<]+)/g)].map((m) => m[1]);
  const nos = [...block.matchAll(/class="toc-page-no">(\d+)/g)].map((m) => Number(m[1]));
  return parts.map((part, idx) => ({ part, title: titles[idx] || "", page: nos[idx] || null }));
}

const allEntries = tocPages.flatMap((p) => tocEntriesFrom(p));
const required = [
  ["제17부", "월운"],
  ["제18부", "개운법"],
  ["제19부", "평생 총운"],
  ["맞춤", "개인 맞춤"],
  ["맺음", "종합 결론"],
];

const failed = [];
const check = (name, ok, detail) => {
  if (!ok) failed.push({ name, detail });
  console.log(ok ? `PASS ${name}` : `FAIL ${name}`, detail || "");
};

check("toc pages 1or2", tocPages.length === 1 || tocPages.length === 2, { tocPages: tocPages.length });
check("toc has many entries", allEntries.length >= 20, { count: allEntries.length });
for (const [part, titlePart] of required) {
  const hit = allEntries.find((e) => e.part === part && String(e.title).includes(titlePart));
  check(`toc has ${part}`, Boolean(hit), hit || null);
}
check(
  "need two pages when >16",
  allEntries.length <= 16 || tocPages.length === 2,
  { entries: allEntries.length, tocPages: tocPages.length },
);
check(
  "continued title when 2 pages",
  tocPages.length < 2 || /차례 \(계속\)/.test(tocPages[1]),
  null,
);

const totalShown = Number((html.match(/전체\s*(\d+)\s*페이지/) || [])[1] || 0);
check("total matches logical", totalShown === pages.length, {
  totalShown,
  logical: pages.length,
});

const dangMarkers = (html.match(/data-toc-part="당사주"/g) || []).length;
check("dang toc marker", dangMarkers >= 1, { dangMarkers });

console.log(
  JSON.stringify(
    {
      ok: failed.length === 0,
      tocPages: tocPages.length,
      entries: allEntries,
      logicalPages: pages.length,
      failed,
    },
    null,
    2,
  ),
);
process.exit(failed.length ? 1 : 0);
