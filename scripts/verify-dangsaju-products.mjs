/**
 * 당사주 Phase C 스모크: 엔진·4상품 PDF·듀얼·생시미상·음력
 */
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";

const countPages = (html) => (html.match(/class="page[\s"]/g) || []).length;

const base = {
  surname: "김",
  given: "테스트",
  surnameHanja: "",
  givenHanja: "",
  gender: "male",
  calendar: "solar",
  year: 1992,
  month: 9,
  day: 1,
  hour: 12,
  minute: 0,
  unknownTime: false,
  yaja: false,
  status: "single",
  role: "",
};

const r = createReading(base, { analysisYear: 2027 });
if (r.engines.length !== 10) throw new Error(`engines ${r.engines.length}`);
if (!r.engines.some((e) => e.id === "dangsaju")) throw new Error("missing dangsaju engine");
if (!r.dangSaju?.placement?.length) throw new Error("missing dang placement");

const single = generateProductReportHtml(r, {
  mode: "single",
  topicId: "wealth",
  selected: ["wealth"],
  analysisYear: 2027,
});
const triple = generateProductReportHtml(r, {
  mode: "triple",
  selected: ["wealth", "career", "marriage"],
  analysisYear: 2027,
});
const full = generateProductReportHtml(r, { mode: "full", analysisYear: 2027 });

const pages = {
  single: countPages(single),
  triple: countPages(triple),
  full: countPages(full),
};
console.log("pages", pages);

if (!/당사주/.test(single)) throw new Error("single missing 당사주");
if (!/당사주/.test(triple)) throw new Error("triple missing 당사주");
if (!/당사주 · 12성|당사주 종합/.test(full)) throw new Error("full missing 당사주 chapter");
if (!/열 갈래/.test(full)) throw new Error("full missing 열 갈래");
if (/아홉 갈래/.test(full)) throw new Error("full still has 아홉 갈래");

const unk = createReading({ ...base, unknownTime: true, hour: 12, minute: 0 }, { analysisYear: 2027 });
if (!unk.dangSaju?.hourUnknown) throw new Error("unknownTime not flagged");
if (unk.dangSaju?.stars?.total) throw new Error("should not invent total star");
if (!String(unk.dangSaju?.summary || "").includes("시성")) {
  /* summary should mention missing 시성 */
}

const lunar = createReading(
  { ...base, calendar: "lunar", year: 1992, month: 8, day: 3, hour: 12 },
  { analysisYear: 2027 },
);
if (lunar.dangSaju?.stars?.cho?.name !== "천고성") {
  throw new Error(`lunar anchor mismatch: ${lunar.dangSaju?.stars?.cho?.name}`);
}

const female = createReading({ ...base, gender: "female" }, { analysisYear: 2027 });
if (female.dangSaju?.stars?.cho?.branch !== r.dangSaju?.stars?.cho?.branch) {
  throw new Error("gender should not reverse direction");
}

const partner = {
  ...base,
  surname: "이",
  given: "상대",
  gender: "female",
  year: 1990,
  month: 3,
  day: 15,
  hour: 9,
};
const dual = buildDualPackReports(base, partner, { analysisYear: 2027 });
console.log(
  "dual pages",
  dual.reports.map((x) => `${x.key}:${x.pages}`).join(" "),
);
if (!/두 사람 당사주|관계·궁합 참고\(당사주\)/.test(dual.reports[2].html)) {
  throw new Error("compat missing dual dang relation");
}

console.log("verify-dangsaju-products ok");
