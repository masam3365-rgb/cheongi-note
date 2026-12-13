/**
 * 정식 사주명식표 — 무료 화면·유료 PDF가 동일 엔진(chart)만 사용.
 * 임의 수치·고정 예시 금지.
 */
import { BRANCH_ELEMENT, STEM_ELEMENT, koGz, mainStem, tenGod } from "./ganzhi.js";
import { favorBundlePhrase, strengthPhrase, termChip } from "./plainTerms.js";
import { svgWuxingBalance } from "./reportVisuals.js";

const WX_COLOR = {
  목: { bg: "#e8f5e9", fg: "#1b5e20", border: "#66bb6a", label: "木" },
  화: { bg: "#ffebee", fg: "#8b0000", border: "#e57373", label: "火" },
  토: { bg: "#fff8e1", fg: "#7a4f01", border: "#ffb74d", label: "土" },
  금: { bg: "#f5f5f5", fg: "#424242", border: "#c9a227", label: "金" },
  수: { bg: "#e3f2fd", fg: "#0d47a1", border: "#64b5f6", label: "水" },
};

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wxStyle(element) {
  const c = WX_COLOR[element] || WX_COLOR.토;
  return `background:${c.bg};color:${c.fg};border-color:${c.border}`;
}

/** 시·일·월·년 (전통 도표 좌→우) */
export function orderedPillars(chart) {
  const map = Object.fromEntries((chart?.pillars || []).map((p) => [p.label, p]));
  return [map["시주"], map["일주"], map["월주"], map["년주"]].filter(Boolean);
}

export function stemGod(chart, stem) {
  if (!stem) return "";
  if (stem === chart.dayStem) return "일원";
  return tenGod(chart.dayStem, stem) || "";
}

export function branchGodLabel(chart, pillar) {
  const main = mainStem(pillar.zhi);
  return stemGod(chart, main) || "—";
}

export function shenshaForPillar(chart, pillar) {
  const s = chart?.specials || {};
  const tags = [];
  if (s.munchang && (pillar.gan === s.munchang || pillar.zhi === s.munchang || pillar.zhiKo === koGz(s.munchang))) {
    tags.push("문창");
  }
  if (s.dohwa && pillar.zhi === s.dohwa) tags.push("도화");
  if (s.yeokma && pillar.zhi === s.yeokma) tags.push("역마");
  if (
    String(chart.xunKong || "").includes(pillar.zhiKo) ||
    String(chart.xunKong || "").includes(pillar.zhi)
  ) {
    tags.push("공망");
  }
  return tags.join("·") || "—";
}

export function yongsinSummary(chart) {
  const fav = [...new Set((chart?.strength?.favorable || []).filter(Boolean))];
  const unfav = [...new Set((chart?.strength?.unfavorable || []).filter(Boolean))];
  return {
    yong: fav[0] || "—",
    hee: fav.slice(0, 2).join("·") || "—",
    gi: unfav.slice(0, 2).join("·") || "—",
  };
}

/** 계산 결과 스냅샷 — 무료/유료 동일성 검증용 */
export function natalChartFingerprint(chart) {
  const cols = orderedPillars(chart);
  const ys = yongsinSummary(chart);
  return {
    pillars: cols.map((p) => ({
      label: p.label,
      gz: p.gz,
      gan: p.gan,
      ganKo: p.ganKo,
      zhi: p.zhi,
      zhiKo: p.zhiKo,
      shiShen: p.shiShen || stemGod(chart, p.gan) || "",
      branchGod: branchGodLabel(chart, p),
      hide: [...(p.hide || [])],
      diShi: p.diShi || "",
      shensha: shenshaForPillar(chart, p),
    })),
    dayMasterKo: chart?.dayMasterKo || "",
    dayElement: chart?.dayElement || "",
    strength: chart?.strength?.label || "",
    yong: ys.yong,
    hee: ys.hee,
    gi: ys.gi,
    count: { ...(chart?.count || {}) },
    xunKong: chart?.xunKong || "",
  };
}

/**
 * 유료 PDF·무료 PDF용 HTML 명식표(+요약 스트립, 선택적 오행 그래프)
 * @param {object} chart
 * @param {{ includeWuxingSvg?: boolean, title?: string }} [options]
 */
export function buildNatalChartBoardHtml(chart, options = {}) {
  const cols = orderedPillars(chart);
  if (!cols.length) return "";

  const head = `<div class="pillar-board" data-natal-chart="1" aria-label="사주명식표">
    <div class="lab">구분</div>
    ${cols.map((p) => `<div class="pillar-col"><div class="ptime">${esc(p.label)}</div></div>`).join("")}
    <div class="lab">천간</div>
    ${cols
      .map((p) => {
        const el = STEM_ELEMENT[p.gan];
        return `<div class="cell han" style="${wxStyle(el)}">${esc(p.gan)}<span class="sub">${esc(p.ganKo)} · ${esc(el)}</span></div>`;
      })
      .join("")}
    <div class="lab">지지</div>
    ${cols
      .map((p) => {
        const el = BRANCH_ELEMENT[p.zhi];
        return `<div class="cell han" style="${wxStyle(el)}">${esc(p.zhi)}<span class="sub">${esc(p.zhiKo)} · ${esc(el)}</span></div>`;
      })
      .join("")}
    <div class="lab">천간 십성</div>
    ${cols
      .map(
        (p) =>
          `<div class="cell" style="font-size:10px">${esc(termChip(p.shiShen || stemGod(chart, p.gan) || "—"))}</div>`,
      )
      .join("")}
    <div class="lab">지지 십성</div>
    ${cols
      .map(
        (p) =>
          `<div class="cell" style="font-size:10px">${esc(termChip(branchGodLabel(chart, p) || "—"))}</div>`,
      )
      .join("")}
    <div class="lab">지장간</div>
    ${cols
      .map((p) => `<div class="cell" style="font-size:10px">${esc((p.hide || []).join(" ") || "—")}</div>`)
      .join("")}
    <div class="lab">12운성</div>
    ${cols
      .map((p) => `<div class="cell" style="font-size:10px">${esc(termChip(p.diShi || "—"))}</div>`)
      .join("")}
    <div class="lab">신살</div>
    ${cols
      .map((p) => {
        const tags = shenshaForPillar(chart, p);
        if (!tags || tags === "—") return `<div class="cell" style="font-size:10px">—</div>`;
        return `<div class="cell" style="font-size:9.5px">${esc(
          tags
            .split("·")
            .map((t) => termChip(t))
            .join(" · "),
        )}</div>`;
      })
      .join("")}
  </div>`;

  const ys = yongsinSummary(chart);
  const meta = `<div class="meta-strip">
    <div class="meta-box"><div class="k">일간</div><div class="v">${esc(chart.dayMasterKo || "—")}${esc(chart.dayElement || "")}</div></div>
    <div class="meta-box"><div class="k">신강·신약</div><div class="v">${esc(strengthPhrase(chart.strength?.label))}</div></div>
    <div class="meta-box"><div class="k">용신</div><div class="v">${esc(ys.yong)}</div></div>
    <div class="meta-box"><div class="k">희신</div><div class="v">${esc(favorBundlePhrase(ys.hee))}</div></div>
    <div class="meta-box"><div class="k">기신</div><div class="v">${esc(favorBundlePhrase(ys.gi))}</div></div>
    <div class="meta-box"><div class="k">공망</div><div class="v">${esc(chart.xunKong || "—")}</div></div>
  </div>`;

  const title = options.title || "사주명식표";
  const wuxing =
    options.includeWuxingSvg === false ? "" : svgWuxingBalance(chart.count || {});

  return `<div class="natal-chart-block">
    <div class="section-head"><h2>${esc(title)}</h2><span class="num">四柱命式</span></div>
    ${head}
    ${meta}
    ${wuxing}
  </div>`;
}
