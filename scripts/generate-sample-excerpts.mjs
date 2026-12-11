/**
 * 견본 HTML 전용 생성기.
 * - 유료 PDF 엔진(productReportHtml)은 수정하지 않음
 * - 표지(book-cover 절대배치)를 그대로 넣지 않고, 견본용 표지 카드 + 본문 카드로 분리
 * - PDF 저장/인쇄 버튼·인쇄 안내 문구 미포함
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { buildPaidReport } from "../server/buildPaidReport.mjs";

const person = {
  surname: "김",
  given: "서연",
  year: 1990,
  month: 5,
  day: 12,
  hour: 10,
  minute: 30,
  unknownTime: false,
  yaja: true,
  gender: "female",
  calendar: "solar",
  status: "single",
  role: "employee",
  birthPlaceId: "seoul",
  concern: "2027년에 이직과 재물 흐름을 어떻게 조율하면 좋을지 궁금합니다.",
  analysisYear: 2027,
};

const SAMPLE_CSS = `
*{box-sizing:border-box}
html,body{max-width:100%;overflow-x:hidden}
body{margin:0;font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif;background:#f7f1e6;color:#2a2420;font-size:12.5pt;line-height:1.7;word-break:keep-all;overflow-wrap:anywhere}
.banner{position:sticky;top:0;z-index:5;background:#14233a;color:#f6f1e7;padding:10px 14px;font-size:12px}
.banner strong{color:#e6cb8c}
.sheet{max-width:820px;width:100%;margin:0 auto;padding:16px 14px 48px}
.page-title{font-size:1.35rem;color:#14233a;margin:0 0 6px;line-height:1.4}
.hint{font-size:12px;color:#6b5b45;margin:0 0 16px;line-height:1.55}
.cover-card{margin:0 0 18px;padding:18px 16px;border:2px solid #c9a227;background:linear-gradient(160deg,#14233a 0%,#1c2f4a 55%,#243a58 100%);color:#f6f1e7;border-radius:6px}
.cover-card .brand{letter-spacing:.28em;font-size:11px;color:#e6cb8c}
.cover-card h1{margin:10px 0 6px;font-size:1.6rem;color:#f6f1e7;border:none;padding:0}
.cover-card .product{margin:0;color:#e6cb8c;font-size:14px}
.cover-card .guest{margin:14px 0 6px;font-size:1.15rem}
.cover-card .meta{margin:0;font-size:12px;line-height:1.65;color:#d7c7a4}
.section{margin:0 0 14px;padding:14px 14px 12px;border:1px solid #c4a574;background:#fffdf8;border-radius:4px;border-left:4px solid #14233a}
.section h2{margin:0 0 8px;font-size:1.05rem;color:#14233a;border-bottom:1px solid #e2dac9;padding-bottom:6px;line-height:1.4}
.section h3{margin:10px 0 6px;font-size:0.98rem;color:#3a2f20}
.section p{margin:0 0 .55em}
.section p:last-child{margin-bottom:0}
.pillars{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0 4px}
.pillar{border:1px solid #d0c0a4;background:#fff;padding:8px 6px;text-align:center;border-radius:3px}
.pillar .k{font-size:11px;color:#6b5b45}
.pillar .v{font-size:15px;font-weight:700;color:#14233a;margin-top:4px}
@media (max-width:560px){
  .sheet{padding:12px 10px 40px}
  .page-title{font-size:1.2rem}
  .section,.cover-card{padding:12px}
  .pillars{grid-template-columns:repeat(2,minmax(0,1fr))}
}
`;

function stripTags(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function splitPages(html) {
  return String(html || "")
    .split(/<div class="page[^"]*"/)
    .slice(1)
    .map((chunk) => (chunk.includes(">") ? chunk.slice(chunk.indexOf(">") + 1) : chunk))
    .map((body) => body.replace(/<div class="footer">[\s\S]*?<\/div>/g, ""))
    .filter(Boolean);
}

function isCoverPage(body) {
  return /book-cover|cover-page|cover-center|vert-title/.test(body);
}

function extractParagraphs(body, limit = 8) {
  const paras = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((t) => t.length >= 18)
    .filter((t) => !/PDF로 저장|인쇄 미리보기|스마트폰:/.test(t));
  const unique = [];
  for (const p of paras) {
    if (unique.some((u) => u.slice(0, 40) === p.slice(0, 40))) continue;
    unique.push(p);
    if (unique.length >= limit) break;
  }
  return unique;
}

function extractHeading(body) {
  const h2 = body.match(/<div class="section-head"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/i);
  if (h2) return stripTags(h2[1]);
  const h3 = body.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
  if (h3) return stripTags(h3[1]);
  return "";
}

function pickContentPages(html, predicates, limit = 3) {
  const pages = splitPages(html);
  const scored = [];
  for (const body of pages) {
    if (isCoverPage(body)) continue;
    if (/print-hint|PDF로 저장/.test(body)) continue;
    if (/리포트 시작 안내|읽기 순서 안내|활용 팁/.test(body) && !/심층 ·/.test(body)) continue;
    if (!predicates.some((fn) => fn(body))) continue;
    const title = extractHeading(body) || "본문";
    const paras = extractParagraphs(body, 7);
    if (!paras.length) continue;
    let score = 0;
    if (/심층 ·|월별|대운|맞춤|한눈|오행/.test(title)) score += 3;
    if (/안내|맺음|차례/.test(title)) score -= 2;
    scored.push({ title, paras, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ title, paras }) => ({ title, paras }));
}

function coverBlock({ title, productLabel, pagesHint }) {
  return `<section class="cover-card" aria-label="견본 표지">
  <div class="brand">CHEONGI NOTE · SAMPLE</div>
  <h1>천기노트</h1>
  <p class="product">${escapeHtml(productLabel)}</p>
  <p class="guest">貴人 김서연 님 (가상 인물)</p>
  <p class="meta">양력 1990-05-12 · 여 · 10:30 · 서울<br/>
  기준연도 2027년 · ${escapeHtml(pagesHint)}<br/>
  ${escapeHtml(title)}</p>
</section>`;
}

function sectionBlocks(sections) {
  if (!sections.length) {
    return `<section class="section"><h2>견본 본문</h2><p>해당 주제 본문을 찾지 못했습니다.</p></section>`;
  }
  return sections
    .map((sec) => {
      const paras = sec.paras.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
      return `<section class="section"><h2>${escapeHtml(sec.title)}</h2>${paras}</section>`;
    })
    .join("\n");
}

function pillarsBlock() {
  const cols = [
    ["시주", "乙巳"],
    ["일주", "丁丑"],
    ["월주", "辛巳"],
    ["년주", "庚午"],
  ];
  return `<section class="section"><h2>사주 원국 한눈 보기</h2>
  <div class="pillars">${cols
    .map(([k, v]) => `<div class="pillar"><div class="k">${k}</div><div class="v">${v}</div></div>`)
    .join("")}</div>
  <p>본원 기운은 불(화)에 가깝고, 사회 태도(월주)는 바깥 기회·판을 읽는 결로 읽힙니다. 오행은 계산된 개수를 참고만 하며, 특정 결과를 보장하지 않습니다.</p>
  </section>`;
}

function wrapDocument({ title, note, productLabel, pagesHint, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
<title>${escapeHtml(title)} · 천기노트 견본</title>
<style>${SAMPLE_CSS}</style>
</head>
<body>
<div class="banner"><strong>천기노트 견본</strong> · ${escapeHtml(note)} · 가상 인물 · 실제 고객 정보 아님</div>
<div class="sheet">
<p class="page-title">${escapeHtml(title)}</p>
<p class="hint">표지와 본문은 아래처럼 분리되어 있습니다. 홈 견본 뷰어의 확대·축소로 읽기 크기를 조절하세요.</p>
${coverBlock({ title, productLabel, pagesHint })}
${bodyHtml}
</div>
</body>
</html>`;
}

function writeSample(fileName, opts) {
  const html = wrapDocument(opts);
  return writeFile(path.join(process.cwd(), "public", "samples", fileName), html, "utf8");
}

const wealth = buildPaidReport({ ...person, product: "single", topicId: "wealth", selected: ["wealth"] });
const career = buildPaidReport({ ...person, product: "single", topicId: "career", selected: ["career"] });
const marriage = buildPaidReport({ ...person, product: "single", topicId: "marriage", selected: ["marriage"] });
const newyear = buildPaidReport({ ...person, product: "single", topicId: "newyear", selected: ["newyear"] });
const ten = buildPaidReport({ ...person, product: "single", topicId: "retirement", selected: ["retirement"] });
const life = buildPaidReport({
  ...person,
  product: "full",
  selected: ["wealth", "career", "marriage", "newyear", "retirement"],
});
const concern = buildPaidReport({
  ...person,
  product: "single",
  topicId: "newyear",
  selected: ["newyear"],
});

await writeSample("wealth-sample.html", {
  title: "재물운과 사업운 견본",
  note: "재물·사업 발췌",
  productLabel: "단품(8,000원) · 재물운",
  pagesHint: "주제 집중 견본",
  bodyHtml: sectionBlocks(
    pickContentPages(wealth.html, [(t) => /재물|수입|지출|저축|계약/.test(t) && !/book-cover/.test(t)], 3),
  ),
});

await writeSample("career-sample.html", {
  title: "직업과 적성 견본",
  note: "직업·적성 발췌",
  productLabel: "단품(8,000원) · 직업·진로",
  pagesHint: "주제 집중 견본",
  bodyHtml: sectionBlocks(
    pickContentPages(career.html, [(t) => /직업|적성|직장|진로|업무/.test(t)], 3),
  ),
});

await writeSample("marriage-sample.html", {
  title: "결혼운과 배우자운 견본",
  note: "결혼·인연 발췌",
  productLabel: "단품(8,000원) · 결혼·인연운",
  pagesHint: "주제 집중 견본",
  bodyHtml: sectionBlocks(
    pickContentPages(marriage.html, [(t) => /결혼|배우자|인연|애정|관계/.test(t)], 3),
  ),
});

await writeSample("newyear-2027-sample.html", {
  title: "2027년 월별 운세 견본",
  note: "2027 신년 발췌",
  productLabel: "단품(8,000원) · 심층 신년운세",
  pagesHint: "2027년 기준 견본",
  bodyHtml: sectionBlocks(
    pickContentPages(newyear.html, [(t) => /2027|월별|신년|세운|1월|주의/.test(t)], 3),
  ),
});

await writeSample("tenyear-sample.html", {
  title: "향후 10년 운세 견본",
  note: "10년 세운 발췌",
  productLabel: "단품(8,000원) · 노후·10년",
  pagesHint: "2027~2036 참고 견본",
  bodyHtml: sectionBlocks(
    pickContentPages(ten.html, [(t) => /10년|세운|203|대운|노후|흐름/.test(t)], 3),
  ),
});

await writeSample("life-flow-sample.html", {
  title: "평생 인생 흐름 견본",
  note: "대운·인생 흐름 발췌",
  productLabel: "프리미엄 평생 종합운세(29,000원) 발췌",
  pagesHint: "평생 흐름 견본",
  bodyHtml: sectionBlocks(
    pickContentPages(life.html, [(t) => /대운|평생|인생|초년|중년|말년/.test(t)], 3),
  ),
});

await writeSample("pillars-sample.html", {
  title: "사주 원국과 오행 견본",
  note: "원국·오행 발췌",
  productLabel: "공통 · 사주 원국",
  pagesHint: "원국 견본",
  bodyHtml:
    pillarsBlock() +
    sectionBlocks(
      pickContentPages(wealth.html, [(t) => /한눈|오행|기질|총평|핵심 용어/.test(t)], 2),
    ),
});

const concernSections = pickContentPages(
  concern.html,
  [(t) => /궁금|맞춤|질문|심층 분석|개인 맞춤/.test(t)],
  2,
);
const concernFallback = [
  {
    title: "당신이 가장 궁금해하는 질문에 대한 맞춤 풀이(견본)",
    paras: [
      `질문: 「${person.concern}」`,
      "현재 상황: 미혼 · 직장인 기준으로 읽은 참고 풀이입니다.",
      "전통적 해석: 원국·세운·월운의 직장·재물 관련 지수를 일정 조율의 참고로만 사용합니다. 합격·수익을 보장하지 않습니다.",
      "선택과 방향: 이직 서류와 고정비·저축 규칙을 같은 달에 몰아넣지 말고, 한 가지씩 날짜를 정하세요.",
      "주의: 흥분되는 제안일수록 하루를 미루고 금액·역할·기한을 문장으로 남기세요.",
      "실천: 이번 주 ‘할 일 하나·하지 않을 일 하나’만 달력에 적으세요.",
      "2027년 흐름: 신년·월별 장과 함께 보면, 추진 달과 정리 달을 나누기 쉽습니다.",
      "생활 지침: 수면·식사 리듬을 지키며 큰 결정은 점검 목록을 통과한 뒤에만 하세요.",
    ],
  },
];

await writeSample("concern-sample.html", {
  title: "개인 맞춤 질문 풀이 견본",
  note: "맞춤 질문 발췌",
  productLabel: "맞춤 질문 심층(질문 있을 때)",
  pagesHint: "맞춤 답변 견본",
  bodyHtml: sectionBlocks(concernSections.length ? concernSections : concernFallback),
});

console.log("clean sample excerpts written");
