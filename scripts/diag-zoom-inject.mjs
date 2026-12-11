import puppeteer from "puppeteer";
import { PDFDocument } from "pdf-lib";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import { injectPrintFitZoom, chromePrintHtmlToPdf } from "./lib/generateReportPdf.mjs";
import { htmlPagesToMergedPdf } from "./lib/htmlPagesToPdf.mjs";

const reading = createReading({
  surname: "이",
  given: "민수",
  surnameHanja: "李",
  givenHanja: "珉洙",
  year: 1990,
  month: 5,
  day: 15,
  hour: 14,
  minute: 30,
  gender: "male",
  calendar: "solar",
  status: "single",
  role: "employee",
  yaja: true,
});

const html0 = generateProductReportHtml(reading, { mode: "full" });
const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});
try {
  const html = await injectPrintFitZoom(browser, html0);
  const zooms = [...html.matchAll(/style="zoom:([0-9.]+)"/g)].map((m) => Number(m[1]));
  const logical = (html.match(/class="page/g) || []).length;
  console.log({ logical, zoomedPages: zooms.length, sampleZooms: zooms.slice(0, 12) });

  const chromeBuf = await chromePrintHtmlToPdf(browser, html);
  const chromePages = (await PDFDocument.load(chromeBuf)).getPageCount();
  const mergedBuf = await htmlPagesToMergedPdf(browser, html0);
  const mergedPages = (await PDFDocument.load(mergedBuf)).getPageCount();
  console.log({ chromePages, mergedPages });
} finally {
  await browser.close();
}
