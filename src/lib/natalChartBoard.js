/**
 * 정식 사주명식표 — 무료 화면·유료 PDF가 동일 엔진(chart)만 사용.
 * 임의 수치·고정 예시 금지.
 */
import { BRANCH_ELEMENT, STEM_ELEMENT, elementBalance, judgeStrength, koGz, mainStem, tenGod } from "./ganzhi.js";
import { elementMarks, strengthPhrase, termChip } from "./plainTerms.js";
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

export function isUnknownHourPillar(chart, pillar) {
  return Boolean(chart?.hourUnknown) && pillar?.label === "시주";
}

/** 확정 분석에 쓰는 기둥. 시각 미입력이면 시주 제외. 내부 점수 공식은 그대로 둔다. */
export function confirmedPillars(chart) {
  return (chart?.pillars || []).filter((p) => !isUnknownHourPillar(chart, p));
}

export function hourUnknownBoardNote(chart) {
  if (!chart?.hourUnknown) return "";
  return "출생 시각이 없어 시주는 미상입니다. 연주·월주·일주 세 기둥을 중심으로 읽고, 대운 시작 시기는 추정값으로만 참고하세요.";
}

/** 유료 표시용. 시각 미입력이면 연·월·일만. 운영 chart.count·strength 공식은 바꾸지 않음. */
export function confirmedNatalStats(chart) {
  if (!chart?.hourUnknown) {
    return {
      count: chart?.count || {},
      strength: chart?.strength || null,
      yongsin: yongsinSummary(chart),
      hourExcluded: false,
    };
  }
  const count = elementBalance(confirmedPillars(chart));
  const strength = judgeStrength(chart.dayStem, count);
  return {
    count,
    strength,
    yongsin: yongsinSummary({ ...chart, strength }),
    hourExcluded: true,
  };
}

/** 천간 십성. 일원(日主)은 일주 천간 칸에만 쓰고, 같은 글자의 년·월·시 천간·지장간은 비견으로 둔다. */
export function stemGod(chart, stem, options = {}) {
  if (!stem) return "";
  if (options.asDayMaster && stem === chart.dayStem) return "일원";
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

/** PDF·표지·한눈 보기가 같은 신강·용신 원천을 쓰게 한다. 시각 미입력이면 시주 정오 글자를 세지 않는다. */
export function reportNatalContext(chart) {
  const stats = confirmedNatalStats(chart);
  return {
    ...stats,
    strengthLabel: stats.strength?.label || chart?.strength?.label || "",
    pillars: confirmedPillars(chart),
  };
}

export function yongsinSummary(chart) {
  const fav = [...new Set((chart?.strength?.favorable || []).filter(Boolean))];
  const unfav = [...new Set((chart?.strength?.unfavorable || []).filter(Boolean))];
  const heeList = fav.slice(0, 2);
  const giList = unfav.slice(0, 2);
  const extraGi = unfav.slice(2);
  return {
    yong: fav[0] || "—",
    hee: heeList.join("·") || "—",
    gi: giList.join("·") || "—",
    heeList,
    giList,
    engineUnfav: unfav,
    extraGi,
    note: extraGi.length
      ? `그 밖에 과하면 부담으로 읽는 기운은 ${extraGi.join("·")}입니다.`
      : "",
    layerNote:
      fav.length > 1
        ? `명식표 도움 기운 후보는 ${fav.slice(0, 2).join("·")}입니다. 용신 칸은 그중 첫째(${fav[0]}), 희신 칸은 같은 묶음(${heeList.join("·")})을 적습니다. 월령·통근으로 본 억부 후보와 글자가 달라도 하나로 맞추지 않으며, 확정이 아닙니다.`
        : fav.length
          ? `명식표 도움 기운 후보는 ${fav[0]}입니다. ${chart?.hourUnknown ? "연·월·일 여섯 글자" : "여덟 글자"} 개수 기준이며 월령 억부와 달라도 맞추지 않습니다. 확정이 아닙니다.`
          : "명식표 용신·희신 후보가 짧습니다. 확정하지 않습니다.",
  };
}

const STEM_FROM_KO = {
  갑: "甲",
  을: "乙",
  병: "丙",
  정: "丁",
  무: "戊",
  기: "己",
  경: "庚",
  신: "辛",
  임: "壬",
  계: "癸",
};

/** 지지 본기 십성·지장간 십성. 천간 십성 그래프와 집계 범위를 나눔. */
export function shiShenBranchHideRows(chart) {
  return orderedPillars(chart).map((p) => {
    if (isUnknownHourPillar(chart, p)) {
      return { label: "시주", zhi: "미상", branchGod: "미상", hideGods: ["미상"] };
    }
    const hideGods = (p.hide || []).map((h) => {
      const han = STEM_FROM_KO[h] || h;
      return `${h} ${stemGod(chart, han) || "—"}`;
    });
    return {
      label: p.label,
      zhi: p.zhiKo || p.zhi,
      branchGod: branchGodLabel(chart, p),
      hideGods,
    };
  });
}

export function shiShenBranchHideTableHtml(chart) {
  const rows = shiShenBranchHideRows(chart);
  const body = rows
    .map(
      (r) =>
        `<tr><td>${esc(r.label)}</td><td>${esc(r.zhi)}</td><td>${esc(r.branchGod)}</td><td>${esc(
          r.hideGods.join(" · ") || "—",
        )}</td></tr>`,
    )
    .join("");
  return `<table class="data-table"><caption class="visual-caption">지지·지장간 십성(천간 그래프와 별도)</caption><thead><tr><th>기둥</th><th>지지</th><th>지지 본기 십성</th><th>지장간 십성</th></tr></thead><tbody>${body}</tbody></table>`;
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
      shiShen:
        p.label === "일주"
          ? p.shiShen || stemGod(chart, p.gan, { asDayMaster: true }) || ""
          : p.shiShen && p.shiShen !== "일원"
            ? p.shiShen
            : stemGod(chart, p.gan) || "",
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
    ${cols
      .map((p) => {
        const lab = isUnknownHourPillar(chart, p) ? "시주(미상)" : p.label;
        return `<div class="pillar-col"><div class="ptime">${esc(lab)}</div></div>`;
      })
      .join("")}
    <div class="lab">천간</div>
    ${cols
      .map((p) => {
        if (isUnknownHourPillar(chart, p)) {
          return `<div class="cell han">미상<span class="sub">시각 없음</span></div>`;
        }
        const el = STEM_ELEMENT[p.gan];
        return `<div class="cell han" style="${wxStyle(el)}">${esc(p.gan)}<span class="sub">${esc(p.ganKo)} · ${esc(el)}</span></div>`;
      })
      .join("")}
    <div class="lab">지지</div>
    ${cols
      .map((p) => {
        if (isUnknownHourPillar(chart, p)) {
          return `<div class="cell han">미상<span class="sub">시각 없음</span></div>`;
        }
        const el = BRANCH_ELEMENT[p.zhi];
        return `<div class="cell han" style="${wxStyle(el)}">${esc(p.zhi)}<span class="sub">${esc(p.zhiKo)} · ${esc(el)}</span></div>`;
      })
      .join("")}
    <div class="lab">천간 십성</div>
    ${cols
      .map((p) => {
        if (isUnknownHourPillar(chart, p)) return `<div class="cell" style="font-size:10px">미상</div>`;
        return `<div class="cell" style="font-size:10px">${esc(
          termChip(
            p.label === "일주"
              ? p.shiShen || stemGod(chart, p.gan, { asDayMaster: true }) || "—"
              : p.shiShen && p.shiShen !== "일원"
                ? p.shiShen
                : stemGod(chart, p.gan) || "—",
          ),
        )}</div>`;
      })
      .join("")}
    <div class="lab">지지 십성</div>
    ${cols
      .map((p) => {
        if (isUnknownHourPillar(chart, p)) return `<div class="cell" style="font-size:10px">미상</div>`;
        return `<div class="cell" style="font-size:10px">${esc(termChip(branchGodLabel(chart, p) || "—"))}</div>`;
      })
      .join("")}
    <div class="lab">지장간</div>
    ${cols
      .map((p) => {
        if (isUnknownHourPillar(chart, p)) return `<div class="cell" style="font-size:10px">미상</div>`;
        return `<div class="cell" style="font-size:10px">${esc((p.hide || []).join(" ") || "—")}</div>`;
      })
      .join("")}
    <div class="lab">12운성</div>
    ${cols
      .map((p) => {
        if (isUnknownHourPillar(chart, p)) return `<div class="cell" style="font-size:10px">미상</div>`;
        return `<div class="cell" style="font-size:10px">${esc(termChip(p.diShi || "—"))}</div>`;
      })
      .join("")}
    <div class="lab">신살</div>
    ${cols
      .map((p) => {
        if (isUnknownHourPillar(chart, p)) return `<div class="cell" style="font-size:10px">미상</div>`;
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

  const stats = confirmedNatalStats(chart);
  const ys = stats.yongsin;
  const strengthLabel = stats.strength?.label || chart.strength?.label;
  const meta = `<div class="meta-strip">
    <div class="meta-box"><div class="k">일간</div><div class="v">${esc(chart.dayMasterKo || "—")}${esc(chart.dayElement || "")}</div></div>
    <div class="meta-box"><div class="k">신강·신약</div><div class="v">${esc(strengthPhrase(strengthLabel))}${stats.hourExcluded ? "(연·월·일 글자)" : "(글자 개수)"}</div></div>
    <div class="meta-box"><div class="k">용신</div><div class="v">${esc(elementMarks(ys.yong))}(명식표 후보)</div></div>
    <div class="meta-box"><div class="k">희신</div><div class="v">${esc(elementMarks(ys.hee))}</div></div>
    <div class="meta-box"><div class="k">기신</div><div class="v">${esc(elementMarks(ys.gi))}</div></div>
    <div class="meta-box"><div class="k">공망</div><div class="v">${esc(chart.xunKong || "—")}</div></div>
  </div>`;

  const title = options.title || "사주명식표";
  const wuxing =
    options.includeWuxingSvg === false ? "" : svgWuxingBalance(stats.count || {});

  const hourNote = chart.hourUnknown ? `<p class="quiet">${esc(hourUnknownBoardNote(chart))}</p>` : "";

  return `<div class="natal-chart-block">
    <div class="section-head"><h2>${esc(title)}</h2><span class="num">四柱命式</span></div>
    ${hourNote}
    ${head}
    ${meta}
    ${wuxing}
  </div>`;
}
