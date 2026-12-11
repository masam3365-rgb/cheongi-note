/**
 * Post-deploy verification for newyear admin PDF + prod bundle.
 */
import { buildPaidReport } from "../server/buildPaidReport.mjs";

const concern = "올해 재취업과 이사 시기를 언제로 잡는 게 좋을까요?";

function pageChunks(html) {
  return String(html || "")
    .split(/(?=<div class="page\b)/)
    .filter((c) => /class="page\b/.test(c));
}

function textOf(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function footerNo(html) {
  const m = String(html).match(/>(\d+)\s*\/\s*(\d+)</) || String(html).match(/footer[\s\S]{0,80}?(\d+)/);
  return m ? Number(m[1]) : null;
}

const newyear = buildPaidReport({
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

const wealth = buildPaidReport({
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
  role: "employee",
  birthPlaceId: "seoul",
  concern: "",
  product: "single",
  topicId: "wealth",
  selected: ["wealth"],
  analysisYear: 2027,
});

const full = buildPaidReport({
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
  status: "married",
  role: "employee",
  birthPlaceId: "seoul",
  concern: "가족 일정과 저축을 어떻게 맞출까요?",
  product: "full",
  analysisYear: 2027,
});

const chunks = pageChunks(newyear.html);
const months = newyear.reading.yearFortune?.byYear?.[2027]?.months || [];
const monthNums = months.map((m) => Number(m.month));
const detailMonths = [...newyear.html.matchAll(/2027년\s+(\d{1,2})월 운세/g)].map((m) => Number(m[1]));
const rhythm = {
  "1-4": /월별 리듬 \(1~4월\)/.test(newyear.html),
  "5-8": /월별 리듬 \(5~8월\)/.test(newyear.html),
  "9-12": /월별 리듬 \(9~12월\)/.test(newyear.html),
  text11: /11월 ·/.test(newyear.html),
  text12: /12월 ·/.test(newyear.html),
};

const tocIdx = chunks.findIndex((c) => /目次|toc-page/.test(c));
const tocText = tocIdx >= 0 ? textOf(chunks[tocIdx]) : "";
const tocRows = [...String(chunks[tocIdx] || "").matchAll(/toc-row[\s\S]*?toc-page-no">(\d+)/g)].map((m) =>
  Number(m[1]),
);
const concernPages = chunks
  .map((c, i) => ({ i: i + 1, hit: /개인 맞춤 심층|고객이 남긴 질문|맞춤 심층/.test(c) }))
  .filter((x) => x.hit);

const blankish = chunks
  .map((c, i) => {
    const t = textOf(c).replace(/천기노트|페이지|쪽|\d+\s*\/\s*\d+/g, "").trim();
    return { i: i + 1, len: t.length, preview: t.slice(0, 40) };
  })
  .filter((x) => x.len < 40);

const orphanSe = /서양 교차 · [^<]*세(?![가-힣 ··])/.test(newyear.html);
const westernOk = /세 가지를 한 해 페이스/.test(newyear.html);

const footerPairs = chunks.map((c, i) => ({ logical: i + 1, footer: footerNo(c) }));
const footerMismatch = footerPairs.filter((p) => p.footer != null && p.footer !== p.logical);

const result = {
  newyear: {
    pages: chunks.length,
    reportedPages: newyear.pages,
    coverPrice: /단품\(8,000원\)/.test(newyear.html),
    monthsEngine: monthNums,
    monthsComplete: monthNums.length === 12 && monthNums.every((n, i) => n === i + 1),
    detailMonths,
    detailComplete: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every((n) => detailMonths.includes(n)),
    rhythm,
    concernInReading: newyear.reading.concern === concern,
    concernQuote: newyear.html.includes(concern.slice(0, 10)),
    concernPages: concernPages.map((x) => x.i),
    tocHasConcern: /맞춤/.test(tocText) && /궁금한 한 가지|개인 맞춤/.test(tocText),
    tocRows,
    footerMismatch,
    blankish,
    westernOk,
    orphanSe,
    overview: /내 사주 한눈에/.test(newyear.html),
    glossary: /핵심 용어|用語/.test(newyear.html),
  },
  wealth: {
    pages: wealth.pages,
    ok: /재물/.test(wealth.html) && wealth.pages > 3,
    price: /단품\(8,000원\)/.test(wealth.html),
  },
  full: {
    pages: full.pages,
    ok: /풀 패키지|평생|제1부|재물/.test(full.html) && full.pages > 20,
    price: /29,000원|풀 패키지\(29,000원\)|평생운세 풀 패키지\(29,000원\)/.test(full.html),
    concern: /고객이 남긴 질문|개인 맞춤 심층/.test(full.html),
  },
  catalogPrices: {
    single: 8000,
    triple: 19000,
    full: 29000,
    dual: 55000,
  },
};

console.log(JSON.stringify(result, null, 2));
