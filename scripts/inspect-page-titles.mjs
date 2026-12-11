import { readFileSync } from "node:fs";
import { estimateBodyWeight } from "../src/lib/pageBalance.js";

const html = readFileSync("output/paid-report-layout-v4/full-layout.html", "utf8");
const chunks = html.split(/(?=<div class="page)/).filter((c) => /class="page/.test(c));
const rows = chunks.map((c, i) => {
  const cls = (c.match(/class="page([^"]*)"/) || [])[1] || "";
  const body = (c.match(/<div class="dense">([\s\S]*)<\/div>\s*<div class="footer">/) || [])[1] || "";
  const t = ((c.match(/<h2[^>]*>([^<]+)/) || [])[1] || "").slice(0, 48);
  return { i: i + 1, cls: cls.trim(), t, w: Math.round(estimateBodyWeight(body)), heads: (body.match(/section-head/g) || []).length };
});
console.log("logical", rows.length);
console.log("thin<500", rows.filter((r) => r.w < 500 && !/cover/.test(r.cls)).length);
console.log(rows.filter((r) => r.w < 550 && !/cover/.test(r.cls)).slice(0, 40));
console.log("--- subheads ---");
console.log(rows.filter((r) => /성향|실천|흐름|전공|대인|그래프|해석/.test(r.t)));
