import { writeFileSync } from "node:fs";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const analysisYear = 2027;
const form = {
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
};
const reading = createReading(form, { analysisYear });
reading.displayName = "김연화";
reading.hanja = "金蓮花";

const html = generateProductReportHtml(reading, { mode: "full", analysisYear });
writeFileSync("tmp/cover-fix-full.html", html, "utf8");

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 980, height: 1400, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: "domcontentloaded" });
const cover = await page.$(".page.cover-page .book-cover");
await cover.screenshot({ path: "tmp/cover-fixed-full.png" });
await page.setViewport({ width: 390, height: 900, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: "domcontentloaded" });
const coverM = await page.$(".page.cover-page .book-cover");
await coverM.screenshot({ path: "tmp/cover-fixed-mobile.png" });

// concern page
await page.setViewport({ width: 980, height: 1400, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: "domcontentloaded" });
await page.evaluate(() => {
  const el = [...document.querySelectorAll("h2")].find((n) =>
    /가장 궁금한 질문에 대한 맞춤 풀이/.test(n.textContent || ""),
  );
  el?.closest(".page")?.scrollIntoView();
});
const concernPage = await page.evaluateHandle(() => {
  const el = [...document.querySelectorAll("h2")].find((n) =>
    /가장 궁금한 질문에 대한 맞춤 풀이/.test(n.textContent || ""),
  );
  return el?.closest(".page");
});
if (concernPage.asElement()) {
  await concernPage.asElement().screenshot({ path: "tmp/cover-fixed-concern.png" });
}
await browser.close();
console.log("shots ok");
