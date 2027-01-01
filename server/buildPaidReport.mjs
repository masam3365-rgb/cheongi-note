/**
 * 관리자·판매자 공통 — 유료 보고서 HTML (디스크에 고객정보 저장하지 않음)
 * Puppeteer는 동적 import — Vercel HTML API 번들에 포함되지 않음
 */
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { clampAnalysisYear, defaultAnalysisYear } from "../src/lib/analysisYear.js";
import { buildDualPackReports } from "../src/lib/dualPackReport.js";
import { buildFormFromInput, productMode } from "./reportInput.mjs";
import { localImprovedHtmlFlags } from "../src/lib/localImprovedIntegration.js";
import { isComplimentaryOrderType } from "./orderStatuses.mjs";

function pickSelected(input, fallback) {
  if (Array.isArray(input.selected) && input.selected.length) {
    return input.selected.map(String);
  }
  return fallback;
}

function resolveAnalysisYear(input) {
  if (input.analysisYear != null && input.analysisYear !== "") {
    return clampAnalysisYear(input.analysisYear);
  }
  return defaultAnalysisYear();
}

/** 운영 기본은 꺼짐. true를 명시한 로컬·승인 경로만 켠다. */
function explicitReportFlags(input) {
  return localImprovedHtmlFlags(input);
}

export function buildPaidReport(input) {
  const prod = productMode(input.product);
  const analysisYear = resolveAnalysisYear(input);

  if (prod.mode === "dual") {
    if (!input.partner) throw new Error("2인 상품은 두 번째 사람 정보가 필요합니다.");
    const formA = buildFormFromInput(input);
    const formB = buildFormFromInput(input.partner);
    const dual = buildDualPackReports(formA, formB, { analysisYear, ...explicitReportFlags(input) });
    const primary = dual.reports[0];
    return {
      html: primary.html,
      pages: dual.reports.reduce((sum, r) => sum + r.pages, 0),
      pillars: dual.reports.map((r) => r.pillars).join(" || "),
      displayName: dual.reports.map((r) => r.displayName).join(" · "),
      productLabel: dual.productLabel,
      mode: "dual",
      analysisYear: dual.analysisYear,
      selected: null,
      reading: null,
      htmlOptions: { mode: "dual", analysisYear, ...explicitReportFlags(input) },
      dualReports: dual.reports,
      price: dual.price,
    };
  }

  const form = buildFormFromInput(input);
  const reading = createReading(form, { analysisYear });
  const customSelected = pickSelected(input, prod.selected || ["wealth", "career", "marriage"]);
  const topicId = String(input.topicId || customSelected[0] || prod.topicId || "wealth");

  const flags = explicitReportFlags(input);
  const complimentary = Boolean(input.complimentary) || isComplimentaryOrderType(input.orderType);
  const htmlOptions =
    prod.mode === "full"
      ? { mode: "full", analysisYear, complimentary, ...flags }
      : prod.mode === "triple"
        ? { mode: "triple", selected: customSelected.slice(0, 3), analysisYear, complimentary, ...flags }
        : {
            mode: "single",
            topicId,
            selected: [topicId],
            analysisYear,
            complimentary,
            ...flags,
          };

  const html = generateProductReportHtml(reading, htmlOptions);
  const pages = (html.match(/class="page[\s"]/g) || []).length;
  const pillars = (reading.chart?.pillars || []).map((p) => p.gzKo).join("|");
  const selectedLabel =
    prod.mode === "full"
      ? prod.label
      : prod.mode === "triple"
        ? `${prod.label}(${customSelected.slice(0, 3).join("+")})`
        : `${prod.label}(${topicId})`;

  return {
    html,
    pages,
    pillars,
    displayName: reading.displayName,
    productLabel: selectedLabel,
    mode: prod.mode,
    analysisYear,
    selected: prod.mode === "full" ? null : prod.mode === "triple" ? customSelected.slice(0, 3) : [topicId],
    reading,
    htmlOptions,
  };
}

/**
 * Cursor 판매 PDF와 동일 — 논리 .page 병합 + 표기 쪽수 동기화.
 * HTML 문자열만 있을 때는 크롬 전체인쇄 폴백.
 * @returns {Promise<Buffer>}
 */
export async function renderReportPdfBuffer(html, meta = {}) {
  const puppeteer = (await import("puppeteer")).default;
  const { resolveChromePath } = await import("../scripts/lib/sellerReportCore.mjs");
  const chrome = await resolveChromePath();
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chrome || undefined,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    if (meta.reading && meta.htmlOptions) {
      const { generateSyncedReportPdf } = await import("../scripts/lib/generateReportPdf.mjs");
      // 논리 1장=PDF 1쪽 — 관리자 화면 쪽수와 동일 기준
      const synced = await generateSyncedReportPdf(browser, meta.reading, meta.htmlOptions, {
        preferMerged: true,
      });
      if (meta.onSynced) meta.onSynced(synced);
      return Buffer.from(synced.pdfBytes);
    }
    // HTML만 있을 때: 브라우저 인쇄와 같이 beforeprint zoom 적용 후 전체 인쇄
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 300000 });
    await page.emulateMediaType("print");
    await page.evaluate(() => {
      if (typeof window.__cheongiFitPrint === "function") window.__cheongiFitPrint();
    });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
