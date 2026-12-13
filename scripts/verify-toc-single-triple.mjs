/**
 * 8k/19k 목차에 주제·당사주·쪽수가 찍히는지 검증
 */
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

function tocEntries(html) {
  const toc = String(html).match(/<div class="toc">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/);
  const block = toc?.[1] || "";
  const rows = [...block.matchAll(/class="part">([^<]*)<\/div><div class="topic">([^<]*)<small>([^<]*)<\/small>/g)];
  return rows.map((m) => ({ part: m[1], title: m[2], pageHint: m[3] }));
}

function hasDataToc(html, part, titlePart) {
  return new RegExp(
    `data-toc-part="${part}"[^>]*data-toc-title="[^"]*${titlePart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
  ).test(html);
}

const person = {
  surname: "김",
  given: "목차",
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
};

const reading = createReading(person, { analysisYear: 2027 });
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
const full = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });

const singleToc = tocEntries(single);
const tripleToc = tocEntries(triple);

const checks = [];
function check(name, ok, detail = "") {
  checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

check("single has toc page", /toc-page|目次/.test(single));
check(
  "single toc has topic",
  singleToc.some((e) => /재물/.test(e.title) || e.part === "심층"),
  JSON.stringify(singleToc),
);
check(
  "single toc has dang",
  singleToc.some((e) => /당사주/.test(e.part) || /당사주/.test(e.title)),
);
check(
  "single toc has closing",
  singleToc.some((e) => /종합 결론/.test(e.title)),
);
check(
  "single toc not only closing",
  singleToc.length >= 3,
  `count=${singleToc.length}`,
);
check(
  "single toc pages numeric",
  singleToc.every((e) => /^\d+쪽$/.test(String(e.pageHint).trim()) || /^\d+$/.test(String(e.pageHint).trim())),
  JSON.stringify(singleToc.map((e) => e.pageHint)),
);

check(
  "triple toc topics >=3",
  tripleToc.filter((e) => /^제\d+부$/.test(e.part)).length >= 3,
  JSON.stringify(tripleToc),
);
check(
  "triple toc dang entries",
  tripleToc.filter((e) => e.part === "당사주").length >= 3,
);
check(
  "triple toc has closing",
  tripleToc.some((e) => /종합 결론/.test(e.title)),
);
check(
  "triple toc not only closing",
  tripleToc.length >= 7,
  `count=${tripleToc.length}`,
);
check(
  "triple toc pages numeric",
  tripleToc.every((e) => /^\d+쪽$/.test(String(e.pageHint).trim())),
);

const dangPages = (full.match(/당사주 · 12성 배치|초년·중년·말년·평생|재물·직업·사업|가족·귀인|생활 조언·명리와 비교/g) || [])
  .length;
check("full dang section markers", dangPages >= 5, `markers=${dangPages}`);

const failed = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ ok: failed.length === 0, singleToc, tripleToc, failed: failed.map((f) => f.name) }, null, 2));
if (failed.length) process.exit(1);
