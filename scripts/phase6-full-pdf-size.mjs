/** 풀패키지 synced PDF 용량·쪽수 재측정 */
import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { generateSyncedReportPdf } from "./lib/generateReportPdf.mjs";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../output/phase6-verify/pdfs");
await mkdir(outDir, { recursive: true });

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
  concern: "올해 재물 흐름과 이직 시기를 알고 싶습니다.",
});

const raw = generateProductReportHtml(reading, {
  product: "full",
  mode: "full",
  analysisYear: 2027,
  concern: reading.concern,
});
const rawPages = (raw.match(/class="page[\s"]/g) || []).length;
const imgBytes = [...raw.matchAll(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g)].reduce(
  (s, m) => s + Math.round(m[1].length * 0.75),
  0,
);

const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});
try {
  const synced = await generateSyncedReportPdf(browser, reading, {
    product: "full",
    mode: "full",
    analysisYear: 2027,
    concern: reading.concern,
  });
  const pdfPath = path.join(outDir, "full-optimized.pdf");
  await writeFile(pdfPath, synced.pdfBytes);
  const size = (await stat(pdfPath)).size;
  console.log(
    JSON.stringify(
      {
        rawPages,
        pdfPages: synced.pdfPages,
        shownTotal: synced.shownTotal,
        synced: synced.synced,
        htmlImgMB: Number((imgBytes / 1e6).toFixed(2)),
        pdfMB: Number((size / (1024 * 1024)).toFixed(2)),
        hasHanja: /李|珉/.test(synced.html),
        hasArt: /report-art|data-art/.test(synced.html),
        out: pdfPath,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
