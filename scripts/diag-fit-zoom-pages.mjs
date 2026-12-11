import { PDFDocument } from "pdf-lib";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { injectPrintFitZoom, chromePrintHtmlToPdf } from "./lib/generateReportPdf.mjs";
import { htmlPagesToMergedPdf } from "./lib/htmlPagesToPdf.mjs";

const reading = createReading({
  surname: "이", given: "민수", surnameHanja: "李", givenHanja: "珉洙",
  year: 1990, month: 5, day: 15, hour: 14, minute: 30,
  gender: "male", calendar: "solar", status: "single", role: "employee", yaja: true,
});

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  let html = generateProductReportHtml(reading, { mode: "full" });
  const fitted = await injectPrintFitZoom(browser, html);
  const chromeRaw = await chromePrintHtmlToPdf(browser, html);
  const chromeFit = await chromePrintHtmlToPdf(browser, fitted);
  const merged = await htmlPagesToMergedPdf(browser, html);
  const mergedFit = await htmlPagesToMergedPdf(browser, fitted);

  const count = async (buf) => (await PDFDocument.load(buf)).getPageCount();
  console.log(JSON.stringify({
    logical: (html.match(/class="page[\s"]/g) || []).length,
    chromeRaw: await count(chromeRaw),
    chromeFit: await count(chromeFit),
    mergedRaw: await count(merged),
    mergedFit: await count(mergedFit),
    zoomedPages: (fitted.match(/style="zoom:/g) || []).length,
  }, null, 2));
} finally {
  await browser.close();
}
