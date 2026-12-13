/**
 * 8k/19k/29k/55k PDF·목차·표지·여백 통합 검증
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import { buildFormFromInput } from "../server/reportInput.mjs";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../output/product-qa");
mkdirSync(outDir, { recursive: true });

const failed = [];
const check = (name, ok, detail) => {
  if (!ok) failed.push({ name, detail });
  console.log(ok ? `PASS ${name}` : `FAIL ${name}`, detail ? JSON.stringify(detail) : "");
};

function tocEntries(html) {
  const pages = String(html)
    .split(/(?=<div class="page)/)
    .filter((c) => /class="page/.test(c) && /toc-page|目次/.test(c) && !/cover-page/.test(c));
  const out = [];
  for (const chunk of pages) {
    const start = chunk.indexOf('<div class="toc">');
    if (start < 0) continue;
    let i = start;
    let depth = 0;
    let end = -1;
    while (i < chunk.length) {
      const open = chunk.indexOf("<div", i);
      const close = chunk.indexOf("</div>", i);
      if (close < 0) break;
      if (open >= 0 && open < close) {
        depth += 1;
        i = open + 4;
      } else {
        depth -= 1;
        i = close + 6;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    const block = end > start ? chunk.slice(start, end) : "";
    const parts = [...block.matchAll(/class="part">([^<]+)/g)].map((m) => m[1]);
    const titles = [...block.matchAll(/class="topic">([^<]+)/g)].map((m) => m[1]);
    parts.forEach((part, idx) => out.push({ part, title: titles[idx] || "" }));
  }
  return out;
}

function coverLabel(html) {
  return (String(html).match(/class="sub cover-product">([^<]+)/) || [])[1] || "";
}

async function measureGaps(browser, pdfBytes, pageNums) {
  const page = await browser.newPage();
  try {
    const b64 = Buffer.from(pdfBytes).toString("base64");
    await page.exposeFunction("__qaPdfB64", async () => b64);
    await page.goto("about:blank");
    await page.addScriptTag({
      url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
    });
    await page.evaluate(() => {
      // eslint-disable-next-line no-undef
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    });
    return page.evaluate(async (nums) => {
      const data = await window.__qaPdfB64();
      const raw = atob(data);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
      // eslint-disable-next-line no-undef
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const out = [];
      for (const n of nums) {
        if (n > doc.numPages) continue;
        const pg = await doc.getPage(n);
        const vp = pg.getViewport({ scale: 1 });
        const tc = await pg.getTextContent();
        let minX = Infinity;
        let maxX = -Infinity;
        for (const it of tc.items) {
          if (!String(it.str || "").trim()) continue;
          const tx = it.transform?.[4] ?? 0;
          minX = Math.min(minX, tx);
          maxX = Math.max(maxX, tx + (it.width || 0));
        }
        const left = Math.round(minX * 10) / 10;
        const right = Math.round((vp.width - maxX) * 10) / 10;
        out.push({
          n,
          left,
          right,
          imbalance: Math.round(Math.abs(left - right) * 10) / 10,
          ok: Math.abs(left - right) <= 8 && left >= 35 && right >= 35,
        });
      }
      return { pdfPages: doc.numPages, samples: out };
    }, pageNums);
  } finally {
    await page.close();
  }
}

const person = {
  surname: "김",
  given: "검증",
  gender: "female",
  calendar: "solar",
  year: 1992,
  month: 9,
  day: 1,
  hour: 12,
  minute: 0,
  unknownTime: false,
  yaja: false,
  status: "single",
  role: "employee",
  concern: "2027년 이직 시기를 알고 싶습니다.",
};
const partner = {
  ...person,
  surname: "이",
  given: "상대",
  gender: "male",
  year: 1990,
  month: 3,
  day: 15,
  hour: 8,
};

const chrome = await resolveChromePath();
async function withBrowser(fn) {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chrome || undefined,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });
  try {
    return await fn(browser);
  } finally {
    await browser.close().catch(() => {});
  }
}

const pdfOpts = { preferMerged: true };
const reading = createReading(person, { analysisYear: 2027 });

try {
  // --- 8k ---
  await withBrowser(async (browser) => {
    const r = await generateSyncedReportPdf(
      browser,
      reading,
      { mode: "single", topicId: "career", selected: ["career"], analysisYear: 2027 },
      pdfOpts,
    );
    writeFileSync(resolve(outDir, "single-career.pdf"), r.pdfBytes);
    const toc = tocEntries(r.html);
    const cover = coverLabel(r.html);
    check("8k cover has 8000", /8,000원/.test(cover), { cover });
    check("8k toc has topic", toc.some((e) => /직장|진로|직업/.test(e.title) || e.part === "심층"), toc);
    check("8k toc has career guide", toc.some((e) => /진로 지침서/.test(e.title)), toc);
    check("8k toc has dang", toc.some((e) => e.part === "당사주"), toc);
    check("8k toc has closing", toc.some((e) => /종합 결론/.test(e.title)), toc);
    check("8k synced", r.synced && r.pdfPages === r.shownTotal, {
      pdf: r.pdfPages,
      shown: r.shownTotal,
    });
    check("8k no zoom", !(r.html.match(/style="[^"]*zoom:\s*0\./) || []).length);
    check("8k has pages", r.pdfPages >= 10, { pdf: r.pdfPages });
  });

  // --- 19k ---
  await withBrowser(async (browser) => {
    const r = await generateSyncedReportPdf(
      browser,
      reading,
      {
        mode: "triple",
        selected: ["wealth", "career", "marriage"],
        analysisYear: 2027,
      },
      pdfOpts,
    );
    writeFileSync(resolve(outDir, "triple.pdf"), r.pdfBytes);
    writeFileSync(resolve(outDir, "triple.html"), r.html, "utf8");
    const toc = tocEntries(r.html);
    const cover = coverLabel(r.html);
    check("19k cover has 19000", /19,000원/.test(cover), { cover });
    check("19k not only closing", toc.length >= 7, { count: toc.length, toc });
    check(
      "19k parts 1-3",
      toc.some((e) => e.part === "제1부") &&
        toc.some((e) => e.part === "제2부") &&
        toc.some((e) => e.part === "제3부"),
      toc,
    );
    check("19k first part is 제1부", toc.find((e) => /^제\d+부$/.test(e.part))?.part === "제1부", toc);
    check("19k dang >=3", toc.filter((e) => e.part === "당사주").length >= 3, toc);
    check("19k career guide", toc.some((e) => /진로 지침서/.test(e.title)), toc);
    check("19k closing", toc.some((e) => /종합 결론/.test(e.title)), toc);
    check("19k synced", r.synced && r.pdfPages === r.shownTotal, {
      pdf: r.pdfPages,
      shown: r.shownTotal,
    });
    check("19k no zoom", !(r.html.match(/style="[^"]*zoom:\s*0\./) || []).length);
    check("19k has pages", r.pdfPages >= 20, { pdf: r.pdfPages });
  });

  // --- 29k ---
  await withBrowser(async (browser) => {
    const r = await generateSyncedReportPdf(
      browser,
      reading,
      { mode: "full", analysisYear: 2027 },
      pdfOpts,
    );
    writeFileSync(resolve(outDir, "full.pdf"), r.pdfBytes);
    const toc = tocEntries(r.html);
    const cover = coverLabel(r.html);
    check("29k cover has 29000", /29,000원/.test(cover), { cover });
    check("29k has 제17", toc.some((e) => e.part === "제17부"), toc);
    check("29k has 개운", toc.some((e) => /개운/.test(e.part) || /개운/.test(e.title)), toc);
    check("29k has 평생", toc.some((e) => /평생/.test(e.title)), toc);
    check("29k has 맞춤", toc.some((e) => e.part === "맞춤" || /맞춤/.test(e.title)), toc);
    check("29k has 맺음", toc.some((e) => e.part === "맺음"), toc);
    check("29k toc pages", (r.html.match(/toc-continued|차례 \(계속\)/g) || []).length >= 1 || toc.length <= 16);
    check("29k synced", r.synced && r.pdfPages === r.shownTotal, {
      pdf: r.pdfPages,
      shown: r.shownTotal,
    });
    check("29k has pages", r.pdfPages >= 100, { pdf: r.pdfPages });
  });

  // --- 55k ---
  const formA = buildFormFromInput(person);
  const formB = buildFormFromInput(partner);
  const dual = buildDualPackReports(formA, formB, { analysisYear: 2027 });
  for (const rep of dual.reports) {
    await withBrowser(async (browser) => {
      const cover = coverLabel(rep.html);
      if (rep.key === "compat") {
        check(`${rep.key} cover`, cover === "2인 프리미엄 종합운세 · 두 사람의 심층 궁합", { cover });
      } else {
        check(`${rep.key} cover`, cover === "2인 프리미엄 종합운세 · 개인별 보고서", { cover });
      }
      check(`${rep.key} no 29000 price`, !/29,000원/.test(cover) && !/29,000원/.test(rep.html.slice(0, 8000)));
      check(`${rep.key} no 8000 price`, !/8,000원/.test(cover));
      const synced = await generateSyncedReportPdf(browser, rep.reading, rep.htmlOptions, pdfOpts);
      writeFileSync(resolve(outDir, `dual-${rep.key}.pdf`), synced.pdfBytes);
      check(`${rep.key} synced`, synced.synced && synced.pdfPages === synced.shownTotal, {
        pdf: synced.pdfPages,
        shown: synced.shownTotal,
      });
      const cover2 = coverLabel(synced.html);
      check(`${rep.key} synced cover`, cover2 === cover, { cover, cover2 });
      if (rep.key !== "compat") {
        const toc = tocEntries(synced.html);
        check(`${rep.key} toc 제17+`, toc.some((e) => e.part === "제17부"), {
          count: toc.length,
          tail: toc.slice(-6),
        });
        check(`${rep.key} toc 맺음`, toc.some((e) => e.part === "맺음"));
      }
      check(`${rep.key} has pages`, synced.pdfPages >= 8, { pdf: synced.pdfPages });
    });
  }
} catch (err) {
  console.error(err);
  failed.push({ name: "suite_crash", detail: String(err?.message || err) });
}

console.log(JSON.stringify({ ok: failed.length === 0, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
