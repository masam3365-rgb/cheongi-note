import { readFileSync } from "node:fs";

const h = readFileSync("tmp/final-verify/full-wealth-2027-synced.html", "utf8");
const feet = [...h.matchAll(/class="footer">([^<]+)/g)].map((m) => m[1].trim());
console.log({
  footerSample: feet.slice(0, 3),
  footerLast: feet.slice(-2),
  coverTotal: (h.match(/전체\s*(\d+)\s*페이지/) || [])[1],
  dayunVisual: (h.match(/data-visual="dayun"/g) || []).length,
  wuxing: (h.match(/data-visual="wuxing"/g) || []).length,
  shishen: (h.match(/data-visual="shishen"/g) || []).length,
  badBiz: /사업가으로/.test(h),
  badStroke: /자획로/.test(h),
  mand: /띠를\s*Mand/i.test(h),
  concern12: /1~12월/.test(h),
});
