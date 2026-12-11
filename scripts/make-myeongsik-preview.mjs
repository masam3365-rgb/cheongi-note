import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = resolve(__dirname, "../tmp/myeongsik-front/a-kim-full.html");
const html = readFileSync(src, "utf8");
const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
const style = styleMatch ? styleMatch[0] : "";
const pageRe = /<div class="page[\s"][\s\S]*?(?=<div class="page[\s"]|<\/body>)/g;
const pages = [...html.matchAll(pageRe)].map((m) => m[0]);
const first12 = pages.slice(0, 12).join("\n");
const out = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>천기노트 앞부분 1~12p 미리보기</title>${style}<style>
body{background:#d8d0c4;padding:12px;}
.page{margin:0 auto 16px;box-shadow:0 2px 12px rgba(0,0,0,.18);}
.preview-banner{max-width:210mm;margin:0 auto 12px;padding:10px 14px;background:#5c1a1a;color:#fff;font-family:Malgun Gothic,sans-serif;}
</style></head><body>
<div class="preview-banner">천기노트 · 김연화 풀패키지 앞부분 1~12페이지 미리보기</div>
${first12}
</body></html>`;

mkdirSync(resolve(__dirname, "../tmp/myeongsik-front"), { recursive: true });
const tmpPath = resolve(__dirname, "../tmp/myeongsik-front/preview-1-12.html");
writeFileSync(tmpPath, out, "utf8");
console.log(JSON.stringify({ pagesFound: pages.length, previewPages: Math.min(12, pages.length), tmpPath }));
