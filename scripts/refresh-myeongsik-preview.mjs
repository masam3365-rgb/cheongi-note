import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp/myeongsik-front");
mkdirSync(outDir, { recursive: true });

const reading = createReading(
  {
    surname: "김",
    given: "연화",
    surnameHanja: "金",
    givenHanja: "蓮花",
    gender: "female",
    calendar: "solar",
    year: 1988,
    month: 3,
    day: 14,
    hour: 9,
    minute: 30,
    unknownTime: false,
    yaja: true,
    status: "married",
    role: "employee",
  },
  { analysisYear: 2027 },
);

const html = generateProductReportHtml(reading, { mode: "full", analysisYear: 2027 });
writeFileSync(resolve(outDir, "a-kim-full.html"), html, "utf8");

const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
const style = styleMatch ? styleMatch[0] : "";
const pageRe = /<div class="page[\s"][\s\S]*?(?=<div class="page[\s"]|<\/body>)/g;
const pages = [...html.matchAll(pageRe)].map((m) => m[0]);
const out = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>천기노트 앞부분 1~12p 미리보기</title>${style}<style>
body{background:#d8d0c4;padding:12px;}
.page{margin:0 auto 16px;box-shadow:0 2px 12px rgba(0,0,0,.18);}
.preview-banner{max-width:210mm;margin:0 auto 12px;padding:10px 14px;background:#5c1a1a;color:#fff;font-family:Malgun Gothic,sans-serif;}
</style></head><body>
<div class="preview-banner">천기노트 · 김연화 풀패키지 앞부분 1~12페이지 미리보기</div>
${pages.slice(0, 12).join("\n")}
</body></html>`;
writeFileSync(resolve(outDir, "preview-1-12.html"), out, "utf8");
console.log(JSON.stringify({ pages: pages.length, preview: 12, yearStemGodOk: !html.includes("년주(조상·초년의 자리)의 천간으로서") || html.includes("비견") }));
