/**
 * 연도별 월별 운세 그래프가 해당 연도 계산값·현재 연도 자동갱신과 일치하는지 검증
 */
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { listYearOptions } from "../src/lib/yearFortune.js";

const reading = createReading({
  surname: "이",
  given: "민수",
  surnameHanja: "李",
  givenHanja: "珉洙",
  year: 1990,
  month: 5,
  day: 15,
  hour: 14,
  minute: 30,
  gender: "male",
  calendar: "solar",
  status: "single",
  role: "employee",
  yaja: true,
});

const now = new Date().getFullYear();
const book = reading.yearFortune;
const years = [now, now + 1, now + 2];
const report = {
  now,
  defaultYear: book.defaultYear,
  defaultYearMatchesNow: book.defaultYear === now,
  listYearOptionsStartsAt: listYearOptions()[0],
  listCoversNow: listYearOptions().includes(now),
  yearScores: {},
  monthFingerprints: {},
  yearsDiffer: true,
  htmlGraphChecks: [],
  ok: true,
  issues: [],
};

if (!report.defaultYearMatchesNow) {
  report.ok = false;
  report.issues.push(`defaultYear(${book.defaultYear}) != now(${now})`);
}

const fps = [];
for (const y of years) {
  const pack = book.byYear[y];
  if (!pack?.months?.length) {
    report.ok = false;
    report.issues.push(`missing months for ${y}`);
    continue;
  }
  const scores = pack.months.map((m) => Number(m.score) || 0);
  const wealth = pack.months.map((m) => Number(m.wealthScore) || 0);
  const career = pack.months.map((m) => Number(m.careerScore) || 0);
  report.yearScores[y] = { annual: pack.score, months: scores };
  const fp = scores.join(",");
  report.monthFingerprints[y] = fp;
  fps.push(fp);
}
if (new Set(fps).size < 2) {
  report.ok = false;
  report.yearsDiffer = false;
  report.issues.push("2026/2027/2028-equivalent month score series look identical");
}

const html = generateProductReportHtml(reading, { mode: "full" });
for (const y of years) {
  const re = new RegExp(
    `data-visual="theme-score-${y}"[\\s\\S]*?<p class="visual-caption">${y}년 월별 종합 지수`,
  );
  const hasChart = re.test(html) || new RegExp(`${y}년 월별 종합 지수`).test(html);
  const expected = (book.byYear[y]?.months || []).map((m) => String(Number(m.score) || 0));
  // Collect score labels that appear inside the year chart block
  const block = html.match(
    new RegExp(`<div class="visual-slot" data-visual="theme-score-${y}"[\\s\\S]*?</div>`),
  );
  let scoresInSvg = [];
  if (block) {
    scoresInSvg = [...block[0].matchAll(/font-size="8"[^>]*>(\d{2,3})</g)].map((m) => m[1]);
  }
  const matchScores =
    scoresInSvg.length === expected.length && scoresInSvg.every((s, i) => s === expected[i]);
  const row = { year: y, hasChart, scoreCount: scoresInSvg.length, matchScores };
  report.htmlGraphChecks.push(row);
  if (!hasChart) {
    report.ok = false;
    report.issues.push(`missing ${y} month chart in full HTML`);
  }
  if (block && !matchScores) {
    report.ok = false;
    report.issues.push(`${y} chart scores mismatch engine (${scoresInSvg.join(",")} vs ${expected.join(",")})`);
  }
}

// Current-year topic graphs (재물/직장) must caption defaultYear
const topicYear = book.defaultYear;
for (const label of [`${topicYear}년 월별 재물 지수`, `${topicYear}년 월별 직장 지수`]) {
  if (!html.includes(label)) {
    // optional if that topic section omitted charts — warn only for wealth which single uses
    report.htmlGraphChecks.push({ topicCaption: label, present: false });
  } else {
    report.htmlGraphChecks.push({ topicCaption: label, present: true });
  }
}

console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exitCode = 1;
