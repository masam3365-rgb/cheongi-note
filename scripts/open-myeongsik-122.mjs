/**
 * 122페이지 동기화 풀패키지 HTML·1~12p 미리보기 재생성 (확인용, 코드 변경 없음)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../tmp/myeongsik-front");
mkdirSync(outDir, { recursive: true });
const analysisYear = 2027;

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
    moneyFocus: "save",
    concern: "올해 저축과 직장 안정을 어떻게 조율하면 좋을까요?",
  },
  { analysisYear },
);

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  const synced = await generateSyncedReportPdf(
    browser,
    reading,
    { mode: "full", analysisYear },
    { preferChromePrint: true },
  );
  writeFileSync(resolve(outDir, "a-kim-full.html"), synced.html, "utf8");
  writeFileSync(resolve(outDir, "a-kim-full.pdf"), synced.pdfBytes);

  const html = synced.html;
  const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const style = styleMatch ? styleMatch[0] : "";
  const pageRe = /<div class="page[\s"][\s\S]*?(?=<div class="page[\s"]|<\/body>)/g;
  const pages = [...html.matchAll(pageRe)].map((m) => m[0]);

  const findIdx = (re) => pages.findIndex((p) => re.test(p));
  const idxGrand = findIdx(/나의 타고난 사주팔자/);
  const idxStem = findIdx(/사주 여덟 글자 · 천간 풀이/);
  const idxBranch = findIdx(/사주 여덟 글자 · 지지 풀이/);
  const idxCharts = findIdx(/기본 분석 도표|wuxing-relations/);
  const idxToc = findIdx(/目次|차례/);

  const preview = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>천기노트 122p · 앞부분 확인</title>${style}
<style>
body{background:#cfc6b8;padding:12px;margin:0}
.page{margin:0 auto 18px;box-shadow:0 2px 14px rgba(0,0,0,.2)}
.banner{max-width:210mm;margin:0 auto 14px;padding:12px 14px;background:#5c1a1a;color:#fff;font-family:Malgun Gothic,sans-serif;line-height:1.45}
.banner a{color:#ffd54f}
.jump{display:flex;flex-wrap:wrap;gap:8px;max-width:210mm;margin:0 auto 14px}
.jump a{background:#fffdf8;border:1px solid #c9a227;padding:6px 10px;text-decoration:none;color:#5c1a1a;font-size:13px}
</style></head><body>
<div class="banner">
  <strong>천기노트 풀패키지 확인용</strong> · 김연화 · PDF ${synced.pdfPages}페이지 · HTML ${pages.length}페이지 · synced=${synced.synced}<br/>
  표지 총쪽수·바닥글은 아래 1~12p에서 확인 ·
  <a href="/a-kim-full.html">전체 HTML</a> ·
  <a href="/a-kim-full.pdf">PDF</a>
</div>
<div class="jump">
  <a href="#p-grand">③ 대형 명식표</a>
  <a href="#p-stem">천간 풀이</a>
  <a href="#p-branch">지지 풀이</a>
  <a href="#p-charts">오행·십성 도표</a>
  <a href="#p-toc">목차</a>
  <a href="#p1">표지</a>
</div>
${pages
  .slice(0, 12)
  .map((p, i) => {
    let id = `p${i + 1}`;
    if (i === idxGrand) id = "p-grand";
    else if (i === idxStem) id = "p-stem";
    else if (i === idxBranch) id = "p-branch";
    else if (i === idxCharts) id = "p-charts";
    else if (i === idxToc) id = "p-toc";
    else if (i === 0) id = "p1";
    return `<div id="${id}">${p}</div>`;
  })
  .join("\n")}
</body></html>`;
  writeFileSync(resolve(outDir, "preview-1-12.html"), preview, "utf8");

  // 여백·삽화 간단 점검 (앞 12장)
  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  await page.emulateMediaType("print");
  const audit = await page.evaluate(() => {
    const PX_PER_MM = 96 / 25.4;
    const list = [...document.querySelectorAll(".page")];
    const cover = list[0]?.innerText || "";
    const coverTotal = (cover.match(/총\s*(\d+)\s*페이지/) || [])[1] || null;
    const feet = list.slice(0, 12).map((pg, i) => {
      const f = pg.querySelector(".footer")?.textContent || "";
      const m = f.match(/(\d+)\s*\/\s*(\d+)/);
      return { page: i + 1, shown: m ? Number(m[1]) : null, total: m ? Number(m[2]) : null, foot: f.trim().slice(0, 60) };
    });
    const artPages = list.filter((pg) => pg.querySelector(".report-art")).length;
    const fitted = list.filter((pg) => pg.querySelector('[data-art-fit="1"]')).length;
    const gaps = [];
    list.slice(0, 20).forEach((pg, idx) => {
      if (pg.classList.contains("cover-page")) return;
      const footer = pg.querySelector(".footer");
      const dense = pg.querySelector(".dense");
      if (!footer || !dense) return;
      const art = dense.querySelector(".report-art");
      const fr = footer.getBoundingClientRect();
      let bottom;
      if (art) bottom = art.getBoundingClientRect().bottom;
      else {
        const kids = [...dense.children];
        const last = kids[kids.length - 1];
        bottom = last ? last.getBoundingClientRect().bottom : dense.getBoundingClientRect().bottom;
      }
      const gapMm = (fr.top - bottom) / PX_PER_MM;
      gaps.push({ page: idx + 1, gapMm: Math.round(gapMm * 10) / 10, hasArt: Boolean(art) });
    });
    return {
      htmlPages: list.length,
      coverTotal: coverTotal ? Number(coverTotal) : null,
      hasGrand: !!document.body.innerHTML.includes("나의 타고난 사주팔자"),
      hasRelations: !!document.querySelector('[data-visual="wuxing-relations"]'),
      hasCycle: !!document.querySelector('[data-visual="wuxing-cycle"]'),
      artPages,
      fitted,
      feet,
      gapsSample: gaps.slice(0, 12),
      idx: {
        grand: list.findIndex((p) => p.textContent.includes("나의 타고난 사주팔자")),
        stem: list.findIndex((p) => p.textContent.includes("사주 여덟 글자 · 천간 풀이")),
        charts: list.findIndex((p) => p.querySelector?.('[data-visual="wuxing-relations"]') || p.textContent.includes("기본 분석 도표")),
      },
    };
  });
  await page.close();

  const report = {
    ok:
      synced.synced === true &&
      synced.pdfPages === 122 &&
      pages.length === 122 &&
      audit.coverTotal === 122 &&
      audit.feet.every((f) => f.total === 122) &&
      audit.hasGrand &&
      audit.hasRelations &&
      audit.artPages > 40,
    synced,
    pdfPages: synced.pdfPages,
    htmlPages: pages.length,
    audit,
    anchors: { idxGrand, idxStem, idxBranch, idxCharts, idxToc },
    preview: "http://localhost:4177/preview-1-12.html#p-grand",
  };
  writeFileSync(resolve(outDir, "open-verify.json"), JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
} finally {
  await browser.close();
}
