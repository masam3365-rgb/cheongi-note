/**
 * 55k 3종 HTML/쪽수 생성 및 디스크 저장 스모크 (Production 금지)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/final-integration/dual");
mkdirSync(outDir, { recursive: true });

const a = {
  surname: "김",
  given: "본인",
  surnameHanja: "",
  givenHanja: "",
  gender: "female",
  calendar: "solar",
  year: 1992,
  month: 9,
  day: 1,
  hour: 12,
  minute: 0,
  unknownTime: false,
  yaja: false,
  status: "dating",
  role: "employee",
};
const b = {
  ...a,
  surname: "이",
  given: "상대",
  gender: "male",
  year: 1990,
  month: 3,
  day: 15,
  hour: 9,
};

const dual = buildDualPackReports(a, b, { analysisYear: 2027 });
if (dual.reports.length !== 3) throw new Error("expected 3 reports");

const saved = [];
for (const r of dual.reports) {
  const path = resolve(outDir, `${r.key}.html`);
  writeFileSync(path, r.html, "utf8");
  saved.push({ key: r.key, pages: r.pages, bytes: Buffer.byteLength(r.html, "utf8"), path });
}

const aHas = /당사주 · 12성|당사주 종합/.test(dual.reports[0].html);
const bHas = /당사주 · 12성|당사주 종합/.test(dual.reports[1].html);
const cHas = /두 사람 당사주|관계·궁합 참고\(당사주\)/.test(dual.reports[2].html);
const pricesOk = dual.price === 55000;

console.log(
  JSON.stringify(
    {
      ok: aHas && bHas && cHas && pricesOk && saved.every((s) => s.pages > 10 && s.bytes > 10000),
      price: dual.price,
      saved,
      dang: { a: aHas, b: bHas, compat: cHas },
    },
    null,
    2,
  ),
);
if (!(aHas && bHas && cHas && pricesOk)) process.exit(1);
