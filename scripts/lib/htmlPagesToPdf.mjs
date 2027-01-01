/**
 * 논리 .page마다 단독 A4 PDF를 만든 뒤 병합.
 * 살짝 넘치는 장은 여백 압축 → 그래도 넘치면 DOM 자식 단위로 균등 분할해
 * 얇은 오버플로 꼬리(하단 50%+ 공백)를 막는다. 본문·글자 크기(12.5pt)는 유지.
 */
import { PDFDocument } from "pdf-lib";
import { reportArtBlock } from "../../src/lib/reportArt.js";

function extractStyle(html) {
  const m = String(html || "").match(/<style>([\s\S]*?)<\/style>/);
  return m ? m[1] : "";
}

function pageChunksOf(html) {
  return String(html || "")
    .split(/(?=<div class="page)/)
    .filter((c) => /class="page/.test(c));
}

function withLastPage(chunk) {
  return String(chunk).replace(/class="page([^"]+)"/, (m, cls) =>
    /\blast-page\b/.test(cls) ? m : `class="page${cls} last-page"`,
  );
}

/* .page padding 15mm×2 → 본문 가용 높이 267mm (CSS zoom 미사용) */
const A4_CONTENT_PX = (267 * 96) / 25.4;

const UNCLIP_CSS = `
  .page { height: auto !important; max-height: none !important; min-height: 0 !important; overflow: visible !important; }
  .page .dense { overflow: visible !important; overflow-y: visible !important; max-height: none !important; min-height: auto !important; flex: 0 0 auto !important; }
`;

const COMPACT_CSS = `
  .page, .dense, .card p, .evidence p, .solid-card p, p {
    font-size: 12.5pt !important;
  }
  .card { padding: 7px 9px !important; margin-bottom: 5px !important; }
  .card p, .evidence p, .solid-card p { margin: 0 0 0.35em !important; }
  .section-head { margin: 0 0 5px !important; }
  h2 { margin: 0 0 5px !important; }
  .evidence { padding: 7px 9px !important; margin-bottom: 5px !important; }
  .visual-slot { margin: 3px 0 5px !important; padding: 3px 5px 1px !important; }
  .visual-slot svg { max-height: 130px !important; }
  .ornament { max-height: 44px !important; margin: 6px auto 3px !important; }
  .month-pack .card { margin-bottom: 4px !important; padding: 6px 8px !important; }
  hr.rule { margin: 5px 0 !important; }
`;

/**
 * @param {import('puppeteer').Page} probe
 * @param {Buffer|Uint8Array} pdfBuf
 */
async function usablePageIndices(probe, pdfBuf) {
  const b64 = Buffer.from(pdfBuf).toString("base64");
  return probe.evaluate(async (data) => {
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    // eslint-disable-next-line no-undef
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const out = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const pg = await doc.getPage(n);
      const tc = await pg.getTextContent();
      let text = tc.items.map((it) => it.str).join("");
      text = text.replace(/\s+/g, "");
      text = text
        .replace(/천기노트\|.*?맞춤리포트/g, "")
        .replace(/천기노트—참고용안내자료/g, "")
        .replace(/천기노트.*?참고용안내자료/g, "");
      const chartish = /(지수|그래프|월별|대운|오행|원국|십신|운성|신살)/.test(text);
      if (text.length >= 60 || (chartish && text.length >= 16)) out.push(n - 1);
    }
    return out.length ? out : [0];
  }, b64);
}

function wrapPageDoc(style, running, pageInnerHtml) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><style>${style}</style></head><body><main class="sheet-root">${pageInnerHtml}</main>${running}</body></html>`;
}

/** 인쇄 overflow:hidden에 가려진 실제 본문 높이. 1보다 크면 마지막 문장이 잘린다. */
async function unclippedRatio(page) {
  return page.evaluate((limit) => {
    const pageEl = document.querySelector(".page");
    const dense = document.querySelector(".page .dense") || pageEl;
    if (!pageEl || !dense) return 1;
    const saved = [
      [pageEl, pageEl.getAttribute("style")],
      [dense, dense.getAttribute("style")],
    ];
    pageEl.style.setProperty("height", "auto", "important");
    pageEl.style.setProperty("max-height", "none", "important");
    pageEl.style.setProperty("min-height", "0", "important");
    pageEl.style.setProperty("overflow", "visible", "important");
    dense.style.setProperty("overflow", "visible", "important");
    dense.style.setProperty("overflow-y", "visible", "important");
    dense.style.setProperty("max-height", "none", "important");
    dense.style.setProperty("min-height", "auto", "important");
    dense.style.setProperty("flex", "0 0 auto", "important");
    const footer = pageEl.querySelector(".footer");
    const content = Math.max(dense.scrollHeight, Math.ceil(dense.getBoundingClientRect().height));
    const foot = footer ? Math.ceil(footer.getBoundingClientRect().height) : 0;
    for (const [el, prev] of saved) {
      if (prev == null) el.removeAttribute("style");
      else el.setAttribute("style", prev);
    }
    const available = Math.max(160, limit - foot - 28);
    return content / available;
  }, A4_CONTENT_PX);
}

/**
 * 오버플로 시 .dense 자식을 A4 한도 안에 균등 분할한 HTML 조각 배열 반환.
 * @param {import('puppeteer').Page} page
 * @returns {Promise<string[]|null>}
 */
async function planBalancedDenseSplits(page) {
  return page.evaluate((limit) => {
    const pageEl = document.querySelector(".page");
    const dense = document.querySelector(".page .dense");
    if (!pageEl || !dense) return null;
    pageEl.style.setProperty("height", "auto", "important");
    pageEl.style.setProperty("max-height", "none", "important");
    pageEl.style.setProperty("min-height", "0", "important");
    pageEl.style.setProperty("overflow", "visible", "important");
    dense.style.setProperty("overflow", "visible", "important");
    dense.style.setProperty("max-height", "none", "important");
    dense.style.setProperty("min-height", "auto", "important");
    dense.style.setProperty("flex", "0 0 auto", "important");
    const footEl = pageEl.querySelector(".footer");
    const foot = footEl ? Math.ceil(footEl.getBoundingClientRect().height) : 0;
    const available = Math.max(160, limit - foot - 28);
    const fit = available * 0.98;
    // 큰 단일 블록은 손자 단위로 펼쳐 균등 분할 (2자식→얇은 꼬리 방지)
    const units = [];
    const keepTogether = (el) =>
      el?.classList?.contains("keep-block") || el?.classList?.contains("card-keep");
    for (const kid of dense.children) {
      const kh = kid.getBoundingClientRect().height;
      const sub = [...kid.children].filter((c) => {
        const tag = c.tagName;
        return tag === "DIV" || tag === "P" || tag === "TABLE" || tag === "UL" || tag === "SECTION" || tag === "H2" || tag === "H3";
      });
      if (kh > fit * 0.52 && sub.length >= 2 && !keepTogether(kid)) {
        for (const s of sub) units.push(s);
      } else {
        units.push(kid);
      }
    }
    if (units.length < 2 && units[0] && !keepTogether(units[0])) {
      const nested = [...units[0].children].filter((c) => {
        const tag = c.tagName;
        return tag === "DIV" || tag === "P" || tag === "TABLE" || tag === "UL" || tag === "SECTION" || tag === "H2" || tag === "H3";
      });
      if (nested.length >= 2) units.splice(0, 1, ...nested);
    }
    if (units.length < 2) return null;

    const heights = units.map((el) => el.getBoundingClientRect().height + 12);
    const total = heights.reduce((a, b) => a + b, 0);
    const htmls = units.map((el) => el.outerHTML);
    const monthish = htmls.some((h) => /month-pack|월\s*·/.test(h) || (/class="card"/.test(h) && /\d+월/.test(h)));
    // 높이 측정이 짧아도 월 카드는 넘치면 반드시 나눈다. 한 장에 넣으면 6·12월이 잘린다.
    if (!monthish && total <= available * 0.9) return null;

    /** 탐욕 패킹: 인덱스 구간으로 관리해 높이 재계산 가능 */
    const isHead = (html) => {
      const plain = String(html || "").replace(/<[^>]+>/g, "").replace(/\s+/g, "");
      if (/<h2\b|<h3\b|section-head/.test(String(html || "")) && (plain.length < 40 || /실생활 행동 지침/.test(plain))) return true;
      if (/card-keep/.test(String(html || "")) && /<h3\b/.test(String(html || "")) && !/<p[\s>]/.test(String(html || ""))) {
        return true;
      }
      return /card-keep/.test(String(html || "")) && plain.length < 24;
    };
    const packs = [];
    let start = 0;
    let h = 0;
    for (let i = 0; i < htmls.length; i += 1) {
      const kh = heights[i];
      if (i > start && h + kh > fit) {
        let end = i;
        let packH = h;
        if (end - start > 1 && isHead(htmls[end - 1])) {
          end -= 1;
          packH -= heights[end];
        }
        if (end - start === 1 && isHead(htmls[start])) {
          packs.push({ start, end: i + 1, h: h + kh });
          start = i + 1;
          h = 0;
          continue;
        }
        if (end > start) {
          packs.push({ start, end, h: packH });
          start = end;
          h = 0;
        }
      }
      h += kh;
    }
    packs.push({ start, end: htmls.length, h });

    if (monthish && packs.length < 2 && htmls.length >= 2) {
      const mid = Math.ceil(htmls.length / 2);
      packs.length = 0;
      packs.push({ start: 0, end: mid, h: heights.slice(0, mid).reduce((a, b) => a + b, 0) });
      packs.push({ start: mid, end: htmls.length, h: heights.slice(mid).reduce((a, b) => a + b, 0) });
    }

    // 마지막 묶음이 얇으면 직전에서 자식을 넘겨 균형
    if (packs.length >= 2) {
      for (let guard = 0; guard < 16; guard += 1) {
        const last = packs[packs.length - 1];
        const prev = packs[packs.length - 2];
        const lastCount = last.end - last.start;
        const prevCount = prev.end - prev.start;
        if (last.h >= fit * 0.48 || prevCount <= 1) break;
        if (isHead(htmls[prev.start]) && prevCount <= 2) break;
        const moveIdx = prev.end - 1;
        const moveH = heights[moveIdx];
        if (isHead(htmls[moveIdx])) break;
        if (last.h + moveH > fit * 1.02 && lastCount >= 1 && last.h >= fit * 0.32) break;
        prev.end = moveIdx;
        prev.h -= moveH;
        last.start = moveIdx;
        last.h += moveH;
      }
      // 월 카드는 높이 측정이 짧아 재흡수하면 마지막 달이 잘린다. 흡수하지 않는다.
      const last = packs[packs.length - 1];
      const prev = packs[packs.length - 2];
      if (!monthish && last && prev && last.h < fit * 0.4 && prev.h + last.h <= fit * 0.82) {
        prev.end = last.end;
        prev.h += last.h;
        packs.pop();
      }
    }

    // 얇은 꼬리 흡수로 1묶음만 남으면 그 1장을 강한 압축으로 재인쇄
    if (packs.length < 1) return null;

    const cls = pageEl.getAttribute("class") || "page";
    const header = pageEl.querySelector(".report-header");
    const footer = pageEl.querySelector(".footer");
    const headerHtml = header ? header.outerHTML : "";
    const footerHtml = footer ? footer.outerHTML : "";

    return packs.map((p, idx) => {
      const pageCls = idx === packs.length - 1 ? `${cls} last-page` : cls.replace(/\blast-page\b/g, "").trim();
      const body = htmls.slice(p.start, p.end).join("");
      return `<div class="${pageCls}">${headerHtml}<div class="dense">${body}</div>${footerHtml}</div>`;
    });
  }, A4_CONTENT_PX);
}

async function pdfOne(page) {
  return page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
}

function stripInlineZoom(chunk) {
  return String(chunk)
    .replace(/\sstyle="zoom:[^"]*"/g, "")
    .replace(/style="zoom:[^"]*;\s*/g, 'style="');
}

function applyZoom(chunk, _z) {
  // zoom은 A4 좌상단 축소·우측 공백을 만들므로 적용하지 않음
  return stripInlineZoom(chunk).replace(/\s*last-page\b/g, "");
}

function extractDenseInner(chunk) {
  const m = String(chunk).match(/<div class="dense[^"]*"[^>]*>([\s\S]*)<\/div>\s*<div class="footer">/);
  return m ? m[1] : null;
}

function stripReportArt(chunk) {
  return String(chunk)
    .replace(/<div class="report-art[\s\S]*?<\/div>/g, "")
    .replace(/\s*has-report-art\b/g, "")
    .replace(/\s*has-roomy-art\b/g, "");
}

function isProtectedChapter(chunk) {
  return /핵심 기질과 인생 흐름 총평|사주명식표|맺음말|리포트 시작 안내|고객님이 가장 궁금해하신 질문/.test(
    String(chunk || ""),
  );
}

function isArtOnlyChunk(chunk) {
  if (isProtectedChapter(chunk)) return false;
  const body = String(extractDenseInner(chunk) || chunk || "");
  if (!/data-art=|class="report-art/.test(body)) return false;
  if (/<div class="card|<table|data-visual=|section-head|toc-page|month-pack/.test(body)) return false;
  const text = body.replace(/<[^>]+>/g, "").replace(/\s+/g, "");
  return text.length < 90;
}

function takeTrailingEmptyHeading(body) {
  const text = String(body || "").trim();
  const wrappedHead = text.match(
    /<div class="keep-block">\s*<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*$/i,
  );
  if (wrappedHead && /맺음말|생활 조언|맞춤/.test(wrappedHead[0])) {
    const before = text
      .slice(0, text.length - wrappedHead[0].length)
      .replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "")
      .trim();
    if (before) return { tail: wrappedHead[0].trim(), before };
  }
  const keep = text.match(/<div class="card-keep"><h3>[^<]*<\/h3><\/div>\s*$/i);
  if (keep) {
    let start = text.length - keep[0].length;
    let before = text.slice(0, start).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
    const head = before.match(/<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*$/i);
    if (head && !/<div class="(?:card|evidence|table-block)|<p[\s>]|<table/i.test(head[0])) {
      start = before.length - head[0].length;
      before = before.slice(0, start).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
    } else {
      start = text.length - keep[0].length;
      before = text.slice(0, start).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
    }
    if (!before) return null;
    return { tail: text.slice(start).trim(), before };
  }
  const headOnly = text.match(/<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*$/i);
  if (!headOnly || /<div class="(?:card|evidence|table-block)|<p[\s>]|<table/i.test(headOnly[0])) {
    const subOnly = text.match(/(?:<div class="keep-block">\s*)?<h3[^>]*>[\s\S]*?<\/h3>\s*(?:<\/div>\s*)*$/i);
    if (subOnly && !/<table|<p[\s>]/i.test(subOnly[0])) {
      const beforeSub = text
        .slice(0, text.length - subOnly[0].length)
        .replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "")
        .replace(/<div class="keep-block">\s*$/i, "")
        .trim();
      if (beforeSub) return { tail: subOnly[0].replace(/<\/div>\s*$/i, "").trim(), before: beforeSub };
    }
    return null;
  }
  const before = text.slice(0, text.length - headOnly[0].length).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
  if (!before) return null;
  return { tail: headOnly[0].trim(), before };
}

/** 잔여 공백 장에 전통 오행도 삽입(본문 유지, 남는 공간 세로 중앙) */
function withSparseWuxingArt(chunk) {
  if (!chunk || /data-art=/.test(chunk) || /cover-page|toc-page|目次/.test(chunk)) return chunk;
  if (
    /intro-card|closing-card|last-page|리포트 시작|이 보고서를 읽는 방법|이 단품에서 다루는 것|명리학적 근거 요약|고객 질문|맞춤[1-4]|질문에 대한 직접/.test(
      chunk,
    )
  ) {
    return chunk;
  }
  const art = reportArtBlock("wuxing", { roomy: true });
  if (!art) return chunk;
  if (!/<div class="dense"[^>]*>/.test(chunk)) return chunk;
  return String(chunk).replace(
    /(<div class=")dense([^"]*"[^>]*>)([\s\S]*)(<\/div>\s*<div class="footer">)/,
    `$1dense has-roomy-art$2$3<div class="sparse-art-rest">${art}</div>$4`,
  );
}

function mergePageChunks(prev, cur) {
  const prevBody = extractDenseInner(prev);
  const curBody = extractDenseInner(cur);
  if (prevBody == null || curBody == null) return null;
  const header = (prev.match(/<div class="report-header">[\s\S]*?<\/div>/) || [""])[0];
  const footer = (prev.match(/<div class="footer">[\s\S]*?<\/div>/) || [""])[0];
  const cls = (prev.match(/class="page([^"]*)"/) || [, " "])[1].replace(/\bchapter\b/g, " ");
  return `<div class="page${cls}">${header}<div class="dense">${prevBody}\n<hr class="rule" />\n${curBody}</div>${footer}</div>`;
}

/**
 * 논리 .page가 A4를 넘치면 zoom 우선, 그래도 심하면 dense 분할.
 * 거의 빈 꼬리 쪽은 직전 장에 흡수해 크롬 인쇄 빈 쪽을 줄인다.
 * @param {import('puppeteer').Browser} browser
 * @param {string} fullHtml
 * @returns {Promise<string>}
 */
export async function refitHtmlPagesForPrint(browser, fullHtml) {
  const style = extractStyle(fullHtml);
  const chunks = pageChunksOf(fullHtml);
  if (!chunks.length) return fullHtml;
  const running = `<div class="print-running-footer">천기노트 — 참고용 안내 자료</div>`;
  const headMatch = String(fullHtml).match(/^[\s\S]*?<main[^>]*>/i);
  const tailMatch = String(fullHtml).match(/<\/main>[\s\S]*$/i);
  const head = headMatch ? headMatch[0] : null;
  const tail = tailMatch ? tailMatch[0] : "</main></body></html>";
  if (!head) return fullHtml;

  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  const fitted = [];
  let absorbed = [];
  try {
    async function placeChunk(chunk, depth) {
      const safe = withLastPage(stripInlineZoom(chunk));
      await page.setContent(wrapPageDoc(style, running, safe), {
        waitUntil: "domcontentloaded",
        timeout: 180000,
      });
      await page.emulateMediaType("print");
      const ratio = await unclippedRatio(page);
      const candidate = applyZoom(chunk, 1);
      if (ratio <= 1) {
        fitted.push(candidate);
        return;
      }
      if (depth >= 5) {
        fitted.push(candidate);
        return;
      }
      await page.setContent(wrapPageDoc(style, running, safe), {
        waitUntil: "domcontentloaded",
        timeout: 180000,
      });
      await page.emulateMediaType("print");
      await page.addStyleTag({ content: UNCLIP_CSS });
      const splits = await planBalancedDenseSplits(page);
      if (!splits || splits.length < 2) {
        fitted.push(candidate);
        return;
      }
      for (let si = 0; si < splits.length; si += 1) {
        let html = splits[si].replace(/\s*last-page\b/g, "");
        if (si > 0) {
          html = html.replace(/\bchapter\b/g, "").replace(/class="page\s+"/g, 'class="page "');
        }
        await placeChunk(html, depth + 1);
      }
    }
    for (const chunk of chunks) {
      const isCover = /cover-page/.test(chunk);
      if (isCover) {
        fitted.push(chunk.replace(/\s*last-page\b/g, ""));
        continue;
      }
      // 오행도 잔여 공백 장: zoom 없이 상·하 padding 중앙 배치 유지
      if (/has-roomy-art|data-art="wuxing"/.test(chunk) && /sparse-art-rest/.test(chunk)) {
        fitted.push(stripInlineZoom(chunk).replace(/\s*last-page\b/g, ""));
        continue;
      }

      await placeChunk(chunk, 0);
    }

  const concernish = /고객님이 가장 궁금해하신 질문|질문의 핵심 답변|역학적 해석 근거|주의할 시기|현실적인 준비 방법|질문과 맞닿은 현재 흐름|맞춤[123]/;
  async function mergedFits(prev, chunk) {
    const merged = mergePageChunks(prev, chunk);
    if (!merged) return null;
    await page.setContent(wrapPageDoc(style, running, withLastPage(stripInlineZoom(merged))), {
      waitUntil: "domcontentloaded",
      timeout: 180000,
    });
    await page.emulateMediaType("print");
    const mergedRatio = await unclippedRatio(page);
    return mergedRatio <= 1 ? stripInlineZoom(merged) : null;
  }
  async function absorbSparse(list) {
    const out = [];
    for (const chunk of list) {
      const chunkText = String(extractDenseInner(chunk) || "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, "");
      const shortContinuation = chunkText.length < 280 && !/\bchapter\b/.test(chunk);
      const prev = out[out.length - 1];
      const concernCont =
        prev &&
        /keep-apart/.test(prev) &&
        /keep-apart/.test(chunk) &&
        concernish.test(extractDenseInner(prev) || "") &&
        concernish.test(extractDenseInner(chunk) || "");
      if (/month-pack/.test(prev || "") && /month-pack/.test(chunk)) {
        out.push(chunk);
        continue;
      }
      const keepApartHold =
        /keep-apart/.test(chunk) && !concernCont && chunkText.length >= 280;
      const closingTitleOnly =
        /맺음말|종합 결론/.test(chunk) &&
        chunkText.length < 80 &&
        /section-head/.test(chunk) &&
        !/closing-card/.test(chunk);
      if (closingTitleOnly) {
        out.push(chunk);
        continue;
      }
      if (
        !out.length ||
        /cover-page/.test(chunk) ||
        (/\bchapter\b/.test(chunk) && !shortContinuation && !concernCont) ||
        /toc-page|目次/.test(chunk) ||
        /\blast-page\b/.test(chunk) ||
        keepApartHold
      ) {
        out.push(chunk);
        continue;
      }
      const text = chunkText;
      if (/cover-page/.test(prev) || /toc-page|目次/.test(prev)) {
        out.push(chunk);
        continue;
      }
      const prevText = String(extractDenseInner(prev) || "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, "");
      const prevMicro = prevText.length > 0 && prevText.length < 280 && !/cover-page/.test(prev);
      if (prevMicro && text.length > 40) {
        const glued = await mergedFits(prev, chunk);
        if (glued) {
          out[out.length - 1] = glued;
          continue;
        }
      }
      const micro = text.length < 280;
      const orphanHead =
        text.length < 320 &&
        (/section-head/.test(chunk) || /card-keep/.test(chunk) || /solid-card/.test(chunk)) &&
        !/<table[\s>]/.test(chunk) &&
        prevText.length < 1800;
      const guideOnly =
        /action-guide-card/.test(chunk) &&
        text.length < 560 &&
        !/<table[\s>]/.test(chunk);
      const artOnly = isArtOnlyChunk(chunk);
      if ((micro || orphanHead || guideOnly || artOnly || concernCont) && prevText.length < 2200) {
        let merged = await mergedFits(prev, chunk);
        if (!merged && /data-art=/.test(chunk)) {
          merged = await mergedFits(prev, stripReportArt(chunk));
        }
        if (merged) {
          out[out.length - 1] = merged;
          continue;
        }
      }
      if (artOnly) continue;
      out.push(chunk);
    }
    return out;
  }

  // 거의 빈 꼬리·고아 짧은 장을 직전 장에 흡수 (표지·의도된 장 구분 유지)
  absorbed = await absorbSparse(fitted);

  const joined = [];
  for (let i = 0; i < absorbed.length; i += 1) {
    const chunk = absorbed[i];
    const next = absorbed[i + 1];
    const text = String(extractDenseInner(chunk) || "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, "");
    const visual = /<svg|<table|<img/i.test(chunk);
    const orphanTitleOnly =
      text.length < 160 &&
      (/card-keep/.test(chunk) || /section-head/.test(chunk) || /solid-card/.test(chunk)) &&
      !/<table[\s>]/.test(chunk);
    if (
      next &&
      (!visual || orphanTitleOnly) &&
      (text.length < 80 || orphanTitleOnly) &&
      !/cover-page|toc-page|目次/.test(chunk) &&
      !/cover-page|toc-page|目次/.test(next)
    ) {
      const merged = mergePageChunks(chunk, next);
      if (merged) {
        await page.setContent(wrapPageDoc(style, running, withLastPage(stripInlineZoom(merged))), {
          waitUntil: "domcontentloaded",
          timeout: 180000,
        });
        await page.emulateMediaType("print");
        const mergedRatio = await unclippedRatio(page);
        if (mergedRatio <= 1) {
          joined.push(stripInlineZoom(merged));
          i += 1;
          continue;
        }
        const before = fitted.length;
        await placeChunk(stripInlineZoom(merged), 0);
        const pieces = fitted.splice(before);
        if (pieces.length >= 2) {
          joined.push(...pieces);
          i += 1;
          continue;
        }
        fitted.splice(before, fitted.length - before);
      }
      if (
        orphanTitleOnly &&
        /실생활 행동 지침/.test(chunk) &&
        /action-guide-card/.test(next)
      ) {
        const moved = mergePageChunks(chunk, next);
        if (moved) {
          joined.push(stripInlineZoom(moved));
          i += 1;
          continue;
        }
      }
    }
    joined.push(chunk);
  }
  for (let i = 0; i < joined.length - 1; i += 1) {
    const chunk = joined[i];
    const next = joined[i + 1];
    if (/cover-page|toc-page|目次/.test(chunk) || /cover-page|toc-page|目次/.test(next)) continue;
    const body = extractDenseInner(chunk) || "";
    const nextBody = extractDenseInner(next) || "";
    if (/action-guide-card/.test(body) || !/action-guide-card/.test(nextBody)) continue;
    const headAt = Math.max(body.lastIndexOf('<div class="section-head">'), body.lastIndexOf('<div class="section-head" '));
    if (headAt < 0) continue;
    const tail = body.slice(headAt);
    if (!/실생활 행동 지침/.test(tail) || /action-guide-card/.test(tail)) continue;
    const headMatch = tail.match(/^<div class="section-head"[^>]*>[\s\S]*?<\/div>/);
    if (!headMatch) continue;
    const before = body
      .slice(0, headAt)
      .replace(/<hr class="rule"\s*\/>\s*$/i, "")
      .trim();
    const nextClean = /report-art/.test(nextBody)
      ? nextBody.replace(/<div class="report-art[\s\S]*?<\/div>/g, "").trim()
      : nextBody;
    joined[i + 1] = next.replace(nextBody, `${headMatch[0]}\n${nextClean}`);
    if (before.replace(/<[^>]+>/g, "").replace(/\s+/g, "").length >= 40) {
      joined[i] = chunk.replace(body, before);
    } else {
      joined.splice(i, 1);
      i -= 1;
    }
  }
  for (let i = 0; i < joined.length - 1; i += 1) {
    const chunk = joined[i];
    const next = joined[i + 1];
    if (/cover-page|toc-page|目次/.test(chunk) || /cover-page|toc-page|目次/.test(next)) continue;
    const body = extractDenseInner(chunk) || "";
    const nextBody = extractDenseInner(next) || "";
    const moved = takeTrailingEmptyHeading(body);
    if (!moved) continue;
    const nextClean = /report-art/.test(nextBody)
      ? nextBody.replace(/<div class="report-art[\s\S]*?<\/div>/g, "").trim()
      : nextBody;
    joined[i + 1] = next.replace(nextBody, `${moved.tail}\n${nextClean}`);
    if (moved.before.replace(/<[^>]+>/g, "").replace(/\s+/g, "").length >= 40) {
      joined[i] = chunk.replace(body, moved.before);
    } else {
      joined.splice(i, 1);
      i -= 1;
    }
  }
  fitted.length = 0;
  for (const chunk of joined) {
    if (/cover-page/.test(chunk) || /toc-page|目次/.test(chunk)) {
      fitted.push(chunk.replace(/\s*last-page\b/g, ""));
      continue;
    }
    await placeChunk(chunk, 0);
  }
  for (let i = 0; i < fitted.length - 1; i += 1) {
    const chunk = fitted[i];
    const next = fitted[i + 1];
    if (/cover-page|toc-page|目次/.test(chunk) || /cover-page|toc-page|目次/.test(next)) continue;
    const body = extractDenseInner(chunk) || "";
    const nextBody = extractDenseInner(next) || "";
    const moved = takeTrailingEmptyHeading(body);
    if (!moved) continue;
    fitted[i + 1] = next.replace(nextBody, `${moved.tail}\n${nextBody}`);
    if (moved.before.replace(/<[^>]+>/g, "").replace(/\s+/g, "").length >= 40) {
      fitted[i] = chunk.replace(body, moved.before);
    } else {
      fitted.splice(i, 1);
      i -= 1;
    }
  }
  const reunited = fitted.slice();
  fitted.length = 0;
  for (const chunk of reunited) {
    if (/cover-page/.test(chunk) || /toc-page|目次/.test(chunk)) {
      fitted.push(chunk.replace(/\s*last-page\b/g, ""));
      continue;
    }
    await placeChunk(chunk, 0);
  }
  absorbed = await absorbSparse(fitted);
  for (let i = 0; i < absorbed.length; i += 1) {
    const chunk = absorbed[i];
    const body = extractDenseInner(chunk) || "";
    const text = body.replace(/<[^>]+>/g, "").replace(/\s+/g, "");
    if (
      text.length > 0 &&
      text.length < 280 &&
      !/data-art=/.test(chunk) &&
      !/cover-page|toc-page|目次|intro-card|closing-card|last-page|리포트 시작|이 보고서를 읽는 방법|명리학적 근거 요약|고객 질문|맞춤[1-4]/.test(
        chunk,
      ) &&
      !/<table|data-visual=/.test(body)
    ) {
      const filled = withSparseWuxingArt(chunk);
      await page.setContent(wrapPageDoc(style, running, withLastPage(stripInlineZoom(filled))), {
        waitUntil: "domcontentloaded",
        timeout: 180000,
      });
      await page.emulateMediaType("print");
      if ((await unclippedRatio(page)) <= 1) absorbed[i] = filled;
    }
  }
  } finally {
    await page.close();
  }

  // zoom 보정 없이 인라인 zoom만 제거
  const finalChunks = absorbed
    .map((chunk) => stripInlineZoom(chunk))
    .filter((chunk, idx) => idx === 0 || !isArtOnlyChunk(chunk));

  const renumbered = finalChunks.map((html, idx) =>
    String(html).replace(/(천기노트 — 참고용 안내 자료 &nbsp;\|&nbsp; )\d+/g, `$1${idx + 1}`),
  );
  return `${head}${renumbered.join("\n")}${tail}`;
}

/**
 * @param {import('puppeteer').Browser} browser
 * @param {string} fullHtml
 * @param {{ runningFooter?: string }} [opts]
 * @returns {Promise<Uint8Array>}
 */
export async function htmlPagesToMergedPdf(browser, fullHtml, opts = {}) {
  const style = extractStyle(fullHtml);
  const chunks = pageChunksOf(fullHtml);
  if (!chunks.length) throw new Error("no .page chunks");
  const running =
    opts.runningFooter ||
    `<div class="print-running-footer">천기노트 — 참고용 안내 자료</div>`;

  const merged = await PDFDocument.create();
  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  const probe = await browser.newPage();
  try {
    await probe.goto("about:blank");
    await probe.addScriptTag({
      url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
    });
    await probe.evaluate(() => {
      // eslint-disable-next-line no-undef
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    });

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = withLastPage(chunks[i]);
      const isCover = /cover-page/.test(chunk);
      const isToc = /toc-page|目次/.test(chunk);

      await page.setContent(wrapPageDoc(style, running, chunk), {
        waitUntil: "domcontentloaded",
        timeout: 180000,
      });
      await page.emulateMediaType("print");

      let overflowRatio = 1;
      if (!isCover) {
        overflowRatio = await unclippedRatio(page);
        // 오버플로는 여백·행간만 압축(글자 12.5pt·zoom 금지 — 좌측 치우침 방지)
        if (overflowRatio > 1.01 && overflowRatio < 1.7) {
          await page.addStyleTag({ content: COMPACT_CSS });
          overflowRatio = await unclippedRatio(page);
        }
      }

      let buf = await pdfOne(page);
      let part = await PDFDocument.load(buf);
      let indices = part.getPageIndices();

      if (!isCover && indices.length > 1) {
        await page.addStyleTag({
          content: `${COMPACT_CSS}
            .card { padding: 4px 6px !important; margin-bottom: 2px !important; }
            .card p, .evidence p { margin: 0 0 0.18em !important; }
            p { margin: 0 0 0.18em !important; line-height: 1.46 !important; }
            .job-block { padding: 4px 6px !important; margin: 0 0 3px !important; }
            .visual-slot svg { max-height: 96px !important; }
            .ornament { max-height: 30px !important; }
          `,
        });
        buf = await pdfOne(page);
        part = await PDFDocument.load(buf);
        indices = part.getPageIndices();
      }

      if (!isCover && indices.length > 1) {
        await page.addStyleTag({
          content: `
            .page, .dense, .card p, .evidence p, p { font-size: 12.5pt !important; }
            .visual-slot { margin: 2px 0 3px !important; padding: 2px 4px 0 !important; }
            .visual-slot svg { max-height: 80px !important; }
            .ornament { max-height: 24px !important; margin: 3px auto 2px !important; }
            .section-head { margin: 0 0 3px !important; }
            hr.rule { margin: 3px 0 !important; }
            .gloss-table th, .gloss-table td { padding: 4px 5px !important; }
          `,
        });
        buf = await pdfOne(page);
        part = await PDFDocument.load(buf);
        indices = part.getPageIndices();
      }

      // PDF가 1쪽이어도 overflow:hidden이면 문장이 잘린다. 실제 높이가 넘치면 분할한다.
      if (!isCover && !isToc && (indices.length > 1 || overflowRatio > 1.02)) {
        const splits = await planBalancedDenseSplits(page);
        if (splits && splits.length >= 1) {
          for (const piece of splits) {
            await page.setContent(wrapPageDoc(style, running, withLastPage(piece)), {
              waitUntil: "domcontentloaded",
              timeout: 180000,
            });
            await page.emulateMediaType("print");
            const ratio = await unclippedRatio(page);
            if (ratio > 1.0) {
              await page.addStyleTag({
                content: `${COMPACT_CSS}
                  .card { padding: 4px 6px !important; margin-bottom: 2px !important; }
                  .card p, .evidence p, p { margin: 0 0 0.16em !important; line-height: 1.45 !important; }
                  .visual-slot svg { max-height: 88px !important; }
                  .ornament { max-height: 26px !important; }
                  .gloss-table th, .gloss-table td { padding: 3px 4px !important; }
                `,
              });
            }
            let pieceBuf = await pdfOne(page);
            let piecePart = await PDFDocument.load(pieceBuf);
            let pieceIdx = piecePart.getPageIndices();
            if (pieceIdx.length > 1) {
              await page.addStyleTag({
                content: `
                  .page, .dense, .card p, p { font-size: 12.5pt !important; }
                  .card { padding: 3px 5px !important; margin-bottom: 2px !important; }
                  p { margin: 0 0 0.12em !important; line-height: 1.42 !important; }
                  .visual-slot svg { max-height: 72px !important; }
                `,
              });
              pieceBuf = await pdfOne(page);
              piecePart = await PDFDocument.load(pieceBuf);
              pieceIdx = piecePart.getPageIndices();
            }
            if (pieceIdx.length > 1) {
              pieceIdx = await usablePageIndices(probe, pieceBuf);
            }
            if (pieceIdx.length > 1 && !/month-pack|\d+\s*월/.test(piece)) pieceIdx = [pieceIdx[0]];
            const copied = await merged.copyPages(piecePart, pieceIdx);
            copied.forEach((p) => merged.addPage(p));
          }
          continue;
        }
      }

      if (isCover && indices.length > 1) {
        indices = [indices[0]];
      } else if (isToc && indices.length > 1) {
        indices = [indices[0]];
      } else if (indices.length > 1) {
        indices = await usablePageIndices(probe, buf);
        if (indices.length > 1 && !/month-pack|\d+\s*월/.test(chunk)) indices = [indices[0]];
      }
      const copied = await merged.copyPages(part, indices);
      copied.forEach((p) => merged.addPage(p));
    }
  } finally {
    await page.close();
    await probe.close();
  }
  return merged.save();
}
