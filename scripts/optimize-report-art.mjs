/**
 * 생성된 오행 삽화를 public/src report-art 로 복사·JPEG 최적화
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import puppeteer from "puppeteer";
import { resolveChromePath } from "./lib/sellerReportCore.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(
  "C:/Users/pth04/.cursor/projects/c-Users-pth04-dalbit-sajugwan/assets",
);
const outDirs = [
  resolve(__dirname, "../public/report-art"),
  resolve(__dirname, "../src/assets/report-art"),
];
outDirs.forEach((d) => mkdirSync(d, { recursive: true }));

const names = readdirSync(srcDir).filter((n) =>
  /^(wood|fire|earth|metal|water|harmony)-.+\.jpe?g$/i.test(n),
);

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
    const b64 = (await import("node:fs")).readFileSync(input).toString("base64");
    const dataUrl = `data:image/jpeg;base64,${b64}`;
    const outB64 = await page.evaluate(async (url) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = url;
      });
      const maxW = 1100;
      const scale = Math.min(1, maxW / img.naturalWidth);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#f6eee0";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.72).split(",")[1];
    }, dataUrl);
    const buf = Buffer.from(outB64, "base64");
    const outName = name.replace(/\.png$/i, ".jpg");
    for (const dir of outDirs) {
      writeFileSync(resolve(dir, outName), buf);
    }
    results.push({ name: outName, kb: Math.round(buf.length / 1024) });
  }
} finally {
  await browser.close();
}

// ensure legacy trio also mirrored
for (const legacy of [
  "sumukhwa-pine-landscape.jpg",
  "sumukhwa-mountain-sunrise.jpg",
  "wuxing-cycle.jpg",
]) {
  const a = resolve(outDirs[0], legacy);
  const b = resolve(outDirs[1], legacy);
  if (existsSync(a) && !existsSync(b)) copyFileSync(a, b);
  if (existsSync(b) && !existsSync(a)) copyFileSync(b, a);
}

console.log(JSON.stringify({ count: results.length, results }, null, 2));
