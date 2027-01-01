/**
 * 55,000원 2인 합본(한 권). 개인 장은 기존 종합 생성기를 이름별로 붙이고,
 * 관계 장은 궁합·세운·월운 계산만 사용해 따로 쓴다. 홈·관리자 3종 저장 경로는 건드리지 않는다.
 */
import {
  STEM_ELEMENT,
  BRANCH_ELEMENT,
  stemRelation,
  branchRelation,
  branchRelationFlags,
  tenGod,
  eun,
  gwa,
  hasBatchim,
  koGz,
} from "./ganzhi.js";
import { createReading } from "./reading.js";
import { generateProductReportHtml } from "./productReportHtml.js";
import { clampAnalysisYear, defaultAnalysisYear } from "./analysisYear.js";
import { yongsinSummary } from "./natalChartBoard.js";
import { westernForReport } from "./localImprovedIntegration.js";
import { assertDistinctPersons } from "./dualPackReport.js";
import { dayMasterPhrase, strengthPhrase, favorBundlePhrase } from "./plainTerms.js";
import { scoreCounsel, withHonorific } from "./counselTone.js";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveYear(options) {
  if (options.analysisYear != null && options.analysisYear !== "") {
    return clampAnalysisYear(options.analysisYear);
  }
  return defaultAnalysisYear();
}

export function resolveRelationKind(formA, formB, options = {}) {
  const raw = String(options.relationKind || formA?.relationKind || formB?.relationKind || "")
    .trim()
    .toLowerCase();
  if (raw === "dating" || raw === "연인") return "dating";
  if (raw === "family" || raw === "가족") return "family";
  if (raw === "partners" || raw === "동업" || raw === "business") return "partners";
  if (raw === "married" || raw === "부부") return "married";
  const q = `${formA?.concern || ""} ${formB?.concern || ""}`;
  if (/동업|공동사업|지분/.test(q)) return "partners";
  if (/부모|자녀|모녀|부자|형제|가족 갈등/.test(q)) return "family";
  if (/연애|연인|소개팅/.test(q)) return "dating";
  if (formA?.status === "married" && formB?.status === "married") return "married";
  return "dating";
}

const KIND_COPY = {
  married: {
    label: "부부",
    loveTitle: "결혼생활 및 부부관계",
    closeLead: "한집에서 오래 가려면 큰 결정보다 작은 확인이 먼저입니다.",
  },
  dating: {
    label: "연인",
    loveTitle: "애정 표현과 만남 리듬",
    closeLead: "다음 만남 하나만 짧게 정하는 쪽이 긴 약속보다 잘 맞습니다.",
  },
  family: {
    label: "가족",
    loveTitle: "정과 돌봄의 리듬",
    closeLead: "한 주에 연락 한 번과 부탁 한 가지만 지키면 갈등이 줄어듭니다.",
  },
  partners: {
    label: "동업",
    loveTitle: "신뢰와 역할 분담",
    closeLead: "주간 숫자 한 장과 역할 한 줄이 감정보다 먼저입니다.",
  },
};

const PRODUCE = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" };
const CONTROL = { 목: "토", 화: "금", 토: "수", 금: "목", 수: "화" };

function htmlFlags(options, analysisYear) {
  return {
    analysisYear,
    productId: "dual",
    localImprovedIntegration: options.localImprovedIntegration === true,
    improvedWealthCounsel: options.improvedWealthCounsel === true || options.localImprovedIntegration === true,
    improvedCounsel: options.improvedCounsel === true || options.localImprovedIntegration === true,
    isSample: options.isSample === true,
    coverLabel: options.coverLabel,
  };
}

function splitPages(html) {
  return String(html || "")
    .split(/(?=<div class="page)/)
    .filter((chunk) => /class="page/.test(chunk))
    .map((chunk) => {
      const cut = chunk.search(/<\/main>|<\/body>/);
      return (cut > 0 ? chunk.slice(0, cut) : chunk).trim();
    });
}

function extractShell(html) {
  const before = String(html).match(/^[\s\S]*?<main class="sheet-root">/)?.[0];
  const after = String(html).match(/<\/main>[\s\S]*$/)?.[0];
  if (!before || !after) throw new Error("합본 HTML 껍데기를 만들지 못했습니다.");
  return { before, after };
}

function dropPersonalFront(pages) {
  return pages.filter((page) => {
    if (/cover-page|book-cover/.test(page)) return false;
    if (/toc-page/.test(page) || (/目次/.test(page) && !/cover-page/.test(page))) return false;
    if (/리포트 시작 안내/.test(page) && !/data-toc-part=/.test(page)) return false;
    if (/>\s*맺음(말)?\s*</.test(page) && /맺음/.test(page)) return false;
    if (/고객님이 가장 궁금해하신 질문에 대한 답변|개인 맞춤 심층 분석/.test(page) && /맞춤/.test(page)) {
      return false;
    }
    if (/<h2>[^<]*개운/.test(page) || /data-toc-title="[^"]*개운/.test(page)) return false;
    if (/핵심 기질과 인생 흐름 총평/.test(page)) return true;
    if (/명리 용어|용어 안내|읽기 순서 안내|glossary|gloss-table|gloss-note/.test(page)) return false;
    return true;
  });
}

function gzLine(chart) {
  return (chart?.pillars || [])
    .map((p) => (chart.hourUnknown && p.label === "시주" ? "시주미상" : p.gz))
    .join(" ");
}

function placeOf(reading) {
  const assumed = reading?.notices?.birthPlaceAssumed;
  const label = reading?.notices?.birthPlaceLabel || reading?.western?.place?.label || "";
  if (!label) return "출생지 미선택(서울 기본 시각만 참고)";
  return assumed ? `${label}(기본·미선택)` : label;
}

function patchDualCover(coverHtml, readingA, readingB, options = {}) {
  const pair = `${readingA.displayName} · ${withHonorific(readingB.displayName)}`;
  let html = String(coverHtml).replace(
    /<div class="guest-name">[\s\S]*?<\/div>/,
    `<div class="guest-name"><em>貴人</em>${esc(pair)}</div>`,
  );
  html = html.replace(/<p class="sub cover-insight">[\s\S]*?<\/p>/g, "");
  html = html.replace(/출생지 [^<]*/g, "");
  if (options.isSample) {
    if (!/가상 인물/.test(html)) {
      html = html.replace(
        /<h1>천기노트<\/h1>/,
        `<h1>천기노트</h1><p class="sub" style="margin:0 0 10px;padding:6px 12px;border:1px solid #c45c4a;color:#8a2e22;background:rgba(196,92,74,0.08);letter-spacing:0.08em;">샘플 보고서 · 가상 인물 명식 · 판매·열람용 아님</p>`,
      );
    }
  } else {
    html = html.replace(/<p class="sub"[^>]*>샘플 보고서[\s\S]*?<\/p>/g, "");
  }
  const birthA = [
    `${readingA.displayName} 출생지 ${placeOf(readingA)}`,
    `${readingB.displayName} 출생지 ${placeOf(readingB)}`,
  ].join("<br/>");
  html = html.replace(
    /운세 분석 기준연도/,
    `${birthA}<br/>운세 분석 기준연도`,
  );
  html = html.replace(
    /<div class="gz">[\s\S]*?<\/div>/,
    `<div class="gz">${esc(readingA.displayName)} ${esc(gzLine(readingA.chart))}<br/>${esc(readingB.displayName)} ${esc(gzLine(readingB.chart))}</div>`,
  );
  const noteA = `${readingA.displayName} 일간 ${readingA.chart.dayMasterKo || ""}${readingA.chart.dayElement || ""} · 명식표 ${readingA.chart.strength?.label || "—"}(글자 개수)`;
  const noteB = `${readingB.displayName} 일간 ${readingB.chart.dayMasterKo || ""}${readingB.chart.dayElement || ""} · 명식표 ${readingB.chart.strength?.label || "—"}(글자 개수)`;
  html = html.replace(
    /<div class="note">[\s\S]*?<\/div>/,
    `<div class="note">${esc(noteA)}<br/>${esc(noteB)}</div>`,
  );
  return html;
}

function relPage(pairLabel, inner, extraClass = "", tocPart = "", tocTitle = "") {
  const toc = tocPart
    ? ` data-toc-part="${esc(tocPart)}" data-toc-title="${esc(tocTitle)}"`
    : "";
  return `<div class="page ${extraClass}"${toc}><div class="report-header">천기노트 | ${esc(pairLabel)}님 맞춤 리포트</div><div class="dense">${inner}</div><div class="footer">천기노트 — 참고용 안내 자료 &nbsp;|&nbsp; 1 / __TOTAL_PAGES__</div></div>`;
}

function head(title, num) {
  return `<div class="section-head"><h2>${esc(title)}</h2><span class="num">${esc(num)}</span></div>`;
}

function card(title, body) {
  return `<div class="card"><h3>${esc(title)}</h3>${body}</div>`;
}

function p(text) {
  const t = polishCustomer(text);
  if (!t) return "";
  return `<p>${esc(t)}</p>`;
}

function polishCustomer(text) {
  return String(text || "")
    .replace(/통합검증에서 다룹니다\.?/g, "")
    .replace(/계산된 요약만 옮겼습니다\.?/g, "")
    .replace(/없는 결과는 만들지 않습니다\.?/g, "")
    .replace(/마지막 쪽에는 오행 그래프를 다시 두지 않습니다\.?/g, "")
    .replace(/바닥글 쪽수와 목차 제목이 실제 구성을 가리킵니다\.?/g, "")
    .replace(/개인A/g, "첫 번째 고객")
    .replace(/개인B/g, "두 번째 고객")
    .replace(/면담가 /g, "면담이 ")
    .replace(/세수 2은/g, "세수 2는")
    .replace(/세수 4은/g, "세수 4는")
    .replace(/세수 5은/g, "세수 5는")
    .replace(/세수 9은/g, "세수 9는")
    .replace(/세수 12은/g, "세수 12는")
    .replace(/\s+/g, " ")
    .trim();
}

function wxCounts(chart) {
  const c = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (const pillar of chart?.pillars || []) {
    if (chart.hourUnknown && pillar.label === "시주") continue;
    const ge = STEM_ELEMENT[pillar.gan];
    const be = BRANCH_ELEMENT[pillar.zhi];
    if (ge && c[ge] != null) c[ge] += 1;
    if (be && c[be] != null) c[be] += 1;
  }
  return c;
}

function natalRows(chart) {
  return (chart?.pillars || [])
    .map((pillar) => {
      if (chart.hourUnknown && pillar.label === "시주") {
        return `<tr><td>${esc(pillar.label)}</td><td>미상</td><td>미상</td><td>미상</td></tr>`;
      }
      return `<tr><td>${esc(pillar.label)}</td><td>${esc(pillar.gz || "")}</td><td>${esc(pillar.gzKo || "")}</td><td>${esc(pillar.shiShen || "")}</td></tr>`;
    })
    .join("");
}

function natalTable(name, chart) {
  return `<table class="data-table"><caption class="visual-caption">${esc(name)} 사주명식(원국)</caption><thead><tr><th>기둥</th><th>간지</th><th>한글</th><th>십성</th></tr></thead><tbody>${natalRows(chart)}</tbody></table>`;
}

/** reading.js compatibility()와 동일 가산. 점수 공식은 여기서 바꾸지 않는다. */
export function explainCompatibility(chartA, chartB) {
  const items = [{ label: "기본", delta: 62, note: "출발점" }];
  let score = 62;
  const stem = stemRelation(chartA.dayStem, chartB.dayStem);
  const branch = branchRelation(chartA.dayBranch, chartB.dayBranch);
  const year = branchRelation(chartA.pillars?.[0]?.zhi, chartB.pillars?.[0]?.zhi);
  const flags = branchRelationFlags(chartA.dayBranch, chartB.dayBranch);
  if (stem === "합") {
    score += 12;
    items.push({ label: "일간 합", delta: 12, note: "천간합" });
  } else if (stem === "충") {
    score -= 10;
    items.push({ label: "일간 충", delta: -10, note: "천간충" });
  } else {
    items.push({ label: "일간 합충 없음", delta: 0, note: "가점·감점 없음" });
  }
  if (branch === "합") {
    score += 10;
    items.push({ label: "일지 육합", delta: 10, note: "지지합" });
  } else if (branch === "충") {
    score -= 12;
    items.push({ label: "일지 충", delta: -12, note: "지지충" });
  } else if (branch === "원진") {
    score -= 6;
    items.push({ label: "일지 원진", delta: -6, note: "원진" });
  } else if (branch === "해") {
    items.push({ label: "일지 육해", delta: 0, note: "표기만, 점수 가중 없음" });
  } else if (branch === "자형") {
    items.push({ label: "일지 자형", delta: 0, note: "표기만, 점수 가중 없음" });
  } else {
    items.push({ label: "일지 강한 합충 없음", delta: 0, note: "가점·감점 없음" });
  }
  if (year === "합") {
    score += 4;
    items.push({ label: "년지 합", delta: 4, note: "띠 합" });
  } else if (year === "충") {
    score -= 4;
    items.push({ label: "년지 충", delta: -4, note: "띠 충" });
  } else {
    items.push({ label: "년지 합충 없음", delta: 0, note: "가점·감점 없음" });
  }
  const aEl = chartA.dayElement;
  const bEl = chartB.dayElement;
  let wx = "무";
  if (PRODUCE[aEl] === bEl || PRODUCE[bEl] === aEl) {
    score += 6;
    wx = "상생";
    items.push({ label: "오행 상생", delta: 6, note: `${aEl}↔${bEl}` });
  } else if (CONTROL[aEl] === bEl || CONTROL[bEl] === aEl) {
    score -= 4;
    wx = "상극";
    items.push({ label: "오행 상극", delta: -4, note: `${aEl}↔${bEl}` });
  } else {
    items.push({ label: "오행 상생·상극 아님", delta: 0, note: `${aEl}·${bEl}` });
  }
  const raw = score;
  score = Math.max(12, Math.min(97, Math.round(score)));
  return {
    score,
    raw,
    clamped: raw !== score,
    stem: stem || "",
    branch: branch || "",
    year: year || "",
    flags,
    wx: wx === "무" ? "" : wx,
    produceDir:
      PRODUCE[aEl] === bEl ? `${aEl}생${bEl}` : PRODUCE[bEl] === aEl ? `${bEl}생${aEl}` : "",
    controlDir:
      CONTROL[aEl] === bEl ? `${aEl}극${bEl}` : CONTROL[bEl] === aEl ? `${bEl}극${aEl}` : "",
    tenAB: tenGod(chartA.dayStem, chartB.dayStem),
    tenBA: tenGod(chartB.dayStem, chartA.dayStem),
    items,
  };
}

function scoreTone(a, b) {
  const d = Number(a) - Number(b);
  if (d >= 8) return "한 사람은 속도가 나고 한 사람은 숨 고르기가 먼저입니다.";
  if (d <= -8) return "한 사람은 정리를 원하고 한 사람은 밀어 보고 싶어 합니다.";
  return "온도가 비슷해, 같은 날 큰일을 겹치면 둘 다 지칩니다.";
}

function relEasy(rel) {
  if (!rel || rel === "무") return "뚜렷한 합·충이 확인되지 않음";
  if (rel === "합") return "합";
  if (rel === "충") return "충";
  if (rel === "원진") return "원진";
  if (rel === "해") return "육해";
  if (rel === "자형") return "자형";
  return String(rel);
}

function ira(word) {
  const w = String(word || "");
  if (!w) return "";
  return `${w}${hasBatchim(w) ? "이라" : "라"}`;
}

const PRODUCE_LIFE = {
  목생화: {
    from: "시작·제안",
    to: "표현·연결",
    line: "먼저 방향을 잡는 쪽이 말과 온기를 키웁니다.",
  },
  화생토: {
    from: "표현·연결",
    to: "안정·정리",
    line: "드러내는 쪽이 한곳을 지키는 쪽을 키웁니다.",
  },
  토생금: {
    from: "안정·정리",
    to: "마감·기준",
    line: "담아 주는 쪽이 깎고 고르는 쪽을 키웁니다.",
  },
  금생수: {
    from: "마감·기준",
    to: "흐름·적응",
    line: "규칙을 잡는 쪽이 유연하게 움직이는 쪽을 키웁니다.",
  },
  수생목: {
    from: "흐름·정리",
    to: "시작·성장",
    line: "받치는 쪽이 먼저 움직이는 쪽을 키웁니다.",
  },
};

function produceNames(chartA, chartB, nA, nB, produceDir) {
  if (!produceDir || !produceDir.includes("생")) return null;
  const [fromEl, toEl] = produceDir.split("생");
  const fromName = chartA.dayElement === fromEl ? nA : chartB.dayElement === fromEl ? nB : "";
  const toName = chartA.dayElement === toEl ? nA : chartB.dayElement === toEl ? nB : "";
  if (!fromName || !toName || fromName === toName) return null;
  return { fromEl, toEl, fromName, toName, meta: PRODUCE_LIFE[produceDir] || null };
}

function produceLifeCopy(chartA, chartB, nA, nB, produceDir) {
  const roles = produceNames(chartA, chartB, nA, nB, produceDir);
  if (!roles) return produceDir ? `오행은 ${ira(produceDir)} 한쪽이 움직이면 다른 쪽이 힘을 얻기 쉽습니다.` : "";
  const { fromName, toName, meta, fromEl, toEl } = roles;
  const head = `오행은 ${fromEl}생${toEl}입니다.`;
  if (!meta) return `${head} ${fromName} 쪽이 움직이면 ${toName} 쪽이 힘을 얻기 쉽습니다.`;
  const fromEnd = [...meta.from].pop();
  const toEnd = [...meta.to].pop();
  const fromIga = hasBatchim(fromEnd) ? "이" : "가";
  const toEul = hasBatchim(toEnd) ? "을" : "를";
  return `${head} ${fromName}의 ${meta.from}${fromIga} ${toName}의 ${meta.to}${toEul} 키우는 흐름입니다. ${meta.line}`;
}

function tenAsSeenBy(viewerName, otherName, god) {
  const g = god || "특수 십성이 두드러지지 않음";
  return `${eun(otherName)} ${viewerName}에게 ${g}`;
}

function dayStyle(chart) {
  const el = chart?.dayElement;
  if (el === "금" || el === "토") return "일정과 숫자를 먼저 확인하는 결";
  if (el === "화" || el === "목") return "말과 분위기를 먼저 살피는 결";
  return "흐름과 타이밍을 보고 움직이는 결";
}

function gzKoOf(gan, zhi) {
  if (!gan || !zhi) return "—";
  return koGz(`${gan}${zhi}`) || `${gan}${zhi}`;
}

function tenOfYear(chart, row) {
  return tenGod(chart?.dayStem, row?.gan) || "";
}

function branchOfYear(chart, row) {
  return relEasy(branchRelation(chart?.dayBranch, row?.zhi));
}

function cycleAt(cycles, year) {
  return (cycles || []).find((c) => Number(c.startYear) <= year && Number(c.endYear) >= year) || null;
}

function personalTopicLabel(html) {
  const h2 = decodeTocText(String(html).match(/<h2>([^<]+)<\/h2>/)?.[1] || "");
  const t = `${h2} ${String(html).slice(0, 500)}`;
  if (/재물/.test(t)) return "재물운";
  if (/직업|직장|이직|승진/.test(t)) return "직업운";
  if (/사업|창업|개업/.test(t)) return "사업운";
  if (/건강/.test(t)) return "건강운";
  if (/가족|인간관계|부부·가족/.test(t)) return "가족운 및 인간관계";
  if (/동양 10대/.test(t)) return "동양 10대 역학";
  if (/서양 점성학/.test(t)) return "서양 점성학";
  if (/대운/.test(t)) return "현재 대운과 앞으로의 흐름";
  if (/향후 10년|10년 세운/.test(t)) return "향후 10년 세운";
  if (/신년/.test(t)) return "신년운세";
  if (/월별|1~12월|1~6월 운세|7~12월 운세/.test(t)) return "월별 운세";
  if (/생활 조언/.test(t)) return "생활 조언";
  return "";
}

function retagPersonal(pages, part, name) {
  const seenTopic = new Set();
  return pages.map((html) => {
    let out = String(html).replace(
      /천기노트 \| [^<]*님 맞춤 리포트/,
      `천기노트 | ${esc(name)}님 맞춤 리포트`,
    );
    out = out.replace(/<h2>([^<]+)<\/h2>/, (_, t) => {
      const raw = decodeTocText(t).replace(/^제[1-8]부\s*·\s*/, "");
      const title = raw.includes(name) ? raw : `${name} · ${raw}`;
      return `<h2>${esc(title)}</h2>`;
    });
    const topic = personalTopicLabel(out);
    if (/data-toc-part=/.test(out)) {
      out = out.replace(/data-toc-part="[^"]*"/g, `data-toc-part="${esc(part)}"`);
      out = out.replace(/data-toc-title="([^"]*)"/g, (_, t) => {
        let title = decodeTocText(t).replace(/^제[1-8]부\s*·\s*/, "");
        if (topic) title = `${name} · ${topic}`;
        else if (!title.includes(name)) title = `${name} · ${title}`;
        return `data-toc-title="${esc(title)}"`;
      });
    } else if (topic && !seenTopic.has(topic)) {
      out = out.replace(
        /<div class="page([^"]*)"/,
        `<div class="page$1" data-toc-part="${esc(part)}" data-toc-title="${esc(`${name} · ${topic}`)}"`,
      );
    }
    if (topic) seenTopic.add(topic);
    return out;
  });
}

const TG_EASY = {
  비견: "나와 비슷한 힘을 나누는 역할",
  겁재: "몫을 나누느라 실랑이 나기 쉬운 역할",
  식신: "만들어 나누는 역할",
  상관: "말과 아이디어가 앞서는 역할",
  정재: "차곡차곡 쌓는 재물 역할",
  편재: "기회·큰 판의 재물 역할",
  정관: "마감·이름·책임이 붙는 역할",
  편관: "갑작스러운 압박이 붙는 역할",
  정인: "배움·도움·문서가 붙는 역할",
  편인: "혼자 정리한 경험이 붙는 역할",
};

function godEasy(god) {
  if (!god) return "";
  return TG_EASY[god] ? `${god}(${TG_EASY[god]})` : god;
}

function natalFactInner(reading, analysisYear) {
  const n = reading.displayName;
  const c = reading.chart;
  const wx = wxCounts(c);
  const ys = yongsinSummary(c);
  const cyc = cycleAt(c?.daYun?.cycles || [], analysisYear);
  const yRow = (reading.tenYear?.years || []).find((x) => Number(x.year) === Number(analysisYear));
  const gods = (c?.pillars || []).map((p) => p.shiShen).filter((g) => g && g !== "일원");
  const uniqueGods = [...new Set(gods)].map(godEasy).join(" · ");
  return (
    p(
      `${n} 네 기둥은 ${gzLine(c)}입니다. 중심 글자(일간)는 ${c.dayMasterKo}${c.dayElement}이고, 명식표 형세는 ${strengthPhrase(c.strength?.label)}입니다.`,
    ) +
    p(
      `글자 수는 목 ${wx.목} · 화 ${wx.화} · 토 ${wx.토} · 금 ${wx.금} · 수 ${wx.수}입니다. 도움 기운 후보는 ${ys.yong || "—"}입니다.`,
    ) +
    p(`${eun(n)} ${dayStyle(c)}입니다. 원국에서 두드러진 십성은 ${uniqueGods || "뚜렷하지 않음"}입니다.`) +
    p(
      `지금 대운은 ${cyc ? `${cyc.gzKo || cyc.gz} (${cyc.startYear}~${cyc.endYear})` : "표의 해당 칸"}입니다. ${analysisYear}년 세운 ${yRow?.gzKo || ""} 종합 ${yRow?.score ?? "—"}점, 재물 ${yRow?.wealth?.score ?? "—"}점, 직업 ${yRow?.career?.score ?? "—"}점, 사람 ${yRow?.love?.score ?? "—"}점입니다. ${n}의 숫자는 흐름을 나누는 참고입니다. ${scoreCounsel(yRow?.score, { slot: "answer", seed: analysisYear }).line}`,
    )
  );
}

function monthKeyTable(reading, analysisYear) {
  const months = reading.yearFortune?.byYear?.[analysisYear]?.months || [];
  if (!months.length) return "";
  const n = reading.displayName;
  const rows = months
    .map((m) => {
      const gz = gzKoOf(m.gan, m.zhi);
      return `<tr><td>${m.month}월</td><td>${esc(gz)}</td><td>${esc(godEasy(m.tg) || "—")}</td><td>${esc(relEasy(m.relDay))}</td><td>${m.score ?? "—"}</td></tr>`;
    })
    .join("");
  return (
    `<table class="data-table"><caption class="visual-caption">${esc(n)} ${analysisYear}년 절입 월주(이 사람 일간 기준)</caption><thead><tr><th>월</th><th>월주</th><th>십성</th><th>일지</th><th>종합</th></tr></thead><tbody>${rows}</tbody></table>` +
    p("위 숫자는 이 사람 일간과 절입 월주로만 계산했습니다. 사건이 생긴다는 뜻이 아닙니다.")
  );
}

function yearKeyTable(reading, analysisYear) {
  const years = (reading.tenYear?.years || []).slice(0, 10);
  if (!years.length) return "";
  const n = reading.displayName;
  const rows = years
    .map((row) => {
      const gz = row.gzKo || gzKoOf(row.gan, row.zhi);
      const tg = tenOfYear(reading.chart, row);
      return `<tr><td>${row.year}</td><td>${esc(gz)}</td><td>${esc(godEasy(tg) || "—")}</td><td>${row.score ?? "—"}</td><td>${row.wealth?.score ?? "—"}</td><td>${row.career?.score ?? "—"}</td><td>${row.love?.score ?? "—"}</td></tr>`;
    })
    .join("");
  return (
    `<table class="data-table"><caption class="visual-caption">${esc(n)} ${analysisYear}~${analysisYear + 9}년 세운(이 사람 일간 기준)</caption><thead><tr><th>해</th><th>세운</th><th>십성</th><th>종합</th><th>재물</th><th>직업</th><th>사람</th></tr></thead><tbody>${rows}</tbody></table>` +
    p("해마다 간지·십성·점수가 다릅니다. 점수가 높아도 서두르지 말고, 낮아도 일상을 접지 마세요.")
  );
}

function stripSharedGlossary(html) {
  return String(html)
    .replace(/<table class="gloss-table"[\s\S]*?<\/table>/gi, "")
    .replace(/<p class="gloss-note">[\s\S]*?<\/p>/gi, "")
    .replace(/<h3[^>]*>오행\(목·화·토·금·수\) 한눈에 보기<\/h3>/gi, "");
}

function scoreBand(n) {
  const s = Number(n);
  if (!Number.isFinite(s)) return "mid";
  if (s >= 70) return "high";
  if (s <= 45) return "low";
  return "mid";
}

function maxElement(wx) {
  return Object.entries(wx || {}).sort((a, b) => b[1] - a[1])[0] || ["—", 0];
}

function topicLifeCopy(reading, topic, analysisYear) {
  const n = reading.displayName;
  const c = reading.chart;
  const y = (reading.tenYear?.years || []).find((x) => Number(x.year) === Number(analysisYear));
  const wx = wxCounts(c);
  const ys = yongsinSummary(c);
  const cyc = cycleAt(c?.daYun?.cycles || [], analysisYear);
  const dae = cyc ? `${cyc.gzKo || cyc.gz}` : "해당 칸";
  const [el, elN] = maxElement(wx);
  const style = dayStyle(c);
  const stem = `${c.dayMasterKo}${c.dayElement}`;
  const yearP = c.pillars?.[0] || {};
  const monthP = c.pillars?.[1] || {};
  const dayP = c.pillars?.[2] || {};
  const yearGz = yearP.gzKo || yearP.gz || "—";
  const monthGz = monthP.gzKo || monthP.gz || "—";
  const dayGz = dayP.gzKo || dayP.gz || "—";
  const wealth = y?.wealth?.score;
  const career = y?.career?.score;
  const love = y?.love?.score;
  const wBand = scoreBand(wealth);
  const cBand = scoreBand(career);
  const lBand = scoreBand(love);

  if (topic === "재물운" || topic === "재물운과 돈의 흐름") {
    const act =
      wBand === "high"
        ? "들어오는 칸이 보여도 나가는 날짜를 먼저 잠그세요."
        : wBand === "low"
          ? "큰 지출보다 고정 청구와 이체일만 맞추세요."
          : "들어오고 나가는 칸을 같은 주에 두고 한도만 지키세요.";
    return (
      p(
        `${eun(n)} 일간 ${stem}, 년주 ${yearGz} · 월주 ${monthGz}입니다. 명식표 ${strengthPhrase(c.strength?.label)}이고 ${analysisYear}년 재물 세운 ${wealth ?? "—"}점이라 ${act}`,
      ) +
      p(
        `${n} 도움 기운 후보는 ${ys.yong || "—"}이고, 글자가 가장 많은 오행은 ${el}(${elN}자)입니다. 대운 ${dae}·일지 ${dayGz}에서는 청구·입금 확인을 같은 메모에 두세요. ${scoreCounsel(wealth, { voice: "wealth", slot: "answer", seed: analysisYear }).line}`,
      )
    );
  }
  if (topic === "사업운") {
    const act =
      cBand === "high"
        ? "거래처 한 곳과 고정비 숫자만 분명히 맞추세요."
        : cBand === "low"
          ? "새 확장보다 지금 매출과 나가는 돈을 먼저 적으세요."
          : "고객 확보와 큰 투자를 같은 주에 겹치지 마세요.";
    return (
      p(
        `${n} 월주 ${monthGz} 십성 ${godEasy(monthP.shiShen) || "—"}입니다. 년주 ${yearGz} · 일간 ${stem}이며 ${analysisYear}년 직업 세운 ${career ?? "—"}점이라 ${act}`,
      ) +
      p(`${eun(n)} ${style}이라, 자금·고객·고정비를 한 장에 맞추세요. ${scoreCounsel(career, { voice: "business", slot: "answer", seed: analysisYear }).line}`)
    );
  }
  if (topic === "직업운") {
    const act =
      cBand === "high"
        ? "맡은 일의 성과 하나만 분명히 보여 주세요."
        : cBand === "low"
          ? "새 자리보다 지금 일의 인수인계 목록을 먼저 적으세요."
          : "평가와 집안 큰일을 같은 주에 겹치지 마세요.";
    return (
      p(
        `${n} 월주 ${monthGz} 십성 ${godEasy(monthP.shiShen) || "—"}입니다. 년주 ${yearGz} · 일간 ${stem}이며 ${analysisYear}년 직업 세운 ${career ?? "—"}점이라 ${act}`,
      ) +
      p(`${eun(n)} ${style}이라, 보고는 짧게 하고 기한은 날짜로 남기세요. ${scoreCounsel(career, { voice: "workplace", slot: "answer", seed: analysisYear }).line}`)
    );
  }
  if (topic === "건강운") {
    const tilt =
      el === "화"
        ? "말이 많아지는 날에는 수면 시각을 먼저 지키세요."
        : el === "수"
          ? "흐름이 빠를수록 끼니 시간을 비우지 마세요."
          : el === "목"
            ? "벌리기 전에 쉬는 칸을 하루 남겨 두세요."
            : el === "금"
              ? "마감을 몰아넣지 말고 점검 날을 나누세요."
              : "한곳에 오래 앉아 있으면 스트레칭만 짧게 하세요.";
    return (
      p(`${n} 오행 글자 수는 목 ${wx.목} · 화 ${wx.화} · 토 ${wx.토} · 금 ${wx.금} · 수 ${wx.수}입니다. 가장 많은 쪽은 ${el}입니다.`) +
      p(`${eun(n)} 일간 ${stem}이라 ${tilt} 치우친 오행은 생활 리듬 참고이며 질병 진단이 아닙니다.`)
    );
  }
  if (topic === "가족운 및 인간관계") {
    const dayZ = c.pillars?.[2]?.zhiKo || c.dayBranch || "—";
    const act =
      lBand === "high"
        ? "만남·양가 일정은 하나만 길게 두고 끝 시각을 정하세요."
        : lBand === "low"
          ? "짧은 안부만 남기고, 긴 이야기는 요일을 정해 두세요."
          : "대화는 10분, 부탁은 한 가지로 줄이세요.";
    return (
      p(`${n} 일지(배우자·생활 자리)는 ${dayZ} · 년주 ${yearGz}입니다. ${analysisYear}년 사람 세운 ${love ?? "—"}점이라 ${act}`) +
      p(`${eun(n)} ${style}입니다. 이별·결혼을 예고하지 않습니다.`)
    );
  }
  if (topic === "타고난 본원" || topic === "성격") {
    return natalFactInner(reading, analysisYear);
  }
  if (topic === "서양 점성학") {
    const w = westernForReport(reading, {
      localImprovedIntegration: true,
      birthPlaceId: reading.birthPlaceId || reading.chart?.birthPlaceId,
    });
    return p(
      `${n} 지심 기준 태양 ${w.sun?.name || "미확정"} · 달 ${w.moon?.name || "미확정"} · 상승 ${w.rising?.name || "미확정"}입니다. 겉으로 밀고 싶은 목표, 지쳤을 때 쉬는 방식, 첫인상의 참고이며 성격 전체를 단정하지 않습니다.`,
    );
  }
  if (topic === "현재 대운과 앞으로의 흐름" || topic === "향후 10년 세운") {
    return p(
      `${n} 지금 대운은 ${dae}${cyc ? ` (${cyc.startYear}~${cyc.endYear})` : ""}입니다. ${analysisYear}년 세운 ${y?.gzKo || ""} 종합 ${y?.score ?? "—"}점입니다. 대운이 바뀐다고 사건이 난다는 뜻이 아닙니다.`,
    );
  }
  return p(`${n} 일간 ${stem} · ${gzLine(c)}만 이 장에 적용합니다.`);
}

function stripGenericPads(html) {
  const drop =
    /이 장에서는 다섯 기운|월주는 직장·바깥에서의 첫인상|집 안 기운\(년주\)과 내 중심|지장간이 여러 개면|승진, 채용, 자격처럼 이름이 붙는 기회|압박과 책임, 갑작스러운 보직|맡은 일의 마감과 역할 정리를 하나씩 열 수 있는 10년|지금은 돈이 한꺼번에 늘어날지보다|보증·당일 큰 송금·말로만 한 돈 약속|좋은 소식일수록 금액·날짜·역할을 문장으로|큰돈은 구두 약속이 아니라 문서와 함께|씀씀이가 빨라지기 쉬우니, 생활비는 날짜를 먼저|취업과 승진은 자리와 자격이 열리는 해|나가서 사람을 만나는 동선은 집의 열린 쪽|아래 ‘맞춤 학과·전공 추천’|목이 마르면 미지근한 차를 마시고|6월에는 손님 반응을 작게 시험|6월에는 들어올 돈의 날짜를 확인하고|한 번에 키우기보다, 그 기운이 들어오는 해·달|숨 고를 해가 있으면 새 일정보다 쉬는 날|마음이 급할수록 오늘 할 수 있는 작은 일 하나만|점수가 높은 달과 속도를 낮출 달만 활동|그 사이에 있는 달에도 이미 정한 일과 일상은 평소처럼|어느 달이든 질문하신 일의 결과를 확정|달은 이 질문의 흐름으로만 골랐고|활동을 멈추라는 뜻이 아니라, 이미 정한 일|새 일정과 큰 결정은 하루 여유를 두고|준비된 일 하나를 진행하기 쉬운 참고이며|도움 기운 중 모자란 쪽과 명식 전체|세상을 대하는 기본 태도의 참고이며|재물에서 기대할 부분은 입금 날짜가 보이는 달입니다|일에서 기대할 부분은 보고·마감이 모이는 달입니다|사업에서 기대할 부분은 장부와 역할이 맞는 달입니다|건강에서 기대할 부분은 생활 리듬이 무너지지 않는 달입니다|가족에서 기대할 부분은 짧은 연락과 약속 날짜가 겹치지 않는 주입니다|직업 장에서는 자리·책임의 힘과 배움·실력을 드러내는 힘|천간에 정관·편관이 없어도, 지장간에 있으면|지금은 「직장·이직·승진운」에 한정해|지금은 「재물|명식·십성 근거 직업 장에서는|오행을 모두 나열하기보다, 이번 분기에|건강 장에서는 오행의 치우침을 수면|사업 장에서는 판을 키우는 힘과 계약/;
  return String(html).replace(/<p(\s[^>]*)?>([\s\S]*?)<\/p>/g, (full, _a, inner) => {
    const text = String(inner).replace(/<[^>]+>/g, "");
    if (drop.test(text)) return "";
    return full;
  });
}

function enrichPersonalPages(pages, reading, analysisYear, part = "") {
  const n = reading.displayName;
  const fact = natalFactInner(reading, analysisYear);
  const monthTbl = monthKeyTable(reading, analysisYear);
  const yearTbl = yearKeyTable(reading, analysisYear);
  let factOnce = false;
  let monthOnce = false;
  let yearOnce = false;
  return pages.map((html) => {
    let out = stripSharedGlossary(html);
    const topic = personalTopicLabel(out);
    const hasToc = /data-toc-title=/.test(out);
    if (hasToc && !factOnce && /본원|타고난/.test(`${topic} ${out}`)) {
      out = out.replace(/(<div class="dense[^"]*">)/, `$1${card(`${n} 원국으로만 읽는 장`, fact)}`);
      factOnce = true;
    } else if (hasToc && topic && topic !== "생활 조언") {
      out = out.replace(
        /(<div class="dense[^"]*">)/,
        `$1${card("이 명식의 계산", topicLifeCopy(reading, topic, analysisYear))}`,
      );
    }
    if (!monthOnce && (/월별 운세/.test(topic || "") || /월별 운세|1~12월|1~6월 운세/.test(out)) && monthTbl) {
      if (part && !/data-toc-title=/.test(out)) {
        out = out.replace(
          /<div class="page([^"]*)"/,
          `<div class="page$1" data-toc-part="${esc(part)}" data-toc-title="${esc(`${n} · 월별 운세`)}"`,
        );
      }
      out = out.replace(/(<div class="dense[^"]*">)/, `$1${monthTbl}`);
      monthOnce = true;
    }
    if (!yearOnce && (/향후 10년/.test(topic || "") || /10년 세운/.test(out)) && yearTbl) {
      out = out.replace(/(<div class="dense[^"]*">)/, `$1${yearTbl}`);
      yearOnce = true;
    }
    const months = reading.yearFortune?.byYear?.[analysisYear]?.months || [];
    for (const mo of months) {
      const gz = gzKoOf(mo.gan, mo.zhi);
      const line = `${n} ${analysisYear}년 ${mo.month}월 월주 ${gz} · 십성 ${godEasy(mo.tg) || "두드러지지 않음"} · 종합 ${mo.score ?? "—"}점`;
      const re = new RegExp(`${mo.month}월 이 달의 12운성[^<]{0,80}`, "g");
      out = out.replace(re, line);
    }
    out = stripGenericPads(out);
    return out;
  });
}

function buildFrontPages(readingA, readingB, readingCompat, kind, analysisYear, pairLabel) {
  const k = KIND_COPY[kind];
  const ysA = yongsinSummary(readingA.chart);
  const ysB = yongsinSummary(readingB.chart);
  const wxA = wxCounts(readingA.chart);
  const wxB = wxCounts(readingB.chart);
  const explained = explainCompatibility(readingA.chart, readingB.chart);
  const pages = [];

  pages.push(
    relPage(
      pairLabel,
      [
        head("제1부 두 사람의 출생정보 및 명식 비교", "제1부"),
        card(
          `${k.label} 기준으로 읽습니다`,
          p(`신청 관계는 ${k.label}입니다. ${k.closeLead}`) +
            p(
              `${gwa(readingA.displayName)} ${readingB.displayName}의 이름·생년월일·명식은 장 제목에 구분해 두었습니다.`,
            ) +
            p("궁합 점수와 세운 숫자는 결혼·이혼·질병·재산·미래 사건을 맞히는 값이 아닙니다."),
        ),
        card(
          "구성과 계산 안내",
          p(
            `제2부는 ${readingA.displayName} 개인 종합, 제3부는 ${readingB.displayName} 개인 종합, 제4부부터는 관계만 봅니다.`,
          ) +
            p(`운세 분석 기준연도는 ${analysisYear}년입니다. 원국과 평생 대운 표의 고정 정보는 바뀌지 않습니다.`) +
            p(
              "서양 점성학은 출생지 시각을 반영한 지심으로 계산합니다. 예전에 쓰던 근사 별자리와 달·상승이 다를 수 있습니다. 성격 전체를 별자리 하나로 단정하지 않습니다.",
            ),
        ),
      ].join(""),
      "keep-apart",
      "제1부",
      "두 사람의 출생정보 및 명식 비교",
    ),
  );

  pages.push(
    relPage(
      pairLabel,
      [
        head("출생정보와 명식표", "제1부"),
        card(
          readingA.displayName,
          p(
            `${readingA.displayName} · ${readingA.chart.genderLabel || ""} · ${readingA.chart.solarText || ""} · ${readingA.chart.hourUnknown ? "출생시간 미입력" : `출생시간 ${readingA.chart.clock || ""}`} · 출생지 ${placeOf(readingA)}`,
          ) + natalTable(readingA.displayName, readingA.chart),
        ),
        card(
          readingB.displayName,
          p(
            `${readingB.displayName} · ${readingB.chart.genderLabel || ""} · ${readingB.chart.solarText || ""} · ${readingB.chart.hourUnknown ? "출생시간 미입력" : `출생시간 ${readingB.chart.clock || ""}`} · 출생지 ${placeOf(readingB)}`,
          ) + natalTable(readingB.displayName, readingB.chart),
        ),
      ].join(""),
      "keep-apart",
      "제1부",
      "출생정보와 명식표",
    ),
  );

  const wxRow = ["목", "화", "토", "금", "수"]
    .map((el) => `<tr><td>${el}</td><td>${wxA[el]}</td><td>${wxB[el]}</td></tr>`)
    .join("");
  pages.push(
    relPage(
      pairLabel,
      [
        head("오행·십성·용신·희신 비교", "제1부"),
        `<table class="data-table"><caption class="visual-caption">오행 글자 수(시주 미상은 제외)</caption><thead><tr><th>오행</th><th>${esc(readingA.displayName)}</th><th>${esc(readingB.displayName)}</th></tr></thead><tbody>${wxRow}</tbody></table>`,
        card(
          "일간과 형세",
          p(
            `${eun(readingA.displayName)} ${dayMasterPhrase(readingA.chart.dayMasterKo, readingA.chart.dayElement)}이고 명식표 형세는 ${strengthPhrase(readingA.chart.strength?.label)}입니다. 글자 개수 기준이며 확정이 아닙니다.`,
          ) +
            p(
              `${eun(readingB.displayName)} ${dayMasterPhrase(readingB.chart.dayMasterKo, readingB.chart.dayElement)}이고 명식표 형세는 ${strengthPhrase(readingB.chart.strength?.label)}입니다.`,
            ),
        ),
        card(
          "명식표 용신·희신과 억부 후보",
          p(
            `명식표 용신 칸은 도움 기운 묶음의 첫째입니다. ${readingA.displayName} 용신 후보 ${ysA.yong}, 희신 묶음 ${ysA.hee}, 기신 ${ysA.gi}.`,
          ) +
            p(`${readingB.displayName} 용신 후보 ${ysB.yong}, 희신 묶음 ${ysB.hee}, 기신 ${ysB.gi}.`) +
            p(ysA.layerNote) +
            p(
              `억부 후보는 일간이 약한지 강한지로 고른 오행입니다. ${readingA.displayName} 도움 기운 ${favorBundlePhrase((readingA.chart.strength?.favorable || []).join("·"))}, ${readingB.displayName} 도움 기운 ${favorBundlePhrase((readingB.chart.strength?.favorable || []).join("·"))}. 두 층을 한 글자로 맞추지 않습니다.`,
            ),
        ),
      ].join(""),
      "",
      "제1부",
      "오행·십성·용신·희신 비교",
    ),
  );

  const itemRows = explained.items
    .map((it) => `<tr><td>${esc(it.label)}</td><td>${it.delta > 0 ? `+${it.delta}` : it.delta}</td><td>${esc(it.note)}</td></tr>`)
    .join("");
  const liveScore = readingCompat.compat?.score;
  const mismatch =
    liveScore != null && Number(liveScore) !== Number(explained.score)
      ? p(
          `종합 궁합 참고 점수는 ${liveScore}점입니다. 같은 산식으로 다시 더한 값은 ${explained.score}점이라, 표기는 계산 결과를 그대로 둡니다.`,
        )
      : p(
          `종합 궁합 참고 점수는 ${liveScore ?? explained.score}점(${readingCompat.compat?.level || "평"})입니다. 아래 항목을 더한 값이며, 관계 성공 확률이 아닙니다.`,
        );

  pages.push(
    relPage(
      pairLabel,
      [
        head("궁합 점수의 계산 근거", "제1부"),
        mismatch,
        `<table class="data-table"><caption class="visual-caption">가산 항목(기본 62점, 점수 산정 범위 12~97점)</caption><thead><tr><th>항목</th><th>가감</th><th>근거</th></tr></thead><tbody>${itemRows}</tbody></table>`,
        card(
          "일간·일지·천간·지지",
          p(
            `일간 합충은 ${relEasy(explained.stem)}입니다. ${readingA.displayName} 일간 ${readingA.chart.dayMasterKo || readingA.chart.dayStem}(${readingA.chart.dayElement}), ${readingB.displayName} 일간 ${readingB.chart.dayMasterKo || readingB.chart.dayStem}(${readingB.chart.dayElement}).`,
          ) +
            p(
              explained.produceDir
                ? produceLifeCopy(
                    readingA.chart,
                    readingB.chart,
                    readingA.displayName,
                    readingB.displayName,
                    explained.produceDir,
                  )
                : explained.controlDir
                  ? `오행은 ${ira(explained.controlDir)} 관심이 잔소리로 들릴 수 있습니다. 영역을 나누면 관리가 됩니다.`
                  : "일간 오행은 상생·상극이 뚜렷하지 않아, 생활 습관이 관계를 더 가릅니다.",
            ) +
            p(
              `일지 합충은 ${relEasy(explained.branch)}입니다. 지지의 합·충·형·해는 한집 리듬에 더 가깝습니다. 육해·자형은 표기만 하고 점수에 더하지 않습니다.`,
            ) +
            p(
              `십성으로 보면 ${tenAsSeenBy(readingB.displayName, readingA.displayName, explained.tenBA)}입니다. ${tenAsSeenBy(readingA.displayName, readingB.displayName, explained.tenAB)}입니다. 십성은 역할 힌트이며 우열 점수가 아닙니다.`,
            ),
        ),
        card(
          "점수의 의미",
          p("이 숫자는 전통 역학에서 합·충·오행을 한 줄로 접은 참고 지표입니다. 실제 관계의 성공·실패 확률이 아니며, 세부 축 점수를 따로 만들지는 않았습니다."),
        ),
      ].join(""),
      "keep-apart",
      "제1부",
      "궁합 점수의 계산 근거",
    ),
  );

  return pages;
}

function deepTopicPages(readingA, readingB, explained, kind, pairLabel) {
  const k = KIND_COPY[kind];
  const nA = readingA.displayName;
  const nB = readingB.displayName;
  const ysA = yongsinSummary(readingA.chart);
  const ysB = yongsinSummary(readingB.chart);
  const aptA = (readingA.dashboard?.topics || []).find((t) => t.id === "aptitude") || {};
  const aptB = (readingB.dashboard?.topics || []).find((t) => t.id === "aptitude") || {};
  const styleA = dayStyle(readingA.chart);
  const styleB = dayStyle(readingB.chart);
  const wxLine = explained.produceDir
    ? produceLifeCopy(readingA.chart, readingB.chart, nA, nB, explained.produceDir)
    : explained.controlDir
      ? ira(explained.controlDir)
      : "상생·상극이 뚜렷하지 않은 흐름";
  const topics = [
    {
      title: "타고난 성격과 서로의 장단점",
      basis: `${nA} 일간 ${readingA.chart.dayMasterKo}${readingA.chart.dayElement} · 용신 후보 ${ysA.yong}. ${nB} 일간 ${readingB.chart.dayMasterKo}${readingB.chart.dayElement} · 용신 후보 ${ysB.yong}. 일간 합충은 ${relEasy(explained.stem)}입니다. ${wxLine}`,
      easy: `${eun(nA)} ${styleA}입니다. ${eun(nB)} ${styleB}입니다. ${aptA.nature?.trait || ""} ${aptB.nature?.trait || ""}`.trim(),
      diff: `${eun(nA)} ${aptA.nature?.slip || "할 일을 먼저 밀고"}, ${eun(nB)} ${aptB.nature?.slip || "분위기부터 살피기"} 쉽습니다. 성격 검사가 아니라 일간 오행 경향입니다.`,
      complement: explained.produceDir
        ? "상생은 우열이 아니라, 한 사람의 움직임이 다른 사람의 힘이 되기 쉽다는 뜻입니다."
        : "역할이 겹치지 않게 나누면 서로 빈칸을 메웁니다.",
      practice: "이번 주 각자 잘 하는 일 하나만 맡기세요. 성격을 고치라는 뜻이 아닙니다.",
    },
    {
      title: "애정 표현 방식과 정서적 교감",
      basis: `일지는 ${relEasy(explained.branch)}입니다. 한집·만남의 결은 일간에 더해 일지로 읽습니다.`,
      easy:
        explained.branch === "합"
          ? "함께 있는 시간이 편해, 말은 짧아도 온기가 남습니다."
          : explained.branch === "충"
            ? "생활 리듬이 어긋나기 쉬워, 애정은 말로 보태야 합니다."
            : "정은 있는데 표현 시점이 다를 수 있습니다. 추측보다 한 문장이 낫습니다.",
      diff: `${eun(nA)} 일을 마친 뒤에야 마음을 열고, ${eun(nB)} 먼저 안부를 묻는 편이 편할 수 있습니다. 입력된 성격 검사가 아니므로 경향만 참고합니다.`,
      complement: `${eun(nA)} ${styleA}, ${eun(nB)} ${styleB}이라 표현 속도가 다릅니다. 먼저 말하는 쪽이 이기고 지는 구조가 아닙니다.`,
      practice: "하루에 안부를 한 줄만 남기세요. 긴 해명은 다음 날로 미룹니다.",
    },
    {
      title: k.loveTitle,
      basis: `년지(띠)는 ${relEasy(explained.year)}입니다. 양가·체면 자리는 띠로 읽습니다.`,
      easy: k.closeLead,
      diff:
        kind === "married"
          ? "한 사람은 집 안 정리를, 한 사람은 바깥 일정을 더 빨리 밀어 보기 쉽습니다."
          : "만남 빈도와 휴식의 우선순위가 다를 수 있습니다.",
      complement: "한 사람이 바깥 일정을, 한 사람이 집 안 마감을 맡으면 같은 일을 두 번 하지 않습니다.",
      practice: "주간 달력에 ‘함께’ 칸과 ‘혼자’ 칸을 하나씩만 적으세요. 결혼·이별을 점수로 정하지 않습니다.",
    },
    {
      title: "갈등이 발생할 수 있는 원인",
      basis:
        explained.wx === "상극"
          ? "오행 상극이면 관심이 잔소리로 들릴 수 있습니다."
          : explained.branch === "충" || explained.stem === "충"
            ? "합충이 있으면 기준이 부딪칩니다."
            : "강한 합충이 없어도 생활 습관 차이가 갈등을 만듭니다.",
      easy: "갈등은 성격 파탄이 아니라, 같은 날 큰일을 겹칠 때 커집니다.",
      diff: `${nA}의 속도와 ${nB}의 확인이 한 저녁에 모이면 언성이 올라갑니다.`,
      complement: "확인하는 사람과 미는 사람을 같은 안건의 두 역할로 두면 충돌이 일이 됩니다.",
      practice: "다툰 날에는 잘잘못을 적지 말고, 다음 날 ‘언제·무엇을’만 적으세요.",
    },
    {
      title: "대화와 화해 방법",
      basis: "일간이 달라도 대화량은 생활 습관으로 조절됩니다. 새 점수는 만들지 않습니다.",
      easy: "화해는 긴 반성문보다 짧은 다음 약속입니다.",
      diff: `${eun(nA)} ${styleA}이라 이유를 적고 싶어 하고, ${eun(nB)} ${styleB}이라 결론부터 듣고 싶어 할 수 있습니다.`,
      complement: "말하는 차례와 적는 차례를 바꾸면 같은 성격이 도구가 됩니다.",
      practice: "타이머 10분. 한 사람은 말하고 한 사람은 적습니다. 해결책은 그다음 날에 하나만 고릅니다.",
    },
    {
      title: "재물관리 및 경제생활",
      basis: "재물 십성과 세운 재물 점수는 개인 장에 있습니다. 여기서는 역할을 나눕니다. 소득·재산은 입력되지 않아 추정하지 않습니다.",
      easy: "돈 이야기는 감정 대화와 같은 저녁에 섞지 마세요.",
      diff: `${eun(nA)} ${styleA}, ${eun(nB)} ${styleB}입니다. 소득·재산은 입력되지 않아 추정하지 않습니다.`,
      complement: "장부 담당과 실행 담당을 나누면 같은 숫자를 두 번 해석하지 않습니다.",
      practice: "월 1회 장부 날만 정하세요. 계약·투자를 점수로 권유하지 않습니다.",
    },
    {
      title: "맞벌이·생활비·저축·집안일 분담",
      basis: "맞벌이 여부는 입력 직업 상태가 직장인인지로만 참고합니다. 실제 급여는 모릅니다.",
      easy: "공동생활비·개인생활비·공동저축·비상자금을 칸으로 나누면 싸울 일이 줄어듭니다.",
      diff: "누가 더 버는지 명식으로 정하지 않습니다. 누가 날짜를 적는지만 정합니다.",
      complement: `${ysA.yong} 후보가 강한 쪽은 새는 구멍을, ${ysB.yong} 후보가 강한 쪽은 이체일을 맡기는 식으로만 참고합니다. 확정이 아닙니다.`,
      practice:
        "공동생활비는 고정 청구(주거·공과금)만, 개인생활비는 각자 카드, 공동저축은 이체일을 하나, 비상자금은 손대지 않는 통장 이름만 정하세요. 집안일은 주 3칸(식사·세탁·쓰레기)을 요일로 나눕니다.",
    },
    {
      title: "양가 부모 및 가족관계",
      basis: `년지(띠)는 ${relEasy(explained.year)}입니다. 자녀·부모 동거는 입력되지 않아 추정하지 않습니다.`,
      easy: "가족 행사는 체면보다 이동 시간과 휴식이 먼저입니다.",
      diff: "한 사람은 참석을 예의로, 한 사람은 휴식을 예의로 읽기 쉽습니다.",
      complement: "참석 길이와 휴식 길이를 미리 나누면 예의 싸움이 일정 싸움으로 바뀝니다.",
      practice: "한 달에 양가 일정은 한 집만 길게, 다른 집은 짧게. 질병·상속은 말하지 않습니다.",
    },
    {
      title: "서로에게 도움이 되는 부분",
      basis: explained.produceDir
        ? (() => {
            const r = produceNames(readingA.chart, readingB.chart, nA, nB, explained.produceDir);
            return r
              ? `${r.fromName} 쪽이 움직이면 ${r.toName} 쪽이 힘을 얻기 쉬운 ${explained.produceDir}입니다.`
              : `${explained.produceDir} 상생은 역할 힌트입니다.`;
          })()
        : "상생이 없어도 역할이 겹치지 않으면 도움이 됩니다.",
      easy: `${nA}의 추진과 ${nB}의 정리는 같은 일이 아니라 이어지는 일입니다.`,
      diff: "도움이 잔소리가 되지 않게, 부탁은 한 가지만 적으세요.",
      complement: `${tenAsSeenBy(nB, nA, explained.tenBA)}입니다. ${tenAsSeenBy(nA, nB, explained.tenAB)}입니다. 우열이 아니라 역할 힌트입니다.`,
      practice: "이번 주 서로에게 부탁할 일 하나씩. 평가 문장은 적지 않습니다.",
    },
    {
      title: "장기적으로 관계를 유지하기 위한 생활 조언",
      basis: "대운은 10년 호흡, 세운은 한 해 호흡입니다. 평생 사건을 예고하지 않습니다.",
      easy: k.closeLead,
      diff: "속도가 다른 해에는 목표를 반으로 나누세요.",
      complement: "대운은 10년, 세운은 한 해입니다. 두 호흡을 한 사건으로 합치지 마세요.",
      practice: "매년 초에 역할표만 다시 씁니다. 점수가 낮아도 관계를 접으라는 뜻이 아닙니다.",
    },
  ];

  return topics.map((t, i) =>
    relPage(
      pairLabel,
      head(t.title, "제4부") +
        card("명리학적 근거", p(t.basis)) +
        card("쉬운 생활 해석", p(t.easy)) +
        card("두 사람의 차이", p(t.diff)) +
        card("상호 보완점", p(t.complement || "")) +
        card("현실적인 실천 조언", p(t.practice)),
      "keep-apart",
      "제4부",
      t.title,
    ),
  );
}

const MONTH_REL = {
  married: [
    "",
    "공동생활비 이체일과 공과금 날짜만 먼저 적으세요.",
    "짧은 대화 요일을 하나 정하고, 집안일은 그 주에 한 가지만 나눕니다.",
    "봄 일정은 양가·모임 초대를 한 장에 모아 참석을 하나만 고르세요.",
    "큰 지출이 있으면 감정 대화와 같은 날에 두지 마세요.",
    "가정의 달 일정은 이동 시간과 휴식 칸을 먼저 남기세요.",
    "상반기 장부를 30분 만에 훑고, 안 맞는 칸만 고칩니다.",
    "더위가 오면 대화는 짧게, 수면 시간을 서로 지켜 주세요.",
    "휴가·이동이 있으면 역할표를 여행 전날 한 줄로 다시 씁니다.",
    "하반기 저축 이체일을 확인하고, 금액을 명식으로 정하지 마세요.",
    "가족 행사는 한 집만 길게. 나머지는 안부 문자로 줄입니다.",
    "연말 정산·모임은 날짜를 둘로 나누세요.",
    "한 해 역할표를 세 칸만 남기고 다음 해로 넘깁니다.",
  ],
  dating: [
    "",
    "만남 날짜와 끝나는 시각만 먼저 정하세요.",
    "주말 한 번이면 충분합니다. 매일 길게 붙지 마세요.",
    "봄 모임은 초대 하나만 고르세요.",
    "큰 선물·큰 약속은 하루 미뤄 서로 확인하세요.",
    "가정의 달에는 만남 길이를 짧게 두고 이동 시간을 남기세요.",
    "상반기 만남 리듬이 맞는지 30분만 돌아보세요.",
    "더위가 오면 실내 짧은 만남이나 영상 통화로 바꿔도 됩니다.",
    "휴가·이동이 있으면 다음 만남만 한 줄로 적으세요.",
    "하반기에는 만남 빈도를 한 단계만 조정하세요.",
    "가족 행사에 서로를 무리하게 넣지 마세요.",
    "연말 모임은 날짜를 둘로 나누세요.",
    "한 해 만남 리듬 세 칸만 남기고 다음 해로 넘깁니다.",
  ],
};

function yearRelPages(readingA, readingB, analysisYear, pairLabel, kind = "married") {
  const tenA = readingA.tenYear?.years || [];
  const tenB = readingB.tenYear?.years || [];
  const cyclesA = readingA.chart?.daYun?.cycles || [];
  const cyclesB = readingB.chart?.daYun?.cycles || [];
  const nA = readingA.displayName;
  const nB = readingB.displayName;
  const pages = [];
  pages.push(
    relPage(
      pairLabel,
      head("제5부 대운과 향후 10년 관계운", "제5부") +
        card(
          "지금 대운",
          p(
            `${nA}의 ${analysisYear}년 대운은 ${(() => {
              const c = cycleAt(cyclesA, analysisYear);
              return c ? `${c.gzKo || c.gz} (${c.startYear}~${c.endYear})` : "표의 해당 칸";
            })()}입니다.`,
          ) +
            p(
              `${nB}의 ${analysisYear}년 대운은 ${(() => {
                const c = cycleAt(cyclesB, analysisYear);
                return c ? `${c.gzKo || c.gz} (${c.startYear}~${c.endYear})` : "표의 해당 칸";
              })()}입니다.`,
            ) +
            p("대운이 겹친다고 같은 사건이 난다는 뜻이 아닙니다. 전환 해에는 역할표만 다시 적으세요."),
        ),
      "keep-apart",
      "제5부",
      "대운과 향후 10년 관계운",
    ),
  );

  tenA.forEach((row, i) => {
    const other = tenB.find((x) => x.year === row.year);
    const cA = cycleAt(cyclesA, row.year);
    const cB = cycleAt(cyclesB, row.year);
    const turnA = cA && Number(cA.startYear) === row.year;
    const turnB = cB && Number(cB.startYear) === row.year;
    const dLove = other ? Number(row.love?.score) - Number(other.love?.score) : 0;
    const dWealth = other ? Number(row.wealth?.score) - Number(other.wealth?.score) : 0;
    pages.push(
      relPage(
        pairLabel,
        head(`${row.year}년 관계운`, "제5부") +
          card(
            "간지와 십성",
            p(
              `${row.year}년은 ${row.gzKo || gzKoOf(row.gan, row.zhi)}입니다. ${nA}에게 이 해 천간 십성은 ${tenOfYear(readingA.chart, row) || "두드러지지 않음"}, 일지와 세운 지지는 ${branchOfYear(readingA.chart, row)}.`,
            ) +
              p(
                other
                  ? `${nB}에게 천간 십성은 ${tenOfYear(readingB.chart, other) || "두드러지지 않음"}, 일지와 세운 지지는 ${branchOfYear(readingB.chart, other)}.`
                  : `${nB}의 ${row.year}년 세운 행이 없습니다.`,
              ),
          ) +
          card(
            "대운과 합충",
            p(
              `${turnA ? `${nA} 대운이 ${row.year}년에 바뀝니다. ` : `${nA} 대운은 ${cA ? `${cA.gzKo || cA.gz} (${cA.startYear}~${cA.endYear})` : "해당 칸"}입니다. `}${turnB ? `${nB} 대운이 ${row.year}년에 바뀝니다.` : `${nB} 대운은 ${cB ? `${cB.gzKo || cB.gz} (${cB.startYear}~${cB.endYear})` : "해당 칸"}입니다.`}`,
            ) +
            (i === 0
              ? p("대운 전환은 이사·이별을 예고하지 않습니다. 역할표를 한 번 다시 적는 해로만 보세요.")
              : ""),
          ) +
          card(
            "흐름의 차이",
            p(
              `${nA} 종합 ${row.score}점 · 사람 ${row.love?.score ?? "—"}점, ${nB} ${other ? `종합 ${other.score}점 · 사람 ${other.love?.score ?? "—"}점` : "—"}. ${scoreTone(row.love?.score, other?.love?.score)}`,
            ),
          ) +
          card(
            "애정·경제·가족 참고",
            p(
              Math.abs(dLove) >= 8
                ? "사람 온도가 어긋나니 약속은 한 가지로 줄이세요."
                : "사람 온도가 비슷하니 모임과 휴식을 같은 주말에 겹치지 마세요.",
            ) +
              p(
                Math.abs(dWealth) >= 8
                  ? "재물 온도가 다르면 큰 지출은 하루 미뤄 서로 확인하세요. 투자·계약을 점수로 권하지 않습니다."
                  : kind === "dating"
                    ? "재물 온도가 비슷하면 만남 비용 한도만 미리 나눠 두세요."
                    : "재물 온도가 비슷하면 공동생활비 이체일만 지키세요.",
              ) +
              p(
                kind === "dating"
                  ? `${row.year}년은 점수가 높아도 서두르지 말고, 낮아도 만남을 접지 마세요.`
                  : "양가 일정은 한 달에 한 집만 길게. 점수가 높아도 서두르지 말고, 낮아도 관계를 접지 마세요.",
              ),
          ),
        "keep-apart",
        "제5부",
        `${row.year}년 관계운`,
      ),
    );
  });
  return pages;
}

function monthRelPages(readingA, readingB, analysisYear, pairLabel, kind = "married") {
  const monthsA = readingA.yearFortune?.byYear?.[analysisYear]?.months || [];
  const monthsB = readingB.yearFortune?.byYear?.[analysisYear]?.months || [];
  const nA = readingA.displayName;
  const nB = readingB.displayName;
  const monthCopy = MONTH_REL[kind] || MONTH_REL.married;
  return monthsA.map((mo, m) => {
    const other = monthsB.find((x) => x.month === mo.month);
    return relPage(
      pairLabel,
      head(`${analysisYear}년 ${mo.month}월 관계운`, "제6부") +
        card(
          "절입 기준 월 간지",
          p(
            `${analysisYear}년 ${mo.month}월 간지는 ${gzKoOf(mo.gan, mo.zhi)}입니다. ${nA} 월 십성 ${mo.tg || "확인되지 않음"}, 일지 관계는 ${relEasy(mo.relDay)}.`,
          ) +
            p(
              other
                ? `${nB} 월 십성 ${other.tg || "확인되지 않음"}, 일지 관계는 ${relEasy(other.relDay)}.`
                : `${nB}의 ${mo.month}월 간이 없습니다.`,
            ),
        ) +
        card(
          "관계 흐름과 차이",
          p(
            `${nA} ${mo.month}월 종합 ${mo.score}점 · 사람 ${mo.relationScore}점, ${nB} ${other ? `종합 ${other.score}점 · 사람 ${other.relationScore}점` : "월운 없음"}. ${other ? scoreTone(mo.relationScore, other.relationScore) : ""}`,
          ),
        ) +
        card("이달의 생활 조언", p(monthCopy[mo.month] || "일정은 한 가지만 고르세요.")) +
        (m === 0 ? card("점수 읽기", p("월 점수는 사건을 만들지 않습니다. 이 장은 두 사람의 관계 흐름만 적습니다.")) : ""),
      "keep-apart",
      "제6부",
      `${analysisYear}년 ${mo.month}월 관계운`,
    );
  });
}

function eastWestPages(readingA, readingB, flags, pairLabel) {
  const nA = readingA.displayName;
  const nB = readingB.displayName;
  const pages = [];
  const engines = readingA.engines || [];
  engines.forEach((eng, idx) => {
    const other = (readingB.engines || []).find((e) => e.id === eng.id) || {};
    const dir = eng.id === "qimen" || eng.id === "fengshui";
    const name = eng.name || eng.id;
    const pick = (row) => {
      const raw = String(row?.summary || "").replace(/\s+/g, " ").trim();
      if (dir) return "";
      return polishCustomer(raw).slice(0, 220);
    };
    pages.push(
      relPage(
        pairLabel,
        head(`${name} 비교`, "제7부") +
          card(
            "계산 범위",
            dir
              ? p(
                  `${eun(name)} 집과 동선 참고를 계산합니다. 방위는 이 장에서 정하지 않습니다. 채광·소음·습관으로 두 사람이 같이 고르세요.`,
                )
              : p(`${eun(name)} 두 사람 원국에서 각각 계산한 요약입니다. 계산이 없으면 비워 둡니다.`),
          ) +
          card(
            nA,
            p(dir ? `${eun(nA)} 원국 기준으로 따로 계산했습니다.` : pick(eng) || `${eun(name)} 요약이 짧습니다.`),
          ) +
          card(
            nB,
            p(dir ? `${eun(nB)} 원국 기준으로 따로 계산했습니다.` : pick(other) || `${eun(name)} 요약이 짧습니다.`),
          ) +
          card(
            "관계로 읽기",
            p(
              dir
                ? "잠자리와 책상은 안전과 습관으로 나누세요. 방향 지시를 단정하지 않습니다."
                : `${eun(nA)} 요약과 ${nB}의 요약이 달라도 우열이 아닙니다. 한 주의 역할만 나누면 됩니다.`,
            ),
          ),
        "keep-apart",
        idx === 0 ? "제7부" : "제7부",
        idx === 0 ? "동양 10대 역학과 서양 점성학 비교" : `${name} 비교`,
      ),
    );
  });

  const westA = westernForReport(readingA, flags);
  const westB = westernForReport(readingB, flags);
  const planet = (w, id) => (w?.planets || []).find((x) => x.id === id) || {};
  pages.push(
    relPage(
      pairLabel,
      head("서양 점성학 비교", "제7부") +
        card(
          "태양·달",
          p(`${nA} 태양 ${westA?.sun?.name || "미확정"} · 달 ${westA?.moon?.name || "미확정"}. ${westA?.sun?.easy || ""}`) +
            p(`${nB} 태양 ${westB?.sun?.name || "미확정"} · 달 ${westB?.moon?.name || "미확정"}. ${westB?.sun?.easy || ""}`) +
            p("태양은 겉으로 밀고 싶은 목표, 달은 지쳤을 때 쉬고 싶은 방식의 참고입니다."),
        ) +
        card(
          "금성·화성",
          p(
            `${nA} 금성 ${planet(westA, "venus").sign || planet(westA, "venus").name || "미확정"} · 화성 ${planet(westA, "mars").sign || planet(westA, "mars").name || "미확정"}.`,
          ) +
            p(
              `${nB} 금성 ${planet(westB, "venus").sign || planet(westB, "venus").name || "미확정"} · 화성 ${planet(westB, "mars").sign || planet(westB, "mars").name || "미확정"}.`,
            ) +
            p("금성은 애정 표현, 화성은 속도와 화의 참고입니다. 두 사람 사이 행성 각도는 이 보고서에서 계산하지 않아 쓰지 않습니다."),
        ) +
        card(
          "대화와 생활 방식",
          p("별자리 이름은 기질 참고이며 상대를 바꾸라는 지시가 아닙니다. 계산 방식의 차이는 제1부 시작 안내와 같습니다."),
        ),
      "keep-apart",
      "제7부",
      "서양 점성학 비교",
    ),
  );
  return pages;
}

function concernKind(q, relationKind) {
  const t = String(q || "");
  if (/주말|만남|빈도|리듬/.test(t)) return "datingMeet";
  if (/소개|어색/.test(t)) return "datingTalk";
  if (relationKind === "dating") {
    if (/대화/.test(t)) return "datingTalk";
    if (/생활비|저축|돈|수입/.test(t)) return "datingMoney";
    return "datingGeneral";
  }
  if (/생활비|저축|맞벌이|가계|돈|수입/.test(t)) return "money";
  if (/대화|집안일|분담|역할|가사/.test(t)) return "housework";
  if (/이직|직장|일자리|취업/.test(t)) return "work";
  return "general";
}

function yearFlowNote(readingA, readingB, year, nA, nB) {
  const yA = (readingA.tenYear?.years || []).find((x) => Number(x.year) === Number(year));
  const yB = (readingB.tenYear?.years || []).find((x) => Number(x.year) === Number(year));
  const tgA = yA ? tenOfYear(readingA.chart, yA) : "";
  const tgB = yB ? tenOfYear(readingB.chart, yB) : "";
  return `${year}년 세운 간지는 ${yA?.gzKo || gzKoOf(yA?.gan, yA?.zhi) || "표의 해당 칸"}입니다. ${nA} 천간 십성 ${tgA || "두드러지지 않음"} · 사람 ${yA?.love?.score ?? "—"}점, ${nB} 천간 십성 ${tgB || "두드러지지 않음"} · 사람 ${yB?.love?.score ?? "—"}점입니다. 점수가 높아도 약속을 서두르지 말고, 낮아도 관계를 접지 마세요.`;
}

function concernPages(readingA, readingB, analysisYear, explained, pairLabel, relationKind) {
  const nA = readingA.displayName;
  const nB = readingB.displayName;
  const qA = String(readingA.profile?.concern || "").trim();
  const qB = String(readingB.profile?.concern || "").trim();
  const wxLine = explained.produceDir
    ? produceLifeCopy(readingA.chart, readingB.chart, nA, nB, explained.produceDir)
    : explained.controlDir
      ? `오행은 ${ira(explained.controlDir)}`
      : "일간 오행 상생·상극이 뚜렷하지 않습니다.";

  function blocks(kind) {
    if (kind === "datingMeet") {
      return {
        answer: p("주말은 매주 길게 붙기보다 주 1회, 2~3시간 낮 만남이 부담이 적습니다. 끝나는 시각을 미리 정하고, 지치면 격주나 짧은 영상 통화로 바꿔도 됩니다."),
        steps:
          p("만남 전날 장소·시간·끝나는 시각을 한 줄로 보냅니다.") +
          p("대화는 최근 본 것·먹은 것 한 가지만 묻고, 질문은 한 번에 하나만 합니다.") +
          p("다음 만남은 헤어지기 전에 하나만 정합니다. 빈 칸을 채우려고 일정을 늘리지 마세요."),
      };
    }
    if (kind === "datingTalk") {
      return {
        answer: p("소개 직후에는 긴 자기소개보다 가벼운 한 장면만 나눕니다. 침묵이 생기면 질문 폭탄 대신 장소를 옮기거나 짧은 산책을 제안하세요."),
        steps:
          p("열기: 오늘 오며 본 것, 최근 먹은 것처럼 답이 짧은 질문 하나.") +
          p("이어 가기: 상대 말에 한 줄 맞장구 후, 같은 주제로 한 가지만 더 묻습니다.") +
          p("멈추기: 10분이 넘으면 주제를 바꾸거나 다음 만남으로 미룹니다. 성격을 캐묻지 마세요."),
      };
    }
    if (kind === "datingMoney") {
      return {
        answer: p("만남 비용은 한 달 한도만 각자 정하고, 공동생활비나 집안일 분담으로 넓히지 마세요."),
        steps: p("식사·이동비는 돌아가며 내거나 나눠 내고, 큰 선물은 하루 미뤄 확인합니다."),
      };
    }
    if (kind === "datingGeneral") {
      return {
        answer: p("질문은 다음 만남 하나와 대화 한 가지로 줄입니다. 동거·생활비·집안일 분담은 이 단계에서 권하지 않습니다."),
        steps: p("이번 주 연락 리듬과 다음 만남 시각만 적으세요."),
      };
    }
    if (kind === "money") {
      return {
        answer: p("공동생활비·개인생활비·공동저축·비상자금을 칸으로 나누세요. 누구 명의가 우열이 아닙니다."),
        steps:
          p("공동생활비는 주거·공과금처럼 둘 다 쓰는 고정 청구만 모읍니다.") +
          p("개인생활비는 각자 카드와 용돈 한도를 정하고, 그 칸은 상대가 간섭하지 않습니다.") +
          p("공동저축은 이체일을 하나, 비상자금은 손대지 않는 이름을 붙입니다. 금액은 명식이 정하지 않습니다."),
      };
    }
    if (kind === "housework") {
      return {
        answer: p("대화는 짧게, 집안일은 요일 칸으로, 휴식은 서로 지켜 주세요."),
        steps:
          p("대화: 타이머 10분, 한 사람은 말하고 한 사람은 적습니다.") +
          p("역할: 식사·세탁·쓰레기 세 칸을 요일로 나눕니다. 한 주에 한 칸만 바꿔 보세요.") +
          p("휴식: 둘 다 휴대폰을 내려놓는 30분을 주 2회만 적습니다."),
      };
    }
    if (kind === "work") {
      return {
        answer: p("이직·평가와 집안 큰일을 같은 주에 겹치지 마세요."),
        steps: p("이번 주 업무 마감 하루와 집안 일정 하루를 달력에서 떨어뜨리세요."),
      };
    }
    return {
      answer: p("질문은 한 가지 실천으로 줄입니다. 역할을 날짜로 나누세요."),
      steps: p("이번 주 지킬 일 하나만 적으세요."),
    };
  }

  function one(name, other, q, chartSelf, chartOther) {
    const kind = concernKind(q, relationKind);
    const b = blocks(kind);
    return (
      head(`${name}의 질문`, "제8부") +
      card("고객 질문 원문", p(q ? `「${q}」` : "질문이 비어 있어 관계 리듬만 참고합니다.")) +
      card("질문에 대한 답변", b.answer) +
      card(
        "명식과 역학적 근거",
        p(
          `${name} 일간 ${chartSelf.dayMasterKo}${chartSelf.dayElement} · ${strengthPhrase(chartSelf.strength?.label)}. 상대 ${other} 일간 ${chartOther.dayMasterKo}${chartOther.dayElement}. 일간 합충은 ${relEasy(explained.stem)}입니다.`,
        ) +
          p(wxLine) +
          p(`${tenAsSeenBy(other, name, name === nA ? explained.tenBA : explained.tenAB)}입니다.`),
      ) +
      card(
        "서로 다른 성향과 생활 방식",
        p(`${eun(nA)} ${dayStyle(readingA.chart)}입니다. ${eun(nB)} ${dayStyle(readingB.chart)}입니다.`),
      ) +
      card("현실적으로 실천할 방법", b.steps) +
      card(`${analysisYear}년 및 향후 관계 흐름`, p(yearFlowNote(readingA, readingB, analysisYear, nA, nB)))
    );
  }

  return [
    relPage(
      pairLabel,
      one(nA, nB, qA, readingA.chart, readingB.chart),
      "keep-apart",
      "제8부",
      `${nA}의 질문`,
    ),
    relPage(pairLabel, one(nB, nA, qB, readingB.chart, readingA.chart), "keep-apart", "제8부", `${nB}의 질문`),
    relPage(
      pairLabel,
      head("두 사람을 위한 종합 조언", "제8부") +
        card("지킬 것", p("한 주 역할 하나, 큰 지출 날짜 하나, 둘만의 짧은 시간 하나.")) +
        card("그만둘 것", p("상대 명식으로 성격을 단정하기, 점수로 미래를 겁주기.")) +
        card("맺음", p(`${gwa(nA)} ${nB}의 차이는 틀린 짝이 아니라 역할을 나누라는 힌트입니다.`) + p("이 보고서는 참고용 안내이며 의료·법률·투자 판단이 아닙니다.")),
      "keep-apart",
      "제8부",
      "종합 조언",
    ),
  ];
}

function stampPageFooter(html, n, total) {
  return String(html)
    .replace(/__TOTAL_PAGES__/g, String(total))
    .replace(
      /천기노트 — 참고용 안내 자료 &nbsp;\|&nbsp; [^<]*/g,
      `천기노트 — 참고용 안내 자료 &nbsp;|&nbsp; ${n} / ${total}`,
    )
    .replace(/전체\s*\d+\s*페이지/g, `전체 ${total}페이지`)
    .replace(/총\s*\d+\s*페이지/g, `총 ${total}페이지`);
}

function dualTocPage(pairLabel, entries, continued) {
  const rows = (entries || [])
    .map(
      (e) =>
        `<div class="toc-row"><div class="part">${esc(e.part)}</div><div class="topic">${esc(e.title)}</div><div class="toc-page-no">${e.page}</div></div>`,
    )
    .join("");
  const title = continued ? "目次 · 차례 (계속)" : "目次 · 차례";
  return relPage(
    pairLabel,
    `<div class="toc-page"><div class="section-head"><h2>${esc(title)}</h2><span class="num">CONTENTS</span></div><p class="quiet">전체 __TOTAL_PAGES__페이지</p><div class="toc">${rows}</div></div>`,
    `keep-apart toc-page${continued ? " toc-continued" : ""}`,
  );
}

function decodeTocText(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function pageTocPart(pageHtml) {
  const open = pageHtml.match(/<div class="page[^"]*"[^>]*>/)?.[0] || "";
  return (
    open.match(/data-toc-part="(제[1-8]부)"/)?.[1] ||
    pageHtml.match(/data-toc-part="(제[1-8]부)"/)?.[1] ||
    ""
  );
}

function inferTocPart(title, pageHtml) {
  const t = decodeTocText(title);
  if (/^제[1-8]부\s*·/.test(t)) return pageTocPart(pageHtml);
  if (/제1부/.test(t)) return "제1부";
  if (/제2부/.test(t)) return "제2부";
  if (/제3부/.test(t)) return "제3부";
  if (/제4부/.test(t) || /심층 궁합/.test(t)) return "제4부";
  if (/제5부/.test(t) || /대운과 향후 10년 관계운/.test(t) || /\d{4}년 관계운/.test(t)) return "제5부";
  if (/제6부/.test(t) || /\d{4}년 \d{1,2}월 관계운/.test(t) || /월별 관계운/.test(t)) return "제6부";
  if (
    /사주명리 비교|당사주 비교|자미두수 비교|주역 비교|육효 비교|기문둔갑 비교|육임 비교|풍수지리 비교|성명학 비교|토정비결 비교|서양 점성학 비교|동양 10대 역학과 서양|동양 10대 역학 및 서양/.test(
      t,
    )
  ) {
    return "제7부";
  }
  if (/고객 맞춤 질문|의 질문$|종합 조언/.test(t)) return "제8부";
  return pageTocPart(pageHtml);
}

function tocCore(title) {
  return decodeTocText(title)
    .replace(/^제[1-8]부\s*/, "")
    .replace(/^[^·]+·\s*/, "")
    .replace(/\s+/g, "");
}

function shouldIndexHeading(title, pageTitle) {
  const t = decodeTocText(title);
  if (/^제[1-8]부\s*·/.test(t)) return false;
  if (pageTitle && tocCore(t) && tocCore(t) === tocCore(pageTitle)) return false;
  if (pageTitle && decodeTocText(pageTitle).includes(t) && t.length >= 4) return false;
  if (/두 사람을 위한 종합 조언|맺음말?/.test(t)) return false;
  if (/^제[1-8]부/.test(t)) return true;
  if (/\d{4}년 관계운/.test(t) || /\d{4}년 \d{1,2}월 관계운/.test(t) || /월별 관계운/.test(t)) return true;
  if (/대운과 향후 10년 관계운|심층 궁합|타고난 성격/.test(t)) return true;
  if (
    /사주명리 비교|당사주 비교|자미두수 비교|주역 비교|육효 비교|기문둔갑 비교|육임 비교|풍수지리 비교|성명학 비교|토정비결 비교/.test(
      t,
    )
  ) {
    return true;
  }
  if (/서양 점성학 비교|동양 10대 역학과 서양|동양 10대 역학 및 서양/.test(t)) return true;
  if (/고객 맞춤 질문|의 질문$|종합 조언/.test(t)) return true;
  if (
    /재물운|직업운|사업운|건강운|가족운|동양 10대 역학|서양 점성학|현재 대운|평생 대운|대운 일람|향후 10년 세운|신년운세|월별 운세|1~12월|1~6월 운세/.test(
      t,
    ) &&
    !/관계운/.test(t)
  ) {
    return true;
  }
  return false;
}

function collectTocOnPage(pageHtml, bodyIndex) {
  const found = [];
  const push = (part, title) => {
    const p = decodeTocText(part);
    const t = decodeTocText(title).replace(/^제[1-8]부\s*/, "") || decodeTocText(title);
    if (!p || !t) return;
    found.push({ part: p, title: t, bodyIndex });
  };
  const open = pageHtml.match(/<div class="page[^"]*"[^>]*>/)?.[0] || "";
  const pagePart = open.match(/data-toc-part="([^"]*)"/)?.[1];
  const pageTitle = open.match(/data-toc-title="([^"]*)"/)?.[1];
  if (pagePart && pageTitle) push(pagePart, pageTitle);
  for (const m of pageHtml.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)) {
    const title = decodeTocText(m[1]);
    if (!shouldIndexHeading(title, pageTitle)) continue;
    const part = inferTocPart(title, pageHtml);
    if (part) push(part, title);
  }
  return found;
}

/** 표지 뒤 목차를 실제 논리 쪽 기준으로 다시 심는다. 이전 목차 페이지는 버린다. */
export function rebuildDualBookToc(fullHtml) {
  const shell = extractShell(fullHtml);
  const pages = splitPages(fullHtml);
  const cover = pages.filter((p) => /cover-page|book-cover/.test(p));
  const body = pages.filter(
    (p) => !/cover-page|book-cover/.test(p) && !(/toc-page/.test(p) || (/目次/.test(p) && !/cover-page/.test(p))),
  );
  const raw = [];
  const seen = new Set();
  body.forEach((h, idx) => {
    for (const e of collectTocOnPage(h, idx)) {
      const key = `${e.part}|${tocCore(e.title) || e.title}`;
      if (seen.has(key)) continue;
      seen.add(key);
      raw.push(e);
    }
  });
  const per = 20;
  const tocN = Math.max(1, Math.ceil((raw.length || 1) / per));
  const offset = cover.length + tocN;
  const entries = raw.map((e) => ({ part: e.part, title: e.title, page: e.bodyIndex + offset + 1 }));
  const pair =
    String(cover[0] || body[0] || "").match(/천기노트 \| ([^<]+)님/)?.[1] ||
    "두 분";
  const tocPages = [];
  for (let t = 0; t < tocN; t += 1) {
    tocPages.push(dualTocPage(pair, entries.slice(t * per, (t + 1) * per), t > 0));
  }
  const all = [...cover, ...tocPages, ...body];
  const total = all.length;
  const stamped = all.map((pageHtml, idx) => stampPageFooter(pageHtml, idx + 1, total));
  return `${shell.before}${stamped.join("\n")}${shell.after}`;
}

function divider(pairLabel, title, part) {
  return relPage(
    pairLabel,
    head(title, part) + card("이 장의 범위", p(`${title}만 이어서 봅니다. 이름 제목에 적힌 명식만 참고하세요.`)),
    "chapter keep-apart",
    part,
    title,
  );
}

export function generateDualCombinedHtml(formA, formB, options = {}) {
  assertDistinctPersons(formA, formB);
  const analysisYear = resolveYear(options);
  const kind = resolveRelationKind(formA, formB, options);
  const flags = htmlFlags(options, analysisYear);

  const readingA = createReading(formA, { analysisYear });
  const readingB = createReading(formB, { analysisYear });
  if (formA.birthPlaceId) readingA.birthPlaceId = formA.birthPlaceId;
  if (formB.birthPlaceId) readingB.birthPlaceId = formB.birthPlaceId;
  if (formA.concern) readingA.profile = { ...(readingA.profile || {}), concern: formA.concern };
  if (formB.concern) readingB.profile = { ...(readingB.profile || {}), concern: formB.concern };

  const readingCompat = createReading(
    {
      ...formA,
      partner: {
        surname: formB.surname,
        given: formB.given,
        surnameHanja: formB.surnameHanja,
        givenHanja: formB.givenHanja,
        gender: formB.gender,
        calendar: formB.calendar,
        year: formB.year,
        month: formB.month,
        day: formB.day,
        hour: formB.hour,
        minute: formB.minute,
        unknownTime: formB.unknownTime,
        yaja: formB.yaja,
        leap: Boolean(formB.leap),
        birthPlaceId: formB.birthPlaceId,
      },
    },
    { analysisYear },
  );
  if (!readingCompat.compat) throw new Error("궁합 계산에 실패했습니다.");

  const pairLabel = `${readingA.displayName}·${readingB.displayName}`;
  const explained = explainCompatibility(readingA.chart, readingB.chart);
  const selected = ["wealth", "career", "health"];
  const htmlCover = generateProductReportHtml(readingCompat, {
    ...flags,
    mode: "single",
    topicId: "compatibility",
    selected: ["compatibility"],
    coverLabel: "2인 종합운세 및 궁합(55,000원)",
  });
  const htmlA = generateProductReportHtml(readingA, {
    ...flags,
    mode: "triple",
    selected,
    coverLabel: `${readingA.displayName} 개인 종합운세`,
  });
  const htmlB = generateProductReportHtml(readingB, {
    ...flags,
    mode: "triple",
    selected,
    coverLabel: `${readingB.displayName} 개인 종합운세`,
  });

  const shell = extractShell(htmlCover);
  const coverPages = splitPages(htmlCover);
  const cover = patchDualCover(
    coverPages.find((pg) => /cover-page|book-cover/.test(pg)) || coverPages[0],
    readingA,
    readingB,
    flags,
  );
  const front = buildFrontPages(readingA, readingB, readingCompat, kind, analysisYear, pairLabel);
  const pagesA = enrichPersonalPages(
    retagPersonal(dropPersonalFront(splitPages(htmlA)), "제2부", readingA.displayName),
    readingA,
    analysisYear,
    "제2부",
  );
  const pagesB = enrichPersonalPages(
    retagPersonal(dropPersonalFront(splitPages(htmlB)), "제3부", readingB.displayName),
    readingB,
    analysisYear,
    "제3부",
  );
  const deep = deepTopicPages(readingA, readingB, explained, kind, pairLabel);
  const years = yearRelPages(readingA, readingB, analysisYear, pairLabel, kind);
  const months = monthRelPages(readingA, readingB, analysisYear, pairLabel, kind);
  const eastWest = eastWestPages(readingA, readingB, flags, pairLabel);
  const concern = concernPages(readingA, readingB, analysisYear, explained, pairLabel, kind);

  const book = [
    cover,
    ...front,
    divider(pairLabel, `제2부 ${readingA.displayName} 개인 종합운세`, "제2부"),
    ...pagesA,
    divider(pairLabel, `제3부 ${readingB.displayName} 개인 종합운세`, "제3부"),
    ...pagesB,
    divider(pairLabel, "제4부 두 사람의 심층 궁합", "제4부"),
    ...deep,
    ...years,
    divider(pairLabel, `제6부 ${analysisYear}년 월별 관계운`, "제6부"),
    ...months,
    ...eastWest,
    ...concern,
  ];

  const stripped = book.map((pageHtml) => {
    if (!/맺음|종합 조언/.test(pageHtml)) return pageHtml;
    return pageHtml
      .replace(/<figure[\s\S]*?<\/figure>/gi, "")
      .replace(/<div class="report-art[\s\S]*?<\/div>/gi, "")
      .replace(/\shas-report-art/g, "")
      .replace(/ last-page/g, "");
  });
  let html = `${shell.before}${stripped.join("\n")}${shell.after}`;
  html = rebuildDualBookToc(html);
  return {
    html,
    analysisYear,
    kind,
    readingA,
    readingB,
    readingCompat,
    explained,
    pageCount: splitPages(html).length,
    pairLabel,
  };
}
