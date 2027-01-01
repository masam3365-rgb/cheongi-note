/**
 * 유료 PDF HTML 공통 품질 게이트.
 * 계산값·점수 공식은 검사만 하고 바꾸지 않는다.
 */

import { resolveLifeSituation, isSwitching, isAfterStartupYear } from "./lifeSituation.js";

const BANNED = /비교적 가벼운 달|비교적 가볍고|밀어 가기 좋은 달|속도를 낮추는 편이 맞습니다|매출을 키우지 말고|한 곳의 공고에 맞추|지원을 늘리기보다|열지 않고 준비할 달|개업·채용·광고는 미루세요|없는 날짜는 만들지|이미 정한 일정만 유지|날짜를 만들지 마세요|하드코딩|allowReuse|TODO|FIXME|keep-block|data-toc-part|준비 숫자|숨결|판을 열|페이스|적어 주시지 않은 동업|포기하세요/;

const DEV = /console\.log|undefined is not|TypeError|ReferenceError|개발자 전용|내부 지시/;

function strip(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pageChunks(html) {
  return String(html || "")
    .split(/(?=<div class="page)/)
    .filter((c) => /class="page/.test(c));
}

function count(html, re) {
  return (String(html || "").match(re) || []).length;
}

function add(findings, id, ok, note, severity = "fail") {
  if (ok) return;
  findings.push({ id, ok: false, note: note || id, severity });
}

export function inspectReportHtml(html, ctx = {}) {
  const findings = [];
  const text = strip(html);
  const pages = pageChunks(html);
  const sit = ctx.reading ? resolveLifeSituation(ctx.reading, ctx.analysisYear || 2027) : null;
  const topicId = String(ctx.topicId || "");
  const complimentary = Boolean(ctx.complimentary);
  const mode = String(ctx.mode || "single");
  const concern = String(ctx.concern || ctx.reading?.concern || "");
  const given = String(ctx.reading?.profile?.given || ctx.form?.given || "");
  const year = Number(ctx.analysisYear || 2027);

  add(findings, "name", !given || text.includes(given), `이름 ${given} 없음`);
  const natalGz = (ctx.reading?.chart?.pillars || [])
    .filter((p) => !(ctx.reading?.chart?.hourUnknown && p.label === "시주"))
    .map((p) => p.gzKo || p.gz)
    .filter(Boolean);
  add(
    findings,
    "natal-body",
    natalGz.length === 0 || natalGz.every((g) => text.includes(g) || html.includes(g)),
    "명식 간지 본문 불일치",
  );
  add(findings, "astro", /동양 10대 역학과 서양 점성학/.test(html) && !/서양 점성술/.test(html), "명칭");
  add(findings, "banned", !BANNED.test(text) && !DEV.test(html), `금지 문구`);
  add(findings, "honorific", !/님 님/.test(text), "님 중복");
  add(findings, "legacy-close", !/한 권의 정리/.test(text) && !/가져갈 점검 목록/.test(text), "옛 맺음 제목");
  add(findings, "practice", /앞으로의 실천 사항/.test(text), "실천 사항");
  add(findings, "disclaimer", /의료·법률·투자/.test(text), "참고 안내");
  add(findings, "pass-rate", !/합격률/.test(text) || /합격률·성공률·수익률이 아니/.test(text), "합격률 오해");
  add(findings, "score-guide", /60~69점은 가능성이 있으니/.test(text) && /부족한 부분을 보완하면서 최선을/.test(text), "점수 읽는 법");
  add(findings, "summary", /핵심 기질과 인생 흐름 총평/.test(html), "총평");
  if (!/단골/.test(concern)) {
    add(findings, "invent-regular", !/단골/.test(text), "미입력 단골 가정");
  }
  if (!/동업/.test(concern)) {
    add(
      findings,
      "invent-partner",
      !/동업자와/.test(text) && !/동업·직원/.test(text) && !/동업자/.test(text),
      "미입력 동업 가정",
    );
  }
  if (!/직원|사원|팀원/.test(concern)) {
    add(findings, "invent-staff", !/직원과/.test(text) && !/직원을/.test(text), "미입력 직원 가정");
  }
  add(findings, "give-up", !/포기하세요|무조건 연기|활동을 멈추세요/.test(text), "포기·무조건 연기");

  const skipRepeat = /점수 읽는 법|의료·법률|동양 10대 역학|월운 간지는 달력|앞으로의 실천 사항|이 보고서는|천기노트|참고용 안내/;
  const sentCounts = new Map();
  for (const page of pages) {
    const t = strip(
      String(page)
        .replace(/<div class="footer"[\s\S]*?<\/div>/gi, " ")
        .replace(/<div class="report-art[\s\S]*?<\/div>/gi, " ")
        .replace(/<div class="header[\s\S]*?<\/div>/gi, " ")
        .replace(/<div class="report-header"[\s\S]*?<\/div>/gi, " "),
    );
    const seen = new Set();
    for (const s of t.split(/(?<=요\.|다\.|니다\.)\s+/)) {
      if (s.length < 42 || skipRepeat.test(s)) continue;
      const k = s.replace(/\s+/g, " ").slice(0, 48);
      if (seen.has(k)) continue;
      seen.add(k);
      sentCounts.set(k, (sentCounts.get(k) || 0) + 1);
    }
  }
  const repeats = [...sentCounts.entries()].filter(([, n]) => n >= 4);
  add(findings, "repeat-advice", repeats.length === 0, repeats[0] ? `${repeats[0][1]}회 ${repeats[0][0]}` : "반복");
  const yearish = pages.filter((c) => /세운 심층|향후 10년 세운|한 해 총평/.test(c));
  add(
    findings,
    "year-this-week",
    yearish.every((c) => !/이번 주/.test(c)),
    "연간에 이번 주",
  );
  add(findings, "pages", pages.length >= 8, `쪽수 ${pages.length}`);

  if (complimentary) {
    add(
      findings,
      "free-price",
      !/8,000원|19,000원|29,000원|55,000원/.test(html),
      "무료 가격 노출",
    );
  } else if (mode === "single") {
    add(findings, "paid-8k", /8,000원|단품/.test(html), "8천 가격");
  } else if (mode === "triple") {
    add(findings, "paid-19k", /19,000원/.test(html), "1.9만 가격");
  } else if (mode === "full") {
    add(findings, "paid-29k", /29,000원/.test(html), "2.9만 가격");
  } else if (mode === "dual") {
    add(findings, "paid-55k", /55,000원/.test(html), "5.5만 가격");
  }

  const wealthG = count(html, new RegExp(`theme-wealthScore-${year}`, "g"));
  const careerG = count(html, new RegExp(`theme-careerScore-${year}`, "g"));
  const scoreG = count(html, new RegExp(`theme-score-${year}`, "g"));
  add(findings, "dup-wealth-graph", wealthG <= 1, `사업/재물 그래프 ${wealthG}회`);
  add(findings, "dup-career-graph", careerG <= 1, `직업 그래프 ${careerG}회`);
  add(findings, "dup-score-graph", scoreG <= 1, `종합 그래프 ${scoreG}회`);

  const mismatched = [];
  for (const m of String(html).matchAll(/data-visual="theme-wealthScore-\d+"[\s\S]{0,400}<p class="visual-caption">([^<]*)/g)) {
    if (/종합 지수/.test(m[1]) && !/사업|재물/.test(m[1])) mismatched.push(m[1]);
  }
  for (const m of String(html).matchAll(/data-visual="theme-score-\d+"[\s\S]{0,400}<p class="visual-caption">([^<]*)/g)) {
    if (/사업 참고/.test(m[1]) && !/종합/.test(m[1])) mismatched.push(m[1]);
  }
  add(findings, "graph-caption", mismatched.length === 0, mismatched[0] || "캡션");

  const shaPages = pages.filter((c) => /신살·공망/.test(c));
  add(
    findings,
    "sha-table",
    shaPages.length === 0 || shaPages.every((c) => /<table/.test(c)),
    "신살 제목 고립",
  );
  const closingIso = pages.some((chunk) => /<h2>\s*(맺음말|종합 결론)\s*<\/h2>/.test(chunk) && !/응원합니다/.test(chunk));
  add(findings, "closing-iso", !closingIso, "맺음 제목 고립");

  if (topicId === "business") {
    add(findings, "biz-label", /사업 참고/.test(text), "사업 참고 지수");
    if (sit?.mode === "owner") {
      add(findings, "owner-salary", !/월급, 성과급, 승진/.test(text), "사업자에 월급 문구");
      add(findings, "owner-job", !/직업 전용/.test(text), "사업자에 직업 전용");
    }
    if (isSwitching(sit)) {
      add(findings, "switch-now", /직장/.test(text), "전환 고객 현재 직장");
      add(findings, "switch-invent", !/회사 퇴사/.test(text) || /퇴사/.test(concern), "임의 퇴사");
      if (sit.asked?.startupMonth && !isAfterStartupYear(sit, year)) {
        add(findings, "switch-month", String(text).includes(`${sit.asked.startupMonth}월`), "전환 월 미반영");
      }
      add(findings, "switch-started", !/시작하셨다면/.test(text) && !/이미 사업을 시작/.test(text), "전환 후 개업 단정");
      add(findings, "month-mingli", /이달 십성/.test(text) && /12운성/.test(text), "월별 명리 근거");
    }
    add(findings, "biz-post", !/급한 보직/.test(text), "사업에 보직");
  }

  if (topicId === "career" && sit?.mode === "seeker") {
    add(findings, "seeker", /이력서|면접|채용/.test(text), "구직 상담");
  }
  if (sit?.mode === "retiree" || sit?.mode === "seniorCare") {
    add(findings, "retiree", !/채용 공고에 맞춰 적극 지원/.test(text), "은퇴에 취업 독려");
  }
  if (ctx.reading?.chart?.hourUnknown) {
    add(findings, "hour", /시주미상|시주는 미상/.test(text), "시주 미상");
  }

  const cover = Number((String(html).match(/총\s*(\d+)\s*페이지/) || [])[1] || 0);
  if (cover) add(findings, "cover-pages", cover === pages.length, `표지 ${cover} vs 논리 ${pages.length}`);

  return {
    ok: findings.length === 0,
    findings,
    pages: pages.length,
    textLen: text.length,
    wealthG,
    careerG,
    scoreG,
  };
}

export function formatFindings(rows) {
  if (!rows.length) return "없음";
  return rows.map((f) => `- ${f.id}: ${f.note}`).join("\n");
}
