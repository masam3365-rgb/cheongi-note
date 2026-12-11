/**
 * PDF 임베드용 삽화 최적화본 생성 (public|src)/report-art/pdf/
 * 원본 유지 · 내용 삭제 없음 · 해상도·JPEG 품질만 조정
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(__dirname, "../public/report-art");
const outDirs = [
  resolve(__dirname, "../public/report-art/pdf"),
  resolve(__dirname, "../src/assets/report-art/pdf"),
];
outDirs.forEach((d) => mkdirSync(d, { recursive: true }));

const names = readdirSync(srcDir).filter((n) => /\.jpe?g$/i.test(n) && !n.startsWith("."));
const chrome = await resolveChromePath();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome || undefined,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});

const results = [];
try {
  const page = await browser.newPage();
  for (const name of names) {
    const input = resolve(srcDir, name);
    if (!existsSync(input)) continue;
    const b64 = readFileSync(input).toString("base64");
    const dataUrl = `data:image/jpeg;base64,${b64}`;
    const outB64 = await page.evaluate(async (url) => {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = url;
      });
      // A4 본문 폭(~700px) 기준 — 한자·도표 선명도 유지하며 용량 축소
      const maxEdge = 680;
      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#f4ebe0";
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.48).split(",")[1];
    }, dataUrl);
    const buf = Buffer.from(outB64, "base64");
    for (const dir of outDirs) writeFileSync(resolve(dir, name), buf);
    results.push({ name, kb: Math.round(buf.length / 1024), srcKb: Math.round(readFileSync(input).length / 1024) });
  }
} finally {
  await browser.close();
}

const before = results.reduce((s, r) => s + r.srcKb, 0);
const after = results.reduce((s, r) => s + r.kb, 0);
console.log(JSON.stringify({ count: results.length, beforeKB: before, afterKB: after, ratio: Number((after / before).toFixed(2)), results }, null, 2));
