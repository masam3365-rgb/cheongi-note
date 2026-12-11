import { buildPaidReport } from "../server/buildPaidReport.mjs";

const concern =
  "시나리오를 올해 말에 완성해 내년 초에 영화제작사에 제출하는 시기";
const r = buildPaidReport({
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
const h = r.html;

// Isolate concern deep pages by markers around question + yeonhwa closing.
const start = h.indexOf("질문과 맞닿은 주제");
const end = h.indexOf("연화선생의 종합 조언");
const block =
  start >= 0 && end >= 0
    ? h.slice(start, end + 400)
    : h;

const banned = [
  "취업",
  "승진",
  "보직",
  "영업",
  "전공",
  "입시",
  "모의고사",
  "면접",
  "이직",
  "연봉",
];
const hits = banned.filter((w) => block.includes(w));
console.log("concern-block banned hits", hits);
console.log("has year compare", /올해 말/.test(block) && /내년 초/.test(block));
console.log("has submit advice", /제작사 제출/.test(block));
console.log("has yeonhwa", /연화선생의 종합 조언/.test(block));
console.log("soft adopt", /채택은 단정하지|채택을 단정하지|채택 여부는/.test(block));

// Show any banned context lines
for (const w of hits) {
  const i = block.indexOf(w);
  console.log("---", w, block.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " "));
}

// Month tips excerpt
const mIdx = block.indexOf("월별");
console.log("month area", mIdx >= 0 ? block.slice(mIdx, mIdx + 500).replace(/\s+/g, " ") : "no month header");
