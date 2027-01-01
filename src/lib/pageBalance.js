/**
 * 유료 PDF 페이지 분량 균형·공백 채움.
 * 실데이터 SVG만 사용하며, 같은 도표/삽화 반복을 막는다.
 */
import {
  svgDaYunTimeline,
  svgMonthThemeBars,
  svgOrnamentCloud,
  svgOrnamentCrane,
  svgOrnamentLandscape,
  svgOrnamentLotus,
  svgOrnamentPattern,
  svgOrnamentScroll,
  svgOrnamentSeal,
  svgOrnamentWave,
  svgOrnamentTaiji,
  svgOrnamentBagua,
  svgShiShenBars,
  svgTenYearFlow,
  svgWuxingBalance,
  svgYearThemeFlow,
} from "./reportVisuals.js";
import { artSizeForWeight, pickReportArt } from "./reportArt.js";

export function estimateBodyWeight(html) {
  const raw = String(html || "");
  const cards = (raw.match(/class="card"/g) || []).length;
  const paras = (raw.match(/<p[\s>]/g) || []).length;
  const visuals = (raw.match(/data-visual=/g) || []).length;
  const ornaments = (raw.match(/data-ornament=/g) || []).length;
  const arts = (raw.match(/data-art=/g) || []).length;
  const artHero = (raw.match(/data-art-size="hero"/g) || []).length;
  const artLarge = (raw.match(/data-art-size="large"/g) || []).length;
  const artMedium = (raw.match(/data-art-size="medium"/g) || []).length;
  const artRoomy = (raw.match(/data-art-size="roomy"/g) || []).length;
  const artSmall = (raw.match(/data-art-size="small"/g) || []).length;
  const tables = (raw.match(/<table[\s>]/g) || []).length;
  const text = raw.replace(/<[^>]+>/g, "").replace(/\s+/g, "");
  // 본문 길이를 자르지 않음 — A4 한 장(~1000px) 초과 과밀을 조기에 감지
  return (
    cards * 36 +
    paras * 16 +
    visuals * 200 +
    ornaments * 44 +
    arts * 40 +
    artHero * 160 +
    artLarge * 120 +
    artMedium * 75 +
    artRoomy * 90 +
    artSmall * 36 +
    tables * 130 +
    Math.min(text.length, 2200) * 0.55
  );
}

function topicHint(html, productTopic = "") {
  const t = String(html || "");
  const focus = String(productTopic || "");
  // 명식표 칸의 ‘정재·재물 감각’만으로 재물 그래프를 붙이지 않는다.
  if (/natal-board|사주명식표|四柱圖表|내 사주 한눈에|핵심 기질과 인생 흐름/.test(t)) {
    return "origin";
  }
  // 월운·대운·세운을 먼저 갈라 같은 그래프 반복·오삽입 방지
  if (/월운|month-pack|month-flow|\d+\s*~\s*\d+\s*월/.test(t)) return "month";
  if (/대운|生涯|大運/.test(t) && !/세운|월운/.test(t)) return "dayun-only";
  if (/세운|十年|10년 세운/.test(t) && !/월운/.test(t)) return "tenyear-only";
  // 신년·연운은 종합 월/세운만 — 관계·재물 전용 그래프가 끼지 않게
  if (/신년|연운|한 해 총운|제2부/.test(t)) return "newyear";
  if (/성명|이름|한자|개명|작명|이름풀이/.test(t)) return "origin";
  if (/재물 지수|재물운|금전운|빚|부채|재정/.test(t)) return "wealth";
  if (/사업|창업|매출/.test(t)) return "business";
  if (/직업|진로|직장|이직|승진|취업/.test(t)) return "career";
  // '가족' 단어만으로 family 판정하지 않음(신년·재물 주의 문장 오인 → 관계 그래프 삽입 방지)
  if (/결혼·|애정|궁합|자녀운|가족운|배우자운|정밀 궁합|인연 궁합/.test(t)) return "family";
  if (/제\d+부[^<]{0,40}(결혼|자녀|가족|궁합)/.test(t)) return "family";
  if (/건강|체력|질병/.test(t)) return "health";
  if (/이사|여행|이동/.test(t)) return "move";
  if (/오행|지장간|본원|本性|십성|십신/.test(t)) return "origin";
  return "general";
}

/**
 * 보고서 전역에서 1회씩만 소모하는 시각자료 금고
 */
/** 본문에서 세운·월운 연도 추출 (없으면 null) — 해당 연도 월별 도표에만 사용 */
export function extractContextYear(html) {
  const t = String(html || "");
  const sewoon = t.match(/(\d{4})\s*년\s*세운/);
  if (sewoon) return Number(sewoon[1]);
  const monthPack = t.match(/(\d{4})\s*년\s*\d+\s*[~～\-–]\s*\d+\s*월/);
  if (monthPack) return Number(monthPack[1]);
  const oneMonth = t.match(/(\d{4})\s*년\s*\d{1,2}\s*월\s*운세/);
  if (oneMonth) return Number(oneMonth[1]);
  const labeled = t.match(/(\d{4})\s*년\s*월별/);
  if (labeled) return Number(labeled[1]);
  const dataYear = t.match(/data-year="(\d{4})"/);
  if (dataYear) return Number(dataYear[1]);
  return null;
}

export function createVisualBank(reading, options = {}) {
  const chart = reading?.chart || {};
  const defaultYear = reading?.yearFortune?.defaultYear;
  const years = reading?.tenYear?.years || [];
  const cycles = chart.daYun?.cycles || [];
  const byYear = reading?.yearFortune?.byYear || {};

  function monthsFor(y) {
    const yr = Number(y) || defaultYear;
    return byYear?.[yr]?.months || [];
  }

  const dataPool = [
    {
      id: "wuxing",
      hints: ["origin", "health", "general"],
      yearScoped: false,
      html: () => (chart.count ? svgWuxingBalance(chart.count) : ""),
    },
    {
      id: "shishen",
      hints: ["origin", "career"],
      yearScoped: false,
      html: () => svgShiShenBars(chart.pillars || []),
    },
    {
      id: "dayun",
      // 대운 타임라인은 대운 장에만 — 월운·일반 희소 채움(flow)에 반복 삽입 금지
      hints: ["dayun-only"],
      yearScoped: false,
      html: () => svgDaYunTimeline(cycles),
    },
    {
      id: "tenyear",
      hints: ["tenyear-only"],
      yearScoped: false,
      html: () => svgTenYearFlow(years),
    },
    {
      id: "month-only",
      hints: ["month", "flow", "newyear", "general"],
      yearScoped: true,
      html: (forYear) => {
        const y = forYear || defaultYear;
        return svgMonthThemeBars(monthsFor(y), "score", `${y || ""}년 월별 종합 지수`);
      },
    },
    {
      id: "newyear-ten",
      hints: ["newyear"],
      yearScoped: false,
      html: () => svgTenYearFlow(years),
    },
    {
      id: "wealth-month",
      hints: ["wealth", "business"],
      yearScoped: true,
      html: (forYear) => {
        const y = forYear || defaultYear;
        const label =
          productTopic === "business"
            ? `${y || ""}년 월별 사업 참고 지수(재물 흐름을 사업에 적용)`
            : `${y || ""}년 월별 재물 지수`;
        return svgMonthThemeBars(monthsFor(y), "wealthScore", label);
      },
    },
    {
      id: "career-month",
      hints: ["career"],
      yearScoped: true,
      html: (forYear) => {
        const y = forYear || defaultYear;
        return svgMonthThemeBars(monthsFor(y), "careerScore", `${y || ""}년 월별 직업운 지수`);
      },
    },
    {
      id: "relation-month",
      hints: ["family"],
      yearScoped: true,
      html: (forYear) => {
        const y = forYear || defaultYear;
        return svgMonthThemeBars(monthsFor(y), "relationScore", `${y || ""}년 월별 대인 지수`);
      },
    },
    {
      id: "month-score",
      hints: ["move"],
      yearScoped: true,
      html: (forYear) => {
        const y = forYear || defaultYear;
        return svgMonthThemeBars(monthsFor(y), "score", `${y || ""}년 월별 종합 지수`);
      },
    },
    {
      id: "wealth-year",
      hints: ["wealth", "business"],
      yearScoped: false,
      html: () => svgYearThemeFlow(years, "wealth", "10년 재물 지수 흐름"),
    },
    {
      id: "career-year",
      hints: ["career"],
      yearScoped: false,
      html: () => svgYearThemeFlow(years, "career", "10년 직업 지수 흐름"),
    },
    {
      id: "love-year",
      hints: ["family"],
      yearScoped: false,
      html: () => svgYearThemeFlow(years, "love", "10년 관계 지수 흐름"),
    },
  ];

  const ornamentPool = [
    { id: "landscape", html: () => svgOrnamentLandscape() },
    { id: "lotus", html: () => svgOrnamentLotus() },
    { id: "cloud", html: () => svgOrnamentCloud() },
    { id: "pattern", html: () => svgOrnamentPattern() },
    { id: "seal", html: () => svgOrnamentSeal() },
    { id: "wave", html: () => svgOrnamentWave() },
    { id: "crane", html: () => svgOrnamentCrane() },
    { id: "scroll", html: () => svgOrnamentScroll() },
    { id: "taiji", html: () => svgOrnamentTaiji() },
    { id: "bagua", html: () => svgOrnamentBagua() },
  ];

  const productTopic = options.productTopic || options.topicId || "";
  const usedData = new Set();
  const usedOrnament = new Set();
  const usedArt = new Set();
  const recentArtElements = [];
  const recentArtKinds = [];
  let ornamentReuseIdx = 0;
  const chartCtx = {
    dayElement: chart.dayElement || "",
    favorable: chart.strength?.favorable || [],
    count: chart.count || {},
  };

  function usageKey(item, forYear) {
    if (item.yearScoped) {
      const y = forYear || defaultYear;
      return y ? `${item.id}@${y}` : item.id;
    }
    return item.id;
  }

  /**
   * 주제(hint)에 맞는 도표만 반환.
   * 다른 주제 그래프를 재사용·임의 생성하지 않음(성명학·건강에 재물 그래프가 붙던 원인).
   */
  function takeData(hint, { allowReuse = false, forYear = null } = {}) {
    const y = forYear || defaultYear || null;
    const preferred = dataPool.filter((d) => d.hints.includes(hint) && !usedData.has(usageKey(d, y)));
    for (const item of preferred) {
      const html = item.yearScoped ? item.html(y) : item.html();
      if (!html) continue;
      usedData.add(usageKey(item, y));
      if (item.yearScoped && y) usedData.add(item.id);
      return html;
    }
    // 같은 주제 안에서만 재사용 허용 — 타 주제 풀로 떨어지지 않음
    if (allowReuse) {
      const reuse = dataPool.filter((d) => d.hints.includes(hint));
      for (const item of reuse) {
        const html = item.yearScoped ? item.html(y) : item.html();
        if (html) return html;
      }
    }
    return "";
  }

  function takeOrnament({ allowReuse = false } = {}) {
    for (const item of ornamentPool) {
      if (usedOrnament.has(item.id)) continue;
      usedOrnament.add(item.id);
      return item.html();
    }
    // 풀이 소진된 뒤에만, 아주 빈 페이지용으로 순환 재사용(전면 동일 반복 방지)
    if (allowReuse && ornamentPool.length) {
      const item = ornamentPool[ornamentReuseIdx % ornamentPool.length];
      ornamentReuseIdx += 1;
      return item.html();
    }
    return "";
  }

  /**
   * 여백 크기에 맞는 오행 산수 삽화 1장.
   * 연속 동일 그림·동일 오행 연속을 피함. 치료·개운 주장 문구는 넣지 않음.
   */
  function takeArt(hint, weight) {
    const size = artSizeForWeight(weight, PRINT_FIT);
    if (!size) return "";
    const picked = pickReportArt(
      hint || "general",
      size,
      usedArt,
      chartCtx,
      recentArtElements,
      recentArtKinds,
    );
    if (!picked) return "";
    usedArt.add(picked.kind);
    recentArtKinds.unshift(picked.kind);
    if (recentArtKinds.length > 6) recentArtKinds.length = 6;
    if (picked.element) {
      recentArtElements.unshift(picked.element);
      if (recentArtElements.length > 4) recentArtElements.length = 4;
    }
    return picked.html;
  }

  return {
    productTopic,
    usedData,
    usedOrnament,
    usedArt,
    takeData,
    takeOrnament,
    takeArt,
    /** 이미 HTML에 등장한 시각 id를 소모 처리(본문에 직접 넣은 것) */
    markUsedFromHtml(html) {
      const raw = String(html || "");
      for (const m of raw.matchAll(/data-visual="([^"]+)"/g)) {
        const v = m[1];
        if (v === "wuxing") usedData.add("wuxing");
        else if (v === "shishen") usedData.add("shishen");
        else if (v === "dayun") usedData.add("dayun");
        else if (v === "tenyear") usedData.add("tenyear");
        else if (v === "month") {
          usedData.add("month-score");
          usedData.add("month-only");
        }
        else if (v.startsWith("theme-wealthScore")) {
          const yr = (v.match(/theme-wealthScore-(\d{4})/) || [])[1] || defaultYear;
          usedData.add("wealth-month");
          if (yr) usedData.add(`wealth-month@${yr}`);
        } else if (v.startsWith("theme-careerScore")) {
          const yr = (v.match(/theme-careerScore-(\d{4})/) || [])[1] || defaultYear;
          usedData.add("career-month");
          if (yr) usedData.add(`career-month@${yr}`);
        } else if (v.startsWith("theme-relationScore")) {
          const yr = (v.match(/theme-relationScore-(\d{4})/) || [])[1] || defaultYear;
          usedData.add("relation-month");
          if (yr) usedData.add(`relation-month@${yr}`);
        }         else if (v.startsWith("theme-score")) {
          const yr = (v.match(/theme-score-(\d{4})/) || [])[1] || defaultYear;
          usedData.add("month-score");
          usedData.add("month-only");
          if (yr) {
            usedData.add(`month-score@${yr}`);
            usedData.add(`month-only@${yr}`);
          }
        }
        else if (v.startsWith("yeartheme-wealth")) usedData.add("wealth-year");
        else if (v.startsWith("yeartheme-career")) usedData.add("career-year");
        else if (v.startsWith("yeartheme-love")) usedData.add("love-year");
      }
      for (const m of raw.matchAll(/data-ornament="([^"]+)"/g)) {
        usedOrnament.add(m[1]);
      }
      for (const m of raw.matchAll(/data-art="([^"]+)"/g)) {
        usedArt.add(m[1]);
      }
    },
  };
}

/** 이 미만이면 도표·장식으로 하단 공백 보완 (12.5pt·A4 기준) */
const SPARSE_SOFT = 560;
/** 채움 목표 — 반드시 PRINT_FIT 이하 (초과 채움→크롬 빈 꼬리 쪽) */
const TARGET_FILL = 660;
/** 일반 본문 병합 한도 — A4에 안전하게 들어가는 선 */
const MERGE_SOFT = 700;
/** 이보다 무거우면 카드 단위 분할 */
const HEAVY_SOFT = 640;
/** 인쇄 한 장 병합·채움 상한(오버플로·빈 꼬리 방지) */
const PRINT_FIT = 680;

function sectionHeadCount(html) {
  return (String(html || "").match(/class="section-head"/g) || []).length;
}

/** 인접 얇은 본문을 합침. 소제목(h2)은 유지한 채 같은 장에 이어 붙인다. */
export function mergeSparseBodies(bodies, softLimit = MERGE_SOFT) {
  const out = [];
  for (const body of bodies || []) {
    if (!body || !String(body).trim()) continue;
    if (!out.length) {
      out.push(body);
      continue;
    }
    const prev = out[out.length - 1];
    if (/month-pack/.test(prev) || /month-pack/.test(body)) {
      out.push(body);
      continue;
    }
    const pw = estimateBodyWeight(prev);
    const bw = estimateBodyWeight(body);
    const combined = pw + bw;
    // 둘 중 하나가 얇거나, 합쳐도 한 장 한도면 소제목을 유지한 채 병합
    if (combined <= softLimit && (pw < softLimit * 0.78 || bw < softLimit * 0.72 || combined <= softLimit * 0.92)) {
      out[out.length - 1] = `${prev}\n<hr class="rule" />\n${body}`;
    } else {
      out.push(body);
    }
  }
  return out;
}

function extractSectionHead(html) {
  const m = String(html || "").match(/<div class="section-head"[^>]*>[\s\S]*?<\/div>/);
  return m ? m[0] : "";
}

/** 병합 시 앞에 붙는 중복 절 제목(keep-block/section-head) 제거 — data-toc 속성이 있는 헤더는 유지 */
function stripLeadingSectionHead(html) {
  const s = String(html || "");
  // 목차 앵커가 있는 헤더는 제거하지 않음(19k/29k 목차 누락 방지)
  if (/^\s*(?:<div class="keep-block">\s*)?<div class="section-head"[^>]*data-toc-part=/.test(s)) {
    return s.replace(/^\s*<hr class="rule"\s*\/?>\s*/i, "");
  }
  return s
    .replace(
      /^\s*<div class="keep-block">\s*<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*/i,
      "",
    )
    .replace(/^\s*<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*/i, "")
    .replace(/^\s*<hr class="rule"\s*\/?>\s*/i, "");
}

/**
 * div 스택으로 균형 맞춤 — 고아 </div> 제거, 미닫힘 태그만 닫음.
 * (단순 open/close 카운트는 dense 바깥을 닫아 크롬 인쇄 쪽수를 오히려 키움)
 */
export function ensureBalancedDivs(html) {
  const parts = String(html || "").split(/(<\/?div\b[^>]*>)/i);
  const stack = [];
  let out = "";
  for (const part of parts) {
    if (!part) continue;
    if (/^<div\b/i.test(part)) {
      stack.push("div");
      out += part;
    } else if (/^<\/div>/i.test(part)) {
      if (stack.length) {
        stack.pop();
        out += part;
      }
      // 고아 닫힘 태그는 버림
    } else {
      out += part;
    }
  }
  while (stack.length) {
    out += "</div>";
    stack.pop();
  }
  return out;
}

/** 한 카드가 과대면 문단 단위로 쪼개되, 카드 wrapper를 항상 닫음 */
/** 제목+문단 패널이 한 장을 넘치면 문단 단위로 나누되 본문은 삭제하지 않음 */
function splitOversizedKeepingHead(html, heavyLimit) {
  const raw = String(html || "");
  if (estimateBodyWeight(raw) <= heavyLimit) return [ensureBalancedDivs(raw)];
  const headMatch = raw.match(/<div class="section-head"[^>]*>[\s\S]*?<\/div>/i);
  const head = headMatch ? headMatch[0] : "";
  const rest = head ? raw.slice(raw.indexOf(headMatch[0]) + headMatch[0].length) : raw;
  const paras = [...rest.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)].map((m) => m[0]);
  const tail = rest.replace(/<p\b[^>]*>[\s\S]*?<\/p>/gi, "").trim();
  if (paras.length < 2) return splitOversizedCard(raw, heavyLimit);
  const chunks = [];
  let bucket = [];
  const flush = (withHead, extra = "") => {
    if (!bucket.length && !extra) return;
    const panel = bucket.length ? `<div class="summary-panel">${bucket.join("")}</div>` : "";
    chunks.push(ensureBalancedDivs(`${withHead ? head : ""}${panel}${extra}`));
    bucket = [];
  };
  for (const p of paras) {
    const trial = `${chunks.length === 0 ? head : ""}<div class="summary-panel">${[...bucket, p].join("")}</div>`;
    if (bucket.length && estimateBodyWeight(trial) > heavyLimit) {
      flush(chunks.length === 0);
      bucket = [p];
    } else {
      bucket.push(p);
    }
  }
  if (bucket.length || tail) flush(chunks.length === 0, tail);
  return chunks.length ? chunks : [ensureBalancedDivs(raw)];
}

function splitOversizedCard(cardHtml, heavyLimit) {
  const raw = String(cardHtml || "");
  if (estimateBodyWeight(raw) <= heavyLimit) return [ensureBalancedDivs(raw)];
  const paras = [...raw.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)].map((m) => m[0]);
  if (paras.length < 3) return [ensureBalancedDivs(raw)];

  const titleM = raw.match(/<h3\b[^>]*>[\s\S]*?<\/h3>/i);
  const title = titleM ? titleM[0] : "";
  const cardClass = /\bcounsel\b/.test(raw) ? "card counsel" : "card";

  const wrap = (paraHtml, withTitle) => {
    if (withTitle && title) {
      return `<div class="${cardClass}"><div class="card-keep">${title}</div><div class="card-body">${paraHtml}</div></div>`;
    }
    return `<div class="${cardClass}"><div class="card-body">${paraHtml}</div></div>`;
  };

  const chunks = [];
  let bucket = [];
  const flush = () => {
    if (!bucket.length) return;
    chunks.push(wrap(bucket.join(""), chunks.length === 0));
    bucket = [];
  };

  for (const p of paras) {
    const trial = [...bucket, p];
    const trialHtml = wrap(trial.join(""), chunks.length === 0);
    if (bucket.length && estimateBodyWeight(trialHtml) > heavyLimit) {
      flush();
      bucket = [p];
    } else {
      bucket = trial;
    }
  }
  flush();
  return chunks.length ? chunks.map(ensureBalancedDivs) : [ensureBalancedDivs(raw)];
}

/** keep-block 하나를 깊이 계산으로 추출 (내부 section-head </div>에 잘리지 않게) */
function extractKeepBlockAt(raw, start) {
  if (start < 0) return null;
  const open = raw.slice(start, start + 64);
  if (!/^<div class="keep-block">/.test(open)) return null;
  let i = start + '<div class="keep-block">'.length;
  let depth = 1;
  while (i < raw.length && depth > 0) {
    const nextOpen = raw.indexOf("<div", i);
    const nextClose = raw.indexOf("</div>", i);
    if (nextClose < 0) return null;
    if (nextOpen >= 0 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + 4;
    } else {
      depth -= 1;
      i = nextClose + 6;
    }
  }
  return { html: raw.slice(start, i), end: i };
}

/** keep-block은 제목+첫 본문 묶음 — 내부에서 카드 단위로 쪼개지 않음 */
function splitKeepingBlocks(html) {
  const raw = String(html || "");
  if (!/class="keep-block"/.test(raw)) return null;
  const chunks = [];
  let last = 0;
  let cursor = 0;
  while (cursor < raw.length) {
    const start = raw.indexOf('<div class="keep-block">', cursor);
    if (start < 0) break;
    if (start > last) {
      const gap = raw.slice(last, start).trim();
      if (gap) chunks.push(gap);
    }
    const block = extractKeepBlockAt(raw, start);
    if (!block) break;
    chunks.push(block.html);
    last = block.end;
    cursor = block.end;
  }
  if (last < raw.length) {
    const gap = raw.slice(last).trim();
    if (gap) chunks.push(gap);
  }
  return chunks.length > 1 ? chunks : null;
}

/** 과밀 본문을 카드·표·비주얼·문단 단위로 분할 */
export function splitHeavyBodies(bodies, heavyLimit = 1350) {
  const out = [];
  for (const body of bodies || []) {
    if (!body || estimateBodyWeight(body) <= heavyLimit) {
      if (body) out.push(body);
      continue;
    }
    // 1순위: keep-block 단위로 나눠 제목 고립 방지
    const keepParts = splitKeepingBlocks(body);
    if (keepParts && keepParts.length >= 2) {
      let bucket = "";
      for (const part of keepParts) {
        const trial = bucket ? `${bucket}\n${part}` : part;
        if (bucket && estimateBodyWeight(trial) > heavyLimit) {
          out.push(ensureBalancedDivs(bucket));
          bucket = part;
        } else {
          bucket = trial;
        }
      }
      if (bucket) out.push(ensureBalancedDivs(bucket));
      continue;
    }
    const before = out.length;
    let parts = String(body).split(
      /(?=<div class="card[\s"]|<div class="table-block|<div class="visual-slot|<div class="evidence|<div class="job-block)/,
    );
    // 카드가 1개뿐인데 과대면 문단 분할
    if (parts.length < 2) {
      out.push(...splitOversizedCard(body, heavyLimit));
      continue;
    }
    // 개별 과대 카드 선분해
    parts = parts.flatMap((part, idx) => {
      if (idx === 0) return [part];
      if (estimateBodyWeight(part) > heavyLimit * 0.9) return splitOversizedCard(part, heavyLimit * 0.9);
      return [part];
    });
    // 앞조각이 제목만이면 다음 카드와 강제 결합
    if (
      parts.length >= 2 &&
      /section-head/.test(parts[0]) &&
      !/<div class="card[\s"]/.test(parts[0]) &&
      !/class="evidence"/.test(parts[0])
    ) {
      parts[1] = `${parts[0]}${parts[1]}`;
      parts = parts.slice(1);
    }
    // 결합 후 한 덩어리만 남으면 버리지 않고 보존(총평처럼 패널+카드 1장)
    if (parts.length < 2) {
      const only = String(parts[0] || body || "").trim();
      if (only) {
        if (estimateBodyWeight(only) <= heavyLimit) out.push(ensureBalancedDivs(only));
        else out.push(...splitOversizedKeepingHead(only, heavyLimit));
      }
      continue;
    }
    let head = parts[0];
    let bucket = "";
    for (let i = 1; i < parts.length; i += 1) {
      const next = parts[i];
      const trial = bucket ? `${bucket}${next}` : `${head}${next}`;
      if (estimateBodyWeight(trial) > heavyLimit && bucket) {
        out.push(bucket.includes(head) || !head ? bucket : `${head}${bucket}`);
        // 이어지는 장은 본문만 — 같은 h2 복제 금지(병합 시 중복 제목 방지)
        head = "";
        bucket = next;
        // 제목만 남은 next는 한 장 더 끌어와 고립 방지
        if (
          /section-head/.test(bucket) &&
          !/<div class="card[\s"]/.test(bucket) &&
          !/class="evidence"/.test(bucket) &&
          i + 1 < parts.length
        ) {
          bucket += parts[i + 1];
          i += 1;
        }
      } else {
        bucket = trial;
      }
    }
    if (bucket) out.push(bucket);
    if (out.length === before) out.push(ensureBalancedDivs(body));
  }
  // 얇은 꼬리 조각은 직전 장에 되돌림(반쪽 빈 장·제목 고립 예방)
  const compacted = [];
  for (const part of out) {
    const pw = compacted.length ? estimateBodyWeight(compacted[compacted.length - 1]) : 0;
    const w = estimateBodyWeight(part);
    const noHead = !/<div class="section-head">/.test(part);
    const thinTail = w < 520 || (noHead && w < 680);
    if (compacted.length && thinTail && pw + w <= heavyLimit * 1.12) {
      compacted[compacted.length - 1] = `${compacted[compacted.length - 1]}\n${part}`;
    } else {
      compacted.push(part);
    }
  }
  // 제목만 남거나 keep-block/section-head만 있는 조각은 다음 장 앞으로 합쳐 고립 제목 방지
  for (let i = 0; i < compacted.length - 1; ) {
    const cur = compacted[i];
    const textLen = String(cur)
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, "").length;
    const hasHead = /section-head/.test(cur);
    const hasBodyCard =
      /<div class="card[\s"]/.test(cur) ||
      /class="evidence"/.test(cur) ||
      /class="table-block"/.test(cur) ||
      /class="visual-slot"/.test(cur);
    const onlyHead =
      hasHead &&
      (!hasBodyCard || estimateBodyWeight(cur) < 280 || textLen < 80);
    if (onlyHead) {
      // 다음 조각에 제목이 또 있으면 중복 h2를 제거하고 본문만 붙임
      const next = /section-head/.test(compacted[i + 1])
        ? stripLeadingSectionHead(compacted[i + 1])
        : compacted[i + 1];
      compacted[i] = `${cur}${next}`;
      compacted.splice(i + 1, 1);
      continue;
    }
    // 앞장 끝에 제목만 남기고 본문이 다음 조각인 경우 — 제목을 본문 쪽으로 이동
    const next = compacted[i + 1];
    const curTailHead =
      hasHead &&
      hasBodyCard &&
      estimateBodyWeight(cur) > heavyLimit * 0.85 &&
      next &&
      !/section-head/.test(next) &&
      estimateBodyWeight(next) > 200;
    if (curTailHead) {
      // keep-block이 과대면 제목+첫 블록만 남기고 나머지를 다음으로 — 이미 split된 상태면 패스
      i += 1;
      continue;
    }
    i += 1;
  }
  return compacted;
}

function appendFillers(html, fillers) {
  const extra = (fillers || []).filter(Boolean).join("\n");
  if (!extra) return html;
  return `${html}\n${extra}`;
}

/**
 * 얇은 본문에 주제 맞는 도표·삽화를 채워 하단 공백을 줄인다.
 * 데이터가 없으면 도표를 만들지 않고 삽화만(1회) 사용.
 */
export function fillSparseBody(html, bank, { minWeight = SPARSE_SOFT, target = TARGET_FILL } = {}) {
  if (!html || !bank) return html;
  if (/action-guide-card/.test(html) && !/month-pack|section-head|<table/.test(html)) return html;
  if (/intro-card|closing-card/.test(html)) return html;
  const isConcernDeep =
    /맞춤[1-4]|개인 맞춤 심층|고객님이 가장 궁금해하신 질문|고객 질문|궁금한 질문에 대한 맞춤|연화선생의 따뜻한|리포트 시작 안내|읽기 순서 안내|이 보고서를 읽는 방법|이 단품에서 다루는 것|명리학적 근거 요약/.test(
      html,
    );
  bank.markUsedFromHtml(html);
  let out = html;
  let w = estimateBodyWeight(out);
  if (w >= minWeight) return out;
  if (/natal-board|사주명식표|四柱圖表|내 사주 한눈에/.test(html)) return out;

  const hint = topicHint(out, bank.productTopic);
  const forYear = extractContextYear(out);
  // 맞춤 심층: 도표 채움으로 구성이 갈라지지 않게 — 오행 삽화만 여백 보완
  if (!isConcernDeep) {
    // 도표 우선 — 인쇄 한도를 넘기지 않음(페이지 팽창 방지)
    while (estimateBodyWeight(out) < target) {
      const before = estimateBodyWeight(out);
      const chart = bank.takeData(hint, { forYear });
      if (!chart) break;
      const next = appendFillers(out, [chart]);
      if (estimateBodyWeight(next) > PRINT_FIT - 30) break;
      out = next;
      if (estimateBodyWeight(out) <= before) break;
    }
  }
  // 여전히 얇으면 오행 산수 삽화(여백 비율별 크기) — 본문 밀림·페이지 추가 방지
  if (!isConcernDeep && !/data-art=/.test(out) && estimateBodyWeight(out) < minWeight) {
    const art = bank.takeArt?.(hint, estimateBodyWeight(out));
    if (art) {
      const next = appendFillers(out, [art]);
      if (estimateBodyWeight(next) <= PRINT_FIT + 40) out = next;
    }
  }
  // 극희소만 소형 SVG 장식(삽화가 없을 때)
  if (!isConcernDeep && !/data-art=/.test(out) && !/data-ornament=/.test(out) && estimateBodyWeight(out) < 360) {
    const orn = bank.takeOrnament();
    if (orn) {
      const next = appendFillers(out, [orn]);
      if (estimateBodyWeight(next) <= PRINT_FIT) out = next;
    }
  }
  return out;
}

/** 본문 목록: 과밀 분할 → 얇은 병합 → 공백 채움 */
export function balanceBodyList(bodies, bank, opts = {}) {
  const split = splitHeavyBodies(bodies, opts.heavyLimit || HEAVY_SOFT);
  const merged = mergeSparseBodies(split, opts.mergeSoft || MERGE_SOFT);
  return merged.map((body) => {
    bank.markUsedFromHtml(body);
    return fillSparseBody(body, bank, opts);
  });
}

function rebuildPage(shellHtml, body) {
  const cls = (shellHtml.match(/class="page([^"]*)"/) || [, ""])[1];
  const tocPart = (shellHtml.match(/\sdata-toc-part="([^"]*)"/) || [])[1];
  const tocTitle = (shellHtml.match(/\sdata-toc-title="([^"]*)"/) || [])[1];
  const tocAttrs =
    tocPart != null && tocPart !== ""
      ? ` data-toc-part="${tocPart}" data-toc-title="${tocTitle || tocPart}"`
      : "";
  const header = (shellHtml.match(/<div class="report-header">[\s\S]*?<\/div>/) || [""])[0];
  const footer = (shellHtml.match(/<div class="footer">[\s\S]*?<\/div>/) || [""])[0];
  const dense = ensureBalancedDivs(body);
  const denseCls = /data-art=/.test(dense) ? "dense has-report-art" : "dense";
  return `<div class="page${cls}"${tocAttrs}>${header}<div class="${denseCls}">${dense}</div>${footer}</div>`;
}

function extractDense(html) {
  const m = String(html || "").match(
    /<div class="dense[^"]*">([\s\S]*)<\/div>\s*<div class="footer">/,
  );
  return m ? m[1] : null;
}

/**
 * 이미 page()로 감싼 HTML 목록을 균형 조정.
 * cover 유지 → 인접 얇은 장 병합 → 희소 페이지부터 도표/삽화 채움.
 */
export function balanceWrappedPages(pageHtmlList, bank) {
  const pages = [...(pageHtmlList || [])];
  for (const html of pages) bank.markUsedFromHtml(html);

  // 0) 과밀 본문을 카드 단위로 먼저 쪼개 A4 한 장에 맞게 (keep-apart는 유지)
  const preSplit = [];
  for (const cur of pages) {
    if (/cover-page/.test(cur)) {
      preSplit.push(cur);
      continue;
    }
    const body = extractDense(cur);
    if (body == null) {
      preSplit.push(cur);
      continue;
    }
    if (/keep-apart/.test(cur) || estimateBodyWeight(body) <= HEAVY_SOFT) {
      preSplit.push(cur);
      continue;
    }
    const parts = splitHeavyBodies([body], HEAVY_SOFT);
    parts.forEach((part, pi) => {
      preSplit.push(rebuildPage(cur, part));
      if (pi > 0) {
        const last = preSplit[preSplit.length - 1];
        preSplit[preSplit.length - 1] = last.replace(/\bchapter\b/g, "").replace(/class="page\s+"/g, 'class="page "');
      }
    });
  }

  // 1) 인접 sparse 병합
  const merged = [];
  for (let i = 0; i < preSplit.length; i += 1) {
    let cur = preSplit[i];
    if (/cover-page/.test(cur)) {
      merged.push(cur);
      continue;
    }
    let body = extractDense(cur);
    if (body == null) {
      merged.push(cur);
      continue;
    }
    let weight = estimateBodyWeight(body);
    const curIsTocOrIntro = /目次|목차|리포트 시작/.test(body);
    const curKeepApart = /keep-apart/.test(cur);
    const curMonthRhythm = /월별 리듬|월별 생활 리듬/.test(body || "");
    // 일반 flow: 소제목 장을 앞 본문에 이어 붙여 하단 60~80% 공백을 줄임
    while (!curIsTocOrIntro && !curKeepApart && !curMonthRhythm && weight < SPARSE_SOFT && i + 1 < preSplit.length) {
      const next = preSplit[i + 1];
      if (/cover-page/.test(next)) break;
      // 다음이 새 장(부/세운/월운)이면 합치지 않음
      if (/\bchapter\b/.test(next) || /keep-apart/.test(next)) break;
      const nextBody = extractDense(next);
      if (/월별 리듬|월별 생활 리듬|개인 맞춤 심층|고객님이 가장 궁금해하신 질문|맞춤[123]/.test(nextBody || "")) break;
      if (nextBody == null) break;
      if (/目次|목차|리포트 시작/.test(nextBody)) break;
      const nextW = estimateBodyWeight(nextBody);
      const combined = weight + nextW;
      if (combined > PRINT_FIT) break;
      // 소제목(section-head)은 유지한 채 같은 페이지에 연결
      body = `${body}\n<hr class="rule" />\n${nextBody}`;
      weight = estimateBodyWeight(body);
      i += 1;
    }
    merged.push(rebuildPage(cur, body));
  }

  // 1b) 뒤에서 앞으로: 얇은 flow·무제목 말미 흡수 (chapter/keep-apart는 유지)
  for (let i = merged.length - 1; i >= 1; i -= 1) {
    const cur = merged[i];
    const prev = merged[i - 1];
    if (/cover-page/.test(cur) || /cover-page/.test(prev)) continue;
    if (/\bchapter\b/.test(cur) || /keep-apart/.test(cur) || /keep-apart/.test(prev)) continue;
    if (/toc-page|目次/.test(cur) || /toc-page|目次|리포트 시작/.test(prev)) continue;
    const body = extractDense(cur);
    const prevBody = extractDense(prev);
    if (body == null || prevBody == null) continue;
    if (/toc-page|目次/.test(body) || /toc-page|目次|리포트 시작/.test(prevBody)) continue;
    const w = estimateBodyWeight(body);
    const pw = estimateBodyWeight(prevBody);
    const subHeadFlow =
      /타고난 성향|개인별 해석|흐름·주의|생활 속 실천|실천·리듬|진로|전공|핵심 보완/.test(body) &&
      w < 720;
    const noHead = !/<div class="section-head">/.test(body);
    const onlyHead = w < 260 && /section-head/.test(body) && !/<div class="card[\s"]/.test(body);
    if (onlyHead) {
      if (i + 1 < merged.length) {
        const next = merged[i + 1];
        const nextBody = extractDense(next);
        if (nextBody != null && !/cover-page/.test(next) && !/\bchapter\b/.test(next) && !/keep-apart/.test(next)) {
          merged[i] = rebuildPage(cur, `${body}\n${nextBody}`);
          merged.splice(i + 1, 1);
          continue;
        }
      }
      if (pw + w <= PRINT_FIT) {
        merged[i - 1] = rebuildPage(prev, `${prevBody}\n${body}`);
        merged.splice(i, 1);
      }
      continue;
    }
    // 소제목·짧은 잔여는 제거하지 않고 이어 붙임 (아주 짧은 꼬리는 한도 소폭 초과 허용)
    const fit = w < 320 || noHead ? PRINT_FIT * 1.1 : PRINT_FIT;
    if ((w < 640 || subHeadFlow || noHead) && pw + w <= fit) {
      merged[i - 1] = rebuildPage(prev, `${prevBody}\n<hr class="rule" />\n${body}`);
      merged.splice(i, 1);
    }
  }

  // 2) 희소한 페이지부터 채움(앞장에 도표가 몰리지 않게)
  const indexed = merged.map((html, idx) => {
    const body = extractDense(html);
    return {
      idx,
      html,
      body,
      weight: body != null ? estimateBodyWeight(body) : 9999,
      cover: /cover-page/.test(html),
    };
  });
  const fillOrder = indexed
    .filter((row) => !row.cover && row.body != null)
    .sort((a, b) => a.weight - b.weight);

  for (const row of fillOrder) {
    if (row.weight >= SPARSE_SOFT) continue;
    const body = row.body || "";
    // 목차·월운 팩(본문 카드 자체)은 도표로 부풀리지 않음
    const isToc = /目次|toc-page/.test(body) || /toc-page/.test(row.html);
    const isNatal = /natal-board|사주명식표|四柱圖表|내 사주 한눈에/.test(`${body}\n${row.html}`);
    const isMonthPack = /month-pack/.test(body);
    if (isNatal) continue;
    if (isToc) continue;
    if (
      /intro-card|closing-card|리포트 시작|이 보고서를 읽는 방법|이 단품에서 다루는 것|명리학적 근거 요약|고객 질문/.test(
        `${body}\n${row.html}`,
      )
    ) {
      continue;
    }
    // 월운 팩: 월별 종합 지수만 — 대운 타임라인·십성 반복 삽입 금지
    if (isMonthPack) {
      let filled = body;
      const forYear = extractContextYear(filled);
      if (
        row.weight < 520 &&
        !/data-visual=/.test(filled) &&
        !bank.usedData.has("month-only") &&
        !bank.usedData.has(`month-only@${forYear || ""}`)
      ) {
        const chart = bank.takeData("month", { allowReuse: false, forYear });
        if (chart) {
          const trial = `${filled}\n${chart}`;
          if (estimateBodyWeight(trial) <= PRINT_FIT) filled = trial;
        }
      }
      // 장식으로 쪽수를 채우지 않음
      if (filled !== body) {
        indexed[row.idx].html = rebuildPage(row.html, filled);
        indexed[row.idx].body = filled;
        indexed[row.idx].weight = estimateBodyWeight(filled);
      }
      continue;
    }
    const filled = fillSparseBody(body, bank, { minWeight: SPARSE_SOFT, target: TARGET_FILL });
    indexed[row.idx].html = rebuildPage(row.html, filled);
    indexed[row.idx].body = filled;
    indexed[row.idx].weight = estimateBodyWeight(filled);
  }

  // 3) 채움 후 과밀 분할 (keep-apart 제외)
  const finalPages = [];
  for (const row of indexed) {
    if (row.cover || row.body == null || row.weight <= HEAVY_SOFT || /keep-apart/.test(row.html)) {
      finalPages.push(row.html);
      continue;
    }
    const parts = splitHeavyBodies([row.body], HEAVY_SOFT);
    parts.forEach((part) => finalPages.push(rebuildPage(row.html, part)));
  }

  // 4) 무제목·얇은 꼬리를 직전 장에 되돌림
  for (let i = finalPages.length - 1; i >= 1; i -= 1) {
    const cur = finalPages[i];
    const prev = finalPages[i - 1];
    if (/cover-page/.test(cur) || /cover-page/.test(prev)) continue;
    if (/\bchapter\b/.test(cur)) continue;
    const body = extractDense(cur);
    const prevBody = extractDense(prev);
    if (body == null || prevBody == null) continue;
    // 목차·안내·keep-apart는 절대 흡수하지 않음(단품 신년 목차가 안내장에 합쳐지던 버그)
    if (/toc-page|目次|리포트 시작|keep-apart/.test(cur) || /toc-page|目次|리포트 시작|keep-apart/.test(prev)) {
      continue;
    }
    if (/toc-page|目次/.test(body) || /toc-page|目次|리포트 시작/.test(prevBody)) continue;
    const w = estimateBodyWeight(body);
    const pw = estimateBodyWeight(prevBody);
    const textLen = String(body)
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, "").length;
    const noHead = !/<div class="section-head">/.test(body);
    const keepFrozen = false;
    if (keepFrozen) continue;
    const micro = textLen < 260 || w < 420;
    const tooThin = noHead || w < 720 || textLen < 300 || micro;
    const fit = micro ? PRINT_FIT * 1.18 : PRINT_FIT;
    if (tooThin && pw + w <= fit) {
      finalPages[i - 1] = rebuildPage(prev, `${prevBody}\n<hr class="rule" />\n${body}`);
      finalPages.splice(i, 1);
    }
  }

  // 5a) 장 말미에 keep-block/제목만 남은 경우 → 다음 장 앞으로 이동
  for (let i = 0; i < finalPages.length - 1; i += 1) {
    const cur = finalPages[i];
    const next = finalPages[i + 1];
    if (/cover-page|toc-page|目次/.test(cur) || /cover-page/.test(next)) continue;
    const body = extractDense(cur);
    const nextBody = extractDense(next);
    if (body == null || nextBody == null) continue;
    const lastKeepAt = body.lastIndexOf('<div class="keep-block">');
    if (lastKeepAt < 0) continue;
    const moved = extractKeepBlockAt(body, lastKeepAt);
    if (!moved || moved.end < body.length - 8) continue; // 말미가 아니면 패스
    const trail = moved.html;
    const trailText = trail.replace(/<[^>]+>/g, "").replace(/\s+/g, "");
    const trailHasCard =
      /<div class="card[\s"]/.test(trail) ||
      /class="evidence"/.test(trail) ||
      /class="table-block"/.test(trail) ||
      /class="table-wrap"/.test(trail) ||
      /<table/i.test(trail);
    if (trailHasCard && trailText.length >= 60) continue;
    if (!/section-head|<h3/.test(trail)) continue;
    const before = body.slice(0, lastKeepAt).trim();
    if (!before || estimateBodyWeight(before) < 200) continue;
    finalPages[i] = rebuildPage(cur, before);
    finalPages[i + 1] = rebuildPage(next, `${trail}\n${nextBody}`);
  }

  // 5) 제목만 남은 장 + 다음 본문 → 고립 제목 제거
  for (let i = 0; i < finalPages.length - 1; ) {
    const cur = finalPages[i];
    const next = finalPages[i + 1];
    if (/cover-page|toc-page|目次|keep-apart|리포트 시작/.test(cur) || /cover-page|toc-page|目次|keep-apart/.test(next)) {
      i += 1;
      continue;
    }
    if (/\bchapter\b/.test(next)) {
      i += 1;
      continue;
    }
    const body = extractDense(cur);
    const nextBody = extractDense(next);
    if (body == null || nextBody == null) {
      i += 1;
      continue;
    }
    if (/toc-page|目次|class="toc"/.test(body)) {
      i += 1;
      continue;
    }
    const w = estimateBodyWeight(body);
    const textLen = String(body)
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, "").length;
    const hasBodyCard =
      /<div class="card[\s"]/.test(body) ||
      /class="evidence"/.test(body) ||
      /class="table-block"/.test(body) ||
      /class="visual-slot"/.test(body);
    const onlyHead =
      /section-head/.test(body) &&
      (w < 380 || textLen < 100) &&
      !hasBodyCard;
    // 제목+아주 짧은 도입만 있고 본문 카드는 다음 장인 경우도 합침
    const headAlmostAlone =
      /section-head/.test(body) &&
      !onlyHead &&
      w < 480 &&
      textLen < 160 &&
      nextBody &&
      !/section-head/.test(nextBody) &&
      (/<div class="card[\s"]/.test(nextBody) || /class="evidence"/.test(nextBody));
    if (!onlyHead && !headAlmostAlone) {
      i += 1;
      continue;
    }
    const combined = `${body}\n${stripLeadingSectionHead(nextBody)}`;
    if (estimateBodyWeight(combined) <= PRINT_FIT * 1.08) {
      finalPages[i] = rebuildPage(cur, combined);
      finalPages.splice(i + 1, 1);
      continue;
    }
    // 합치면 넘칠 때: 제목을 다음 장 앞으로 이동(고립 제목 방지)
    finalPages[i + 1] = rebuildPage(next, `${extractSectionHead(body) || ""}${nextBody}`);
    const stripped = body.replace(/<div class="section-head"[^>]*>[\s\S]*?<\/div>/, "").trim();
    if (stripped && estimateBodyWeight(stripped) >= 200) {
      finalPages[i] = rebuildPage(cur, stripped);
      i += 1;
    } else {
      finalPages.splice(i, 1);
    }
  }

  // 6b) 모든 장 div 균형 재확인 — 깨진 마크업이 다음 장을 삼켜 크롬 인쇄 쪽수가 불어나는 것 방지
  for (let i = 0; i < finalPages.length; i += 1) {
    const cur = finalPages[i];
    if (/cover-page/.test(cur)) continue;
    const body = extractDense(cur);
    if (body == null) continue;
    const fixed = ensureBalancedDivs(body);
    if (fixed !== body) finalPages[i] = rebuildPage(cur, fixed);
  }

  // 6) 남은 희소 장(부 시작·월운 표·짧은 잔여): 실데이터 도표 우선 → 오행 산수 삽화 → 소형 장식
  for (let i = 0; i < finalPages.length; i += 1) {
    const cur = finalPages[i];
    if (/cover-page|toc-page|目次/.test(cur)) continue;
    const body = extractDense(cur);
    if (body == null) continue;
    if (/natal-board|사주명식표|四柱圖表|내 사주 한눈에/.test(`${cur}\n${body}`)) continue;
    const isConcernDeep =
      /맞춤[1-4]|개인 맞춤 심층|고객님이 가장 궁금해하신 질문|고객 질문|궁금한 질문에 대한 맞춤|연화선생의 따뜻한|리포트 시작 안내|읽기 순서 안내|이 보고서를 읽는 방법|이 단품에서 다루는 것|명리학적 근거 요약/.test(
        `${cur}\n${body}`,
      );
    if (/action-guide-card/.test(body)) continue;
    const w = estimateBodyWeight(body);
    const chapterish = /\bchapter\b|keep-apart|month-flow|用語/.test(cur) || /month-flow|제\d+부/.test(body);
    // 이미 오행 삽화가 있으면 추가 장식 금지
    if (/data-art=/.test(body)) continue;
    const textLenForArt = String(body).replace(/<[^>]+>/g, "").replace(/\s+/g, "").length;
    if (textLenForArt < 220 && !/data-visual=/.test(body)) continue;
    if (/data-visual=/.test(body) && /data-ornament=/.test(body) && w >= SPARSE_SOFT) continue;
    if (!chapterish && w >= SPARSE_SOFT) continue;
    if (chapterish && w >= TARGET_FILL) continue;
    let next = body;
    const hint = topicHint(next, bank.productTopic);
    // 월운·짧은 잔여: 주제 맞는 도표 1회만 (맞춤 심층은 도표 생략)
    const isMonthish = /월운|month-pack|month-flow|\d+\s*~\s*\d+\s*월/.test(next);
    const isDayunish = /대운|生涯|大運/.test(next) && !/월운/.test(next);
    if (
      !isConcernDeep &&
      !/data-visual=/.test(next) &&
      !isMonthish &&
      !isDayunish &&
      hint !== "dayun-only" &&
      hint !== "tenyear-only" &&
      (w < SPARSE_SOFT || (chapterish && w < TARGET_FILL * 0.85))
    ) {
      const forYear = extractContextYear(next);
      const fillHint = hint === "flow" ? "month" : hint;
      const chart = bank.takeData(fillHint, { allowReuse: false, forYear });
      if (chart) {
        const trial = `${next}\n${chart}`;
        if (estimateBodyWeight(trial) <= PRINT_FIT) next = trial;
      }
    }
    // 희소·도표 여백 장: 오행 산수 삽화로 하단 여백 균형 (본문 삭제·축소 없음)
    const chartish =
      /data-visual="(wuxing|shishen|dayun|tenyear)"/.test(next) ||
      /오행 분포|오행 균형|십성 분포|십신 분포|대운 타임|평생 대운/.test(next);
    const artBudget = chartish ? PRINT_FIT + 20 : SPARSE_SOFT;
    if (!isConcernDeep && !/data-art=/.test(next) && estimateBodyWeight(next) < artBudget) {
      const artHint =
        /오행|wuxing/.test(next)
          ? "origin"
          : /십성|십신|shishen/.test(next)
            ? "origin"
            : /대운|dayun/.test(next)
              ? "dayun-only"
              : hint;
      const weightForSize = chartish
        ? Math.max(80, estimateBodyWeight(next) - 120)
        : estimateBodyWeight(next);
      const art = bank.takeArt?.(artHint, weightForSize);
      if (art) {
        const trial = `${next}\n${art}`;
        if (estimateBodyWeight(trial) <= PRINT_FIT + 100) next = trial;
      }
    }
    // 극희소만 소형 SVG 장식 1회(삽화 미삽입 시)
    if (
      !isConcernDeep &&
      !/data-art=/.test(next) &&
      !/data-ornament=/.test(next) &&
      !/data-visual=/.test(next) &&
      estimateBodyWeight(next) < 360
    ) {
      const orn = bank.takeOrnament({ allowReuse: false });
      if (orn) {
        const trial = `${next}\n${orn}`;
        if (estimateBodyWeight(trial) <= PRINT_FIT) next = trial;
      }
    }
    if (next !== body) finalPages[i] = rebuildPage(cur, next);
  }

  // 7) 도표·장식만 남거나 극희소인 장을 직전 장에 흡수(단독 그래프 페이지 제거)
  for (let i = finalPages.length - 1; i >= 1; i -= 1) {
    const cur = finalPages[i];
    const prev = finalPages[i - 1];
    if (/cover-page|toc-page|目次|book-cover|리포트 시작|keep-apart/.test(cur) || /cover-page|toc-page|目次|리포트 시작|keep-apart/.test(prev)) {
      continue;
    }
    if (/\bchapter\b/.test(cur) && !/keep-apart/.test(cur)) continue;
    const body = extractDense(cur);
    const prevBody = extractDense(prev);
    if (body == null || prevBody == null) continue;
    const textLen = String(body)
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, "").length;
    const w = estimateBodyWeight(body);
    const visualHeavy =
      (/data-visual=/.test(body) || /data-ornament=/.test(body) || /data-art=/.test(body)) &&
      textLen < 120;
    const artOnly =
      /data-art=|class="report-art/.test(body) &&
      !/<div class="card|<table|data-visual=|section-head|month-pack/.test(body) &&
      textLen < 90;
    const guideOnly = /action-guide-card/.test(body) && textLen < 560 && !/<table/.test(body);
    const micro = textLen < 80 || w < 280;
    if (!(visualHeavy || micro || artOnly || guideOnly)) continue;
    const pw = estimateBodyWeight(prevBody);
    let mergeBody = body;
    if (pw + w > PRINT_FIT * 1.15) {
      const stripped = String(body).replace(/<div class="report-art[\s\S]*?<\/div>/g, "").trim();
      if (stripped && stripped !== body && pw + estimateBodyWeight(stripped) <= PRINT_FIT * 1.15) {
        mergeBody = stripped;
      } else {
        if (artOnly) finalPages.splice(i, 1);
        continue;
      }
    }
    finalPages[i - 1] = rebuildPage(prev, `${prevBody}\n${mergeBody}`);
    finalPages.splice(i, 1);
  }

  // 8) 빈 month-pack·장식만 있는 유령 장 제거 (월 카드 분할 잔여)
  for (let i = finalPages.length - 1; i >= 0; i -= 1) {
    const cur = finalPages[i];
    if (/cover-page|toc-page|目次|book-cover/.test(cur)) continue;
    const body = extractDense(cur);
    if (body == null) continue;
    const textLen = String(body)
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, "").length;
    const hasCard =
      /<div class="card[\s"]/.test(body) ||
      /class="evidence"/.test(body) ||
      /class="table-block"/.test(body) ||
      /class="visual-slot"/.test(body) ||
      /data-visual=/.test(body);
    const emptyPack = /<div class="month-pack">\s*<\/div>/.test(body) || /class="month-pack"><\/div>/.test(body);
    const ornamentOnly =
      (/data-ornament=/.test(body) || /class="ornament/.test(body)) && textLen < 40 && !hasCard;
    if (!(emptyPack || (ornamentOnly && textLen < 80) || (textLen < 40 && !hasCard))) continue;
    if (i > 0) {
      const prev = finalPages[i - 1];
      const prevBody = extractDense(prev);
      // 내용 없는 잔여는 흡수하지 않고 삭제(빈 장·장식만 붙는 쪽 방지)
      if (prevBody != null && emptyPack && !hasCard) {
        finalPages.splice(i, 1);
        continue;
      }
    }
    if (!hasCard && (emptyPack || textLen < 40)) finalPages.splice(i, 1);
  }

  // 같은 질문 답변 장의 짧은 이어짐은 앞 장에 붙임
  for (let i = finalPages.length - 1; i >= 1; i -= 1) {
    const cur = finalPages[i];
    const prev = finalPages[i - 1];
    if (!/keep-apart/.test(cur) || !/keep-apart/.test(prev)) continue;
    const body = extractDense(cur);
    const prevBody = extractDense(prev);
    if (body == null || prevBody == null) continue;
    if (/data-year-outlook/.test(body) || /data-year-outlook/.test(prevBody)) continue;
    const concernish = /고객님이 가장 궁금해하신 질문|질문의 핵심 답변|역학적 해석 근거|주의할 시기|현실적인 준비 방법|질문과 맞닿은 현재 흐름|맞춤[123]/;
    if (!concernish.test(body) || !concernish.test(prevBody)) continue;
    if (estimateBodyWeight(prevBody) + estimateBodyWeight(body) > PRINT_FIT) continue;
    finalPages[i - 1] = rebuildPage(prev, `${prevBody}\n${body}`);
    finalPages.splice(i, 1);
  }

  // 실생활 행동 지침 제목이 앞 장 끝에 남으면 다음 카드 장 앞으로 옮김
  for (let i = 0; i < finalPages.length - 1; i += 1) {
    const cur = finalPages[i];
    const next = finalPages[i + 1];
    if (/cover-page|toc-page|目次/.test(cur) || /cover-page|toc-page|目次/.test(next)) continue;
    const body = extractDense(cur);
    const nextBody = extractDense(next);
    if (body == null || nextBody == null) continue;
    if (/action-guide-card/.test(body) || !/action-guide-card/.test(nextBody)) continue;
    const headAt = body.lastIndexOf('<div class="section-head">');
    if (headAt < 0) continue;
    const tail = body.slice(headAt);
    if (!/실생활 행동 지침/.test(tail) || /action-guide-card/.test(tail)) continue;
    const headMatch = tail.match(/^<div class="section-head">[\s\S]*?<\/div>/);
    if (!headMatch) continue;
    const before = body
      .slice(0, headAt)
      .replace(/<hr class="rule"\s*\/>\s*$/i, "")
      .replace(/<div class="keep-block">\s*$/i, "")
      .trim();
    let nextClean = nextBody;
    if (estimateBodyWeight(`${headMatch[0]}\n${nextBody}`) > PRINT_FIT) {
      nextClean = nextBody.replace(/<div class="report-art[\s\S]*?<\/div>/g, "").trim();
    }
    finalPages[i + 1] = rebuildPage(next, `${headMatch[0]}\n${nextClean}`);
    if (before && estimateBodyWeight(before) >= 80) {
      finalPages[i] = rebuildPage(cur, before);
    } else {
      finalPages.splice(i, 1);
      i -= 1;
    }
  }

  // 본문 없는 제목이 앞 장 끝에 남으면 다음 장 앞으로 옮김
  for (let i = 0; i < finalPages.length - 1; i += 1) {
    const cur = finalPages[i];
    const next = finalPages[i + 1];
    if (/cover-page|toc-page|目次/.test(cur) || /cover-page|toc-page|目次/.test(next)) continue;
    const body = extractDense(cur);
    const nextBody = extractDense(next);
    if (body == null || nextBody == null) continue;
    const moved = takeTrailingEmptyHeading(body);
    if (!moved) continue;
    let nextClean = nextBody;
    if (estimateBodyWeight(`${moved.tail}\n${nextBody}`) > PRINT_FIT) {
      nextClean = nextBody.replace(/<div class="report-art[\s\S]*?<\/div>/g, "").trim();
    }
    finalPages[i + 1] = rebuildPage(next, `${moved.tail}\n${nextClean}`);
    if (moved.before && estimateBodyWeight(moved.before) >= 80) {
      finalPages[i] = rebuildPage(cur, moved.before);
    } else {
      finalPages.splice(i, 1);
      i -= 1;
    }
  }

  return finalPages;
}

function takeTrailingEmptyHeading(body) {
  const text = String(body || "").trim();
  const wrappedHead = text.match(
    /<div class="keep-block">\s*<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*$/i,
  );
  if (wrappedHead && /맺음말|생활 조언|맞춤/.test(wrappedHead[0])) {
    const before = text
      .slice(0, text.length - wrappedHead[0].length)
      .replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "")
      .trim();
    if (before) return { tail: wrappedHead[0].trim(), before };
  }
  const keep = text.match(/<div class="card-keep"><h3>[^<]*<\/h3><\/div>\s*$/i);
  if (keep) {
    let start = text.length - keep[0].length;
    let before = text.slice(0, start).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
    const head = before.match(/<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*$/i);
    if (head && !/<div class="(?:card|evidence|table-block)|<p[\s>]|<table/i.test(head[0])) {
      start = before.length - head[0].length;
      before = before.slice(0, start).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
    } else {
      start = text.length - keep[0].length;
      before = text.slice(0, start).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
    }
    if (!before) return null;
    return { tail: text.slice(start).trim(), before };
  }
  const headOnly = text.match(/<div class="section-head"[^>]*>[\s\S]*?<\/div>\s*$/i);
  if (!headOnly || /<div class="(?:card|evidence|table-block)|<p[\s>]|<table/i.test(headOnly[0])) {
    const subOnly = text.match(/(?:<div class="keep-block">\s*)?<h3[^>]*>[\s\S]*?<\/h3>\s*(?:<\/div>\s*)*$/i);
    if (subOnly && !/<table|<p[\s>]/i.test(subOnly[0])) {
      const beforeSub = text
        .slice(0, text.length - subOnly[0].length)
        .replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "")
        .replace(/<div class="keep-block">\s*$/i, "")
        .trim();
      if (beforeSub) return { tail: subOnly[0].replace(/<\/div>\s*$/i, "").trim(), before: beforeSub };
    }
    return null;
  }
  const before = text.slice(0, text.length - headOnly[0].length).replace(/(?:<hr class="rule"\s*\/?>\s*)+$/i, "").trim();
  if (!before) return null;
  return { tail: headOnly[0].trim(), before };
}
