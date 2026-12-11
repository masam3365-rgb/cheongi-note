import { buildPaidReport } from "../server/buildPaidReport.mjs";
import { matchConcernTopics } from "../src/lib/concernAdvice.js";

const concern = "시나리오를 작성하고 영화제작사에 제출하는 시기";

const matched = matchConcernTopics(concern, { limit: 3 });
console.log("MATCH", JSON.stringify(matched, null, 2));

const report = buildPaidReport({
  surname: "김",
  given: "민수",
  year: 1988,
  month: 3,
  day: 14,
  hour: 10,
  minute: 30,
  unknownTime: false,
  yaja: true,
  gender: "male",
  calendar: "solar",
  status: "single",
  role: "",
  birthPlaceId: "ulsan",
  concern,
  product: "single",
  topicId: "newyear",
  selected: ["newyear"],
  analysisYear: 2027,
});

const html = report.html;
const chunks = html.split(/(?=<div class="page\b)/).filter((c) => /class="page\b/.test(c));

function text(htmlPage) {
  return htmlPage
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const pages = chunks.map((c, i) => ({ n: i + 1, h2: (c.match(/<h2[^>]*>([^<]+)/) || [])[1] || "", t: text(c) }));

const overview = pages.find((p) => /한눈에/.test(p.h2) || /한눈에/.test(p.t));
const heeDup = overview ? (overview.t.match(/토/g) || []).length : -1;
const heePhrase = (overview?.t.match(/필요·도움 기운[^.]{0,80}|도움[^.]{0,60}기운[^.]{0,80}/) || [])[0] || "";

const accident = /교통\s*사고|몸 부상|사고가 따라/.test(html);
const safety = /이동·일정 안전관리|실수·지연|여유 있는 이동/.test(html);

const western = [...html.matchAll(/서양 교차 · [^<]+/g)].map((m) => m[0]);
const westernDup = western.length >= 2 && western.every((w) => /한 해 페이스/.test(w));
const westernBadParticle = /상승 [^·<]+·태양/.test(html) && /황소·태양|물병을 /.test(html);

const tableEllipsis = /col-key[^>]*>[^<]*…|col-watch[^>]*>[^<]*…/.test(html);
const juneKey = (html.match(/data-month="6"[\s\S]*?col-key[^>]*>([^<]+)/) || [])[1] || "";
const decKey = (html.match(/data-month="12"[\s\S]*?col-key[^>]*>([^<]+)/) || [])[1] || "";

const concernPages = pages.filter((p) => /맞춤|궁금한 한 가지/.test(p.h2) || /고객이 남긴 질문/.test(p.t));
const monthConcernLines = [...html.matchAll(/(\d{1,2})월\([^)]*\)\s*·[^<]{0,30}/g)].slice(0, 3);
const truncated72 = (html.match(/— [^—]{70,72}(?!\.)/g) || []).length;

const creativeHits = {
  title: /창작·작품·성과/.test(html),
  core: /시나리오·작품은|원고를 끝까지|제작사 채택/.test(html),
  writeTiming: /작성·수정|초고·개고/.test(html),
  submitTiming: /제출·제안|피칭/.test(html),
  monthly: /작성·제안에 가까운 달|수정·휴식에 둘 달|창작 일정 요약/.test(html),
  prepare: /완성도 체크리스트|오늘 쓸 장면/.test(html),
  yeonhwa: /연화선생[\s\S]{0,200}시나리오|채택을 보장하지/.test(html),
  noGenericMoney: !/청구·정산·상환 날짜를 달력/.test(
    pages.filter((p) => /맞춤/.test(p.h2)).map((p) => p.t).join(" "),
  ),
};

const prices = {
  cover: /단품\(8,000원\)/.test(html),
  catalogOk: true,
};

console.log(
  JSON.stringify(
    {
      pages: pages.length,
      matchTop: matched[0],
      overviewHeePhrase: heePhrase,
      overviewMetaOnlyHee: overview ? !/필요·도움 기운[^·]*토[^·]*·\s*토/.test(overview.t) : false,
      accident,
      safety,
      western,
      westernDupSameHook: westernDup,
      westernOkGrammar: western.some((w) => /겉인상은 상승/.test(w) && /에 가깝습니다/.test(w)),
      tableEllipsis,
      juneKey,
      decKey,
      concernPageNos: concernPages.map((p) => p.n),
      concernTitles: concernPages.map((p) => p.h2),
      creativeHits,
      prices,
      pageMap: pages.map((p) => ({ n: p.n, h2: p.h2 })),
    },
    null,
    2,
  ),
);
