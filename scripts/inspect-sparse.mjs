import { readFileSync } from "node:fs";
import { estimateBodyWeight } from "../src/lib/pageBalance.js";

const html = readFileSync("output/paid-report-layout-v4/full-layout.html", "utf8");
const chunks = html.split(/(?=<div class="page)/).filter((c) => /class="page/.test(c));
console.log("logical pages", chunks.length);
const ornaments = [...html.matchAll(/data-ornament="([^"]+)"/g)].map((m) => m[1]);
console.log("ornaments used", ornaments);

for (const i of [34, 41, 100]) {
  const c = chunks[i];
  const body = (c.match(/<div class="dense">([\s\S]*)<\/div>\s*<div class="footer">/) || [])[1] || "";
  const text = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
  console.log("--- page", i + 1, "weight", estimateBodyWeight(body));
  console.log(text);
  console.log("has visual", /data-visual|data-ornament|svg/i.test(body));
}
