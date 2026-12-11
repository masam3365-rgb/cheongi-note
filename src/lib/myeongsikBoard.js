/**
 * 사주팔자 원국 대형 명식표 · 기둥 상세 · 한자별 풀이
 * 계산 엔진(chart.pillars 등) 결과만 사용. 임의 명식·십성 생성 금지.
 */
import { BRANCH_ELEMENT, STEM_ELEMENT, STEMS, BRANCHES, mainStem, tenGod } from "./ganzhi.js";
import {
  DAY_MASTER_NATURE,
  DISHI_GLOSS,
  TEN_GOD_GLOSS,
  dayMasterPhrase,
  elementPhrase,
  favorBundlePhrase,
  strengthPhrase,
  termChip,
} from "./plainTerms.js";

const WX_COLOR = {
  목: { bg: "#e8f5e9", fg: "#1b5e20", border: "#2e7d32", chip: "#66bb6a" },
  화: { bg: "#ffebee", fg: "#b71c1c", border: "#c62828", chip: "#e57373" },
  토: { bg: "#fff8e1", fg: "#7a4f01", border: "#f9a825", chip: "#ffb74d" },
  금: { bg: "#f7f7f7", fg: "#455a64", border: "#90a4ae", chip: "#cfd8dc" },
  수: { bg: "#e3f2fd", fg: "#0d47a1", border: "#1565c0", chip: "#64b5f6" },
};

const PILLAR_MEANING = {
  년주: {
    title: "조상·초년의 자리",
    body: "가문·초년 환경과 바깥에서 물려받은 기질의 출발점입니다. 사회에 처음 설 때의 배경색으로 읽습니다.",
  },
  월주: {
    title: "부모·청년·사회 역할의 자리",
    body: "청년기·직장·바깥에서의 첫인상과 일 처리 방식을 보여 줍니다. 집 안(년주)과 내 중심(일주) 사이의 번역기입니다.",
  },
  일주: {
    title: "나 자신·중년·배우자 생활의 자리",
    body: "천간은 ‘나’, 지지는 생활 리듬·배우자궁으로 읽습니다. 보고서 전체의 기준점이 됩니다.",
  },
  시주: {
    title: "자녀·말년·결과의 자리",
    body: "말년의 결실·자녀·결과물이 모이는 기둥입니다. 하루의 끝이자 한 생애의 마무리를 상징합니다.",
  },
};

const STEM_SYMBOL = {
  甲: { ko: "갑", nature: "큰 나무·기둥", symbol: "하늘을 향해 곧게 뻗는 나무. 시작·리더십·곧은 기준." },
  乙: { ko: "을", nature: "덩굴·풀", symbol: "유연한 풀·덩굴. 적응·조율·섬세한 성장." },
  丙: { ko: "병", nature: "태양·큰 불", symbol: "한낮의 태양. 밝힘·표현·이끄는 열기." },
  丁: { ko: "정", nature: "촛불·횃불", symbol: "촛불처럼 따뜻하게 밝히는 불. 섬세한 표현·집중." },
  戊: { ko: "무", nature: "큰 산·대지", symbol: "산과 대지. 믿음·보관·묵직한 중심." },
  己: { ko: "기", nature: "밭·정원", symbol: "가꾸는 밭. 돌봄·실무·품어 키우는 힘." },
  庚: { ko: "경", nature: "원석·칼", symbol: "다듬는 쇠·칼. 결단·정리·가르는 힘." },
  辛: { ko: "신", nature: "보석·세공", symbol: "세공된 보석. 섬세한 기준·완성도." },
  壬: { ko: "임", nature: "큰 강·바다", symbol: "큰 강·바다. 흐름·포용·넓은 시야." },
  癸: { ko: "계", nature: "이슬·빗물", symbol: "이슬·빗물. 스며듦·직관·섬세한 지혜." },
};

const BRANCH_SYMBOL = {
  子: { ko: "자", symbol: "한밤의 물·씨앗. 저장·시작 직전의 잠재." },
  丑: { ko: "축", symbol: "겨울 땅·창고. 묵힘·실무·기다리며 쌓음." },
  寅: { ko: "인", symbol: "호랑이·새싹. 출발·추진·바깥으로 열림." },
  卯: { ko: "묘", symbol: "토끼·꽃나무. 성장·교류·부드러운 확장." },
  辰: { ko: "진", symbol: "용·습한 흙. 저장·전환·여러 기운의 창고." },
  巳: { ko: "사", symbol: "뱀·불씨. 기획·집중·안으로 익히는 열." },
  午: { ko: "오", symbol: "말·한낮. 드러냄·활동·정점의 표현." },
  未: { ko: "미", symbol: "양·따뜻한 흙. 수확·정리·관계의 온기." },
  申: { ko: "신", symbol: "원숭이·금속. 이동·기술·빠른 손놀림." },
  酉: { ko: "유", symbol: "닭·정제된 금. 완성·평가·세밀한 마감." },
  戌: { ko: "술", symbol: "개·건조한 흙. 수호·경계·마무리 창고." },
  亥: { ko: "해", symbol: "돼지·깊은 물. 휴식·직관·다음을 품는 흐름." },
};

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wxStyle(el) {
  const c = WX_COLOR[el] || WX_COLOR.토;
  return `background:${c.bg};color:${c.fg};border-color:${c.border}`;
}

function yinYangOfStem(gan) {
  const i = STEMS.indexOf(gan);
  if (i < 0) return "—";
  return i % 2 === 0 ? "양" : "음";
}

function yinYangOfBranch(zhi) {
  const i = BRANCHES.indexOf(zhi);
  if (i < 0) return "—";
  return i % 2 === 0 ? "양" : "음";
}

function isHourUnknown(chart) {
  return Boolean(chart?.hourUnknown);
}

/** 시·일·월·년 좌→우. 시주 미상 시 placeholder 유지 */
export function orderedPillarsForBoard(chart) {
  const map = Object.fromEntries((chart.pillars || []).map((p) => [p.label, p]));
  const hourUnknown = isHourUnknown(chart);
  return ["시주", "일주", "월주", "년주"].map((label) => {
    const p = map[label];
    if (label === "시주" && hourUnknown) {
      return {
        label: "시주",
        unknown: true,
        gan: "",
        zhi: "",
        ganKo: "미상",
        zhiKo: "미상",
        gz: "미상",
        gzKo: "미상",
        shiShen: "—",
        hide: [],
        diShi: "—",
        nayin: "—",
        element: "",
      };
    }
    return p || null;
  }).filter(Boolean);
}

function stemGodLabel(chart, stem, pillarLabel = "") {
  if (!stem) return "—";
  // 일원은 일주 천간(일간)에만 붙인다. 같은 글자가 년·월·시에 있으면 십성(비견·겁재 등)으로 읽는다.
  if (pillarLabel === "일주" && stem === chart.dayStem) return "일원";
  if (!pillarLabel && stem === chart.dayStem) return "일원";
  return tenGod(chart.dayStem, stem) || "—";
}

function branchMainGod(chart, pillar) {
  if (pillar.unknown || !pillar.zhi) return "—";
  return stemGodLabel(chart, mainStem(pillar.zhi));
}

function relationToDay(chart, element) {
  if (!element || element === "—") return "";
  const dayEl = chart.dayElement;
  const fav = chart.strength?.favorable || [];
  const unfav = chart.strength?.unfavorable || [];
  if (element === dayEl) return "일간과 같은 오행으로, 주체·동료 기운에 가깝습니다.";
  if (fav.includes(element)) return `도움이 되는 기운(${favorBundlePhrase(element, "origin")}) 쪽에 속합니다.`;
  if (unfav.includes(element)) return `과하면 부담이 되기 쉬운 기운(${favorBundlePhrase(element, "origin")}) 쪽에 가깝습니다.`;
  return `일간 ${dayMasterPhrase(chart.dayMasterKo, chart.dayElement)}와의 관계에서 조율 포인트가 됩니다.`;
}

function godGloss(name) {
  if (!name || name === "—" || name === "일원") {
    return name === "일원"
      ? { short: "나의 중심", detail: "나 자신을 나타내는 일간입니다.", strength: "기준점", caution: "기준을 잃지 않기" }
      : null;
  }
  return TEN_GOD_GLOSS[name] || null;
}

function diShiGloss(name) {
  if (!name || name === "—") return null;
  return DISHI_GLOSS[name] || null;
}

/** 대형 원국 명식표 — 페이지 주역 */
export function renderGrandMyeongsikBoard(chart, { guestName = "" } = {}) {
  const cols = orderedPillarsForBoard(chart);
  const hourNote = isHourUnknown(chart)
    ? `<p class="myeong-note">출생 시각이 없어 <strong>시주는 미상</strong>으로 표시합니다. 임의의 시주를 만들지 않았습니다.</p>`
    : "";

  const headRow = cols
    .map((p) => {
      const dayMark = p.label === "일주" ? " is-day" : "";
      return `<div class="myeong-col-head${dayMark}"><span class="myeong-ptime">${esc(p.label)}</span>${
        p.label === "일주" ? `<span class="myeong-day-tag">나</span>` : ""
      }</div>`;
    })
    .join("");

  const stemRow = cols
    .map((p) => {
      if (p.unknown) {
        return `<div class="myeong-cell myeong-unknown"><span class="myeong-han">—</span><span class="myeong-sub">시주 미상</span></div>`;
      }
      const el = STEM_ELEMENT[p.gan];
      const yy = yinYangOfStem(p.gan);
      const dayCls = p.label === "일주" ? " is-day-master" : "";
      return `<div class="myeong-cell myeong-han-cell${dayCls}" style="${wxStyle(el)}">
        <span class="myeong-han" lang="zh">${esc(p.gan)}</span>
        <span class="myeong-sub">${esc(p.ganKo)} · ${esc(yy)}${esc(el)}</span>
        <span class="myeong-wx-chip" style="background:${WX_COLOR[el]?.chip || "#ddd"}">${esc(el)}</span>
      </div>`;
    })
    .join("");

  const branchRow = cols
    .map((p) => {
      if (p.unknown) {
        return `<div class="myeong-cell myeong-unknown"><span class="myeong-han">—</span><span class="myeong-sub">시주 미상</span></div>`;
      }
      const el = BRANCH_ELEMENT[p.zhi];
      const yy = yinYangOfBranch(p.zhi);
      const dayCls = p.label === "일주" ? " is-day-branch" : "";
      return `<div class="myeong-cell myeong-han-cell${dayCls}" style="${wxStyle(el)}">
        <span class="myeong-han" lang="zh">${esc(p.zhi)}</span>
        <span class="myeong-sub">${esc(p.zhiKo)} · ${esc(yy)}${esc(el)}</span>
        <span class="myeong-wx-chip" style="background:${WX_COLOR[el]?.chip || "#ddd"}">${esc(el)}</span>
      </div>`;
    })
    .join("");

  return `<div class="myeong-board" data-visual="myeongsik-grand">
    <div class="myeong-board-title">
      <h2>나의 타고난 사주팔자<span class="myeong-hanja">(四柱八字)</span></h2>
      ${guestName ? `<p class="myeong-guest">${esc(guestName)}</p>` : ""}
      <p class="myeong-caption">왼쪽부터 시주 · 일주 · 월주 · 년주 · 상단 천간 · 하단 지지</p>
    </div>
    ${hourNote}
    <div class="myeong-grid">
      <div class="myeong-lab">구분</div>${headRow}
      <div class="myeong-lab">천간</div>${stemRow}
      <div class="myeong-lab">지지</div>${branchRow}
    </div>
    <p class="myeong-day-explain"><strong>일주 천간(일간)</strong>은 별도 테두리로 강조한 ‘나 자신’을 나타내는 글자입니다. · ${esc(
      dayMasterPhrase(chart.dayMasterKo, chart.dayElement),
    )} · ${esc(strengthPhrase(chart.strength?.label))}</p>
  </div>`;
}

/** 기둥별 상세 정보 표 */
export function renderPillarDetailTable(chart) {
  const cols = orderedPillarsForBoard(chart);
  const rows = cols
    .map((p) => {
      if (p.unknown) {
        return `<tr>
          <td>${esc(p.label)}</td>
          <td colspan="6">출생 시각 미입력 · 시주 미상 (임의 생성하지 않음)</td>
        </tr>`;
      }
      const stemEl = STEM_ELEMENT[p.gan];
      const branchEl = BRANCH_ELEMENT[p.zhi];
      const mean = PILLAR_MEANING[p.label] || { title: p.label, body: "" };
      return `<tr>
        <td><strong>${esc(p.label)}</strong><br/><span class="quiet">${esc(mean.title)}</span></td>
        <td style="${wxStyle(stemEl)}"><strong lang="zh">${esc(p.gan)}</strong> ${esc(p.ganKo)}<br/>${esc(yinYangOfStem(p.gan))}${esc(stemEl)}</td>
        <td style="${wxStyle(branchEl)}"><strong lang="zh">${esc(p.zhi)}</strong> ${esc(p.zhiKo)}<br/>${esc(yinYangOfBranch(p.zhi))}${esc(branchEl)}</td>
        <td>${esc(termChip(p.shiShen || stemGodLabel(chart, p.gan, p.label)))}</td>
        <td>${esc((p.hide || []).join(" · ") || "—")}</td>
        <td>${esc(termChip(p.diShi || "—"))}</td>
        <td class="quiet">${esc(mean.body)}</td>
      </tr>`;
    })
    .join("");

  return `<div class="myeong-detail" data-visual="pillar-detail">
    <h3>명식표 상세 정보</h3>
    <table class="data-table myeong-detail-table">
      <thead>
        <tr>
          <th>기둥</th><th>천간</th><th>지지</th><th>십성</th><th>지장간</th><th>십이운성</th><th>전통적 의미</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

function interpretStemChar(chart, gan, pillarLabel) {
  const meta = STEM_SYMBOL[gan];
  if (!meta) return "";
  const el = STEM_ELEMENT[gan];
  const yy = yinYangOfStem(gan);
  const god = stemGodLabel(chart, gan, pillarLabel);
  const gloss = godGloss(god);
  const natureKey = `${meta.ko}${el}`;
  const nature = DAY_MASTER_NATURE[natureKey] || meta.nature;
  const pillarRole = PILLAR_MEANING[pillarLabel]?.title || pillarLabel;
  const isDay = gan === chart.dayStem && pillarLabel === "일주";
  const roleLine = isDay
    ? `이 글자는 <strong>일간</strong>으로, 보고서 전체에서 ‘나’의 기준이 됩니다.`
    : `${esc(pillarLabel)}(${esc(pillarRole)})의 천간으로서, 그 시기·영역의 겉으로 드러나는 태도입니다. 일간과의 역할은 <strong>${esc(god)}</strong>${
        gloss ? `(${esc(gloss.short)})` : ""
      }입니다.`;

  const lifeLine = gloss
    ? `생활 참고: 강점은 ${esc(gloss.strength)}, 주의할 점은 ${esc(gloss.caution)}.`
    : `생활 참고: ${esc(meta.symbol)}`;

  return `<article class="glyph-card" style="border-color:${WX_COLOR[el]?.border || "#c4a574"}">
    <header class="glyph-head" style="${wxStyle(el)}">
      <span class="glyph-han" lang="zh">${esc(gan)}</span>
      <div>
        <strong>${esc(meta.ko)} · ${esc(yy)}${esc(el)}</strong>
        <span class="quiet">${esc(pillarLabel)} 천간${isDay ? " · 일간" : ""}</span>
      </div>
    </header>
    <p>${esc(meta.symbol)} 전통적으로는 ${esc(nature)}으로 읽습니다.</p>
    <p>${roleLine}</p>
    <p>${esc(relationToDay(chart, el))}</p>
    <p>${lifeLine}</p>
  </article>`;
}

function interpretBranchChar(chart, zhi, pillarLabel, pillar) {
  const meta = BRANCH_SYMBOL[zhi];
  if (!meta) return "";
  const el = BRANCH_ELEMENT[zhi];
  const yy = yinYangOfBranch(zhi);
  const main = mainStem(zhi);
  const god = stemGodLabel(chart, main, pillarLabel);
  const gloss = godGloss(god);
  const di = pillar?.diShi || "—";
  const diG = diShiGloss(di);
  const pillarRole = PILLAR_MEANING[pillarLabel]?.title || pillarLabel;
  const hide = (pillar?.hide || []).join("·") || "—";

  return `<article class="glyph-card" style="border-color:${WX_COLOR[el]?.border || "#c4a574"}">
    <header class="glyph-head" style="${wxStyle(el)}">
      <span class="glyph-han" lang="zh">${esc(zhi)}</span>
      <div>
        <strong>${esc(meta.ko)} · ${esc(yy)}${esc(el)}</strong>
        <span class="quiet">${esc(pillarLabel)} 지지</span>
      </div>
    </header>
    <p>${esc(meta.symbol)}</p>
    <p>${esc(pillarLabel)}(${esc(pillarRole)})의 지지로, 그 영역의 생활 리듬·기반을 담습니다. 본기 천간 ${esc(STEM_SYMBOL[main]?.ko || "")}(${esc(main)})의 역할은 <strong>${esc(god)}</strong>${
      gloss ? `(${esc(gloss.short)})` : ""
    }입니다.</p>
    <p>지장간 ${esc(hide)}. 기운의 호흡(십이운성)은 <strong>${esc(di)}</strong>${diG ? ` — ${esc(diG.short)}` : ""}.</p>
    <p>${esc(relationToDay(chart, el))}</p>
    <p>생활 참고: ${
      gloss ? `강점 ${esc(gloss.strength)} · 주의 ${esc(gloss.caution)}.` : esc(meta.symbol)
    }${diG ? ` 호흡이 ${esc(di)}일 때는 ${esc(diG.caution || diG.detail || "")}` : ""}</p>
  </article>`;
}

/** 천간 4 + 지지 4 한자별 상세 풀이 HTML 조각들 */
export function buildGlyphInterpretationBlocks(chart) {
  const cols = orderedPillarsForBoard(chart);
  const stems = [];
  const branches = [];
  for (const p of cols) {
    if (p.unknown) {
      stems.push(`<article class="glyph-card glyph-unknown"><header class="glyph-head"><strong>시주 천간</strong></header><p>출생 시각이 없어 시주 천간을 표시하지 않습니다.</p></article>`);
      branches.push(`<article class="glyph-card glyph-unknown"><header class="glyph-head"><strong>시주 지지</strong></header><p>출생 시각이 없어 시주 지지를 표시하지 않습니다.</p></article>`);
      continue;
    }
    stems.push(interpretStemChar(chart, p.gan, p.label));
    branches.push(interpretBranchChar(chart, p.zhi, p.label, p));
  }
  return { stems, branches };
}

/** 지장간 구조 표 (엔진 hide 배열) */
export function renderHiddenStemsTable(chart) {
  const cols = orderedPillarsForBoard(chart);
  const head = cols.map((p) => `<th>${esc(p.label)}<br/><span class="quiet">${esc(p.unknown ? "미상" : p.gzKo)}</span></th>`).join("");
  const cells = cols
    .map((p) => {
      if (p.unknown) return `<td>미상</td>`;
      const hides = p.hide || [];
      if (!hides.length) return `<td>—</td>`;
      const bits = hides
        .map((h) => {
          // hide는 한글 독음(갑·을…) 또는 한자일 수 있음
          const han =
            STEMS.find((s) => s === h) ||
            STEMS.find((s) => STEM_SYMBOL[s]?.ko === h) ||
            "";
          const stem = han || [...STEMS].find((s) => STEM_SYMBOL[s]?.ko === h);
          const el = stem ? STEM_ELEMENT[stem] : "";
          const god = stem ? stemGodLabel(chart, stem, p.label) : "—";
          return `<div class="hide-chip" style="${el ? wxStyle(el) : ""}">${esc(h)}${
            stem && stem !== h ? `(${esc(stem)})` : ""
          } · ${esc(el || "")} · ${esc(termChip(god))}</div>`;
        })
        .join("");
      return `<td>${bits}</td>`;
    })
    .join("");

  return `<div class="myeong-hide-table" data-visual="hidden-stems">
    <h3>지장간 구조표</h3>
    <p class="quiet">지지 아래 숨은 천간입니다. 역할은 일간 기준으로 계산된 십성입니다.</p>
    <table class="data-table">
      <thead><tr>${head}</tr></thead>
      <tbody><tr>${cells}</tr></tbody>
    </table>
  </div>`;
}

export { WX_COLOR, PILLAR_MEANING };
