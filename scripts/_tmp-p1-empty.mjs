import { readFileSync } from "node:fs";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";
import puppeteer from "puppeteer";

const bytes = readFileSync("output/paid-report-layout-v4/full-layout.pdf");
const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});
const page = await browser.newPage();
await page.goto("about:blank");
await page.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" });
await page.evaluate(() => {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
});
for (const n of [1, 2, 9, 117, 125, 126, 132]) {
  const text = await page.evaluate(
    async (arr, num) => {
      const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(arr) }).promise;
      const pg = await doc.getPage(num);
      const tc = await pg.getTextContent();
      return tc.items.map((i) => i.str).join("|");
    },
    [...bytes],
    n,
  );
  console.log("\n====", n, "====");
  console.log(text.slice(0, 600));
}
await browser.close();
