import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const raw = readFileSync(resolve("tmp/myeongsik-front/open-verify.json"), "utf8");
// file accidentally huge if html embedded — extract first-level fields carefully
const pdfPages = Number((raw.match(/"pdfPages":\s*(\d+)/) || [])[1]);
const htmlPages = Number((raw.match(/"htmlPages":\s*(\d+)/) || [])[1]);
const coverTotal = Number((raw.match(/"coverTotal":\s*(\d+)/) || [])[1]);
const artPages = Number((raw.match(/"artPages":\s*(\d+)/) || [])[1]);
const fitted = Number((raw.match(/"fitted":\s*(\d+)/) || [])[1]);
const synced = /"synced":\s*true/.test(raw);
const hasGrand = /"hasGrand":\s*true/.test(raw);
const hasRelations = /"hasRelations":\s*true/.test(raw);
const feetBlock = raw.match(/"feet":\s*(\[[\s\S]*?\])\s*,\s*"gapsSample"/);
let feet = [];
try {
  feet = feetBlock ? JSON.parse(feetBlock[1]) : [];
} catch {
  feet = [];
}
const badFeet = feet.filter((f) => f.total !== 122);
console.log(
  JSON.stringify(
    {
      pdfPages,
      htmlPages,
      coverTotal,
      artPages,
      fitted,
      synced,
      hasGrand,
      hasRelations,
      feet,
      badFeet,
      whyFail:
        pdfPages !== 122
          ? "pdfPages"
          : htmlPages !== 122
            ? "htmlPages"
            : coverTotal !== 122
              ? "coverTotal"
              : badFeet.length
                ? "feet"
                : !hasGrand
                  ? "grand"
                  : !hasRelations
                    ? "relations"
                    : artPages <= 40
                      ? "art"
                      : "ok-should-pass",
    },
    null,
    2,
  ),
);
