/**
 * 동기화된 보고서 HTML의 각 .page를 A4 높이로 재고
 * 겹침·잘림·고립 제목·빈 쪽을 검사한다. HTML 게이트와 별개.
 */
import { PDFDocument } from "pdf-lib";

const INSPECT_CSS = `
.page {
  height: 297mm !important;
  max-height: 297mm !important;
  min-height: 297mm !important;
  overflow: hidden !important;
}
.page.cover-page {
  height: 297mm !important;
  max-height: 297mm !important;
}
.report-toolbar, .print-bar, .mobile-tip { display: none !important; }
`;

function extractStyle(html) {
  const m = String(html || "").match(/<style>([\s\S]*?)<\/style>/);
  return m ? m[1] : "";
}

function pageChunks(html) {
  return String(html || "")
    .split(/(?=<div class="page)/)
    .filter((c) => /class="page/.test(c));
}

const PAGE_INSPECT = () => {
  const page = document.querySelector(".page");
  if (!page) return [];
  const hits = [];
  const overlap = (a, b) => {
    const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return { ix, iy, area: ix * iy };
  };
  const labelOf = (el) => {
    const t = (el.innerText || el.getAttribute("data-visual") || el.tagName || "")
      .replace(/\s+/g, " ")
      .trim();
    return `${el.tagName.toLowerCase()}:${t.slice(0, 48)}`;
  };
  const pr = page.getBoundingClientRect();
  const footer = page.querySelector(".footer, .print-running-footer");
  const fr = footer ? footer.getBoundingClientRect() : null;
  const limitBottom = fr && fr.top > pr.top + 40 ? fr.top : pr.bottom - 8;
  const text = (page.innerText || "").replace(/\s+/g, " ").trim();
  const bodyText = text
    .replace(/천기노트.*?맞춤 리포트/g, "")
    .replace(/\d+\s*\/\s*\d+/g, "")
    .replace(/참고용 안내 자료/g, "")
    .trim();
  const hasVisual = Boolean(page.querySelector(".visual-slot, table, svg, img, .natal-board"));
  const cover = page.classList.contains("cover-page") || /귀인|天機/.test(text);
  if (!cover && bodyText.replace(/\s/g, "").length < 40 && !hasVisual) {
    hits.push({ kind: "empty", note: "본문 거의 없음" });
  }
  const heads = [...page.querySelectorAll("h2, h3")];
  heads.forEach((h) => {
    const after = (h.parentElement?.innerText || "").replace(h.innerText || "", "").replace(/\s/g, "");
    const hr = h.getBoundingClientRect();
    if (after.length < 24 && hr.bottom > limitBottom - 90 && !page.querySelector("table, .card, p")) {
      hits.push({ kind: "isolated-heading", note: (h.innerText || "").slice(0, 40) });
    }
  });
  const nodes = [...page.querySelectorAll("h2, h3, table, .visual-slot, img, .natal-board, .section-head")].filter(
    (el) => {
      const r = el.getBoundingClientRect();
      return r.width >= 12 && r.height >= 12;
    },
  );
  for (let i = 0; i < nodes.length; i += 1) {
    const a = nodes[i];
    const ra = a.getBoundingClientRect();
    if (ra.bottom > limitBottom + 8 && ra.top < limitBottom - 4) {
      hits.push({ kind: "clip", note: labelOf(a) });
    }
    if (ra.left < pr.left - 4 || ra.right > pr.right + 8) {
      hits.push({ kind: "side-overflow", note: labelOf(a) });
    }
    for (let j = i + 1; j < nodes.length; j += 1) {
      const b = nodes[j];
      if (a.contains(b) || b.contains(a)) continue;
      const rb = b.getBoundingClientRect();
      const o = overlap(ra, rb);
      if (o.ix > 10 && o.iy > 10 && o.area > 160) {
        hits.push({ kind: "overlap", note: `${labelOf(a)} × ${labelOf(b)} (${Math.round(o.area)})` });
      }
    }
  }
  return hits;
};

export async function inspectHtmlLayout(browser, html) {
  const style = extractStyle(html);
  const chunks = pageChunks(html);
  const page = await browser.newPage();
  const hits = [];
  try {
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
    for (let i = 0; i < chunks.length; i += 1) {
      const doc = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><style>${style}\n${INSPECT_CSS}</style></head><body><main class="sheet-root">${chunks[i]}</main></body></html>`;
      await page.setContent(doc, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.emulateMediaType("print");
      const local = await page.evaluate(PAGE_INSPECT);
      for (const h of local) hits.push({ page: i + 1, ...h });
    }
  } finally {
    await page.close();
  }
  const uniq = [];
  const seen = new Set();
  for (const h of hits) {
    const k = `${h.page}|${h.kind}|${h.note}`;
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(h);
  }
  return { pages: chunks.length, hits: uniq };
}

export async function inspectPdfBytes(_browser, pdfBytes) {
  const doc = await PDFDocument.load(pdfBytes);
  return { pdfPages: doc.getPageCount(), empty: [], pages: [], text: "" };
}

export async function shotFailingPages(browser, html, hits, dir, { limit = 12 } = {}) {
  const { mkdirSync } = await import("node:fs");
  const path = await import("node:path");
  mkdirSync(dir, { recursive: true });
  const want = [...new Set((hits || []).map((h) => h.page))].slice(0, limit);
  if (!want.length) return [];
  const style = extractStyle(html);
  const chunks = pageChunks(html);
  const page = await browser.newPage();
  const files = [];
  try {
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
    for (const n of want) {
      const chunk = chunks[n - 1];
      if (!chunk) continue;
      const doc = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><style>${style}</style></head><body><main class="sheet-root">${chunk}</main></body></html>`;
      await page.setContent(doc, { waitUntil: "domcontentloaded", timeout: 60000 });
      const handle = await page.$(".page");
      if (!handle) continue;
      const file = path.join(dir, `fail-page-${String(n).padStart(3, "0")}.png`);
      await handle.screenshot({ path: file });
      files.push(file);
    }
  } finally {
    await page.close();
  }
  return files;
}
