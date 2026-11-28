/**
 * 유료 리포트 전용 전통 삽화 — public/report-art 실이미지(base64 임베드).
 * Node(서버·PDF 스크립트)에서만 파일을 읽고, 브라우저 번들에서는 빈 문자열.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const ART = {
  wuxing: {
    file: "wuxing-cycle.jpg",
    alt: "전통 오행 상생도",
    caption: "목·화·토·금·수가 서로 기르고 이어지는 상생의 고리 — 나의 오행 균형을 읽는 나침반",
  },
  pine: {
    file: "sumukhwa-pine-landscape.jpg",
    alt: "소나무 산수 수묵화",
    caption: "절벽에 뿌리내린 소나무처럼, 십성은 나와 세상 사이에서 역할을 붙잡는 가지가 됩니다",
  },
  sunrise: {
    file: "sumukhwa-mountain-sunrise.jpg",
    alt: "산길과 해돋이 수묵화",
    caption: "산길을 따라 해가 오르듯, 실천은 한 걸음씩 밝아지는 일상에서 시작됩니다",
  },
};

const cache = new Map();

function loadDataUri(filename) {
  if (cache.has(filename)) return cache.get(filename);
  const candidates = [
    resolve(__dirname, "../../public/report-art", filename),
    resolve(__dirname, "../assets/report-art", filename),
  ];
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    const b64 = readFileSync(path).toString("base64");
    const uri = `data:image/jpeg;base64,${b64}`;
    cache.set(filename, uri);
    return uri;
  }
  cache.set(filename, "");
  return "";
}

/**
 * @param {"wuxing"|"pine"|"sunrise"} kind
 * @param {{ roomy?: boolean }} [opts] roomy: 잔여 공백 장에서 조금 크게
 */
export function reportArtBlock(kind, opts = {}) {
  const meta = ART[kind];
  if (!meta) return "";
  const src = loadDataUri(meta.file);
  if (!src) return "";
  const cls = opts.roomy ? "report-art is-roomy" : "report-art";
  return `<div class="${cls}" data-art="${kind}">
  <img src="${src}" alt="${meta.alt}" />
  <p class="report-art-caption">${meta.caption}</p>
</div>`;
}
