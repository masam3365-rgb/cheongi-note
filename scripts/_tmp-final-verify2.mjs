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
const keys = [
  "연화선생의 종합 조언",
  "올해 말",
  "내년 초",
  "제작사 제출",
  "창작·작품",
  "시나리오",
  "대운 임오과",
  "대운 기미와",
  "취업",
  "입시",
  "모의고사",
];
for (const s of keys) console.log(`${s}\t${h.includes(s)}`);
console.log("pages", r.pages);
const titles = [...h.matchAll(/class="page-title"[^>]*>([^<]+)/g)].map((x) => x[1]);
console.log("last titles", titles.slice(-8));
const idx = h.indexOf("올해 말");
console.log("snippet", idx >= 0 ? h.slice(idx, idx + 220).replace(/\s+/g, " ") : "N/A");
