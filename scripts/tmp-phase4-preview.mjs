import { writeFileSync } from "node:fs";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

const analysisYear = 2027;
const reading = createReading(
  {
    surname: "박",
    given: "사례",
    gender: "male",
    calendar: "solar",
    year: 1985,
    month: 6,
    day: 18,
    hour: 10,
    minute: 0,
    unknownTime: false,
    yaja: true,
    status: "married",
    role: "employee",
    moneyFocus: "save",
    concern: "올해 저축과 승진 준비가 맞을까요?",
  },
  { analysisYear },
);
reading.displayName = "박사례";
const html = generateProductReportHtml(reading, {
  mode: "single",
  topicId: "wealth",
  analysisYear,
});
writeFileSync("tmp/phase4-concern-preview.html", html, "utf8");
const markers = [
  "가장 궁금한 질문에 대한 맞춤 풀이",
  "1. 고객이 직접 작성한 질문",
  "2. 질문의 핵심 내용",
  "3. 관련 사주 원국",
  "8. 종합 답변",
  "재물운 심층",
];
console.log(
  JSON.stringify(
    {
      pages: (html.match(/class="page/g) || []).length,
      markers: Object.fromEntries(markers.map((m) => [m, html.includes(m)])),
    },
    null,
    2,
  ),
);
