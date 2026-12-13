/**
 * 유료 리포트 오행·산수 삽화 — public/report-art 실이미지(base64 임베드).
 * Node(서버·PDF 스크립트)에서만 파일을 읽고, 브라우저 번들에서는 빈 문자열.
 * 그림은 장식·여백 보완용이며 오행 치료·운명 변경을 주장하지 않음.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * @typedef {"wood"|"fire"|"earth"|"metal"|"water"|"harmony"} ArtElement
 * @typedef {"hero"|"large"|"medium"|"roomy"} ArtSize
 */

/** @type {Record<string, { file: string, alt: string, caption: string, element: ArtElement, tags: string[] }>} */
export const REPORT_ART_CATALOG = {
  // 목 — 소나무·대나무·숲·봄
  "wood-pine": {
    file: "wood-pine-cliff.jpg",
    alt: "소나무 절벽 수묵화",
    caption: "절벽에 뿌리내린 소나무처럼, 성장의 기운을 차분히 붙잡는 풍경입니다",
    element: "wood",
    tags: ["wood", "career", "origin", "general", "caution"],
  },
  "wood-bamboo": {
    file: "wood-bamboo-grove.jpg",
    alt: "대나무 숲 수묵화",
    caption: "대나무가 곧게 올라서듯, 유연함과 성장이 함께하는 여백입니다",
    element: "wood",
    tags: ["wood", "career", "health", "month"],
  },
  "wood-forest": {
    file: "wood-forest-growth.jpg",
    alt: "푸른 숲 수묵화",
    caption: "숲이 겹겹이 자라듯, 준비의 시간이 쌓이는 풍경입니다",
    element: "wood",
    tags: ["wood", "origin", "newyear", "general"],
  },
  "wood-spring": {
    file: "wood-spring-forest.jpg",
    alt: "봄 숲 수묵화",
    caption: "봄 숲이 연초록으로 숨 쉬듯, 시작과 생장의 기운을 그립니다",
    element: "wood",
    tags: ["wood", "newyear", "month", "family", "origin"],
  },
  "wood-bamboo-tall": {
    file: "wood-bamboo-tall.jpg",
    alt: "세로 대나무 숲 수묵화",
    caption: "대나무가 하늘을 향해 곧게 솟듯, 성장의 줄기를 세웁니다",
    element: "wood",
    tags: ["wood", "career", "origin", "health"],
    orientation: "portrait",
  },
  // 화 — 일출·태양·노을
  "fire-sunrise": {
    file: "fire-sun-rise.jpg",
    alt: "산 위 해돋이 수묵화",
    caption: "산마루에 해가 오르듯, 드러남과 시작의 온기를 그립니다",
    element: "fire",
    tags: ["fire", "career", "business", "newyear"],
  },
  "fire-sunset": {
    file: "fire-golden-sunset.jpg",
    alt: "황금빛 노을 수묵화",
    caption: "노을이 산을 물들이듯, 하루의 성과를 고요히 남깁니다",
    element: "fire",
    tags: ["fire", "wealth", "month", "general"],
  },
  "fire-sun": {
    file: "fire-red-sun.jpg",
    alt: "붉은 태양 수묵화",
    caption: "붉은 해가 안개를 가르듯, 표현과 추진의 빛을 담습니다",
    element: "fire",
    tags: ["fire", "business", "career", "caution"],
  },
  "fire-sun-square": {
    file: "fire-sun-square.jpg",
    alt: "정사각 붉은 태양 수묵화",
    caption: "붉은 태양이 산 위에 머무르듯, 드러남의 중심을 비춥니다",
    element: "fire",
    tags: ["fire", "career", "business", "newyear"],
    orientation: "square",
  },
  // 토 — 산·대지·들판
  "earth-mountains": {
    file: "earth-grand-mountains.jpg",
    alt: "웅장한 산 수묵화",
    caption: "산이 자리를 지키듯, 안정과 토대의 든든함을 그립니다",
    element: "earth",
    tags: ["earth", "wealth", "dayun-only", "tenyear-only", "family"],
  },
  "earth-fields": {
    file: "earth-golden-fields.jpg",
    alt: "황금빛 들판 수묵화",
    caption: "들판이 넓게 펼쳐지듯, 기반과 결실의 땅을 봅니다",
    element: "earth",
    tags: ["earth", "wealth", "business", "general"],
  },
  "earth-plateau": {
    file: "earth-plateau-land.jpg",
    alt: "대지와 고원 수묵화",
    caption: "대지가 고요히 이어지듯, 중심을 잡는 풍경입니다",
    element: "earth",
    tags: ["earth", "family", "health", "caution"],
  },
  "earth-fields-tall": {
    file: "earth-fields-tall.jpg",
    alt: "세로 황금 들판 수묵화",
    caption: "황금빛 들판이 산으로 이어지듯, 기반과 결실의 땅을 세웁니다",
    element: "earth",
    tags: ["earth", "wealth", "business", "family"],
    orientation: "portrait",
  },
  // 금 — 기암·바위·가을·설산
  "metal-rocks": {
    file: "metal-silver-rocks.jpg",
    alt: "은빛 바위 수묵화",
    caption: "바위가 날을 세우듯, 기준과 정리의 결을 담습니다",
    element: "metal",
    tags: ["metal", "career", "caution", "origin"],
  },
  "metal-plum": {
    file: "metal-white-plum.jpg",
    alt: "흰 매화 수묵화",
    caption: "흰 매화가 가지에 피듯, 맑고 단정한 정취를 남깁니다",
    element: "metal",
    tags: ["metal", "family", "health", "month"],
  },
  "metal-snow": {
    file: "metal-snow-peaks.jpg",
    alt: "설산 수묵화",
    caption: "설산이 고요히 서 있듯, 절제와 맑음의 풍경입니다",
    element: "metal",
    tags: ["metal", "caution", "tenyear-only", "general"],
  },
  "metal-autumn": {
    file: "metal-autumn-cliffs.jpg",
    alt: "가을 기암절벽 수묵화",
    caption: "가을 기암이 단풍과 맞서듯, 결단과 정돈의 풍경입니다",
    element: "metal",
    tags: ["metal", "career", "caution", "month", "origin"],
  },
  "metal-cliff-tall": {
    file: "metal-cliff-tall.jpg",
    alt: "세로 기암절벽 수묵화",
    caption: "기암이 곧게 치솟듯, 기준과 절제의 뼈대를 세웁니다",
    element: "metal",
    tags: ["metal", "caution", "career", "origin"],
    orientation: "portrait",
  },
  // 수 — 폭포·강·호수·달빛·연꽃
  "water-river": {
    file: "water-flowing-river.jpg",
    alt: "흐르는 강 수묵화",
    caption: "강물이 산을 감싸 흐르듯, 흐름과 유연함을 그립니다",
    element: "water",
    tags: ["water", "wealth", "dayun-only", "tenyear-only", "move"],
  },
  "water-fall": {
    file: "water-waterfall-cliff.jpg",
    alt: "폭포 수묵화",
    caption: "폭포가 바위를 적시듯, 막힌 곳을 트는 물의 기운입니다",
    element: "water",
    tags: ["water", "career", "business", "newyear"],
  },
  "water-moon": {
    file: "water-moonlit-lake.jpg",
    alt: "달빛 호수 수묵화",
    caption: "달빛이 호수에 가라앉듯, 휴식과 성찰의 물결입니다",
    element: "water",
    tags: ["water", "health", "family", "caution", "month"],
  },
  "water-ripples": {
    file: "water-moon-ripples.jpg",
    alt: "달빛 물결 수묵화",
    caption: "달빛이 잔물결에 흔들리듯, 마음과 흐름을 고요히 비춥니다",
    element: "water",
    tags: ["water", "health", "family", "concern", "month"],
  },
  "water-fall-tall": {
    file: "water-fall-tall.jpg",
    alt: "세로 폭포 수묵화",
    caption: "폭포가 절벽을 타고 내리듯, 막힌 곳을 트는 물의 줄기를 그립니다",
    element: "water",
    tags: ["water", "career", "business", "move"],
    orientation: "portrait",
  },
  "water-lotus": {
    file: "water-lotus-pond.jpg",
    alt: "달빛 연꽃 연못 수묵화",
    caption: "연꽃이 고요한 물에 피듯, 휴식과 맑음의 자리를 남깁니다",
    element: "water",
    tags: ["water", "health", "family", "concern", "harmony"],
    orientation: "square",
  },
  // 조화
  "harmony-river-sun": {
    file: "harmony-mountain-river-sun.jpg",
    alt: "산·숲·태양·강 조화 산수화",
    caption: "산과 숲, 빛과 물이 어우러진 조화의 산수 — 오행의 균형을 바라보는 여백입니다",
    element: "harmony",
    tags: ["harmony", "origin", "general", "newyear", "dayun-only"],
  },
  "harmony-dawn": {
    file: "harmony-forest-dawn-valley.jpg",
    alt: "숲과 계곡의 새벽 산수화",
    caption: "숲과 계곡이 새벽에 숨 쉬듯, 관계와 일상의 조화를 그립니다",
    element: "harmony",
    tags: ["harmony", "family", "health", "month"],
  },
  "harmony-panorama": {
    file: "harmony-panorama-elements.jpg",
    alt: "산·들·강 파노라마 산수화",
    caption: "산과 들, 강이 이어지는 파노라마 — 긴 흐름을 한눈에 담습니다",
    element: "harmony",
    tags: ["harmony", "tenyear-only", "dayun-only", "wealth", "general"],
  },
  // 레거시(기존 자산)
  wuxing: {
    file: "wuxing-cycle.jpg",
    alt: "전통 오행 상생도",
    caption: "목·화·토·금·수가 서로 기르고 이어지는 상생의 고리 — 나의 오행 균형을 읽는 나침반",
    element: "harmony",
    tags: ["harmony", "origin", "general"],
  },
  pine: {
    file: "sumukhwa-pine-landscape.jpg",
    alt: "소나무 산수 수묵화",
    caption: "절벽에 뿌리내린 소나무처럼, 십성은 나와 세상 사이에서 역할을 붙잡는 가지가 됩니다",
    element: "wood",
    tags: ["wood", "origin", "career"],
  },
  sunrise: {
    file: "sumukhwa-mountain-sunrise.jpg",
    alt: "산길과 해돋이 수묵화",
    caption: "산길을 따라 해가 오르듯, 실천은 한 걸음씩 밝아지는 일상에서 시작됩니다",
    element: "fire",
    tags: ["fire", "general", "newyear"],
  },
};

/** 주제 hint → 선호 오행 순서 */
const HINT_ELEMENTS = {
  origin: ["harmony", "wood", "earth"],
  wealth: ["earth", "metal", "water", "harmony"],
  business: ["fire", "earth", "water", "wood"],
  career: ["wood", "fire", "metal", "water"],
  family: ["harmony", "earth", "water", "metal"],
  health: ["water", "wood", "earth", "harmony"],
  move: ["water", "wood", "metal"],
  month: ["harmony", "wood", "water", "fire", "earth", "metal"],
  newyear: ["fire", "harmony", "wood"],
  "dayun-only": ["harmony", "earth", "water"],
  "tenyear-only": ["harmony", "water", "earth"],
  caution: ["metal", "water", "earth"],
  concern: ["harmony", "water", "wood"],
  general: ["harmony", "wood", "earth", "water"],
};

const cache = new Map();

function loadDataUri(filename) {
  if (cache.has(filename)) return cache.get(filename);
  // PDF·인쇄용 최적화본(pdf/) 우선 — 원본보다 용량↓, 선명도는 A4 인쇄에 맞춤
  const candidates = [
    resolve(__dirname, "../../public/report-art/pdf", filename),
    resolve(__dirname, "../assets/report-art/pdf", filename),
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
 * @param {string} kind catalog key
 * @param {{ size?: ArtSize }} [opts]
 */
export function reportArtBlock(kind, opts = {}) {
  const meta = REPORT_ART_CATALOG[kind];
  if (!meta) return "";
  const src = loadDataUri(meta.file);
  if (!src) return "";
  const size = opts.size || (opts.roomy ? "roomy" : "medium");
  const sizeCls =
    size === "hero"
      ? "is-hero"
      : size === "large"
        ? "is-large"
        : size === "roomy"
          ? "is-roomy"
          : "is-medium";
  const orient = meta.orientation === "portrait" ? "is-portrait" : meta.orientation === "square" ? "is-square" : "is-landscape";
  const emptyRatio =
    size === "hero" ? "0.55" : size === "large" ? "0.42" : size === "roomy" ? "0.34" : "0.28";
  return `<div class="report-art ${sizeCls} ${orient}" data-art="${kind}" data-art-element="${meta.element}" data-art-size="${size}" data-art-orient="${meta.orientation || "landscape"}" data-art-empty="${emptyRatio}" style="--art-fill:${emptyRatio}">
  <img src="${src}" alt="${meta.alt}" />
  <p class="report-art-caption">${meta.caption}</p>
</div>`;
}

/**
 * 본문 무게 → 삽화 크기.
 * 여백 ≥55% → hero(페이지 면적 약 40~55%), ≥38% → large, ≥22% → medium, 그 미만 생략.
 * (인쇄 시 본문+삽화가 바닥글을 넘지 않도록 hero 임계를 넉넉히 둠)
 */
export function artSizeForWeight(weight, printFit = 680) {
  const w = Number(weight) || 0;
  const fill = Math.max(0, Math.min(1, w / Math.max(printFit, 1)));
  const empty = 1 - fill;
  if (empty >= 0.55) return "hero";
  if (empty >= 0.38) return "large";
  if (empty >= 0.22) return "medium";
  return "";
}

/** 여백 비율 실측값으로 크기 재결정 (0~1) */
export function artSizeForEmptyRatio(emptyRatio) {
  const empty = Math.max(0, Math.min(1, Number(emptyRatio) || 0));
  if (empty >= 0.55) return "hero";
  if (empty >= 0.38) return "large";
  if (empty >= 0.22) return "medium";
  return "";
}

/**
 * 차트 오행·주제 hint로 삽화 후보 정렬
 * @param {string} hint
 * @param {{ dayElement?: string, favorable?: string[], count?: Record<string, number> }} [chartCtx]
 */
export function rankArtKinds(hint, chartCtx = {}) {
  const h = HINT_ELEMENTS[hint] || HINT_ELEMENTS.general;
  const day = chartCtx.dayElement || "";
  const fav = chartCtx.favorable || [];
  const boost = [];
  if (day === "목") boost.push("wood");
  if (day === "화") boost.push("fire");
  if (day === "토") boost.push("earth");
  if (day === "금") boost.push("metal");
  if (day === "수") boost.push("water");
  for (const el of fav) {
    if (el === "목") boost.push("wood");
    if (el === "화") boost.push("fire");
    if (el === "토") boost.push("earth");
    if (el === "금") boost.push("metal");
    if (el === "수") boost.push("water");
  }
  if (hint === "origin" || /오행/.test(String(hint))) boost.unshift("harmony");

  const elementOrder = [...new Set([...boost, ...h, "harmony"])];
  const keys = Object.keys(REPORT_ART_CATALOG);
  return keys.sort((a, b) => {
    const ea = REPORT_ART_CATALOG[a].element;
    const eb = REPORT_ART_CATALOG[b].element;
    const ia = elementOrder.indexOf(ea);
    const ib = elementOrder.indexOf(eb);
    const sa = ia < 0 ? 99 : ia;
    const sb = ib < 0 ? 99 : ib;
    if (sa !== sb) return sa - sb;
    const ta = REPORT_ART_CATALOG[a].tags.includes(hint) ? 0 : 1;
    const tb = REPORT_ART_CATALOG[b].tags.includes(hint) ? 0 : 1;
    return ta - tb;
  });
}

/**
 * 사용하지 않은 삽화 1개 선택 — 연속 동일 그림·동일 오행 연속 방지
 * @returns {{ kind: string, html: string, element?: string } | null}
 */
export function pickReportArt(hint, size, usedKinds, chartCtx = {}, recentElements = [], recentKinds = []) {
  if (!size) return null;
  const ranked = rankArtKinds(hint, chartCtx);
  const used = usedKinds instanceof Set ? usedKinds : new Set(usedKinds || []);
  const recentEl = recentElements || [];
  const recentK = recentKinds || [];
  const isRecentKind = (kind) => recentK[0] === kind || recentK[1] === kind;
  const preferTall = size === "hero" || size === "large";
  const scored = ranked.slice().sort((a, b) => {
    if (!preferTall) return 0;
    const oa = REPORT_ART_CATALOG[a]?.orientation;
    const ob = REPORT_ART_CATALOG[b]?.orientation;
    const sa = oa === "portrait" ? 0 : oa === "square" ? 1 : 2;
    const sb = ob === "portrait" ? 0 : ob === "square" ? 1 : 2;
    return sa - sb;
  });
  const tryPick = (allowUsed) => {
    for (const kind of scored) {
      if (!allowUsed && used.has(kind)) continue;
      if (isRecentKind(kind)) continue; // 연속·한 장 건너 동일 그림 금지
      const el = REPORT_ART_CATALOG[kind]?.element;
      if (el && recentEl[0] === el && recentEl[1] === el) continue;
      const html = reportArtBlock(kind, { size });
      if (!html) continue;
      return { kind, html, element: el };
    }
    return null;
  };
  // 미사용 우선 → 소진 시에만 재사용(그래도 직전 2장은 피함)
  return tryPick(false) || tryPick(true);
}

/** 브라우저 여백 보정용 — data URI 포함 카탈로그 */
export function reportArtPayload() {
  return Object.entries(REPORT_ART_CATALOG)
    .map(([id, meta]) => {
      const src = loadDataUri(meta.file);
      if (!src) return null;
      return {
        id,
        element: meta.element,
        alt: meta.alt,
        caption: meta.caption,
        tags: meta.tags || [],
        orientation: meta.orientation || "landscape",
        src,
      };
    })
    .filter(Boolean);
}

export function listReportArtInventory() {
  return Object.entries(REPORT_ART_CATALOG).map(([id, meta]) => ({
    id,
    file: meta.file,
    element: meta.element,
    alt: meta.alt,
    present: Boolean(loadDataUri(meta.file)),
  }));
}
