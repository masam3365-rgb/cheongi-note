import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

const r = createReading(
  {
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
    concern: "빚",
  },
  { analysisYear: 2027 },
);
r.displayName = "김검수";
const h = generateProductReportHtml(r, { mode: "full", analysisYear: 2027 });
const start = h.indexOf('<div class="toc">');
let i = start + 16;
let depth = 1;
while (i < h.length && depth > 0) {
  const o = h.indexOf("<div", i);
  const c = h.indexOf("</div>", i);
  if (c < 0) break;
  if (o >= 0 && o < c) {
    depth += 1;
    i = o + 4;
  } else {
    depth -= 1;
    i = c + 6;
  }
}
const toc = start >= 0 ? h.slice(start, i) : "";
console.log("TOC_LEN", toc.length);
console.log(toc.slice(0, 1500));
console.log("...");
console.log(toc.slice(-800));
const marked = [...h.matchAll(/data-toc-part="([^"]+)" data-toc-title="([^"]+)"/g)].map(
  (m) => `${m[1]}|${m[2]}`,
);
console.log("MARKED_COUNT", marked.length);
console.log("HAS_제2부", /제2부/.test(toc));
console.log("HAS_신년", /신년/.test(toc));
console.log("ROW_COUNT", (toc.match(/toc-row/g) || []).length);
console.log("PAGE_NOS", [...toc.matchAll(/toc-page-no">(\d+)/g)].map((m) => m[1]).join(","));
