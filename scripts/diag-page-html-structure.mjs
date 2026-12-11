import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

const reading = createReading({
  surname: "이",
  given: "민수",
  surnameHanja: "李",
  givenHanja: "珉洙",
  year: 1990,
  month: 5,
  day: 15,
  hour: 14,
  minute: 30,
  gender: "male",
  calendar: "solar",
  status: "single",
  role: "employee",
  yaja: true,
});
const html = generateProductReportHtml(reading, { mode: "full" });
const chunks = html.split(/(?=<div class="page)/).filter((c) => /class="page/.test(c));
console.log("chunks", chunks.length);
let bad = 0;
for (let i = 0; i < chunks.length; i += 1) {
  const c = chunks[i];
  const open = (c.match(/<div\b/g) || []).length;
  const close = (c.match(/<\/div>/g) || []).length;
  const densOpen = (c.match(/<div class="dense">/g) || []).length;
  const title = (c.match(/<h2[^>]*>([^<]+)/) || [])[1] || "";
  if (open !== close || densOpen !== 1) {
    bad += 1;
    if (bad <= 10) console.log({ i: i + 1, open, close, densOpen, title: title.slice(0, 40), len: c.length });
  }
}
console.log("badChunks", bad);
const sizes = chunks
  .map((c, i) => ({
    i: i + 1,
    len: c.length,
    title: ((c.match(/<h2[^>]*>([^<]+)/) || [])[1] || "").slice(0, 30),
  }))
  .sort((a, b) => b.len - a.len)
  .slice(0, 10);
console.log(sizes);
