/**
 * HTML 생성 → 인쇄 맞춤 분할 → 크롬 인쇄 PDF
 * → 표지·목차 총 페이지를 실제 인쇄 쪽수와 동기화.
 *
 * 크롬에서 HTML을 "PDF로 저장"해도 표기 쪽수와 같도록,
 * 넘치는 논리 페이지를 미리 나누고 필요 시 zoom을 HTML에 남긴다.
 */
import { PDFDocument } from "pdf-lib";
import { generateProductReportHtml, restampReportNavigation } from "../../src/lib/productReportHtml.js";
import { htmlPagesToMergedPdf, refitHtmlPagesForPrint } from "./htmlPagesToPdf.mjs";

function shownTotalPages(html) {
  const m =
    String(html || "").match(/전체\s*(\d+)\s*페이지/) ||
    String(html || "").match(/총\s*(\d+)\s*페이지/);
  return m ? Number(m[1]) : null;
}

function logicalPageCount(html) {
  return (String(html || "").match(/class="page[\s"]/g) || []).length;
}

function stampTotalPages(html, total) {
  return String(html)
    .replace(/총\s*\d+\s*페이지/g, `총 ${total}페이지`)
    .replace(/전체\s*\d+\s*페이지/g, `전체 ${total}페이지`)
    .replace(/__TOTAL_PAGES__/g, String(total));
}

/**
 * 각 논리 .page 높이를 재 크롬 인쇄용 zoom을 HTML에 인라인 주입
 * @param {import('puppeteer').Browser} browser
 * @param {string} html
 */
/**
 * 예전 인쇄 맞춤 zoom 주입 — 좌상단 축소로 오른쪽 공백이 생기므로 비활성.
 * 넘치는 장은 refitHtmlPagesForPrint의 분할로만 처리한다.
 */
export async function injectPrintFitZoom(_browser, html) {
  return String(html || "")
    .replace(/\sstyle="zoom:[^"]*"/g, "")
    .replace(/style="zoom:[^"]*;\s*/g, 'style="')
    .replace(/style=""\s*/g, "");
}

/**
 * 본문 텍스트가 거의 없는 PDF 쪽 제거(헤더/바닥글만 있는 빈 장).
 * @param {import('puppeteer').Browser} browser
 * @param {Buffer|Uint8Array} pdfBytes
 */
async function stripEmptyPdfPages(browser, pdfBytes) {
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
    const b64 = Buffer.from(pdfBytes).toString("base64");
    const keep = await probe.evaluate(async (data) => {
      const raw = atob(data);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
      // eslint-disable-next-line no-undef
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const out = [];
      for (let n = 1; n <= doc.numPages; n += 1) {
        const pg = await doc.getPage(n);
        const tc = await pg.getTextContent();
        let text = tc.items.map((it) => it.str).join("").replace(/\s+/g, "");
        text = text
          .replace(/천기노트\|.*?맞춤리포트/g, "")
          .replace(/천기노트—참고용안내자료/g, "")
          .replace(/천기노트.*?참고용안내자료/g, "");
        // 표지·도표 전용 쪽은 글자가 적을 수 있어 차트 키워드·길이로 보존
        const chartish = /(지수|그래프|월별|대운|오행|원국|십신|운성|신살|天機|貴人|천기노트)/.test(text);
        if (text.length >= 40 || (chartish && text.length >= 12)) out.push(n - 1);
      }
      return out.length ? out : [0];
    }, b64);

    if (keep.length === (await PDFDocument.load(pdfBytes)).getPageCount()) {
      return pdfBytes;
    }
    const src = await PDFDocument.load(pdfBytes);
    const dst = await PDFDocument.create();
    const copied = await dst.copyPages(src, keep);
    copied.forEach((p) => dst.addPage(p));
    return Buffer.from(await dst.save());
  } finally {
    await probe.close();
  }
}

/**
 * @param {import('puppeteer').Browser} browser
 * @param {string} html
 */
export async function chromePrintHtmlToPdf(browser, html) {
  const page = await browser.newPage();
  let buf;
  try {
    const running = `<div class="print-running-footer">천기노트 — 참고용 안내 자료</div>`;
    const hasRunning = /print-running-footer/.test(html);
    const doc = hasRunning ? html : String(html).replace(/<\/body>/i, `${running}</body>`);
    await page.setContent(doc, { waitUntil: "domcontentloaded", timeout: 300000 });
    await page.emulateMediaType("print");
    buf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
  } finally {
    await page.close();
  }
  // HTML→크롬 인쇄 경로에서도 빈 꼬리 쪽 제거(미리보기 PDF 저장과 산출물 일치)
  return stripEmptyPdfPages(browser, Buffer.from(buf));
}

/**
 * @param {import('puppeteer').Browser} browser
 * @param {object} reading
 * @param {object} [htmlOptions]
 * @param {{ preferMerged?: boolean, preferChromePrint?: boolean }} [pdfOpts]
 */
export async function generateSyncedHtmlPdf(browser, html, pdfOpts = {}) {
  // 기본: 논리 .page 1장 = PDF 1쪽(병합). 관리자 브라우저 인쇄와 쪽수를 맞춘다.
  // preferChromePrint=true 이면 크롬 전체인쇄(브라우저 PDF 저장 재현용).
  const useMerged = !Boolean(pdfOpts.preferChromePrint);

  html = await refitHtmlPagesForPrint(browser, html);
  // refit이 이미 zoom을 심음 — 추가 inject는 이중 zoom 방지로 생략
  // (잔여 초과만 보완)
  html = await injectPrintFitZoom(browser, html);
  const restamp =
    typeof pdfOpts.rebuildToc === "function"
      ? (doc, total) => pdfOpts.rebuildToc(doc, total)
      : (doc, total) => restampReportNavigation(doc, total);
  // 인쇄 맞춤 후 목차·바닥글 쪽수를 논리 장 기준으로 재동기화
  html = restamp(html, logicalPageCount(html));

  const renderPdf = (docHtml) =>
    useMerged ? htmlPagesToMergedPdf(browser, docHtml) : chromePrintHtmlToPdf(browser, docHtml);

  let pdfBytes = await renderPdf(html);
  if (!useMerged) {
    pdfBytes = await stripEmptyPdfPages(browser, pdfBytes);
  }
  let pdfPages = (await PDFDocument.load(pdfBytes)).getPageCount();
  let logicalPages = logicalPageCount(html);

  // 목차·바닥글·PDF 쪽수 일치를 위해 논리 장과 다르면 1장=1쪽 병합으로 확정
  if (pdfPages !== logicalPages) {
    pdfBytes = await htmlPagesToMergedPdf(browser, html);
    pdfPages = (await PDFDocument.load(pdfBytes)).getPageCount();
  }

  html = restamp(html, pdfPages);
  html = stampTotalPages(html, pdfPages);
  let shown = shownTotalPages(html);
  let synced = shown === pdfPages;

  for (let pass = 0; pass < 2 && !synced; pass += 1) {
    html = restamp(html, logicalPageCount(html));
    html = stampTotalPages(html, logicalPageCount(html));
    logicalPages = logicalPageCount(html);
    pdfBytes = await htmlPagesToMergedPdf(browser, html);
    pdfPages = (await PDFDocument.load(pdfBytes)).getPageCount();
    html = restamp(html, pdfPages);
    html = stampTotalPages(html, pdfPages);
    shown = shownTotalPages(html);
    synced = shown === pdfPages;
  }

  return { html, pdfBytes, pdfPages, logicalPages, synced, shownTotal: shown };
}

/**
 * @param {import('puppeteer').Browser} browser
 * @param {object} reading
 * @param {object} [htmlOptions]
 * @param {{ preferMerged?: boolean, preferChromePrint?: boolean }} [pdfOpts]
 */
export async function generateSyncedReportPdf(browser, reading, htmlOptions = {}, pdfOpts = {}) {
  const html = generateProductReportHtml(reading, htmlOptions);
  return generateSyncedHtmlPdf(browser, html, pdfOpts);
}
