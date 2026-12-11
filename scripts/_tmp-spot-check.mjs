import { readFileSync } from "node:fs";
const h = readFileSync("tmp/final-verify/full-wealth-2027-synced.html", "utf8");
const checks = {
  dayun15: /제15부\s*·\s*평생 대운/.test(h),
  stale9: /제9부\s*·\s*평생 대운/.test(h),
  coreAnswer: /핵심 답:/.test(h),
  wealthAxis: /재물 지수 기준/.test(h) || /재물 지수로 읽/.test(h),
  noCompatBtn: !/궁합 다시 계산/.test(h) && !/2인 궁합 입력란/.test(h),
  dualGuide: /2인 종합/.test(h),
  cover: (h.match(/전체\s*(\d+)\s*페이지/) || [])[1],
  footerEnd: (h.match(/(\d+)\s*\/\s*(\d+)\s*<\/div>\s*<\/div>\s*<\/main>/) || []).slice(1),
};
console.log(checks);
