/**
 * 실제 렌더 높이 측정 → 남은 여백에 맞춰 삽화 max-height 조정·미배치 장 보강.
 * 본문 무게 추정이 아니라 DOM getBoundingClientRect 기준.
 */
import { reportArtPayload } from "../../src/lib/reportArt.js";

const PX_PER_MM = 96 / 25.4;
const TARGET_GAP_MM = 14; // 그림~바닥글 목표 여백
const MIN_FIX_GAP_MM = 20; // 이보다 크면 확대 보정
const ADD_ART_GAP_MM = 24; // 삽화 없을 때 추가 기준
const ADD_ART_RATIO = 0.28; // 또는 페이지 높이 28% 이상 공백
const OVERLAP_FIX_MM = 2; // 바닥글 침범 시 축소

function topicHintFromText(t) {
  const s = String(t || "");
  if (/주의할 점|관재|갈등/.test(s)) return "caution";
  if (/맞춤|궁금한 질문/.test(s)) return "concern";
  if (/오행|십성|십신|지장간|본원|용어|성명/.test(s)) return "origin";
  if (/재물|금전/.test(s)) return "wealth";
  if (/사업|창업/.test(s)) return "business";
  if (/직업|진로|직장/.test(s)) return "career";
  if (/결혼|가족|자녀|궁합|애정|배우자/.test(s)) return "family";
  if (/건강/.test(s)) return "health";
  if (/대운|평생|생애|10년|세운/.test(s)) return "dayun-only";
  if (/월운|월별/.test(s)) return "month";
  if (/신년|연운/.test(s)) return "newyear";
  return "general";
}

function buildArtHtml(item, size) {
  const sizeCls =
    size === "hero" ? "is-hero" : size === "large" ? "is-large" : size === "roomy" ? "is-roomy" : "is-medium";
  const orient =
    item.orientation === "portrait"
      ? "is-portrait"
      : item.orientation === "square"
        ? "is-square"
        : "is-landscape";
  return `<div class="report-art ${sizeCls} ${orient}" data-art="${item.id}" data-art-element="${item.element}" data-art-size="${size}" data-art-orient="${item.orientation || "landscape"}" data-art-fit="1">
  <img src="${item.src}" alt="${item.alt}" />
  <p class="report-art-caption">${item.caption}</p>
</div>`;
}

/**
 * @param {import('puppeteer').Browser} browser
 * @param {string} html
 * @returns {Promise<{ html: string, stats: object }>}
 */
export async function fitReportArtHeights(browser, html) {
  const payload = reportArtPayload();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 300000 });
    await page.emulateMediaType("print");
    await page.evaluate(async () => {
      const imgs = [...document.images];
      await Promise.all(
        imgs.map(
          (img) =>
            img.complete ||
            new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
        ),
      );
    });

    const result = await page.evaluate(
      ({
        payload,
        PX_PER_MM,
        TARGET_GAP_MM,
        MIN_FIX_GAP_MM,
        ADD_ART_GAP_MM,
        ADD_ART_RATIO,
        OVERLAP_FIX_MM,
      }) => {
        const pages = [...document.querySelectorAll(".page")];
        const used = new Set();
        const recent = [];
        for (const pg of pages) {
          for (const m of pg.querySelectorAll("[data-art]")) used.add(m.getAttribute("data-art"));
        }

        const hintEls = (hint) => {
          const order =
            hint === "origin"
              ? ["harmony", "wood", "earth", "water", "fire", "metal"]
              : hint === "wealth"
                ? ["earth", "metal", "water", "harmony"]
                : hint === "career"
                  ? ["wood", "fire", "metal", "water"]
                  : hint === "family"
                    ? ["harmony", "water", "earth"]
                    : hint === "health"
                      ? ["water", "wood", "harmony"]
                      : hint === "dayun-only"
                        ? ["harmony", "earth", "water"]
                        : hint === "caution"
                          ? ["metal", "water", "earth"]
                          : ["harmony", "wood", "water", "fire", "earth", "metal"];
          return order;
        };

        const pick = (hint, preferTall) => {
          const els = hintEls(hint);
          const pool = payload.slice().sort((a, b) => {
            const ia = els.indexOf(a.element);
            const ib = els.indexOf(b.element);
            const sa = ia < 0 ? 99 : ia;
            const sb = ib < 0 ? 99 : ib;
            if (sa !== sb) return sa - sb;
            if (preferTall) {
              const oa = a.orientation === "portrait" ? 0 : a.orientation === "square" ? 1 : 2;
              const ob = b.orientation === "portrait" ? 0 : b.orientation === "square" ? 1 : 2;
              if (oa !== ob) return oa - ob;
            }
            const ta = (a.tags || []).includes(hint) ? 0 : 1;
            const tb = (b.tags || []).includes(hint) ? 0 : 1;
            return ta - tb;
          });
          for (const item of pool) {
            if (used.has(item.id)) continue;
            if (recent[0] === item.id || recent[1] === item.id) continue;
            return item;
          }
          for (const item of pool) {
            if (recent[0] === item.id || recent[1] === item.id) continue;
            return item;
          }
          return pool[0] || null;
        };

        const topicFrom = (pg) => {
          const t = pg.textContent || "";
          if (/주의할 점|관재|갈등/.test(t)) return "caution";
          if (/맞춤|궁금한 질문/.test(t)) return "concern";
          if (/오행|십성|십신|지장간|본원|용어|성명/.test(t)) return "origin";
          if (/재물|금전/.test(t)) return "wealth";
          if (/사업|창업/.test(t)) return "business";
          if (/직업|진로|직장/.test(t)) return "career";
          if (/결혼|가족|자녀|궁합|애정|배우자/.test(t)) return "family";
          if (/건강/.test(t)) return "health";
          if (/대운|평생|생애|10년|세운/.test(t)) return "dayun-only";
          if (/월운|월별/.test(t)) return "month";
          if (/신년|연운/.test(t)) return "newyear";
          return "general";
        };

        let resized = 0;
        let added = 0;
        let clamped = 0;
        const fixedPages = [];

        const nonArtBottom = (dense, artEl) => {
          const kids = [...dense.children].filter((el) => el !== artEl && !el.classList.contains("report-art"));
          const last = kids[kids.length - 1];
          return last ? last.getBoundingClientRect().bottom : dense.getBoundingClientRect().top + 8;
        };

        const fitArtToGap = (art, dense, footer, pageH, pageNo) => {
          const img = art.querySelector("img");
          if (!img) return false;
          // 본문 직후 배치 + 남은 높이만큼 확대 (위쪽 큰 spacer 방지)
          art.style.setProperty("margin-top", "10px", "important");
          art.style.setProperty("margin-bottom", "14mm", "important");
          const fr = footer.getBoundingClientRect();
          const textBottom = nonArtBottom(dense, art);
          const caption = art.querySelector(".report-art-caption");
          const capH = caption ? Math.max(16, caption.getBoundingClientRect().height) : 20;
          const artChrome = 14;
          const marginBottomPx = 14 * PX_PER_MM;
          const availBlock = fr.top - textBottom - marginBottomPx - 10;
          const avail = availBlock - capH - artChrome;
          if (avail < 48) return false;
          const maxAllowed = Math.min(pageH * 0.62, Math.max(avail, 80));
          const ir = img.getBoundingClientRect();
          const cur = ir.height || 0;
          // 세로형은 폭 제한 때문에 높이가 안 늘어남 → 목표 높이에 맞는 폭도 허용
          const denseW = dense.getBoundingClientRect().width || 500;
          const natW = img.naturalWidth || ir.width || 1;
          const natH = img.naturalHeight || ir.height || 1;
          const aspect = natW / Math.max(natH, 1);
          const widthForHeight = maxAllowed * aspect;
          const maxW = Math.min(denseW * 0.94, Math.max(widthForHeight, denseW * 0.62));
          art.style.setProperty("max-width", `${Math.round(maxW)}px`, "important");
          img.style.setProperty("max-height", `${Math.round(maxAllowed)}px`, "important");
          img.style.setProperty("max-width", "100%", "important");
          img.style.setProperty("height", "auto", "important");
          img.style.setProperty("width", "auto", "important");
          art.classList.remove("is-small", "is-medium", "is-large", "is-roomy", "is-hero");
          const ratio = maxAllowed / pageH;
          const size = ratio >= 0.4 ? "hero" : ratio >= 0.28 ? "large" : "medium";
          art.classList.add(`is-${size}`);
          art.setAttribute("data-art-size", size);
          art.setAttribute("data-art-fit", "1");
          if (Math.abs(maxAllowed - cur) >= 4) {
            fixedPages.push(pageNo);
            return true;
          }
          return false;
        };

        for (let i = 0; i < pages.length; i += 1) {
          const pg = pages[i];
          if (pg.classList.contains("cover-page")) continue;
          const footer = pg.querySelector(".footer");
          const dense = pg.querySelector(".dense");
          if (!footer || !dense) continue;

          // dense가 남은 높이를 쓰도록 강제
          dense.style.display = "flex";
          dense.style.flexDirection = "column";
          dense.style.flex = "1 1 auto";
          dense.style.minHeight = "0";
          footer.style.marginTop = "0";

          let art = dense.querySelector(".report-art");
          const fr = footer.getBoundingClientRect();
          const pr = pg.getBoundingClientRect();
          const pageH = pr.height || 1;

          const contentBottom = () => {
            if (art) return art.getBoundingClientRect().bottom;
            const kids = [...dense.children].filter((el) => !el.classList.contains("report-art"));
            const last = kids[kids.length - 1];
            return last ? last.getBoundingClientRect().bottom : dense.getBoundingClientRect().bottom;
          };

          let gapPx = fr.top - contentBottom();
          let gapMm = gapPx / PX_PER_MM;
          const gapRatio = gapPx / pageH;

          // 1) 삽화 없음 + 큰 여백 → 추가
          if (!art && (gapMm >= ADD_ART_GAP_MM || gapRatio >= ADD_ART_RATIO)) {
            const hint = topicFrom(pg);
            const preferTall = gapMm >= 45 || gapRatio >= 0.4;
            const item = pick(hint, preferTall);
            if (item) {
              const size = gapRatio >= 0.45 ? "hero" : gapRatio >= 0.32 ? "large" : "medium";
              const wrap = document.createElement("div");
              const sizeCls =
                size === "hero" ? "is-hero" : size === "large" ? "is-large" : "is-medium";
              const orient =
                item.orientation === "portrait"
                  ? "is-portrait"
                  : item.orientation === "square"
                    ? "is-square"
                    : "is-landscape";
              wrap.innerHTML = `<div class="report-art ${sizeCls} ${orient}" data-art="${item.id}" data-art-element="${item.element}" data-art-size="${size}" data-art-orient="${item.orientation || "landscape"}" data-art-fit="1">
  <img src="${item.src}" alt="${item.alt}" />
  <p class="report-art-caption">${item.caption}</p>
</div>`;
              const node = wrap.firstElementChild;
              dense.appendChild(node);
              dense.classList.add("has-report-art");
              art = node;
              used.add(item.id);
              recent.unshift(item.id);
              if (recent.length > 6) recent.length = 6;
              added += 1;
              if (fitArtToGap(art, dense, footer, pageH, i + 1)) resized += 1;
            }
          }

          // 2) 기존·추가 삽화: 남은 높이에 맞춰 확대/축소 (바닥글 침범 방지)
          if (art) {
            const beforeBottom = art.getBoundingClientRect().bottom;
            const beforeGap = (fr.top - beforeBottom) / PX_PER_MM;
            if (fitArtToGap(art, dense, footer, pageH, i + 1)) {
              if (beforeGap < OVERLAP_FIX_MM) clamped += 1;
              else resized += 1;
            }
          }

          if (art && recent[0] !== art.getAttribute("data-art")) {
            recent.unshift(art.getAttribute("data-art"));
            if (recent.length > 6) recent.length = 6;
          }
        }

        // 2차: 가로형(또는 세로여도 여백 큼) → 세로·정사각 강제 교체 후 재맞춤
        let swapped = 0;
        const tallPool = payload.filter(
          (p) => p.orientation === "portrait" || p.orientation === "square",
        );
        for (let i = 0; i < pages.length; i += 1) {
          const pg = pages[i];
          if (pg.classList.contains("cover-page")) continue;
          const footer = pg.querySelector(".footer");
          const dense = pg.querySelector(".dense");
          const art = dense?.querySelector(".report-art");
          if (!footer || !dense || !art || !tallPool.length) continue;
          const fr = footer.getBoundingClientRect();
          const gapMm = (fr.top - art.getBoundingClientRect().bottom) / PX_PER_MM;
          if (gapMm < 24) continue;
          const curId = art.getAttribute("data-art");
          const hint = topicFrom(pg);
          const els = hintEls(hint);
          const rankedTall = tallPool.slice().sort((a, b) => {
            const ia = els.indexOf(a.element);
            const ib = els.indexOf(b.element);
            return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
          });
          const tall =
            rankedTall.find((p) => p.id !== curId && !used.has(p.id)) ||
            rankedTall.find((p) => p.id !== curId) ||
            rankedTall[0];
          if (!tall || tall.id === curId) continue;
          const size = gapMm >= 40 ? "hero" : "large";
          const sizeCls = size === "hero" ? "is-hero" : "is-large";
          const ocls = tall.orientation === "square" ? "is-square" : "is-portrait";
          art.className = `report-art ${sizeCls} ${ocls}`;
          art.setAttribute("data-art", tall.id);
          art.setAttribute("data-art-element", tall.element);
          art.setAttribute("data-art-size", size);
          art.setAttribute("data-art-orient", tall.orientation || "portrait");
          art.setAttribute("data-art-fit", "1");
          const img = art.querySelector("img");
          const cap = art.querySelector(".report-art-caption");
          if (img) {
            img.src = tall.src;
            img.alt = tall.alt;
          }
          if (cap) cap.textContent = tall.caption;
          used.add(tall.id);
          swapped += 1;
          const pageH = pg.getBoundingClientRect().height || 1;
          fitArtToGap(art, dense, footer, pageH, i + 1);
          resized += 1;
        }

        return {
          html: document.documentElement.outerHTML,
          resized,
          added,
          clamped,
          swapped,
          fixedPages: [...new Set(fixedPages)].slice(0, 80),
        };
      },
      {
        payload,
        PX_PER_MM,
        TARGET_GAP_MM,
        MIN_FIX_GAP_MM,
        ADD_ART_GAP_MM,
        ADD_ART_RATIO,
        OVERLAP_FIX_MM,
      },
    );

    // page.evaluate returns full document — keep doctype + restore original shell if needed
    let outHtml = result.html;
    if (!/^<!DOCTYPE/i.test(outHtml) && /<!DOCTYPE/i.test(html)) {
      outHtml = `<!DOCTYPE html>${outHtml}`;
    }
    // If evaluate returned only html element, wrap was lost — prefer serializing from set content
    // Actually outerHTML of documentElement is <html>...</html>. Original may have full doc.
    if (/<html[\s>]/i.test(html) && /<html[\s>]/i.test(outHtml)) {
      // ok
    } else if (/<body[\s>]/i.test(html)) {
      // merge body from fitted into original
      const fittedBody = await page.evaluate(() => document.body.innerHTML);
      outHtml = String(html).replace(/<body([^>]*)>[\s\S]*<\/body>/i, `<body$1>${fittedBody}</body>`);
    }

    // Safer: always replace body from live DOM
    const fittedBody = await page.evaluate(() => document.body.innerHTML);
    if (/<body[\s>]/i.test(html)) {
      outHtml = String(html).replace(/<body([^>]*)>[\s\S]*<\/body>/i, `<body$1>${fittedBody}</body>`);
    } else {
      outHtml = fittedBody;
    }

    return {
      html: outHtml,
      stats: {
        resized: result.resized,
        added: result.added,
        clamped: result.clamped,
        swapped: result.swapped,
        fixedPages: result.fixedPages,
        catalog: payload.length,
      },
    };
  } finally {
    await page.close();
  }
}

export { topicHintFromText, buildArtHtml };
