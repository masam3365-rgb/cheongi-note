/**
 * 무료 사주 PDF (약 6페이지) — 브라우저 인쇄·PDF 저장용.
 * 유료 productReportHtml 과 분리. 회원가입·이메일·서버 저장 없음.
 */

import { formatWon, PLANS } from "./customFortune.js";
import { buildNatalChartBoardHtml } from "./natalChartBoard.js";
import { easeSentence } from "./plainTerms.js";
import { briefHealthElementLines } from "./healthElementReading.js";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function p(text) {
  return `<p>${esc(text)}</p>`;
}

function card(title, bodyHtml) {
  return `<div class="card"><h3>${esc(title)}</h3>${bodyHtml}</div>`;
}

function footer(pageNo) {
  return `<div class="footer">천기노트 무료 요약 · 참고용 &nbsp;|&nbsp; - ${pageNo} 페이지 -</div>`;
}

function page(inner, pageNo, extraClass = "") {
  return `<div class="page ${extraClass}"><div class="dense">${inner}</div>${footer(pageNo)}</div>`;
}

function coverPage(inner) {
  return `<div class="page cover-page"><div class="chapter-cover">${inner}</div></div>`;
}

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@300;400;600&display=swap');
@page { size: A4; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: 'Noto Serif KR', 'Malgun Gothic', serif; margin: 0; padding: 0; color: #2c2c2c; background: #fcfbfa; }
.page {
  page-break-after: always; width: 210mm; min-height: 297mm; height: 297mm;
  padding: 48px 44px 56px; position: relative; background: #fcfbfa; overflow: hidden;
}
.page:last-of-type { page-break-after: auto; }
.chapter-cover {
  text-align: center; display: flex; flex-direction: column; justify-content: center; align-items: center;
  height: 100%; min-height: 880px; background: linear-gradient(135deg, #f7f4ed 0%, #ede6d6 100%);
  border: 8px double #d4af37; padding: 36px;
}
.chapter-cover h1 { font-size: 28px; color: #1a2e22; margin: 0 0 12px; font-weight: 600; }
.chapter-cover h2 { font-size: 20px; color: #1a2e22; margin: 0 0 10px; }
.chapter-cover p { font-size: 14px; color: #5a6b60; margin: 6px 0; line-height: 1.7; }
.badge {
  display: inline-block; margin-bottom: 14px; padding: 6px 14px; border: 1px solid #d4af37;
  border-radius: 999px; font-size: 12px; letter-spacing: 0.12em; color: #1a2e22; background: rgba(255,255,255,0.6);
}
.dense h2 {
  color: #1a2e22; border-bottom: 1.5px solid #d4af37; padding-bottom: 8px;
  font-size: 18px; margin: 0 0 14px; font-weight: 600;
}
.dense h3 { color: #1a2e22; font-size: 15px; margin: 0 0 8px; font-weight: 600; }
.card {
  background: #fff; border: 1px solid #e2dac9; padding: 16px 18px; border-radius: 6px;
  margin-bottom: 12px; box-shadow: 0 2px 5px rgba(0,0,0,0.02);
}
.card p, .dense > p { font-size: 13.5px; line-height: 1.8; color: #444; margin: 0 0 8px; word-break: keep-all; }
.card p:last-child { margin-bottom: 0; }
.footer {
  position: absolute; bottom: 26px; left: 44px; right: 44px; text-align: center;
  font-size: 11px; color: #8c857b; border-top: 1px solid #e2dac9; padding-top: 8px;
}
.pillars { font-size: 15px; letter-spacing: 0.04em; color: #1a2e22; margin: 10px 0; }
.section-head { display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin: 0 0 10px; }
.section-head h2 { margin:0; font-size:16px; color:#1a2e22; border:0; padding:0; }
.section-head .num { font-size:11px; letter-spacing:0.12em; color:#8a6a1f; }
.pillar-board {
  display:grid; grid-template-columns: 4.2rem repeat(4, 1fr); gap:4px; margin: 8px 0 12px;
  font-size: 11px; text-align:center;
}
.pillar-board .lab { display:flex; align-items:center; justify-content:center; font-size:10px; color:#5a6b60; background:#f3eee4; border-radius:4px; padding:4px 2px; }
.pillar-board .ptime { font-weight:600; color:#1a2e22; padding:4px 0; }
.pillar-board .cell {
  border:1px solid #e2dac9; border-radius:4px; padding:6px 2px; background:#fff; min-height:2.4rem;
  display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px;
}
.pillar-board .cell.han { font-size:15px; font-weight:600; }
.pillar-board .cell .sub { font-size:9px; opacity:0.9; }
.meta-strip { display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; margin: 0 0 12px; }
.meta-box { border:1px solid #e2dac9; border-radius:6px; background:#fff; padding:8px 10px; }
.meta-box .k { font-size:10px; color:#8a6a1f; }
.meta-box .v { font-size:12px; color:#1a2e22; margin-top:2px; }
.visual-slot { margin: 8px 0 12px; }
.visual-caption { font-size:10px; color:#8c857b; margin:4px 0 0; text-align:center; }
.price-grid { display: grid; gap: 10px; margin-top: 8px; }
.price-item { border: 1px solid #e2dac9; border-radius: 6px; padding: 12px 14px; background: #fff; }
.price-item strong { color: #1a2e22; }
.price-item .won { color: #8a6a1f; font-weight: 600; }
.page.fit .dense > h2 { margin: 0 0 8px; padding-bottom: 4px; font-size: 17px; }
.page.fit .natal-chart-block > .section-head { display: none; }
.page.fit .pillar-board { gap: 2px; margin: 2px 0 6px; }
.page.fit .pillar-board .cell { min-height: 1.55rem; padding: 2px 2px; }
.page.fit .pillar-board .lab { padding: 2px; }
.page.fit .meta-strip { gap: 4px; margin: 0 0 4px; }
.page.fit .meta-box { padding: 4px 8px; }
.page.fit .visual-slot { margin: 2px 0 4px; }
.page.fit .visual-slot svg { height: 132px; }
.page.fit .card { padding: 8px 12px; margin-bottom: 6px; }
.page.fit .card p, .page.fit .dense > p { font-size: 13px; line-height: 1.6; margin: 0 0 4px; }
.print-hint {
  position: sticky; top: 0; z-index: 20; background: #1a2e22; color: #f7f4ed;
  padding: 12px 14px; font-size: 13px; line-height: 1.55;
}
.print-hint button {
  display: inline-block; margin-top: 8px; border: 1px solid #d4af37; background: #d4af37;
  color: #1a2e22; border-radius: 999px; padding: 8px 14px; min-height: 40px; cursor: pointer;
}
@media screen and (max-width: 720px) {
  body { background: #e8e2d6; }
  .page { width: 100%; height: auto; min-height: auto; padding: 24px 16px 48px; overflow: visible; margin-bottom: 10px; border-bottom: 8px solid #d9d0c0; }
  .chapter-cover { min-height: auto; height: auto; padding: 28px 16px; border-width: 4px; }
  .footer { position: static; margin-top: 20px; }
}
@media print {
  .print-hint { display: none !important; }
  .page {
    width: 210mm !important;
    height: 297mm !important;
    min-height: 297mm !important;
    max-height: 297mm !important;
    margin: 0 !important;
    overflow: hidden !important;
    break-inside: avoid;
    page-break-after: always;
  }
  .page:last-of-type { page-break-after: auto; break-after: auto; }
  .chapter-cover { min-height: 0 !important; height: 100%; }
  .footer { position: absolute !important; bottom: 8mm; margin-top: 0 !important; }
}
`;

function pickYearPack(reading, analysisYear) {
  const year =
    analysisYear != null && Number.isFinite(Number(analysisYear))
      ? Number(analysisYear)
      : reading.yearFortune?.defaultYear || new Date().getFullYear();
  const pack = reading.yearFortune?.byYear?.[year] || null;
  return { year, pack };
}

function forecastSummary(reading, id) {
  const row = reading.forecast?.find((item) => item.id === id);
  return row?.summary || "";
}

/**
 * @param {object} reading createReading 결과
 * @param {{ analysisYear?: number }} [options]
 */
export function generateFreeSixPageHtml(reading, options = {}) {
  const chart = reading.chart;
  const profile = reading.profile;
  const personality = reading.dashboard?.character?.personality;
  const guide = reading.guide;
  const { year, pack } = pickYearPack(reading, options.analysisYear);
  const pillars = (chart.pillars || []).map((p) => `${p.label} ${p.gzKo}`).join(" · ");
  const countText = `목 ${chart.count.목}, 화 ${chart.count.화}, 토 ${chart.count.토}, 금 ${chart.count.금}, 수 ${chart.count.수}`;
  const fav = (chart.strength?.favorable || []).join("·") || "—";
  const unfav = (chart.strength?.unfavorable || []).join("·") || "—";

  const pages = [];

  // 1. 표지·기본 명식
  pages.push(
    coverPage(`
      <span class="badge">무료 사주 PDF · 약 6페이지</span>
      <h1>천기노트</h1>
      <h2>${esc(reading.displayName)}님의 기본 명식</h2>
      <p>${esc(chart.genderLabel)} · ${esc(profile?.statusLabel || "")} · ${esc(profile?.roleLabel || "")}</p>
      <p>양력 ${esc(chart.solarText)} · ${esc(chart.lunarText)} · ${esc(chart.clock)}</p>
      <p class="pillars">${esc(pillars)}</p>
      <p>${esc(easeSentence(`${chart.dayMasterKo}${chart.dayElement}`))} · ${esc(chart.strength?.label || "")}</p>
      <p style="margin-top:24px;font-size:12px;color:#8c857b;">기준연도 ${esc(String(year))}년 · 회원가입·이메일 없이 브라우저에서 인쇄·PDF 저장</p>
    `),
  );

  // 2. 사주명식표 + 타고난 성격
  pages.push(
    page(
      `
      <h2>사주명식표 · 타고난 성격</h2>
      ${buildNatalChartBoardHtml(chart, { title: "사주명식표", includeWuxingSvg: true })}
      ${card(
        "한 줄로 보는 성향",
        [
          p(personality?.summary || reading.bridge || "일간과 오행의 기운으로 성향을 읽습니다."),
          personality?.style ? p(personality.style) : "",
        ].join(""),
      )}
      ${card(
        "속마음과 기질",
        [
          p(personality?.deep || personality?.core || ""),
          personality?.balance ? p(personality.balance) : "",
        ]
          .filter(Boolean)
          .join("") || p("명식의 일간·월지 기운을 바탕으로 기질을 정리했습니다."),
      )}
    `,
      2,
      "fit",
    ),
  );

  // 3. 오행 균형과 생활 조언
  pages.push(
    page(
      `
      <h2>오행 균형과 생활 조언</h2>
      ${card("오행 분포", p(easeSentence(countText)))}
      ${card(
        "오행과 몸의 상징",
        briefHealthElementLines(chart).map((line) => p(line)).join(""),
      )}
      ${card(
        "나를 돕는 기운 · 조심할 기운",
        [p(`돕는 기운: ${fav}`), p(`조심할 기운: ${unfav}`), p(chart.strength?.label || "")].join(""),
      )}
      ${card(
        "생활 조언",
        [
          p(guide?.summary || profile?.career || "맡은 일과 일상의 리듬을 문서로 남기면 흐름이 정리됩니다."),
          guide?.table?.habit ? p(`습관: ${guide.table.habit}`) : "",
          guide?.table?.foods?.length ? p(`음식·색 참고: ${guide.table.foods.join(", ")}`) : "",
          profile?.wealth ? p(`${profile.roleLabel}: ${profile.wealth}`) : "",
        ]
          .filter(Boolean)
          .join(""),
      )}
    `,
      3,
    ),
  );

  // 4. 기준연도 신년운세 요약
  const best = (pack?.bestMonths || []).slice(0, 3);
  const hard = (pack?.hardMonths || []).slice(0, 2);
  pages.push(
    page(
      `
      <h2>${esc(String(year))}년 신년운세 요약</h2>
      ${card(
        pack?.title || `${year}년 한 해 흐름`,
        [
          p(pack?.summary || `${year}년 세운은 명식과 그해 간지를 겹쳐 읽은 요약입니다.`),
          pack?.basisNote ? p(pack.basisNote) : "",
        ].join(""),
      )}
      ${card(
        "힘이 실리는 달",
        best.length
          ? best.map((m) => p(`${m.month}월 · ${m.level} — ${m.summary}`)).join("")
          : p("월별 상세는 유료 맞춤 PDF에서 더 길게 풀어 드립니다."),
      )}
      ${card(
        "속도를 낮추면 좋은 달",
        hard.length
          ? hard.map((m) => p(`${m.month}월 · ${m.level} — ${m.summary}`)).join("")
          : p("주의 달은 청구·서명·큰 결정을 하루 미루는 편이 편합니다."),
      )}
      ${card(
        "그 사이의 달",
        p("힘이 실리는 달과 속도를 낮출 달만 활동할 수 있는 것은 아닙니다. 그 사이에 있는 달에도 이미 정한 일과 일상은 평소처럼 이어가시면 됩니다. 어느 달이든 당첨, 합격, 재취업, 계약, 재물 증가를 확정하지는 않습니다."),
      )}
    `,
      4,
    ),
  );

  // 5. 재물·직업·가족운 핵심
  pages.push(
    page(
      `
      <h2>재물 · 직업 · 가족운 핵심</h2>
      ${card("재물운", p(easeSentence(forecastSummary(reading, "wealth"), { wealth: true }) || "재물은 새는 구멍을 막는 데서 시작합니다."))}
      ${card("직업·진로운", p(forecastSummary(reading, "career") || profile?.career || "맡은 일을 문서로 남기면 점수가 됩니다."))}
      ${card(
        "관계·가족운",
        [
          p(forecastSummary(reading, "love") || profile?.love || ""),
          p(forecastSummary(reading, "family") || ""),
        ]
          .filter((html) => html && html !== "<p></p>")
          .join("") || p("관계운은 지금의 자리(혼인 상태)에 맞춰 읽습니다."),
      )}
    `,
      5,
    ),
  );

  // 6. 인생 조언 + 유료 안내
  const planCards = Object.values(PLANS)
    .map(
      (plan) => `
      <div class="price-item">
        <strong>${esc(plan.label)}</strong>
        <div class="won">${esc(formatWon(plan.price))}</div>
        <p style="margin:6px 0 0;font-size:12px;color:#666;">${esc(plan.desc)}</p>
      </div>`,
    )
    .join("");

  pages.push(
    page(
      `
      <h2>인생 조언 · 유료 상품 안내</h2>
      ${card(
        "오늘부터 가져갈 한 줄",
        [
          p(personality?.tip || guide?.summary || "오늘 할 일 하나만 고르고, 큰돈·큰 결정은 하루 미뤄 보세요."),
          profile?.loveChance ? p(`관계: ${profile.loveChance}`) : "",
          profile?.wealthChance ? p(`재물·일: ${profile.wealthChance}`) : "",
        ]
          .filter(Boolean)
          .join(""),
      )}
      ${card(
        "심층 PDF는 마켓에서",
        [
          p("이 무료 PDF는 핵심 요약입니다. 심층 분석(단품 8,000원 · 3종 19,000원 · 풀 29,000원)은 사이트에서 결제·다운로드되지 않습니다."),
          p("홈페이지에서 신청하고 래피드에서 결제하시면, 결제 확인 후 심층 PDF를 이메일로 전달합니다."),
          p("풀 패키지는 통상 100페이지 이상, 명식에 따라 상이합니다."),
        ].join(""),
      )}
      <div class="price-grid">${planCards}</div>
    `,
      6,
    ),
  );

  const title = `${reading.displayName} · 천기노트 무료 사주 PDF`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${esc(title)}</title>
  <style>${STYLES}</style>
</head>
<body>
<div class="print-hint">천기노트 무료 사주 PDF (약 6페이지) · ${esc(reading.displayName)}님
<button type="button" onclick="window.print()">인쇄 · PDF로 저장</button>
<p style="margin:8px 0 0;font-size:12px;color:#d8c7a0;">회원가입·이메일 없이 브라우저에서 저장할 수 있습니다. 유료 심층 PDF와는 내용·분량이 다릅니다.</p>
</div>
${pages.join("\n")}
</body>
</html>`;
}

/** 인쇄 창 열기 (팝업 차단 시 Blob URL 안내) */
export function openFreeSixPagePrint(reading, options = {}) {
  const html = generateFreeSixPageHtml(reading, options);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank", "noopener,noreferrer");
  if (!win) {
    const link = document.createElement("a");
    link.href = url;
    link.download = `천기노트-무료사주-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.html`;
    link.click();
  } else {
    win.addEventListener(
      "load",
      () => {
        try {
          win.focus();
          win.print();
        } catch {
          /* 사용자가 수동 인쇄 */
        }
      },
      { once: true },
    );
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return Boolean(win);
}
