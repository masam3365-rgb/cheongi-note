import { buildCustomFortunePack, resetCustomFortuneDedupe } from "./customFortune.js";
import {
  DISHI_GLOSS,
  SHENSHA_GLOSS,
  TEN_GOD_GLOSS,
  WUXING_GUIDE,
  annotateMyungri,
  polishReportKorean,
  collectChartTerms,
  dayMasterPhrase,
  elementMarks,
  elementPhrase,
  favorBundlePhrase,
  resetPlainTermsState,
  strengthPhrase,
  termChip,
  termSummaryLine,
  topicEvidenceGuide,
} from "./plainTerms.js";
import { buildCareerPlaybook, buildRemedyGuide } from "./careerRemedyGuide.js";
import {
  businessPhaseForMonth,
  careerAgeBand,
  isAfterStartupYear,
  isSwitching,
  overlayCareerYearText,
  resolveLifeSituation,
  isRetireeMode,
} from "./lifeSituation.js";
import { buildDaYunLifeFlow } from "./flowCopy.js";
import { BRANCH_ELEMENT, STEM_ELEMENT, eul, eun, hasBatchim, koGz, tenGod } from "./ganzhi.js";
import { buildHealthElementReading, organTableHtml } from "./healthElementReading.js";
import {
  PAID_AGE_COUNT_TEXT,
  PAID_LIFE_STAGE_CRITERIA_TEXT,
  daYunDetailTitle,
  daYunPracticeLine,
  decadeDetailLines,
  yearTenCounselLine,
  stageRangeLabel,
  displayDaYunLabel,
  isPreDaYunCycle,
  lifeStagesOverlappingCycle,
  phasesOfCycles,
} from "./lifeStages.js";
import { buildTopicCounselSections, markSharedCharacterTold, resetTopicCounselDedupe } from "./topicCounsel.js";
import {
  balanceWrappedPages,
  createVisualBank,
  estimateBodyWeight,
  mergeSparseBodies as mergeSparseBodyList,
} from "./pageBalance.js";
import {
  svgDaYunTimeline,
  svgMonthFlowBars,
  svgMonthThemeBars,
  svgOrnamentLandscape,
  svgOrnamentWave,
  svgShiShenBars,
  svgTenYearFlow,
  svgYearThemeFlow,
  svgWuxingBalance,
} from "./reportVisuals.js";
import {
  REPORT_ART_CATALOG,
  artSizeForWeight,
  pickReportArt,
} from "./reportArt.js";
import { buildConcernDeepContent, hasConcernDeepSection } from "./concernDeepReport.js";
import { buildWealthCounselDeep, isWealthConcern } from "./wealthCounselDeep.js";
import {
  analyzeNatalLuckMeet,
  analyzeStrengthRefine,
  analyzeYunStack,
  strengthLayerCopy,
  customerRefineParagraphs,
  describeDayMonthMeet,
  hiddenElementNoteOnce,
  natalLuckCustomerLines,
  resetMingliCustomerCopy,
} from "./mingliRefine.js";
import { inspectJieQi, jieqiLuckAtMidMonth } from "./jieqiPrecise.js";
import {
  buildVoiceContext,
  careerQuestionTitle,
  detectCareerIntents,
  filledMonthLine,
  halfLines,
  MIDDLE_MONTH_NOTE,
  situationLines,
} from "./concernTopicCopy.js";
import { escapeConcernHtml } from "./concernAdvice.js";
import {
  FORTUNE_NATURE_NOTE,
  SCORE_READING_GUIDE,
  closingHopeLine,
  closingPracticeLines,
  closingThemeOf,
  closingWarmTitle,
  polishCustomerCopy,
  rewriteAwkwardCounsel,
  scoreCounsel,
  stripHonorific,
  withHonorific,
} from "./counselTone.js";
import {
  buildNatalChartBoardHtml,
  hourUnknownBoardNote,
  shenshaForPillar,
  shiShenBranchHideRows,
  shiShenBranchHideTableHtml,
  reportNatalContext,
  yongsinSummary,
  confirmedPillars,
} from "./natalChartBoard.js";
import { assertPaidReportIntegrity } from "./reportIntegrity.js";
import { buildDangSajuRelation } from "./dangSaju.js";
import { buildEastTenCounsel, buildEastTenTripleSections } from "./eastTenCounsel.js";
import { buildIntegratedCounsel } from "./integratedCounsel.js";
import { westernForReport } from "./localImprovedIntegration.js";
import { buildWesternRefine } from "./westernRefine.js";
import { buildWesternLifeCounsel } from "./westernLifeCounsel.js";

function reportWestern(reading, options = {}) {
  return westernForReport(reading, { ...reportHtmlOptions, ...options });
}

function westernPlaceNeedsDetail(reading) {
  const place = reading?.western?.place || {};
  const label = String(reading?.notices?.birthPlaceLabel || place.label || "");
  return Boolean(place.imprecise || reading?.western?.placeImprecise || /상세 시·군|미확인/.test(label));
}

function westernPlaceDetailNote(reading, extra = "") {
  const raw = String(reading?.notices?.birthPlaceLabel || reading?.western?.place?.label || "선택한 지역");
  const name = raw.replace(/\([^)]*미확인[^)]*\)/g, "").replace(/\(경도[^)]*\)/g, "").trim() || "선택한 지역";
  const euro = hasBatchim(name) ? "으로" : "로";
  return `출생지가 ${name}${euro} 입력되어 있으나 상세 시·군은 확인되지 않았습니다.${extra}`;
}

function westernScoreAside(topicId) {
  const id = String(topicId || "");
  if (id === "career") return "직업운 참고 지수";
  if (id === "business") return "사업·재물 참고 지수";
  if (id === "wealth") return "재물 참고 지수";
  return "본문의 운세 점수";
}

function buildWesternIndependentBody(reading, western, opts = {}) {
  const year = resolveReportAnalysisYear(reading, reportHtmlOptions);
  const refine = buildWesternRefine(reading.chart, {
    birthPlaceId: reading.birthPlaceId || reading.chart?.birthPlaceId || "",
  });
  const life = buildWesternLifeCounsel({
    refine,
    concern: reading.concern || reading.concernAdvice?.concern,
    role: reading.profile?.role,
    birthYear: reading.chart?.solar?.year,
    analysisYear: year,
    chart: reading.chart,
  });
  const ascOk = Boolean(refine.formalHouses && western?.rising?.name && western.rising.name !== "미확정");
  const planets = (refine.planets || []).filter((pl) => pl.id !== "sun" && pl.id !== "moon");
  const months = refine.transits2027?.months2027 || refine.transits2027?.months || [];
  const decade = refine.transits2027?.decade2027to2036 || [];
  const aspects = refine.aspects || [];
  const sunLabel = refine.sun?.sign || western?.sun?.name;
  const moonLabel = refine.moonUncertain ? "미확정" : refine.moon?.sign || western?.moon?.name;
  if (opts.compact) {
    return [
      p("서양 점성학은 사주명리와 다른 달력입니다. 두 결과를 억지로 맞추지 말고, 각각의 속도로 생활 참고만 하세요.", { plain: true }),
      p(
        "아래 별자리는 출생 시각을 한국 민정시(역사 표준시·서머타임 포함)로 UTC에 맞춘 뒤, 천문 위치(지심 진황도)로 계산한 값입니다. 날짜만으로 대략 읽는 별자리와 다를 수 있으며, 둘을 하나로 억지 맞추지 않습니다.",
        { plain: true },
      ),
      card(
        "태양·달·상승",
        [
          p(
            sunLabel && sunLabel !== "미확정"
              ? `태양은 ${sunLabel}자리입니다. 겉으로 밀고 싶은 목표의 참고입니다.`
              : "태양 별자리를 날짜만으로 확정하지 않습니다.",
            { plain: true },
          ),
          p(
            refine.moonUncertain
              ? "출생 시각이 없어 달 별자리는 확정하지 않습니다."
              : `달은 ${moonLabel || "—"}자리입니다. 쉬고 싶을 때의 감정 참고입니다.`,
            { plain: true },
          ),
          p(
            ascOk
              ? `상승 ${western.rising.name}자리입니다. 처음 드러나는 태도의 참고입니다.`
              : westernPlaceNeedsDetail(reading)
                ? `${westernPlaceDetailNote(reading)} 서양 점성학 상승궁·중천·하우스는 확정하지 않습니다.`
                : "출생 시각 또는 출생지가 부족해 상승은 확정하지 않습니다.",
            { plain: true },
          ),
        ].join(""),
      ),
      card(
        "질문과의 연결",
        p(
          `${eun(
            `태양 ${sunLabel || "—"}자리, 달 ${moonLabel || "—"}자리${
              ascOk ? `, 상승 ${western.rising.name}자리` : ""
            }`,
          )} 목표와 휴식의 참고입니다. 두 속도를 같은 주에 키우지 마시고, 오늘 할 수 있는 일 하나만 정해 보세요.`,
          { plain: true },
        ),
      ),
      card(
        "행성 사이 주요 각도",
        aspects.length
          ? `${p("가까이 놓인 각만 적습니다. 합·삼분각이 반드시 길하고 사각·대립각이 반드시 흉한 것은 아닙니다.", { plain: true })}${aspects
              .map((a) => p(`${a.a}와 ${a.b}: ${a.aspect} (실제 ${a.actualAngle}°, 허용 ${a.maxOrb}° 안 ${a.orb}°)`, { plain: true }))
              .join("")}`
          : p("허용각 안의 주요 각이 없거나 황경이 부족해 각도를 적지 않았습니다.", { plain: true }),
      ),
      card("성격·일·재물 참고", [p(life.topics?.nature || life[2] || ""), p(life.topics?.career || life[3] || ""), p(life.topics?.wealth || life[4] || "")].join("")),
      p("건강 증상은 의료진과 상담하시고, 재물 결정은 생활 숫자로 확인하세요. 별자리는 기질과 속도의 참고입니다.", { plain: true }),
    ].join("");
  }
  return [
    p("서양 점성학은 사주명리와 다른 달력입니다. 두 결과를 억지로 맞추지 말고, 각각의 속도로 생활 참고만 하세요.", { plain: true }),
    card(
      "태양 별자리와 기본 성향",
      p(
        sunLabel && sunLabel !== "미확정"
          ? `태양은 ${sunLabel}자리입니다. 겉으로 밀고 싶은 목표의 참고이며, 12운성 양(養)과는 다른 말입니다.`
          : "태양 별자리를 날짜만으로 확정하지 않습니다.",
        { plain: true },
      ),
    ),
    card(
      "달 별자리와 내면의 감정",
      p(
        refine.moonUncertain
          ? "출생 시각이 없어 달 별자리는 하루 안에서 갈릴 수 있어 확정하지 않습니다."
          : `달은 ${moonLabel || "—"}자리입니다. 쉬고 싶을 때의 감정 참고입니다.`,
        { plain: true },
      ),
    ),
    card(
      "상승궁·중천·하우스",
      p(
        ascOk
          ? `상승 ${western.rising.name}자리, 중천 ${refine.angles?.mc?.sign || "—"}자리입니다. 처음 드러나는 태도와 바깥에서 보이는 역할의 참고입니다. 12하우스는 상승에서 30도씩 나눈 균등 분할이며, 이 리포트는 플라시두스 하우스 방식을 쓰지 않습니다.`
          : westernPlaceNeedsDetail(reading)
            ? `${westernPlaceDetailNote(reading)} 서양 점성학 상승궁·중천·하우스는 확정하지 않습니다.`
            : "출생 시각 또는 출생지가 부족해 상승·중천·하우스는 확정하지 않습니다.",
      ),
    ),
    card(
      "주요 행성",
      planets
        .filter((pl) => pl.sign && !pl.withheld)
        .map((pl) =>
          p(
            `${pl.name}은 ${pl.sign}자리입니다.${
              {
                mercury: " 생각과 말의 속도 참고입니다.",
                venus: " 가치·재물 감각 참고입니다.",
                mars: " 추진과 말투의 세기 참고입니다.",
                jupiter: " 확장·배움의 방향 참고입니다.",
                saturn: " 책임과 한계의 방향 참고입니다.",
                uranus: " 변화의 리듬 참고이며 사건을 확정하지 않습니다.",
                neptune: " 이상·휴식의 결 참고이며 진단을 확정하지 않습니다.",
                pluto: " 깊이 있는 정리의 결 참고이며 운명을 확정하지 않습니다.",
              }[pl.id] || ""
            }${pl.retrograde ? " 역행은 성격 결함이 아닙니다." : ""}`,
            { plain: true },
          ),
        )
        .join("") || p("행성 위치가 짧습니다.", { plain: true }),
    ),
    card(
      "행성 사이 주요 각도",
      aspects.length
        ? `${p("각도는 두 행성 사이 거리입니다. 합·삼분각이 반드시 길하고 사각·대립각이 반드시 흉한 것은 아닙니다.", { plain: true })}${aspects
            .map((a) => p(`${a.a}와 ${a.b}: ${a.aspect} (실제 ${a.actualAngle}°, 허용 ${a.maxOrb}° 안 ${a.orb}°)`, { plain: true }))
            .join("")}`
        : p("주요 각도가 허용각 안에 없거나 시각이 부족합니다.", { plain: true }),
    ),
    card("성격·장단점", p(life.topics?.nature || life[2] || "", { plain: true })),
    card(
      "직업·재물·사랑·가족·건강·노후",
      [
        p(life.topics?.career || life[3] || ""),
        p(life.topics?.wealth || life[4] || ""),
        p(life.topics?.love || ""),
        p(life.topics?.family || life[6] || ""),
        p(life.topics?.health || ""),
        p(life.topics?.laterLife || life[5] || ""),
      ].join(""),
    ),
    card("질문과의 연결", p(life.topics?.question || life[1] || "", { plain: true })),
    card(
      `${year}년 월중순 목성·토성 위치`,
      months.length
        ? `${p("월 중순 지심 위치입니다. 개인 하우스 이동이나 사건이 아닙니다.", { plain: true })}${months
            .map((m) => p(`${m.month}월: 목성 ${m.jupiter}, 토성 ${m.saturn}`, { plain: true }))
            .join("")}`
        : p("참고 위치가 짧습니다.", { plain: true }),
    ),
    card(
      "2027~2036년 연중순 목성·토성",
      decade.length
        ? decade.map((d) => p(`${d.year}년: 목성 ${d.jupiter}, 토성 ${d.saturn}`, { plain: true })).join("")
        : p("연중순 위치가 짧습니다.", { plain: true }),
    ),
    card(
      "명리와의 공통점과 차이점",
      [...(life.agree || []), ...(life.differ || [])].map((line) => p(line)).join(""),
    ),
    p("건강 증상은 의료진과 상담하시고, 재물 결정은 생활 숫자로 확인하세요. 별자리는 기질과 속도의 참고입니다.", { plain: true }),
  ].join("");
}

function fortunePack(reading) {
  const western = reportWestern(reading);
  return buildCustomFortunePack({ ...reading, western });
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 본문 문단 — 주제별 오행·십신·12운성·신살 괄호 풀이 포함 */
function timeSlotOf(topic, options = {}) {
  if (options.slot || options.timeSlot) return options.slot || options.timeSlot;
  const t = String(topic || "");
  if (/year|tenyear|dayun|newyear|세운|대운/.test(t)) return "year";
  if (/timing|month|월운/.test(t)) return "month";
  return "body";
}

function p(text, options = {}) {
  const body = polishCustomerCopy(String(text || ""), { slot: timeSlotOf(options.topic, options) });
  const keep = options.keepRepeat ? body : takeFreshLine(body);
  if (!keep) return "";
  if (options.plain) return `<p>${esc(polishReportKorean(keep))}</p>`;
  return `<p>${esc(annotateMyungri(keep, options))}</p>`;
}

function withTopic(topic) {
  const slot = timeSlotOf(topic);
  return (text, options = {}) => p(text, { topic, slot, ...options });
}

function renderFieldBlocks(fields, topic = "career") {
  return (fields || [])
    .map(
      (f) => `<div class="job-block">
      <h4>【${esc(f.name)}】 <span class="quiet">${esc(elementPhrase(f.element, topic))}</span></h4>
      <p class="jobs">${esc((f.jobs || []).join(" · "))}</p>
    </div>`,
    )
    .join("");
}

function renderRemedyCompareTable(rows) {
  const body = (rows || [])
    .map(
      (r) => `<tr>
      <td class="lbl">${esc(r.label)}</td>
      <td class="good">${esc(r.good)}</td>
      <td class="bad">${esc(r.bad)}</td>
    </tr>`,
    )
    .join("");
  return `<div class="table-wrap"><table class="compare-table">
    <thead><tr><th>구분</th><th>좋은 영향을 주는 것 (용신·희신 보강)</th><th>피하거나 줄여야 할 것 (기신 절제)</th></tr></thead>
    <tbody>${body}</tbody>
  </table>
  <p class="quiet">음식·색상·방위·숫자·초성은 전통 역학의 상징적 참고입니다. 오늘 생활 습관 하나를 고르는 힌트로 쓰세요.</p></div>`;
}

function buildCareerGuidePages(reading, partLabel) {
  const chart = reading.chart;
  const sitNow = resolveLifeSituation(reading, reportHtmlOptions.analysisYear);
  const play = buildCareerPlaybook(chart, { situation: sitNow });
  const pt = withTopic("career");
  const oc = (text) => overlayCareerYearText(text, sitNow);
  const pages = [];
  const senior = seniorLife(reading);
  if (compactPaidLayout()) {
    return mergeSparseBodies(
      [
        sectionBlocks(`${partLabel} · ${senior ? "일거리·부업 참고" : "진로 지침서"}`, "진로", [
          `<div class="evidence"><h3>핵심</h3>${pt(oc(play.primaryIntro))}</div>`,
          card(
            senior ? "경험을 나눌 수 있는 방향" : "1순위 분야",
            senior
              ? pt(
                  "입력하신 직장명이 없어 직함을 추정하지 않습니다. 오행·십성으로 보면 시간제 자문, 짧은 강의·설명, 서류 정리, 지역에서 경험을 나누는 일처럼 생활비를 흔들지 않는 부업이 참고입니다.",
                )
              : renderFieldBlocks(play.primaryFields),
          ),
          senior
            ? card(
                "은퇴 후 참고",
                pt(
                  "이미 들어오는 이체와 생활비를 먼저 맞추고, 새 일은 무리하지 않는 시간부터 보세요. 가족·여가와 겹치는 날은 새 일을 열지 마세요.",
                ),
              )
            : card("차선·전공", `${pt(oc(play.secondaryIntro))}${renderFieldBlocks(play.secondaryFields)}${pt(oc(play.majorTipText))}`),
        ]),
      ],
      1200,
    );
  }

  // 지침서·차선·전공을 과밀 없이 나누되, 전공 팁이 혼자 희소 페이지가 되지 않게 차선 장에 붙임
  pages.push(
    sectionBlocks(`${partLabel} · 진로 지침서`, "진로", [
      `<div class="evidence"><h3>명리학적 근거 요약</h3>
      ${pt(oc(play.primaryIntro))}
      ${pt(topicEvidenceGuide("career"))}
    </div>`,
      card("1순위 · 최상위 적성 분야와 현대 추천 직종", renderFieldBlocks(play.primaryFields)),
      card(
        "읽는 법",
        pt(
          "위 직종은 2026년 산업 기준으로 정리한 목록입니다. 한 분야를 고른 뒤, 그 안의 직종 2~3개만 포트폴리오·자격·인턴 후보로 좁히면 실행이 빨라집니다.",
        ),
      ),
    ]),
  );
  pages.push(
    sectionBlocks(`${partLabel} · 진로 차선·전공`, "진로", [
      `<div class="evidence"><h3>차선책 안내</h3>${pt(oc(play.secondaryIntro))}</div>`,
      card("2순위 · 안정 성취 직종 (중위급)", renderFieldBlocks(play.secondaryFields)),
      senior
        ? card(
            "은퇴 후 참고",
            pt("학과 추천 대신 생활비·부업·재취업 속도만 적습니다."),
          )
        : card("대학 전공 선택 팁", pt(oc(play.majorTipText))),
      card(
        "이번 주 실천",
        pt(
          `이번 주, 1순위 분야 중 하나와 차선 분야 중 하나를 고르고 ‘관심 직종 3개’만 메모하세요. 사회 태도(월주) ${chart.monthGod || "—"}도 함께 보세요.`,
        ),
      ),
    ]),
  );

  return mergeSparseBodies(pages, 900);
}

const CONCERN_ANSWER_TITLE = "고객님이 가장 궁금해하신 질문에 대한 답변";

function uniqueGuideLines(lines, limit = 3) {
  const seen = new Set();
  const out = [];
  for (const line of lines || []) {
    const text = String(line || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;
    const key = text.replace(/\s+/g, "").slice(0, 40);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= limit) break;
  }
  return out;
}

function formatMonthList(rows) {
  return [...(rows || [])]
    .map((row) => Number(row?.month ?? row))
    .filter((month) => Number.isFinite(month))
    .sort((a, b) => a - b)
    .map((month) => `${month}월`)
    .join("·");
}

function sortMonthMentions(text) {
  return String(text || "").replace(/(?:\d{1,2}월·)+\d{1,2}월/g, (chunk) => {
    const months = [...chunk.matchAll(/(\d{1,2})월/g)].map((match) => Number(match[1]));
    return [...months].sort((a, b) => a - b).map((month) => `${month}월`).join("·");
  });
}

function lifeActionGuideCard({ prepare, caution, practice, topicId = "" }) {
  const prepareLines = uniqueGuideLines(prepare, 1);
  const cautionLines = uniqueGuideLines(caution, 1);
  const practiceLines = uniqueGuideLines(practice, 1);
  if (!prepareLines.length && !cautionLines.length && !practiceLines.length) return "";
  const cautionText =
    cautionLines[0] ||
    (topicId === "health"
      ? "컨디션이 떨어지면 일정을 하나 줄이세요. 증상은 의료진과 상의하세요."
      : topicId === "wealth" || topicId === "business"
        ? "확인되지 않은 투자와 큰 송금은 서두르지 마세요. 결과는 보장되지 않습니다."
        : "점수가 낮은 시기에는 큰 결정을 하루 미루고, 이미 시작한 일부터 정리하세요.");
  return solidCard(
    "실생활 행동 지침",
    [
      "<h3>지금 준비하면 좋은 것</h3>",
      p(prepareLines[0] || "이번 주에 확인할 서류·일정·대화 중 하나만 메모에 적어 두세요."),
      "<h3>조심해야 할 것</h3>",
      p(cautionText),
      "<h3>실생활에서 실천할 행동 지침</h3>",
      p(practiceLines[0] || "할 일 하나와 하지 않을 일 하나를 달력에 함께 적으세요."),
    ].join(""),
    "action-guide-card",
  );
}

function topicMonthField(topicId) {
  if (topicId === "wealth" || topicId === "business") return "wealthScore";
  if (topicId === "career") return "careerScore";
  if (["marriage", "family", "children", "compatibility"].includes(topicId)) return "relationScore";
  return "score";
}

function topicMonthEnds(item, reading) {
  const year = Number(reading.analysisYear) || Number(reading.yearFortune?.defaultYear) || new Date().getFullYear();
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  const field = topicMonthField(item?.id);
  const ranked = [...months]
    .map((row) => ({ month: Number(row.month), score: Number(row?.[field] ?? row?.score) }))
    .filter((row) => Number.isFinite(row.month) && Number.isFinite(row.score))
    .sort((a, b) => b.score - a.score);
  if (ranked.length) {
    return {
      year,
      best: ranked.slice(0, 2),
      hard: [...ranked].reverse().slice(0, 2),
    };
  }
  const pack = reading.yearFortune?.byYear?.[year] || null;
  return {
    year,
    best: (pack?.bestMonths || []).slice(0, 2),
    hard: (pack?.hardMonths || []).slice(0, 2),
  };
}

function usableTopicActions(item, reading) {
  const role = String(reading?.profile?.role || "");
  const studentLike = role === "student" || role === "seeker";
  return (item.actions || []).filter((line) => {
    const text = String(line || "");
    if (item.id === "career" && !studentLike && /전공|원서|모의고사|학과|접수·면접|성적/.test(text)) return false;
    return Boolean(text.trim());
  });
}

function topicLifeActionGuide(item, reading) {
  const { year, best, hard } = topicMonthEnds(item, reading);
  const actions = usableTopicActions(item, reading);
  const prepare = [
    actions[0] ||
      (best.length
        ? `${year}년 ${formatMonthList(best)}에 ${item.title} 준비 일정 하나만 옮겨 보세요.`
        : `${item.title}에서 확인할 일정 하나만 메모하세요.`),
  ];
  const caution = [
    item.id === "health"
      ? "컨디션이 떨어지면 일정을 하나 줄이세요. 증상은 의료진과 상의하세요."
      : item.id === "wealth" || item.id === "business"
        ? "확인되지 않은 투자와 큰 송금은 서두르지 마세요. 결과는 보장되지 않습니다."
        : hard.length
          ? `${year}년 ${formatMonthList(hard)}에는 ${item.title}의 큰 결정을 숫자와 조건을 맞춘 뒤 진행하세요.`
          : "",
  ];
  const practice = [
    actions[1] || `${item.title}에서는 할 일 하나와 하지 않을 일 하나만 남기세요.`,
  ];
  return lifeActionGuideCard({ prepare, caution, practice, topicId: item.id });
}

function yearLifeActionGuide(yearRow) {
  const year = yearRow?.year;
  const high = Number(yearRow?.score) >= 64;
  return lifeActionGuideCard({
    prepare: [
      high
        ? `${year}년에는 추진할 일 하나와 필요한 서류·대화를 먼저 준비하세요.`
        : `${year}년에는 확장보다 정리·점검 일정을 먼저 달력에 넣으세요.`,
    ],
    caution: [`${year}년의 큰 결정은 세운 점수와 하루 여유를 함께 두시고, 준비한 일부터 이어 가세요.`],
    practice: [`${year}년 메모에는 준비할 일 하나와 미룰 일 하나만 남기세요.`],
    topicId: "year",
  });
}

function monthLifeActionGuide(monthRows, year) {
  const rows = monthRows || [];
  const first = rows[0];
  const last = rows[rows.length - 1] || first;
  const label =
    rows.length > 1 ? `${year}년 ${first?.month}~${last?.month}월` : `${year}년 ${first?.month}월`;
  return lifeActionGuideCard({
    prepare: [first?.checkDates?.[0] ? `${label} 점검일만 달력에 옮기세요.` : `${label}에는 할 일 하나를 달력에 먼저 적으세요.`],
    caution: [first?.watchDates?.[0] ? `${label} 주의일에는 새 약속보다 기존 일정 확인을 우선하세요.` : `${label} 주의일을 달력에 표시하세요.`],
    practice: [`${label}에는 주의일 표시와 하지 않을 일 하나만 지키면 충분합니다.`],
    topicId: "timing",
  });
}

function card(title, body) {
  const heading = title ? `<h3>${esc(title)}</h3>` : "";
  const raw = String(body || "");
  const first = raw.match(/^(\s*<p[\s\S]*?<\/p>)/);
  // 제목+첫 문단만 keep — 카드 전체를 avoid하면 쪽 넘침·공백이 커짐
  if (heading && first) {
    return `<div class="card"><div class="card-keep">${heading}${first[1]}</div><div class="card-body">${raw.slice(first[0].length)}</div></div>`;
  }
  if (heading) {
    return `<div class="card"><div class="card-keep">${heading}</div><div class="card-body">${raw}</div></div>`;
  }
  return `<div class="card"><div class="card-body">${raw}</div></div>`;
}

/** 제목·본문을 한 덩어리로 — 맺음/시작 안내처럼 줄 겹침·고립을 막음 */
function solidCard(title, body, extraClass = "") {
  const cls = ["card", "solid-card", extraClass].filter(Boolean).join(" ");
  const heading = title ? `<h3>${esc(title)}</h3>` : "";
  const raw = String(body || "");
  const first = raw.match(/^(\s*<p[\s\S]*?<\/p>)/);
  if (heading && first) {
    return `<div class="${cls}"><div class="card-keep">${heading}${first[1]}</div><div class="card-body">${raw.slice(first[0].length)}</div></div>`;
  }
  return `<div class="${cls}">${heading}<div class="card-body">${raw}</div></div>`;
}

/** 표 제목과 표를 한 덩어리로 — 인쇄 시 제목만 남지 않게 */
function tableBlock(caption, tableHtml) {
  const cap = caption ? `<div class="table-caption">${esc(caption)}</div>` : "";
  return `<div class="table-block">${cap}${tableHtml}</div>`;
}

/** 제목 + 본문 블록. 모든 섹션 공통 — 제목과 첫 본문은 반드시 같은 페이지 */
function sectionBlocks(title, num, blocks) {
  const list = (blocks || []).filter(Boolean);
  if (!list.length) return keepHead(title, num, "");
  // 제목+첫 블록(+가능하면 둘째)을 keep — 제목 고립·한 줄 페이지 예방
  if (list.length >= 2) {
    const pair = `${list[0]}${list[1]}`;
    const pairW = bodyWeight(pair);
    if (pairW <= 720 || bodyWeight(list[0]) < 420) {
      return `${keepHead(title, num, pair)}${list.slice(2).join("")}`;
    }
  }
  return `${keepHead(title, num, list[0])}${list.slice(1).join("")}`;
}

function footer(n, total = "__TOTAL_PAGES__") {
  return `<div class="footer">천기노트 — 참고용 안내 자료 &nbsp;|&nbsp; ${n} / ${total}</div>`;
}

function bodyWeight(html) {
  return estimateBodyWeight(html);
}

/** 내용이 적은 인접 페이지를 자연스럽게 합침(빈 공간 패딩·문장 복붙 없음) */
function mergeSparseBodies(bodies, softLimit = 980) {
  return mergeSparseBodyList(bodies, softLimit);
}

/** 가중치 기준으로 묶어 한 장에 배치 */
function packBodies(bodies, perPage = 2, softLimit = 1100) {
  const list = (bodies || []).filter((b) => b && String(b).trim());
  const out = [];
  let merged = "";
  let count = 0;
  for (const body of list) {
    if (!merged) {
      merged = body;
      count = 1;
      continue;
    }
    if (count >= perPage || bodyWeight(merged) + bodyWeight(body) > softLimit) {
      out.push(merged);
      merged = body;
      count = 1;
    } else {
      merged = `${merged}\n<hr class="rule" />\n${body}`;
      count += 1;
    }
  }
  if (merged) out.push(merged);
  return out;
}

function counselCard(title, lines, pt) {
  // 주제 고유 문장은 유지. 가족·세운 총평처럼 주제마다 같은 문장만 1회로.
  const SHARED =
    /남성에게는 원칙과 역할|여성에게는 먹이고 돌보는|가족 분위기는 내 자리|자녀 성향은 확정이 아니라|비교적 밝은 해는|표와 본문의 종합 점수|잠자리 앞에는 버리는/;
  const paras = uniqueParagraphs(lines || [])
    .map((line) => {
      const s = String(line);
      if (SHARED.test(s)) {
        const fresh = takeFreshLine(s);
        return fresh ? pt(fresh) : "";
      }
      return pt(s);
    })
    .filter(Boolean);
  if (!paras.length) return "";
  // 제목 + 첫 1~2문단만 keep
  const keepN = Math.min(2, paras.length);
  const headParas = paras.slice(0, keepN).join("");
  const restParas = paras.slice(keepN).join("");
  return `<div class="card counsel"><div class="card-keep"><h3>${esc(title)}</h3>${headParas}</div>${restParas ? `<div class="card-body">${restParas}</div>` : ""}</div>`;
}

/** 표지·목차·안내의 쪽수 자리표시자 + 바닥글 번호 + 마지막 쪽 break 해제
 * @param {string[]} pageHtmlList
 * @param {number} [totalOverride] 실제 PDF 쪽수(논리 .page 수와 다를 때)
 */
function finalizePageList(pageHtmlList, totalOverride) {
  const withToc = stampDynamicToc(pageHtmlList);
  const logical = withToc.length;
  const total =
    totalOverride != null && Number.isFinite(Number(totalOverride)) && Number(totalOverride) > 0
      ? Number(totalOverride)
      : logical;
  return withToc.map((html, idx) => {
    let out = String(html).replace(/__TOTAL_PAGES__/g, String(total));
    // 바닥글: 현재 / 전체
    out = out.replace(
      /천기노트 — 참고용 안내 자료 &nbsp;\|&nbsp; [^<]*/g,
      `천기노트 — 참고용 안내 자료 &nbsp;|&nbsp; ${idx + 1} / ${total}`,
    );
    // 표지·목차 안내 문구도 논리 쪽수와 맞추되, override가 있으면 그 값 사용
    out = out.replace(/전체\s*\d+\s*페이지/g, `전체 ${total}페이지`);
    out = out.replace(/총\s*\d+\s*페이지/g, `총 ${total}페이지`);
    if (idx === logical - 1) {
      out = out.replace(/class="page([^"]*)"/, (m, cls) =>
        /\blast-page\b/.test(cls) ? m : `class="page${cls} last-page"`,
      );
    }
    return out;
  });
}

/** 인쇄 맞춤·쪽수 동기화 후 목차·바닥글을 다시 찍을 때 사용 */
export function restampReportNavigation(fullHtml, totalOverride) {
  const chunks = String(fullHtml || "")
    .split(/(?=<div class="page)/)
    .filter((c) => /class="page/.test(c));
  if (chunks.length < 2) return fullHtml;
  const rest = finalizePageList(chunks, totalOverride);
  if (!/<main class="sheet-root">/.test(fullHtml)) {
    return rest.join("\n");
  }
  return String(fullHtml).replace(
    /<main class="sheet-root">[\s\S]*?<\/main>/,
    `<main class="sheet-root">${rest.join("\n")}</main>`,
  );
}

function isTocPageHtml(html) {
  return /toc-page|目次/.test(String(html || "")) && !/cover-page/.test(String(html || ""));
}

function tocRowsHtml(entries) {
  return (entries || [])
    .map(
      (e) =>
        `<div class="toc-row"><div class="part">${esc(e.part)}</div><div class="topic">${esc(e.title)}</div><div class="toc-page-no">${e.page}</div></div>`,
    )
    .join("");
}

/** 1장에 무리 없이 들어가는 목차 행 수(글자 축소 없이). 초과 시 2장으로 나눔 */
const TOC_ONE_PAGE_MAX = 22;

function tocSplitIndex(entries) {
  const n = entries.length;
  if (n <= TOC_ONE_PAGE_MAX) return n;
  // 주제 장(～제14부) / 대운·월운·개운·총운·맞춤·맺음
  const prefer15 = entries.findIndex((e) => e.part === "제15부");
  if (prefer15 >= 10 && prefer15 <= 16) return prefer15;
  return Math.min(14, Math.ceil(n / 2));
}

function buildTocContinuedPage(templateHtml, rowsHtml) {
  let html = String(templateHtml || "");
  html = html.replace(/class="page([^"]*)"/, (m, cls) => {
    let next = cls;
    if (!/\bkeep-apart\b/.test(next)) next += " keep-apart";
    if (!/\btoc-continued\b/.test(next)) next += " toc-continued";
    return `class="page${next}"`;
  });
  html = html.replace(/<h2>[^<]*<\/h2>/, "<h2>目次 · 차례 (계속)</h2>");
  html = html.replace(
    /<p class="quiet">[\s\S]*?<\/p>/,
    `<p class="quiet">목차 이어짐 · 전체 __TOTAL_PAGES__페이지</p>`,
  );
  html = replaceTocInner(html, rowsHtml);
  return html;
}

function collectTocEntries(pages, tocStartIdx, tocCount) {
  const entries = [];
  const seen = new Set();
  const titleKey = (title) =>
    String(title || "")
      .replace(/\s+/g, "")
      .replace(/·/g, "");
  const add = (part, title, page) => {
    const t = String(title || "").trim();
    if (!t) return;
    const tk = titleKey(t);
    if (seen.has(`t:${tk}`) || seen.has(`${part}|${t}`)) return;
    if (/질문/.test(t) && seen.has("concern")) return;
    if (/맺음/.test(t) && seen.has("closing")) return;
    seen.add(`t:${tk}`);
    seen.add(`${part}|${t}`);
    if (/질문/.test(t) || part === "맞춤") seen.add("concern");
    if (/맺음/.test(t) || part === "맺음") seen.add("closing");
    if (/신년운세/.test(t)) seen.add("newyear-toc");
    entries.push({ part, title: t, page });
  };
  pages.forEach((html, idx) => {
    if (isTocPageHtml(html)) return;
    if (/cover-page|book-cover/.test(html)) return;
    if (/리포트 시작 안내/.test(html) && !/data-toc-part=/.test(html)) return;
    const partM = html.match(/data-toc-part="([^"]*)"/);
    const titleM = html.match(/data-toc-title="([^"]*)"/);
    if (partM && titleM) add(partM[1], titleM[1], idx + 1);
    const ny = String(html).match(/(\d{4})년 신년운세/);
    if (ny) add("신년", ny[0], idx + 1);
    if (/내 사주 한눈에|사주명식표/.test(html) && /四柱/.test(html) && !seen.has("overview-natal")) {
      seen.add("overview-natal");
      add("한눈", "사주명식표", idx + 1);
    }
    if (
      (/고객님이 가장 궁금해하신 질문에 대한 답변/.test(html) || /개인 맞춤 심층 분석/.test(html)) &&
      /맞춤1/.test(html)
    ) {
      add("맞춤", CONCERN_ANSWER_TITLE, idx + 1);
    }
    if (/>\s*맺음(말)?\s*</.test(html) && /맺음/.test(html)) {
      add("맺음", "맺음말", idx + 1);
    }
  });
  return entries;
}

/** 본문 data-toc-* / 주요 h2를 스캔해 목차 페이지를 실제 쪽수·순서로 재작성(필요 시 2장) */
function stampDynamicToc(pageHtmlList) {
  const pages = [...(pageHtmlList || [])];
  const tocIdx = pages.findIndex((h) => isTocPageHtml(h));
  if (tocIdx < 0) return pages;

  let tocCount = 0;
  while (tocIdx + tocCount < pages.length && isTocPageHtml(pages[tocIdx + tocCount])) {
    tocCount += 1;
  }

  let entries = collectTocEntries(pages, tocIdx, tocCount);
  if (!entries.length) return pages;

  const needTwo = entries.length > TOC_ONE_PAGE_MAX;
  if (needTwo && tocCount === 1) {
    pages.splice(tocIdx + 1, 0, buildTocContinuedPage(pages[tocIdx], ""));
    tocCount = 2;
    entries = collectTocEntries(pages, tocIdx, tocCount);
  } else if (!needTwo && tocCount > 1) {
    pages.splice(tocIdx + 1, tocCount - 1);
    tocCount = 1;
    entries = collectTocEntries(pages, tocIdx, tocCount);
  }

  const splitAt = tocSplitIndex(entries);
  pages[tocIdx] = replaceTocInner(pages[tocIdx], tocRowsHtml(entries.slice(0, splitAt)));
  pages[tocIdx] = pages[tocIdx].replace(/<h2>[^<]*<\/h2>/, "<h2>目次 · 차례</h2>");

  if (needTwo && tocCount >= 2) {
    const restRows = tocRowsHtml(entries.slice(splitAt));
    pages[tocIdx + 1] = buildTocContinuedPage(pages[tocIdx + 1], restRows);
    if (restRows && !/<div class="toc-row">/.test(pages[tocIdx + 1])) {
      pages[tocIdx + 1] = pages[tocIdx + 1].replace(
        /(<div class="dense"[^>]*>)([\s\S]*?)(<\/div>\s*<div class="footer">)/,
        `$1$2<div class="toc">${restRows}</div>$3`,
      );
    }
  }

  return pages;
}

/** <div class="toc">…</div> 블록만 깊이 계산으로 교체(내부 toc-row </div>에 잘리지 않게) */
function replaceTocInner(html, rowsHtml) {
  const start = String(html).indexOf('<div class="toc">');
  if (start < 0) return html;
  let i = start + '<div class="toc">'.length;
  let depth = 1;
  while (i < html.length && depth > 0) {
    const nextOpen = html.indexOf("<div", i);
    const nextClose = html.indexOf("</div>", i);
    if (nextClose < 0) break;
    if (nextOpen >= 0 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + 4;
    } else {
      depth -= 1;
      i = nextClose + 6;
      if (depth === 0) {
        return `${html.slice(0, start)}<div class="toc">${rowsHtml}</div>${html.slice(i)}`;
      }
    }
  }
  return html;
}

function markFirstToc(pageHtml, part, title) {
  if (!pageHtml || !part) return pageHtml;
  // 페이지에 이미 같은 항목이 있으면 유지. 다른 항목이 있어도 섹션 헤드만 비어 있으면 보강하지 않음(페이지당 1표기).
  if (/data-toc-part=/.test(pageHtml)) return pageHtml;
  const partEsc = esc(part);
  const titleEsc = esc(title || part);
  let out = String(pageHtml).replace(
    /<div class="page([^"]*)"/,
    `<div class="page$1" data-toc-part="${partEsc}" data-toc-title="${titleEsc}"`,
  );
  if (/<div class="section-head"/.test(out)) {
    out = out.replace(
      /<div class="section-head"/,
      `<div class="section-head" data-toc-part="${partEsc}" data-toc-title="${titleEsc}"`,
    );
  }
  return out;
}

function reportHeader(reading) {
  return `<div class="report-header">천기노트 | ${esc(withHonorific(reading.displayName))} 맞춤 리포트</div>`;
}

function formatReportDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}.${m}.${d}`;
}

const WX_COLOR = {
  목: { bg: "#e8f5e9", fg: "#1b5e20", border: "#66bb6a", label: "木" },
  화: { bg: "#ffebee", fg: "#8b0000", border: "#e57373", label: "火" },
  토: { bg: "#fff8e1", fg: "#7a4f01", border: "#ffb74d", label: "土" },
  금: { bg: "#f5f5f5", fg: "#424242", border: "#c9a227", label: "金" },
  수: { bg: "#e3f2fd", fg: "#0d47a1", border: "#64b5f6", label: "水" },
};

const STYLES = `
/* A4 중앙 배치: @page margin=0, 여백은 .page padding 15mm(좌우·상하 동일) */
/* CSS zoom으로 장을 맞추지 않음 — zoom은 좌상단 축소로 오른쪽 공백을 만듦 */
@page { size: A4 portrait; margin: 0; }
* {
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  color-adjust: exact !important;
  box-sizing: border-box;
}
html, body {
  font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', 'Batang', serif;
  margin: 0;
  color: #2a2420;
  background: #f7f1e6;
  font-size: 12.5pt;
  line-height: 1.6;
  word-break: keep-all;
  overflow-wrap: break-word;
  text-align: left;
}
p {
  orphans: 2;
  widows: 2;
  margin: 0 0 0.5em;
  break-inside: auto;
  page-break-inside: auto;
  text-align: left;
}
.page {
  width: 210mm;
  max-width: 210mm;
  margin-left: auto;
  margin-right: auto;
  /* 화면·인쇄 공통: 좌우·상하 15mm — 본문 블록이 A4 정중앙 */
  min-height: calc(297mm - 30mm);
  padding: 15mm;
  position: relative;
  background: #f7f1e6;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  /* 화면 구분만 — 인쇄 강제 break는 @media print의 .page+.page before만 사용(이중 break→빈 쪽) */
  page-break-after: auto;
  break-after: auto;
}
.page .dense {
  width: 100%;
  max-width: 100%;
  margin: 0 auto;
  overflow-x: hidden;
  text-align: left;
}
.sheet-root > .page:last-child,
.page.last-page {
  page-break-after: auto;
  break-after: auto;
}
.page.cover-page {
  padding: 0;
  min-height: 0;
}
.page.flow { page-break-inside: auto; }
/* 제목+첫 블록만 묶음 — 과대 keep은 Chromium이 무시하며 고립 제목을 만듦 */
.keep-block {
  /* 전체 avoid는 과대 블록에서 빈 꼬리 쪽을 만듦 — 제목 결합만 CSS로 유지 */
  break-inside: auto;
  page-break-inside: auto;
  break-after: auto;
}
.keep-block > .section-head {
  break-after: avoid;
  page-break-after: avoid;
}
.keep-block > .section-head + * {
  break-before: avoid;
  page-break-before: avoid;
}
.card-keep {
  break-inside: auto;
  page-break-inside: auto;
}
h1, h2, h3, h4 {
  break-after: avoid;
  page-break-after: avoid;
  break-inside: avoid;
  page-break-inside: avoid;
}
.month-keep {
  break-inside: avoid;
  page-break-inside: avoid;
}
.solid-card > h3 {
  break-after: avoid;
  page-break-after: avoid;
}
.solid-card > h3 + .card-body {
  break-before: avoid;
  page-break-before: avoid;
}
h2 {
  color: #14233a;
  border-bottom: 1.5px solid #c9a227;
  padding-bottom: 6px;
  font-size: 15.5pt;
  line-height: 1.4;
  margin: 0 0 9px;
}
h3 {
  color: #14233a; font-size: 13.5pt; line-height: 1.4; margin: 0 0 6px;
}
.card {
  background: #fffdf8;
  border: 1px solid #d9cbb0;
  border-left: 3px solid #c9a227;
  padding: 10px 12px;
  border-radius: 2px;
  margin-bottom: 8px;
  break-inside: auto;
  page-break-inside: auto;
}
.card > h3,
.card-keep > h3 {
  break-after: avoid;
  page-break-after: avoid;
}
.card-body { min-height: 0; }
.card-body > p:first-child,
.card-keep + .card-body > p:first-child,
.card-keep .card-body > p:first-child {
  break-before: avoid;
  page-break-before: avoid;
}
.card.counsel {
  break-inside: auto;
  page-break-inside: auto;
}
.card p { font-size: 12.5pt; line-height: 1.6; color: #3a342e; margin: 0 0 0.5em; }
.card p:last-child { margin-bottom: 0; }
/* 맺음·시작 안내 — 줄간격 확보·겹침 방지, 여백은 내용으로 채움 */
.closing-card h3,
.intro-card h3 { margin: 0 0 8px; line-height: 1.4; }
.closing-card .card-body,
.intro-card .card-body { display: block; }
.closing-card p,
.intro-card p {
  font-size: 12.5pt;
  line-height: 1.65;
  margin: 0 0 0.7em;
  padding: 0;
  position: relative;
  z-index: 1;
}
.closing-card p:last-child,
.intro-card p:last-child { margin-bottom: 0; }
.closing-card a { color: #3a342e; text-decoration: underline; }
.month-pack .card { margin-bottom: 6px; padding: 7px 9px; }
.month-pack .card p { margin: 0 0 0.35em; font-size: 12.5pt; line-height: 1.55; text-align: left; word-break: break-word; overflow-wrap: anywhere; }
.month-pack .card > h3 { margin: 0 0 5px; font-size: 12.5pt; text-align: left; }
.month-keep p, .month-group p { text-align: left; }
.evidence {
  background: linear-gradient(180deg, #f3ebe0 0%, #fffdf8 100%);
  border: 1px solid #c4a574;
  border-left: 4px solid #14233a;
  padding: 10px 12px;
  margin-bottom: 9px;
  break-inside: auto;
  page-break-inside: auto;
}
.evidence > h3 {
  break-after: avoid;
  page-break-after: avoid;
  color: #14233a; font-size: 14pt; margin: 0 0 6px; letter-spacing: .04em;
}
.evidence p { font-size: 12.5pt; line-height: 1.6; }
.rule {
  height: 0; border: none; border-top: 1px solid #d4c4a8; margin: 10px 0 12px;
}
.evidence .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
.chip {
  display: inline-block;
  border: 1px solid #c4a574;
  background: #fff;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10pt;
  color: #4a3f32;
}
.dense {
  columns: 1;
  flex: 1 1 auto;
  min-height: 0;
}
.dense .card { margin-bottom: 8px; }
.report-header {
  margin: 0 0 6px;
  font-size: 9.5pt;
  letter-spacing: .04em;
  color: #8b1e1e;
  border-bottom: 1px solid #e2dac9;
  padding-bottom: 3px;
  break-after: avoid;
  page-break-after: avoid;
  flex: 0 0 auto;
}
.footer {
  flex: 0 0 auto;
  margin-top: auto;
  text-align: center;
  font-size: 9pt;
  color: #8c857b;
  border-top: 1px solid #e2dac9;
  padding: 5px 0 2px;
  clear: both;
  break-inside: avoid;
  page-break-inside: avoid;
}
.quiet { color: #7a8b80; font-size: 10.5pt; line-height: 1.45; }
.concern-quote {
  font-size: 13pt; line-height: 1.65; color: #2a2420; margin: 0 0 0.55em;
  padding: 8px 10px; background: #f7f1e6; border-left: 3px solid #8b1e1e;
  break-inside: avoid; page-break-inside: avoid;
}
.section-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
  margin: 0 0 8px; border-bottom: 2px solid #14233a; padding-bottom: 4px;
  break-after: avoid; page-break-after: avoid;
  break-inside: avoid; page-break-inside: avoid;
}
.section-head h2 { border: none; margin: 0; padding: 0; font-size: 15.5pt; color: #14233a; line-height: 1.4; break-after: avoid; }
.section-head .num { color: #c9a227; font-size: 11pt; letter-spacing: .12em; font-weight: 700; }
.table-block {
  margin: 0 0 10px;
  break-inside: auto;
  page-break-inside: auto;
}
.table-caption {
  font-size: 12pt;
  font-weight: 700;
  color: #14233a;
  margin: 0 0 6px;
  break-after: avoid;
  page-break-after: avoid;
}

/* —— 선장본 표지(표준) — 붉은 전통 책표지. 금색 연꽃(chapter-cover)와 구분 —— */
.book-cover {
  position: relative;
  min-height: calc(297mm - 32mm);
  background:
    linear-gradient(165deg, #f6eee0 0%, #ebe0c8 42%, #dfd0b0 100%);
  border: 12px double #5c1a1a;
  box-shadow:
    inset 0 0 0 4px #8b1e1e,
    inset 0 0 0 10px rgba(246,238,224,.95);
  overflow: hidden;
}
.binding {
  position: absolute; left: 0; top: 0; bottom: 0; width: 42px;
  background: linear-gradient(90deg, #3d0f0f 0%, #6b1818 40%, #8b1e1e 70%, #5c1a1a 100%);
  box-shadow: inset -4px 0 8px rgba(0,0,0,.25);
}
.binding-stitch {
  position: absolute; left: 14px; width: 14px; height: 14px;
  border: 2px solid #f0d78c; border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(139,30,30,.35);
}
.binding-stitch::after {
  content: ""; position: absolute; left: 5px; top: -18px; width: 2px; height: 18px; background: #f0d78c;
}
.vert-title {
  position: absolute; right: 28px; top: 36px;
  writing-mode: vertical-rl;
  text-orientation: upright;
  border: 2px solid #5c1a1a;
  background: rgba(255,253,248,.92);
  padding: 18px 10px;
  letter-spacing: .35em;
  font-size: 18px;
  font-weight: 700;
  color: #1a2e22;
  box-shadow: 3px 3px 0 rgba(92,26,26,.15);
}
.vert-title small {
  display: block; margin-top: 14px; font-size: 12px; font-weight: 500;
  letter-spacing: .2em; color: #8b1e1e;
}
.cover-center {
  position: absolute; left: 64px; right: 96px; top: 26%;
  text-align: center;
}
.cover-center .brand {
  font-size: 13px; letter-spacing: .42em; color: #8b1e1e; margin-bottom: 14px;
}
.cover-center h1 {
  font-size: 30px; margin: 0; color: #1a120c; line-height: 1.4;
  border: none; font-weight: 700; letter-spacing: .04em;
}
.cover-center .guest-name {
  display: inline-block; margin-top: 22px; padding: 12px 28px;
  min-width: 52%;
  font-size: 26px; font-weight: 700; color: #1a120c; letter-spacing: .16em;
  border-top: 1px solid rgba(139,30,30,.45);
  border-bottom: 1px solid rgba(139,30,30,.45);
  background: rgba(255,253,248,.55);
}
.cover-center .guest-name em {
  font-style: normal; font-size: 14px; letter-spacing: .28em;
  color: #8b1e1e; display: block; margin-bottom: 4px; font-weight: 600;
}
.cover-center .sub {
  margin-top: 16px; font-size: 12.5px; color: #5a4a3a; letter-spacing: .08em; line-height: 1.55;
}
.cover-center .cover-insight {
  margin: 12px auto 0; max-width: 88%;
  font-size: 16px; font-weight: 700; color: #8b1e1e;
  letter-spacing: .05em; line-height: 1.5;
}
.cover-center .cover-product {
  margin-top: 10px; font-size: 14px; letter-spacing: .14em; color: #8b1e1e; font-weight: 700; line-height: 1.5;
}
.cover-center .cover-meta-lines {
  margin-top: 14px; font-size: 12px; color: #5a4a3a; letter-spacing: .06em; line-height: 1.65;
}
.cover-foot {
  position: absolute; left: 64px; right: 32px; bottom: 32px;
  display: flex; align-items: flex-end; justify-content: space-between; gap: 16px;
}
.cover-meta { text-align: left; max-width: 78%; }
.cover-meta .gz {
  font-size: 17px; letter-spacing: .16em; color: #3a2a1a;
  font-family: 'Batang', 'Malgun Gothic', serif;
}
.cover-meta .note { margin-top: 6px; font-size: 11px; color: #6a5a4a; line-height: 1.5; }
.seal {
  width: 64px; height: 64px; border: 2px solid #b71c1c; border-radius: 6px;
  color: #b71c1c; display: grid; place-items: center;
  font-size: 28px; font-weight: 700; letter-spacing: .05em;
  transform: rotate(-8deg);
  background: rgba(183,28,28,.06);
  box-shadow: inset 0 0 0 3px rgba(183,28,28,.25);
  flex-shrink: 0;
}

/* —— 사주 도표 —— */
.overview-grid { display: block; }
.pillar-board {
  display: grid;
  grid-template-columns: 54px repeat(4, 1fr);
  gap: 4px;
  border: 1px solid #c4a574;
  background: #fffdf8;
  padding: 6px;
}
.pillar-board .lab {
  display: flex; align-items: center; justify-content: center;
  font-size: 10.5px; color: #6a5a4a; background: #f0e6d4; font-weight: 600;
}
.pillar-col { display: grid; gap: 3px; text-align: center; }
.pillar-col .ptime { font-size: 10px; color: #8b1e1e; font-weight: 700; letter-spacing: .08em; }
.cell {
  border: 1px solid #d0c0a4; border-radius: 3px; padding: 4px 2px; min-height: 28px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-size: 11px; line-height: 1.25;
}
.cell.han {
  font-size: 22px; font-weight: 700; font-family: 'Batang', 'Malgun Gothic', serif;
  min-height: 40px;
}
.cell .sub { font-size: 9.5px; opacity: .85; margin-top: 1px; }
.meta-strip {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; margin-top: 6px;
}
@media (min-width: 1px) {
  .natal-chart-block .meta-strip { grid-template-columns: repeat(3, 1fr); }
}
.meta-box {
  border: 1px solid #d0c0a4; background: #fff; padding: 6px 7px; border-radius: 3px;
}
.meta-box .k { font-size: 10px; color: #8b1e1e; font-weight: 700; margin-bottom: 2px; }
.meta-box .v { font-size: 11.5px; color: #2a2420; }
.summary-panel {
  border: 1px solid #8b1e1e; background: #fffdf8; padding: 10px 12px;
  min-height: 0;
  break-inside: auto;
  page-break-inside: auto;
}
.summary-panel h3 {
  margin: 0 0 6px; color: #8b1e1e; font-size: 13px;
  border-bottom: 1px solid #e2dac9; padding-bottom: 4px;
}

/* —— 목차 (항목 많으면 2장; 글자 축소로 1장 억지 수납하지 않음) —— */
.toc { border: 1px solid #c4a574; background: #fffdf8; padding: 2px 0; }
.toc-row {
  display: grid; grid-template-columns: 64px 1fr 2.4em; gap: 6px;
  padding: 5px 12px; border-bottom: 1px dashed #e2dac9;
  align-items: start;
}
.page.toc-continued .toc-row { padding: 5px 12px; }
.toc-row:last-child { border-bottom: none; }
.toc-row .part { color: #8b1e1e; font-weight: 700; font-size: 11.5pt; line-height: 1.35; }
.toc-row .topic { font-size: 11.5pt; color: #2a2420; line-height: 1.4; }
.toc-row .topic small { display: block; color: #6a5a4a; font-size: 9.5pt; margin-top: 1px; line-height: 1.35; }
.toc-row .toc-page-no {
  color: #8b1e1e;
  font-weight: 700;
  font-size: 11pt;
  text-align: right;
  line-height: 1.35;
}
.toc-page .section-head { margin: 0 0 2px; }
.toc-page .quiet { margin: 0 0 2px !important; font-size: 10pt; line-height: 1.35; }
.toc-page .toc { margin: 0; }
.toc-page .page-art, .toc-page .hero-art { display: none !important; }

/* —— 표·그래프 (글자·줄간격·여백 통일, 본문 12pt 계열) —— */
.data-table {
  width: 100%; border-collapse: collapse; font-size: 12pt; line-height: 1.5; background: #fff;
}
.data-table th, .data-table td {
  border: 1px solid #d0c0a4; padding: 6px 7px; text-align: center; vertical-align: middle; line-height: 1.5;
}
.data-table th { background: #f0e6d4; color: #5c1a1a; font-weight: 700; }
.data-table td.left { text-align: left; }
.data-table tr:nth-child(even) td { background: #fcf8f0; }
.data-table.month-flow {
  table-layout: fixed;
  width: 100%;
  max-width: 100%;
}
.data-table.month-flow th, .data-table.month-flow td {
  padding: 4px 5px; font-size: 10.5pt; line-height: 1.4; vertical-align: top;
}
.data-table.month-flow td.left {
  white-space: normal !important;
  word-break: keep-all;
  overflow-wrap: anywhere;
  text-align: left; word-break: keep-all; overflow-wrap: anywhere; hyphens: auto;
}
.data-table.month-flow .col-month { width: 8%; }
.data-table.month-flow .col-gz { width: 16%; }
.data-table.month-flow .col-score { width: 14%; }
.data-table.month-flow .col-key { width: 30%; }
.data-table.month-flow .col-watch { width: 32%; }
.score-good { color: #1b5e20; font-weight: 700; }
.score-mid { color: #7a4f01; font-weight: 700; }
.score-bad { color: #8b0000; font-weight: 700; }
.chart-wrap {
  border: 1px solid #c4a574; background: #fffdf8; padding: 8px 10px 4px; margin-bottom: 8px;
}
.visual-slot {
  margin: 4px 0 6px;
  padding: 4px 6px 2px;
  border: 1px solid #d9cbb0;
  background: #fffdf8;
  break-inside: avoid;
  page-break-inside: avoid;
  overflow: visible;
}
.visual-slot svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 150px;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
.visual-caption {
  margin: 4px 0 0;
  font-size: 9pt;
  color: #6a5a4a;
  text-align: center;
  line-height: 1.35;
  break-before: avoid;
  page-break-before: avoid;
}
.ornament {
  margin: 4px auto 8px;
  text-align: center;
  max-width: 420px;
  max-height: 52px;
  break-inside: avoid;
  page-break-inside: avoid;
}
.ornament svg {
  display: inline-block;
  width: auto;
  max-width: 100%;
  height: 48px;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
.ornament.is-lotus { margin-top: 10px; margin-bottom: 4px; }
.dense.has-report-art {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  flex: 1 1 auto;
  min-height: 0;
}
.dense > .report-art,
.dense.has-report-art > .report-art {
  margin-top: auto;
  margin-bottom: 4mm;
  flex: 0 0 auto;
  min-height: 0;
  align-self: center;
  width: 100%;
}
.report-art {
  margin: 8px auto 2px;
  max-width: 94%;
  width: 100%;
  text-align: center;
  break-inside: avoid;
  page-break-inside: avoid;
}
.report-art img {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: min(140mm, 48vh);
  margin: 0 auto;
  object-fit: contain;
  object-position: center center;
  border: 1px solid #d0c0a4;
  border-radius: 2px;
  background: linear-gradient(180deg, #f7f1e6 0%, #f3eadc 100%);
  box-shadow: inset 0 0 0 3px rgba(247,241,230,.65);
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
.report-art.is-portrait { max-width: min(72%, 420px); }
.report-art.is-square { max-width: min(78%, 440px); }
.report-art.is-hero { max-width: min(96%, 580px); }
.report-art.is-hero img { max-height: min(155mm, 58vh); }
.report-art.is-large { max-width: min(94%, 540px); }
.report-art.is-large img { max-height: min(120mm, 46vh); }
.report-art.is-medium { max-width: min(90%, 460px); }
.report-art.is-medium img { max-height: min(85mm, 34vh); }
.report-art.is-roomy { max-width: min(92%, 500px); }
.report-art.is-roomy img { max-height: min(100mm, 40vh); }
.report-art.is-small { max-width: min(86%, 360px); }
.report-art.is-small img { max-height: min(55mm, 22vh); }
.report-art.is-portrait.is-hero img,
.report-art.is-portrait.is-large img { max-height: min(170mm, 62vh); }
.report-art.is-square.is-hero img,
.report-art.is-square.is-large img { max-height: min(140mm, 52vh); }
.report-art-caption {
  margin: 4px 10px 0;
  font-size: 9.5pt;
  line-height: 1.4;
  color: #6a5a4a;
  letter-spacing: .02em;
}
.dense.has-roomy-art { box-sizing: border-box; }
.sparse-art-rest {
  width: 100%;
  text-align: center;
  margin: 8px 0 0;
  padding: 6mm 0 3mm;
  box-sizing: border-box;
}
.year-points { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 10px; }
.year-points li { font-size: 12pt; line-height: 1.55; color: #3a342e; margin: 0 0 6px; list-style: none; }
.year-points li strong { color: #8b1e1e; }
.year-outlook { display: block; margin: 0; padding: 0; list-style: none; }
.year-outlook li {
  break-inside: avoid;
  page-break-inside: avoid;
  margin: 0 0 6px;
  padding: 6px 8px;
  background: #fbf6ec;
  border-left: 3px solid #8b1e1e;
  font-size: 11.5pt;
  line-height: 1.48;
}
.year-outlook li strong { color: #8b1e1e; }
.gloss-table { width: 100%; border-collapse: collapse; font-size: 12pt; line-height: 1.5; background: #fff; margin-bottom: 8px; }
.gloss-table th, .gloss-table td { border: 1px solid #d0c0a4; padding: 6px 7px; vertical-align: top; text-align: left; line-height: 1.5; }
.gloss-table th { background: #f0e6d4; color: #5c1a1a; font-weight: 700; white-space: nowrap; }
.gloss-table td.term { font-weight: 700; color: #8b1e1e; white-space: nowrap; width: 72px; }
.gloss-note { font-size: 12pt; color: #6a5a4a; margin: 0 0 8px; line-height: 1.5; }
.compare-table { width: 100%; border-collapse: collapse; font-size: 12pt; line-height: 1.5; margin: 6px 0 8px; }
.compare-table th, .compare-table td { border: 1px solid #d9cbb0; padding: 6px 7px; vertical-align: top; line-height: 1.5; }
.compare-table th { background: #f0e6d4; color: #5c1a1a; font-weight: 700; }
.compare-table td.lbl { width: 72px; font-weight: 700; color: #8b1e1e; background: #faf6ee; white-space: nowrap; }
.compare-table td.good { background: #f3f8f1; }
.compare-table td.bad { background: #fbf4f2; }
.job-block {
  margin: 0 0 8px; padding: 6px 8px; border: 1px solid #e4d7c0; background: #fffdf8;
  break-inside: auto; page-break-inside: auto;
}
.job-block h4 { margin: 0 0 4px; font-size: 12pt; color: #8b1e1e; break-after: avoid; }
.job-block .jobs { margin: 0; font-size: 11pt; line-height: 1.5; color: #3a342e; }
.table-wrap {
  break-inside: auto;
  page-break-inside: auto;
  overflow: visible;
}
table.data-table, table.gloss-table, table.compare-table {
  break-inside: auto;
  page-break-inside: auto;
  width: 100%;
}
thead { display: table-header-group; }
tfoot { display: table-footer-group; }
/* 행·셀 avoid는 큰 표에서 빈 인쇄 쪽을 만듦 — 자동 분할 허용 */
tr { break-inside: auto; page-break-inside: auto; }
td, th {
  break-inside: auto;
  page-break-inside: auto;
  word-break: keep-all;
  overflow-wrap: break-word;
}

@media print {
  html, body {
    background: #f7f1e6 !important;
    margin: 0 !important;
    padding: 0 !important;
    font-size: 12.5pt !important;
    line-height: 1.55 !important;
  }
  p { orphans: 2; widows: 2; }
  /* 논리 .page 단위로 쪽 나눔 — after+before 이중 강제 시 빈 쪽이 생기므로 before만 사용 */
  .page {
    width: 210mm !important;
    max-width: 210mm !important;
    box-shadow: none !important;
    margin: 0 auto !important;
    page-break-after: auto !important;
    break-after: auto !important;
    page-break-inside: avoid !important;
    break-inside: avoid !important;
    display: flex !important;
    flex-direction: column !important;
    box-sizing: border-box !important;
    /* A4 1장 = 297mm, 여백은 padding 15mm ( @page margin=0 ) — zoom 금지 */
    height: 297mm !important;
    max-height: 297mm !important;
    min-height: 297mm !important;
    padding: 15mm !important;
    overflow: hidden !important;
    zoom: 1 !important;
  }
  .page.cover-page {
    padding: 0 !important;
  }
  /* 논리 페이지마다 새 시트 (첫 장 제외) */
  .sheet-root > .page + .page {
    page-break-before: always !important;
    break-before: page !important;
  }
  .page.print-fit-ready {
    height: 297mm !important;
    max-height: 297mm !important;
    overflow: hidden !important;
  }
  /* 전통 표지 — A4 본문 영역에 맞춰 1장으로 (빈 표지 꼬리 쪽 방지) */
  .page.cover-page .book-cover {
    min-height: 255mm !important;
    height: 255mm !important;
    max-height: 255mm !important;
    box-sizing: border-box !important;
    overflow: hidden !important;
  }
  /* 인쇄 시 상단 report-header는 숨김(첫 장 비움 버그 방지).
     바닥글은 모든 장 동일 하단 — flex margin-top:auto */
  .page .report-header {
    display: none !important;
  }
  .page .dense {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    margin: 0 auto !important;
    overflow-x: hidden !important;
    overflow-y: hidden !important;
    padding-bottom: 0 !important;
    text-align: left !important;
  }
  .page .dense table,
  .page .dense .card,
  .page .dense .table-block,
  .page .dense .chart-wrap,
  .page .dense .month-pack,
  .page .dense .visual-slot,
  .page .dense .toc,
  .page .dense .natal-board,
  .page .dense .section-head {
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .page .footer {
    display: block !important;
    position: relative !important;
    flex: 0 0 auto !important;
    width: 100% !important;
    margin-top: auto !important;
    margin-left: 0 !important;
    margin-right: 0 !important;
    margin-bottom: 0 !important;
    padding: 2.5mm 0 0 !important;
    border-top: 1px solid #e2dac9 !important;
    font-size: 8pt !important;
    line-height: 1.25 !important;
    color: #8c857b !important;
    text-align: center !important;
    clear: both !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  .print-running-footer {
    display: none !important;
  }
  .card {
    padding: 8px 10px !important;
    margin-bottom: 7px !important;
  }
  .card p {
    font-size: 12.5pt !important;
    line-height: 1.6 !important;
    margin: 0 0 0.5em !important;
  }
  .evidence {
    padding: 9px 11px !important;
    margin-bottom: 7px !important;
  }
  .evidence p {
    font-size: 12.5pt !important;
    line-height: 1.6 !important;
  }
  h2 {
    margin: 0 0 7px !important;
    font-size: 15.5pt !important;
    line-height: 1.4 !important;
  }
  h3 { font-size: 13.5pt !important; line-height: 1.4 !important; }
  .section-head { margin: 0 0 7px !important; }
  .section-head h2 { font-size: 15.5pt !important; }
  .no-print { display: none !important; }
  .compare-table,
  .gloss-table,
  .data-table {
    font-size: 12pt !important;
    line-height: 1.5 !important;
  }
  .compare-table th, .compare-table td,
  .gloss-table th, .gloss-table td,
  .data-table th, .data-table td {
    padding: 6px 7px !important;
    line-height: 1.5 !important;
  }
  .compare-table td.lbl { white-space: normal; }
  /* card-keep/solid-card를 avoid로 두면 살짝 넘치는 장이 빈 꼬리 쪽을 많이 만듦 → auto */
  .visual-slot, .ornament {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  .card-keep, .job-block, .solid-card {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    break-inside: auto !important;
    page-break-inside: auto !important;
  }
  .solid-card.closing-card,
  .solid-card.intro-card {
    break-inside: auto !important;
    page-break-inside: auto !important;
  }
  .solid-card > h3 {
    break-after: avoid !important;
    page-break-after: avoid !important;
  }
  .action-guide-card {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  .month-pack .section-head {
    break-after: avoid !important;
    page-break-after: avoid !important;
  }
  .month-pack .card {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  /* keep-block 전체 avoid는 과대 시 Chromium이 무시·공백을 만듦 — 제목만 본문과 묶음 */
  .keep-block {
    break-inside: auto !important;
    page-break-inside: auto !important;
  }
  .keep-block > .section-head {
    break-after: avoid !important;
    page-break-after: avoid !important;
  }
  .keep-block > .section-head + * {
    break-before: avoid !important;
    page-break-before: avoid !important;
  }
  .month-keep {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  .solid-card > h3 {
    break-after: avoid !important;
    page-break-after: avoid !important;
  }
  .solid-card > h3 + .card-body {
    break-before: avoid !important;
    page-break-before: avoid !important;
  }
  .ornament {
    max-height: 48px;
    margin: 8px auto 4px;
    text-align: center;
  }
  .visual-slot svg { max-height: 140px !important; }
  .dense.has-report-art {
    display: flex !important;
    flex-direction: column !important;
    overflow: hidden !important;
  }
  .dense > .report-art,
  .dense.has-report-art > .report-art {
    margin-top: auto !important;
    margin-bottom: 3mm !important;
    align-self: center !important;
  }
  .report-art {
    margin: 6px auto 1px !important;
    max-width: 94% !important;
    text-align: center !important;
  }
  .report-art img {
    width: auto !important;
    max-width: 100% !important;
    height: auto !important;
    max-height: 130mm !important;
    margin-left: auto !important;
    margin-right: auto !important;
    object-fit: contain !important;
  }
  .report-art.is-portrait { max-width: min(72%, 400px) !important; }
  .report-art.is-square { max-width: min(78%, 420px) !important; }
  .report-art.is-hero { max-width: min(96%, 560px); }
  .report-art.is-hero img { max-height: 150mm; }
  .report-art.is-large { max-width: min(94%, 520px); }
  .report-art.is-large img { max-height: 115mm; }
  .report-art.is-medium { max-width: min(90%, 440px); }
  .report-art.is-medium img { max-height: 82mm; }
  .report-art.is-roomy { max-width: min(92%, 480px); }
  .report-art.is-roomy img { max-height: 95mm; }
  .report-art.is-small { max-width: min(86%, 340px); }
  .report-art.is-small img { max-height: 52mm; }
  .report-art.is-portrait.is-hero img,
  .report-art.is-portrait.is-large img { max-height: 165mm; }
  .report-art.is-square.is-hero img,
  .report-art.is-square.is-large img { max-height: 135mm; }
  .report-art-caption {
    font-size: 9pt !important;
    margin: 4px 6px 0 !important;
  }
  .sparse-art-rest {
    width: 100% !important;
    text-align: center !important;
    padding: 6mm 0 3mm !important;
    box-sizing: border-box !important;
  }
  .evidence { break-inside: auto !important; page-break-inside: auto !important; }
  .evidence > h3,
  .card > h3,
  .card-keep > h3,
  .section-head,
  .table-caption,
  h2, h3, h4 {
    break-after: avoid !important;
    page-break-after: avoid !important;
  }
  /* 절 제목 다음에 오는 첫 카드/근거는 가능한 한 같은 쪽 */
  .section-head + .card,
  .section-head + .evidence,
  .section-head + .table-block,
  .section-head + .visual-slot,
  .keep-block > h3 + .table-wrap,
  .keep-block > h3 + table,
  h3 + .table-wrap,
  .section-head + h3,
  .section-head + table,
  .section-head + .table-wrap {
    break-before: avoid !important;
    page-break-before: avoid !important;
  }
  .glossary-god .section-head,
  .glossary-breath .section-head {
    position: relative;
    z-index: 2;
    margin-bottom: 10px !important;
  }
  .glossary-god h3,
  .glossary-breath h3 {
    position: relative;
    z-index: 1;
    margin: 8px 0 6px !important;
  }
  .glossary-god .gloss-table,
  .glossary-breath .gloss-table {
    margin-top: 0;
    clear: both;
  }
  .glossary-god .card,
  .glossary-breath .summary-panel {
    margin-top: 10px;
    clear: both;
  }
  thead { display: table-header-group !important; }
  /* 행 avoid는 큰 표에서 빈 인쇄 쪽을 만듦 — 자동 분할 */
  tr, td, th {
    break-inside: auto !important;
    page-break-inside: auto !important;
  }
  p { orphans: 2; widows: 2; }
}
.print-running-footer { display: none; }
@media screen {
  body { background: #d9d0c0; padding: 12px 0 56px; }
  .page {
    width: 210mm; max-width: min(210mm, 100%); margin: 0 auto 10px;
    padding: 15mm; box-shadow: 0 8px 24px rgba(0,0,0,.1);
    /* 화면·인쇄 동일 15mm — 바닥글이 모든 장 동일 하단 */
    min-height: calc(297mm - 30mm);
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }
  /* 화면에서도 PDF와 같은 붉은 선장본 표지(금색 연꽃 표지와 혼동 방지) */
  .page.cover-page { padding: 0; min-height: min(265mm, 92svh); }
  .page.cover-page .book-cover {
    min-height: calc(297mm - 30mm);
    border-color: #5c1a1a !important;
  }
  .print-hint {
    position: sticky; top: 0; z-index: 20;
    background: #1a2e22; color: #f7f4ed;
    text-align: center; padding: 10px 12px; font-size: 13px;
    line-height: 1.55;
  }
  .print-hint button {
    display: inline-block; margin: 6px 4px 0; border: 1px solid #d4af37; background: #d4af37; color: #1a2e22;
    border-radius: 999px; padding: 8px 14px; cursor: pointer; font-size: 13px; min-height: 40px;
  }
  .print-hint .mobile-tip { display: none; margin-top: 6px; font-size: 12px; color: #d8c7a0; }
  .table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; }
  .compare-table { min-width: 520px; }
}
@media screen and (max-width: 720px) {
  body { padding: 0 0 48px; }
  .page {
    width: 100%; margin: 0 0 10px; padding: 18px 14px 22px;
    border-radius: 0; box-shadow: none; border-bottom: 8px solid #cfc3ae;
  }
  .page.cover-page { min-height: auto; padding: 0; }
  .page.cover-page .book-cover { min-height: min(420px, 78svh); }
  h2 { font-size: 16px; }
  .card, .evidence { padding: 10px; }
  .card p { font-size: 13px; line-height: 1.7; word-break: keep-all; overflow-wrap: anywhere; }
  .print-hint { padding: 12px 14px 14px; text-align: left; }
  .print-hint .mobile-tip { display: block; }
  .compare-table { font-size: 12px; }
  .compare-table td.lbl { white-space: normal; width: auto; }
}
`;

/** 관리자 브라우저 인쇄(window.print). CSS zoom 금지(좌상단 축소→우측 공백). */
const PRINT_FIT_SCRIPT = `<script>
(function () {
  function clearFit() {
    document.querySelectorAll(".sheet-root > .page").forEach(function (page) {
      page.style.zoom = "";
      page.classList.remove("print-fit-ready");
    });
  }
  function fitForPrint() {
    /* 넘치는 장은 서버 PDF refit 분할로 처리. 브라우저 인쇄는 zoom 없이 중앙 여백만 유지 */
    document.querySelectorAll(".sheet-root > .page").forEach(function (page) {
      page.style.zoom = "";
      page.classList.add("print-fit-ready");
    });
  }
  function printReport() {
    fitForPrint();
    window.print();
  }
  window.__cheongiFitPrint = fitForPrint;
  window.__cheongiPrintReport = printReport;
  window.addEventListener("beforeprint", fitForPrint);
  window.addEventListener("afterprint", clearFit);
})();
</script>`;

function wrap(title, pagesHtml) {
  const hint = `<div class="print-hint no-print"><strong>천기노트 · 맞춤 명리 리포트</strong>
  <div><button type="button" onclick="window.__cheongiPrintReport ? window.__cheongiPrintReport() : window.print()">PDF로 저장 / 인쇄</button></div>
  <p class="mobile-tip">스마트폰: 버튼을 누른 뒤 ‘PDF로 저장’ 또는 공유 시트에서 파일을 저장하세요. 화면이 잘리면 가로 보기·확대 없이 인쇄 미리보기를 사용하세요.</p>
  </div>`;
  const running = `<div class="print-running-footer">천기노트 — 참고용 안내 자료</div>`;
  // sheet-root로 감싸 마지막 .page의 page-break-after를 안전하게 해제(고정 footer div와 형제 분리)
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/><title>${esc(title)}</title><style>${STYLES}</style></head><body>${hint}<main class="sheet-root">${pagesHtml}</main>${running}${PRINT_FIT_SCRIPT}</body></html>`;
}

let reportSubject = null;
let reportHtmlOptions = {};
/** 풀 리포트 생성 중 동일·유사 문단 1회만 유지 (계산/원국 미변경) */
let reportParagraphSeen = new Set();
let eastWestTopicEmitted = false;
let emittedThemeVisuals = new Set();

/** 장황 구레이아웃만 끄기. 기본은 가독성 압축(페이지 부풀리기 금지). */
function compactReportLayout() {
  return reportHtmlOptions.legacyVerbosePages !== true;
}

function compactFullLayout() {
  const mode = reportHtmlOptions.mode;
  return compactReportLayout() && (mode === "full" || mode == null);
}

function compactTripleLayout() {
  return compactReportLayout() && reportHtmlOptions.mode === "triple";
}

function compactPaidLayout() {
  return compactFullLayout() || compactTripleLayout();
}

function seniorLife(reading) {
  return isRetireeMode(resolveLifeSituation(reading, reportHtmlOptions.analysisYear));
}

function paraKey(text) {
  return String(text || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, "")
    .replace(/[·.,，。、!！?？:：;；"'“”‘’()（）[\]【】]/g, "")
    .slice(0, 56);
}

let sharedSituationSeen = new Set();

function resetReportDedupe() {
  reportParagraphSeen = new Set();
  sharedSituationSeen = new Set();
  eastWestTopicEmitted = false;
  emittedThemeVisuals = new Set();
  resetPlainTermsState();
  resetTopicCounselDedupe();
  resetMingliCustomerCopy();
  resetCustomFortuneDedupe();
}

function takeTopicSituationLine(line) {
  const text = String(line || "").trim();
  if (!text) return "";
  if (/^적어 주신 고민은/.test(text)) return "";
  const shared =
    /^(가게와 손님|직장을 놓고|은퇴 이후|서류와 면접|지금은 |적어 주신 질문은 이직|생활비와 가벼운|노후는 은퇴)/.test(text);
  if (!shared) return text;
  const key = text.replace(/\s+/g, "").slice(0, 48);
  if (sharedSituationSeen.has(key)) return "";
  sharedSituationSeen.add(key);
  return text;
}

/** 이미 쓴 긴 문장은 건너뜀. 짧은 라벨·고유 수치는 유지 */
function takeFreshLine(text) {
  const raw = String(text || "").trim();
  if (!raw) return "";
  const key = paraKey(raw);
  if (key.length < 24) return raw;
  if (reportParagraphSeen.has(key)) return "";
  reportParagraphSeen.add(key);
  return raw;
}

function mapFreshLines(lines, mapFn) {
  return (lines || [])
    .map((line) => {
      const fresh = takeFreshLine(line);
      return fresh ? mapFn(fresh) : "";
    })
    .filter(Boolean)
    .join("");
}

function page(inner, pageNo, extraClass = "") {
  const header = reportSubject ? reportHeader(reportSubject) : "";
  return `<div class="page ${extraClass}">${header}<div class="dense">${inner}</div>${footer(pageNo)}</div>`;
}

/** 큰 장 시작 — 인쇄 시 쪽 구분 */
function chapterPage(inner, pageNo, extraClass = "") {
  return page(inner, pageNo, `chapter ${extraClass}`.trim());
}

/** 상품 표지 제목 — 8,000 / 19,000 / 29,000원 구분 (겉표지 디자인은 동일). 55k는 coverLabel로 덮어씀 */
export function coverPlanLabel(mode, detail = "", options = {}) {
  if (options.complimentary) {
    if (mode === "dualPerson" || mode === "dual-person") {
      return "2인 프리미엄 종합운세 · 개인별 보고서";
    }
    if (mode === "dualCompat" || mode === "dual-compat") {
      return "2인 프리미엄 종합운세 · 두 사람의 심층 궁합";
    }
    if (mode === "single") {
      const year = Number(options.analysisYear) || 2027;
      const topic = String(detail || "").trim() || "맞춤 운세";
      return `${year}년 새해맞이 무료운세\n${topic}`;
    }
    if (mode === "triple") {
      return detail ? `종합 운세 · ${detail}` : "종합 운세";
    }
    return "평생운세 풀 패키지 · 심층 명리";
  }
  if (mode === "dualPerson" || mode === "dual-person") {
    return "2인 프리미엄 종합운세 · 개인별 보고서";
  }
  if (mode === "dualCompat" || mode === "dual-compat") {
    return "2인 프리미엄 종합운세 · 두 사람의 심층 궁합";
  }
  if (mode === "single") {
    return detail ? `단품(8,000원) · ${detail}` : "단품(8,000원) · 맞춤 운세";
  }
  if (mode === "triple") {
    return detail ? `종합 운세(19,000원) · ${detail}` : "종합 운세(19,000원)";
  }
  return "평생운세 풀 패키지(29,000원) · 심층 명리";
}

function stripCoverPriceLabel(label) {
  return String(label || "")
    .replace(/단품\([^)]*원\)\s*·\s*/g, "")
    .replace(/종합 운세\([^)]*원\)\s*·\s*/g, "종합 운세 · ")
    .replace(/평생운세 풀 패키지\([^)]*원\)\s*·\s*/g, "평생운세 풀 패키지 · ")
    .replace(/\([^)]*\d원\)/g, "")
    .replace(/\d{1,3},\d{3}원/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** options.coverLabel 우선, 없으면 mode 기준 기본 라벨 */
export function resolveCoverPlanLabel(mode, detail = "", options = {}) {
  const override = String(options?.coverLabel || "").trim();
  if (options.complimentary) {
    if (override) {
      const cleaned = stripCoverPriceLabel(override);
      if (cleaned) return coverPlanLabel(mode, detail || cleaned, options);
    }
    return coverPlanLabel(mode, detail, options);
  }
  if (override) return override;
  return coverPlanLabel(mode, detail, options);
}

function concernTextOf(reading) {
  return String(reading?.concern || reading?.concernAdvice?.concern || reportHtmlOptions.concern || "");
}

function hiringCopyContext(reading = reportSubject) {
  const q = concernTextOf(reading || {});
  const role = String(reading?.profile?.role || "");
  const topic = String(reportHtmlOptions.topicId || "");
  if (topic === "wealth" || topic === "business") return false;
  return (
    role === "seeker" ||
    topic === "career" ||
    /취업|구직|입사|채용|첫 직장|직장운|이직운|성공운/.test(q)
  );
}

function displayCareerTitle(reading) {
  return careerQuestionTitle(concernTextOf(reading), { role: reading?.profile?.role || "" });
}

function resolveReportAnalysisYear(reading, options = {}) {
  const fromOpt = Number(options.analysisYear);
  if (Number.isFinite(fromOpt) && fromOpt >= 1900) return fromOpt;
  const fromReading = Number(reading?.analysisYear ?? reading?.yearFortune?.defaultYear);
  if (Number.isFinite(fromReading) && fromReading >= 1900) return fromReading;
  return new Date().getFullYear();
}

function coverLeapWord(isLeap) {
  return isLeap ? "윤달" : "평달";
}

function coverInsightLine(reading, options = {}) {
  if (!options.improvedWealthCounsel && !reportHtmlOptions.improvedWealthCounsel) return "";
  if (!isWealthConcern(reading)) return "";
  const year = resolveReportAnalysisYear(reading, options);
  const deep = buildWealthCounselDeep(reading, year);
  if (!deep?.coverTitle) return "";
  return `<p class="sub cover-insight">${esc(overlayCareerYearText(deep.coverTitle, resolveLifeSituation(reading, options)))}</p>`;
}

function coverLunarDate(chart) {
  if (chart?.lunarYear && chart?.lunarMonth && chart?.lunarDay) {
    return `${chart.lunarYear}년 ${chart.lunarMonth}월 ${chart.lunarDay}일`;
  }
  return String(chart?.lunarText || "").replace(/^음력\s*/, "").trim();
}

/** 표지 생년월일 — 입력 력과 변환 력을 나누고, 윤달·출생시간을 함께 적는다. */
function coverBirthLines(chart, namePrefix = "") {
  if (!chart) return [];
  const tag = namePrefix ? `${namePrefix} ` : "";
  const gender = String(chart.genderLabel || "").trim();
  const time = chart.hourUnknown
    ? "출생시간 미입력"
    : chart.clock
      ? `출생시간 ${chart.clock}`
      : "";
  const lunarDate = coverLunarDate(chart);
  const solarDate = String(chart.solarText || "").trim();
  const who = [gender, time].filter(Boolean);
  if (chart.calendarLabel === "음력") {
    return [
      [`${tag}입력 음력 ${lunarDate}`, coverLeapWord(Boolean(chart.leap) || Boolean(chart.lunarLeap)), ...who]
        .filter(Boolean)
        .join(" · "),
      [`${tag}변환 양력 ${solarDate}`].filter(Boolean).join(" · "),
    ];
  }
  return [
    [`${tag}입력 양력 ${solarDate}`, ...who].filter(Boolean).join(" · "),
    [`${tag}변환 음력 ${lunarDate}`, coverLeapWord(Boolean(chart.lunarLeap))].filter(Boolean).join(" · "),
  ];
}

/** 1. 선장본 표지(표준) — 붉은 전통 책표지. HTML·PDF·관리자 다운로드 공통 */
function traditionalCover(reading, planLabel = "맞춤 구성", options = {}) {
  const chart = reading.chart;
  const gz8 = (chart.pillars || [])
    .map((p) => (chart.hourUnknown && p.label === "시주" ? "시주미상" : p.gz))
    .join(" ");
  const hanja = String(reading.hanja || "").trim();
  const nameLine = hanja
    ? `${esc(stripHonorific(reading.displayName))} (${esc(hanja)}) 님`
    : `${esc(withHonorific(reading.displayName))}`;
  const birthBits = coverBirthLines(chart);
  const partner = reading.partner;
  if (partner?.chart) {
    const partnerName = String(partner.displayName || "상대").trim();
    birthBits.push(...coverBirthLines(partner.chart, `상대 ${partnerName}`));
  }
  const placeLabel = reading.notices?.birthPlaceLabel || reading.western?.place?.label || "";
  if (placeLabel && !reading.notices?.birthPlaceAssumed) {
    birthBits.push(`출생지 ${placeLabel}`);
  }
  const analysisYear = resolveReportAnalysisYear(reading, options);
  const tenEnd = analysisYear + 9;
  const stitches = [36, 72, 108, 144, 180, 216, 252]
    .map((top) => `<div class="binding-stitch" style="top:${top}px"></div>`)
    .join("");
  const sampleBanner = options.isSample
    ? `<p class="sub" style="margin:0 0 10px;padding:6px 12px;border:1px solid #c45c4a;color:#8a2e22;background:rgba(196,92,74,0.08);letter-spacing:0.08em;">샘플 보고서 · 가상 인물 명식 · 판매·열람용 아님</p>`
    : "";
  return `<div class="page cover-page">
    <div class="book-cover">
      <div class="binding">${stitches}</div>
      <div class="vert-title">맞춤 명리 리포트<small>天機筆記</small></div>
      <div class="cover-center">
        <div class="brand">天機筆記</div>
        <h1>천기노트</h1>
        ${sampleBanner}
        ${coverInsightLine(reading, options)}
        <p class="sub cover-product">${String(planLabel)
          .split(/\n/)
          .map((line) => esc(line))
          .join("<br/>")}</p>
        <div class="guest-name"><em>貴人</em>${nameLine}</div>
        <p class="sub cover-meta-lines">
          작성일 ${esc(formatReportDate())}<br/>
          생년월일<br/>
          ${birthBits.map((line) => esc(line)).join("<br/>") || "—"}<br/>
          운세 분석 기준연도 ${esc(String(analysisYear))}년 · 10년 ${esc(String(analysisYear))}~${esc(String(tenEnd))}년<br/>
          총 __TOTAL_PAGES__페이지
        </p>
      </div>
      <div class="cover-foot">
        <div class="cover-meta">
          <div class="gz">${esc(gz8)}</div>
          <div class="note">${esc(dayMasterPhrase(chart.dayMasterKo, chart.dayElement))} · 명식표 ${esc(strengthPhrase(reportNatalContext(chart).strengthLabel))}${chart.hourUnknown ? "(연·월·일 글자 참고)" : "(글자 개수 참고)"}</div>
        </div>
        <div class="seal" title="낙관">福</div>
      </div>
    </div>
  </div>`;
}

function reportIntroPage(reading, pageNo, options = {}) {
  const analysisYear = resolveReportAnalysisYear(reading, options);
  const singleIs = options.complimentary ? "이 리포트는" : "이 단품은";
  const singleGa = options.complimentary ? "이 리포트가" : "이 단품이";
  const singleUi = options.complimentary ? "이 리포트의" : "이 단품의";
  const howToRead = [
    p("운세를 읽는 것에서 인생을 준비하는 것으로."),
    p("동양 10대 역학과 서양 점성학을 바탕으로 어렵고 복잡한 운세를 쉬운 생활 언어로 풀어드립니다."),
    p("이 보고서는 타고난 기질과 시기별 흐름을 이해하는 데 도움을 드리며, 일상과 중요한 결정을 스스로 점검할 때 참고하시면 됩니다."),
  ];
  const introLeadCard =
    options.mode === "single"
      ? ""
      : solidCard("이 보고서를 읽는 방법", howToRead.join(""), "intro-card");
  return page(
    sectionBlocks("리포트 시작 안내", "안내", [
      introLeadCard,
      solidCard(
        options.mode === "single" ? "이 보고서를 읽는 방법" : "이 보고서에서 다루는 것",
        [
          ...(options.mode === "single" ? howToRead : []),
          options.mode === "single"
            ? p(
                (() => {
                  const topicTitle = options.singleTopicTitle || "주제";
                  const particle = hasBatchim(topicTitle) ? "을" : "를";
                  return `운세 분석 기준연도는 ${analysisYear}년입니다. ${singleIs} 선택하신 「${topicTitle}」${particle} ${analysisYear}년 흐름에 맞춰 깊게 봅니다. 사주 원국(네 기둥)은 그대로이며, 세운·월운은 이 연도 기준으로 읽습니다.`;
                })(),
              )
            : options.mode === "triple"
              ? p(
                  `운세 분석 기준연도는 ${analysisYear}년입니다. 이 종합 운세는 재물·일·건강·가족과 ${analysisYear}년 신년·월별·향후 10년을 한 권으로 봅니다. 신청 때 고르신 주제는 해당 장에서 더 깊게 풀어, 단품(한 주제)보다 넓고 프리미엄 평생운세보다 핵심 장에 집중합니다. 사주 원국과 평생 대운 표의 고정 정보는 그대로입니다.`,
                )
              : p(
                `운세 분석 기준연도는 ${analysisYear}년입니다. 세운·월운·향후 10년(${analysisYear}~${analysisYear + 9}년)·주제별 시기 풀이는 이 연도를 기준으로 다시 계산했으며, 사주 원국과 평생 대운 표의 고정 정보는 그대로입니다.`,
              ),
          p("전체 분량은 총 __TOTAL_PAGES__페이지입니다. 명식과 선택 구성에 따라 달라지며, 아래 목차와 바닥글 쪽수가 실제 구성과 같습니다."),
          p(SCORE_READING_GUIDE),
          p(yongsinSummary(reading.chart).layerNote, { plain: true }),
          p(
            "적어 주신 질문은 이 리포트를 만드는 데 쓰입니다. 유료 주문이면 주문 처리에 필요한 범위에서 보관되고, 무료 화면만 이용하신 경우에는 서버에 자동 저장하지 않습니다.",
          ),
          p(FORTUNE_NATURE_NOTE),
          p("그래프와 점수는 전통 역학의 참고이며, 사건 확률이나 수익률이 아닙니다. 점수가 낮아도 활동을 멈추라는 뜻이 아닙니다."),
          reading.notices?.hourUnknown || reading.chart?.hourUnknown
            ? p(
                `${hourUnknownBoardNote(reading.chart)} 당사주 시성(평생 총운)은 계산하지 않았고, 서양 점성학의 상승궁·중천·하우스도 확정하지 않습니다. 자녀운·말년운처럼 시주에 기대는 해석은 제한합니다.`,
              )
            : "",
          options.mode === "single" && !/성명/.test(String(options.singleTopicTitle || ""))
            ? ""
            : reading.notices?.hanjaSuggested
              ? p("성명학 항목에 실제 한자 대신 추천 한자가 들어간 경우, 그 결과는 참고용으로만 봐 주세요.")
              : !reading.hanja
                ? p("한자 성명이 입력되지 않아 성명학은 한글 자획만으로 풀이했습니다. 임의의 한자나 획수를 추정하지 않았습니다.")
                : "",
          reading.notices?.hourUnknown || reading.chart?.hourUnknown
            ? p("출생 시각이 없어 태양은 날짜 기준으로 읽고, 달은 정오 참고입니다. 상승궁·중천·하우스는 확정하지 않습니다.")
            : westernPlaceNeedsDetail(reading)
              ? p(
                  `${westernPlaceDetailNote(reading)} 서양 점성학 상승궁·중천·하우스는 확정하지 않습니다. 임의 좌표를 확정값으로 쓰지 않으며 ${westernScoreAside(options.topicId)}에도 넣지 않습니다.`,
                )
              : reading.notices?.birthPlaceAssumed || /근사/.test(String(reading.notices?.birthPlaceLabel || ""))
                ? p(
                    `출생지가 없거나 목록에 없는 지역이라 서양 점성학 상승궁·중천점을 확정하지 않습니다. 임의 좌표를 확정값으로 쓰지 않으며 ${westernScoreAside(options.topicId)}에도 넣지 않습니다.`,
                  )
                : p(
                    `서양 점성학 상승궁·하우스는 입력하신 출생지(${reading.notices?.birthPlaceLabel || reading.western?.place?.label || "선택 지역"}) 기준으로 계산했습니다. 태양·달·상승은 참고이며 ${westernScoreAside(options.topicId)}와는 별개입니다.`,
                  ),
        ]
          .filter(Boolean)
          .join(""),
        "intro-card",
      ),
      solidCard(
        "읽기 순서 안내",
        [
          options.singleNewyear
            ? p(
                "① 한눈 보기·핵심 용어로 내 기둥을 익힌 뒤, ② 질문이 있으면 ‘고객님이 가장 궁금해하신 질문에 대한 답변’을 먼저 읽고, ③ 심층 신년 총운과 월별 흐름으로 달력을 맞춰 보세요.",
              )
            : options.mode === "single"
              ? p(
                  "① 한눈 보기·핵심 용어로 내 기둥을 익힌 뒤, ② 질문이 있으면 질문에 대한 답변을 먼저 읽고, ③ 선택하신 주제 심층과 당사주 참고를 보며 시기를 맞춰 보세요.",
                )
              : options.mode === "triple"
                ? p("① 한눈 보기·핵심 용어로 내 기둥을 익힌 뒤, ② 질문이 있으면 질문에 대한 답변을 먼저 읽고, ③ 재물·일·건강·가족과 대운·신년·월별·10년으로 시기를 맞춰 보세요.")
                : p("① 한눈 보기·핵심 용어로 내 기둥과 말을 익힌 뒤, ② 질문이 있으면 질문에 대한 답변을 먼저 읽고, ③ 관심 주제(재물·직업·인연 등) 장과 대운·세운·월운으로 시기를 맞춰 보세요."),
          options.singleNewyear
            ? p("좋은 달·주의 달은 월별 점수 순위와 같습니다. 실천 한 줄은 메모에 옮기면 됩니다.")
            : options.mode === "single"
              ? p(
                  `④ 맺음의 실천 사항을 메모에 옮기면 ${singleGa} 일상 점검표가 됩니다. 평생 총운 전체·대운 곡선·다른 주제 장은 풀 패키지에 있습니다.${
                    /재물/.test(String(options.singleTopicTitle || ""))
                      ? ` ${singleUi} 연도별 재물 지수는 선택한 주제 참고입니다.`
                      : ""
                  }`,
                )
              : options.mode === "triple"
                ? p("④ 동양 10대 역학과 서양 점성학은 이 상품에 포함된 범위만 참고로 읽고, ⑤ 맺음의 실천 사항을 메모에 옮기면 한 권이 일상 점검표가 됩니다. 주제 전체 심층·평생 총운 세부는 프리미엄 평생운세에 있습니다.")
                : p("④ 개운·비교표는 ‘이번 주 규칙 3개’만 고르는 용도로 쓰고, ⑤ 맺음의 실천 사항을 달력·메모에 옮기면 한 권이 일상 점검표가 됩니다."),
          p("같은 장이 여러 관점을 다룰 수 있습니다. 준비·휴식·추진의 기준점으로 활용하세요."),
          p("한 번에 다 읽기보다, 이번 주 결정과 맞닿은 장만 펼쳐도 충분합니다. 점수와 한 줄 실천은 메모에 옮기세요. 바닥글 쪽수와 목차 제목이 실제 구성을 가리킵니다."),
        ].join(""),
        "intro-card",
      ),
    ]),
    pageNo,
  );
}

/** 2. 내 사주 한눈에 — 명식표와 총평을 나눠 인쇄에서 총평이 잘리지 않게 한다. */
function overviewPages(reading, startNo) {
  const chart = reading.chart;
  const natal = reportNatalContext(chart);
  const ys = natal.yongsin;
  const character = reading.dashboard?.character?.personality;
  const summaryLines = [
    character?.summary,
    character?.deep,
    character?.balance,
    `사회에서 자주 드러나는 태도(월주)는 ${chart.monthGod || "—"}에 가깝습니다. 오행 개수 목${natal.count?.목 || 0}·화${natal.count?.화 || 0}·토${natal.count?.토 || 0}·금${natal.count?.금 || 0}·수${natal.count?.수 || 0}.`,
    `용신 ${elementMarks(ys.yong)} · 희신 ${elementMarks(ys.hee)} · 기신 ${elementMarks(ys.gi)}. 일상에서 도움 기운을 들이는 규칙 하나만 메모하세요.`,
    ys.layerNote || "",
    ys.note || "",
  ].filter(Boolean);
  const tableHelp = (ys.heeList || []).join("·") || String(ys.hee || "").replace(/·+$/, "");
  const lifeHelp = [...new Set((chart.strength?.favorable || []).filter(Boolean))].join("·");
  if (tableHelp && lifeHelp && tableHelp !== lifeHelp) {
    summaryLines.push(
      `명식표 용신·희신 칸(${tableHelp})은 도움 기운 묶음의 앞부분이고, 아래 생활 총평의 우선 도움 기운(${lifeHelp})은 같은 글자 개수 묶음 전체입니다. 계산이 바뀐 것이 아니라 적는 범위가 다릅니다.`,
    );
  }
  const natalPage = page(
    `<div class="section-head"><h2>내 사주 한눈에</h2><span class="num">四柱圖表</span></div>
    ${buildNatalChartBoardHtml(chart, { title: "사주명식표", includeWuxingSvg: false })}
    ${p("다음 쪽에 ‘핵심 기질과 인생 흐름 총평’이 이어집니다.")}`,
    startNo,
    "keep-apart",
  );
  const summaryPage = page(
    `<div class="section-head"><h2>핵심 기질과 인생 흐름 총평</h2><span class="num">總評</span></div>
    <div class="summary-panel">
      ${summaryLines.map((line) => p(line, /용신 칸은|희신 칸은|도움 기운 후보/.test(line) ? { plain: true } : {})).join("")}
    </div>
    ${solidCard(
      "한눈에 이어 읽기",
      [
        p("다음 장의 핵심 용어는 앞 도표에 실제로 나온 역할·호흡·신호만 골라 쉬운 말로 풀어 둡니다."),
        p("관심 주제(재물·직업 등)로 바로 넘어가도 되고, 대운·세운·월운은 ‘언제 움직일지’를 맞출 때 펼치세요."),
      ].join(""),
      "intro-card",
    )}`,
    startNo + 1,
    "keep-apart",
  );
  return [natalPage, summaryPage];
}

const TOC_PARTS = [
  { part: "제1부", title: "타고난 본원", blurb: "일간·오행·성격의 뼈대" },
  { part: "당사주", title: "당사주 종합", blurb: "12성 배치·초중말·평생 참고 풀이" },
  { part: "제2부", title: "재물운", blurb: "재성·쓸 돈과 모을 돈의 참고" },
  { part: "제3부", title: "직업·진로 적성", blurb: "현대 직종·일거리 참고" },
  { part: "제4부", title: "사업운", blurb: "창업·확장·동업의 길흉" },
  { part: "제5부", title: "결혼·애정운", blurb: "배우자궁·도화·관계의 온도" },
  { part: "제6부", title: "타고난 배우자운과 인연 궁합 성향", blurb: "본인 명식 기준 배우자·인연 성향" },
  { part: "제7부", title: "자녀운", blurb: "식상·양육 태도와 인연" },
  { part: "제8부", title: "건강·여행·이사", blurb: "몸·이동·집터의 방위 가이드" },
  { part: "제9부", title: "10년 대운·세운", blurb: "앞으로 10년 상승·하락 곡선" },
  { part: "제10부", title: "12개월 월운·개운", blurb: "월운 달력과 개운 7대 비교표" },
];

/** 당사주 배치표 HTML */
function dangSajuPlacementTable(dang) {
  if (!dang?.placement?.length) return "";
  const rows = dang.placement
    .map(
      (s) => `<tr>
      <td>${esc(s.periodLabel)} · ${esc(s.role)}</td>
      <td><strong>${esc(s.name)}</strong> (${esc(s.hanja)})</td>
      <td>${esc(s.branchKo)} · ${esc(s.fortune === "길" ? "수월한 흐름" : "점검 신호")}</td>
    </tr>`,
    )
    .join("");
  return `<table class="gloss-table"><thead><tr><th>시기</th><th>12성</th><th>지지</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/**
 * 당사주 종합 본문 (풀 패키지 약 5~8쪽 목표, 페이지 균형은 balance에 위임)
 * @returns {string[]}
 */
function buildDangSajuBodies(reading, { compact = false, topicId = null, digest = false } = {}) {
  const dang = reading.dangSaju;
  if (!dang) return [];
  const pt = (t) => p(t);
  const bodies = [];

  if (digest) {
    bodies.push(
      `${keepHead("당사주 · 12성 배치", "당1", card("계산 안내", [
        pt(dang.summary || ""),
        pt(
          `음력 ${dang.lunar?.month || "—"}월 ${dang.lunar?.day || "—"}일 · 생년 띠 ${dang.lunar?.yearBranchKo || "—"}${
            dang.lunar?.leapNormalized ? " · 윤달(월번호 동일)" : ""
          }. 민간 12성 점법이며 확정 예언이 아닙니다.`,
        ),
        pt(
          dang.hourUnknown
            ? "출생 시각이 없어 시성(평생 총운)은 계산하지 않았습니다."
            : "시진은 천기노트 명식과 같습니다.",
        ),
      ].join("")))}
      ${card("배치표", dangSajuPlacementTable(dang))}
      ${card("기질", (dang.temperament || []).slice(0, 3).map((line) => pt(line)).join(""))}`,
    );
    const stageBits = (dang.lifeStages || [])
      .map((stage) => card(stage.periodLabel, (stage.lines || []).slice(0, 4).map((line) => pt(line)).join("")))
      .join("");
    bodies.push(
      `${keepHead("초년·중년·말년과 생활", "당2", stageBits)}
      ${card("재물", (dang.wealth || []).slice(0, 4).map((line) => pt(line)).join(""))}
      ${card("직업", (dang.career || []).slice(0, 4).map((line) => pt(line)).join(""))}
      ${card("가족", (dang.family || []).slice(0, 4).map((line) => pt(line)).join(""))}
      ${card("실천", (dang.practice || []).slice(0, 2).map((line) => pt(line)).join(""))}
      ${card("명리와 다른 점", (dang.compareWithBazi || []).slice(0, 2).map((line) => pt(line)).join(""))}`,
    );
    const partnerDangDigest = reading.partner?.dangSaju;
    if (partnerDangDigest) {
      const rel = buildDangSajuRelation(dang, partnerDangDigest);
      bodies[1] += card("두 사람 당사주", (rel?.lines || []).map((line) => pt(line)).join(""));
    }
    return bodies;
  }

  if (compact && topicId) {
    const topicLines = dang.topics?.[topicId] || dang.topics?.general || [];
    const packItems = fortunePack(reading)?.items || [];
    const topicTitle =
      packItems.find((row) => row.id === topicId)?.title ||
      ({
        wealth: "재물운",
        career: displayCareerTitle(reading),
        business: "사업운",
        marriage: "결혼·인연운",
        family: "가족운",
        children: "자녀운",
        compatibility: "궁합",
        health: "건강운",
        moving: "이사운",
        travel: "여행운",
        newyear: "신년운세",
        general: "선택 주제",
      }[topicId] || "선택 주제");
    bodies.push(
      `${keepHead(`당사주 참고 · ${topicTitle}`, "당", card("당사주 배치·주제 풀이", [
        pt("사주명리와 다른 민간 12성 점법입니다. 확정 예언이 아니라 생활 리듬 참고로 읽습니다."),
        pt(
          dang.hourUnknown
            ? "출생 시각이 없어 시성(평생 총운)은 계산하지 않았습니다. 시주는 미상이며 임의 시성을 만들지 않습니다."
            : (dang.compareWithBazi || []).slice(-1)[0] ||
                "시진은 명식과 같은 시각을 쓰되, 당사주 시성은 순행으로 별자리를 구하므로 명식 시지와 글자가 다를 수 있습니다.",
        ),
        dangSajuPlacementTable(dang),
        ...topicLines.slice(0, 6).map((line) => pt(line)),
      ].join("")))}`,
    );
    const partnerDangCompact = reading.partner?.dangSaju;
    if (partnerDangCompact) {
      const rel = buildDangSajuRelation(dang, partnerDangCompact);
      bodies.push(
        `${card("두 사람 당사주 배치", [
          pt(`본인: ${(dang.placement || []).map((s) => `${s.periodLabel} ${s.name}`).join(" · ")}`),
          pt(
            `상대: ${(partnerDangCompact.placement || []).map((s) => `${s.periodLabel} ${s.name}`).join(" · ")}`,
          ),
        ].join(""))}
        ${card("관계·궁합 참고(당사주)", (rel?.lines || []).map((line) => pt(line)).join(""))}`,
      );
    }
    return bodies;
  }

  bodies.push(
    `${keepHead("당사주 · 12성 배치", "당1", card("계산 안내", [
      pt(dang.summary || ""),
      pt(
        `음력 ${dang.lunar?.month || "—"}월 ${dang.lunar?.day || "—"}일 · 생년 띠 ${dang.lunar?.yearBranchKo || "—"}${
          dang.lunar?.leapNormalized ? " · 윤달(월번호 동일)" : ""
        }. 남녀 모두 순행 · 출발자리=1.`,
      ),
      pt(
        dang.hourUnknown
          ? "출생 시각이 없어 시성(평생 총운)은 계산하지 않았습니다."
          : `시진은 천기노트 명식과 동일합니다. ${dang.method?.hourPolicy?.traditionalNote || ""}`,
      ),
    ].join("")))}
    ${card("배치표", dangSajuPlacementTable(dang))}
    ${card("타고난 성격·기질", (dang.temperament || []).map((line) => pt(line)).join(""))}`,
  );

  const stageChunks = [];
  for (const stage of dang.lifeStages || []) {
    stageChunks.push(
      card(stage.periodLabel, (stage.lines || []).map((line) => pt(line)).join("")),
    );
  }
  if (stageChunks.length) {
    bodies.push(`${keepHead("초년·중년·말년·평생", "당2", stageChunks[0])}${stageChunks.slice(1).join("")}`);
  }

  bodies.push(
    `${keepHead("재물·직업·사업", "당3", card("재물운·돈의 흐름", (dang.wealth || []).map((line) => pt(line)).join("")))}
    ${card("직업운·사업운", (dang.career || []).map((line) => pt(line)).join(""))}`,
  );

  bodies.push(
    `${keepHead("가족·귀인", "당4", card("부부운·가족운", (dang.family || []).map((line) => pt(line)).join("")))}
    ${card("인간관계·귀인운", (dang.relation || []).map((line) => pt(line)).join(""))}`,
  );

  bodies.push(
    `${keepHead("생활 조언·명리와 비교", "당5", card("생활 주의·실천", (dang.practice || []).map((line) => pt(line)).join("")))}
    ${card("사주명리와 당사주의 공통점·차이점", (dang.compareWithBazi || []).map((line) => pt(line)).join(""))}`,
  );

  // 궁합(상대 당사주) — dual/compat reading
  const partnerDang = reading.partner?.dangSaju;
  if (partnerDang) {
    const rel = buildDangSajuRelation(dang, partnerDang);
    bodies.push(
      `${card("두 사람 당사주 배치", [
        pt(`본인: ${(dang.placement || []).map((s) => `${s.periodLabel} ${s.name}`).join(" · ")}`),
        pt(`상대: ${(partnerDang.placement || []).map((s) => `${s.periodLabel} ${s.name}`).join(" · ")}`),
      ].join(""))}
      ${card("관계·궁합 참고(당사주)", (rel?.lines || []).map((line) => pt(line)).join(""))}`,
    );
  }

  return bodies;
}

function glossRows(names, dict) {
  return names
    .filter((name) => dict[name])
    .map((name) => {
      const e = dict[name];
      return `<tr>
        <td class="term">${esc(e.short)}<br/><span class="quiet">${esc(name)} · ${esc(e.hanja)}</span></td>
        <td>${esc(e.meaning)} — ${esc(e.detail)}</td>
        <td>${esc(e.strength)}</td>
        <td>${esc(e.caution)}</td>
      </tr>`;
    })
    .join("");
}

/** 내 사주에 실제로 있는 핵심 용어만 쉬운 뜻으로 정리 */
function wuxingGuideRows() {
  return ["목", "화", "토", "금", "수"]
    .map((el) => {
      const g = WUXING_GUIDE[el];
      const c = WX_COLOR[el] || {};
      return `<tr>
        <td><strong style="color:${c.fg || "#333"}">${esc(el)}(${esc(g.hanja)})</strong></td>
        <td>${esc(g.nature)}</td>
        <td>${esc(g.strength)}</td>
        <td>${esc(g.caution)}</td>
      </tr>`;
    })
    .join("");
}

/** 용어 가이드 — 오행 / 십신(+수묵) / 12운성·신살 로 나눠 하단 공백·잔여 빈 쪽을 줄임 */
function glossaryGuidePages(reading, startNo) {
  const terms = collectChartTerms(reading.chart);
  const godRows = glossRows(terms.gods, TEN_GOD_GLOSS);
  const diRows = glossRows(terms.dishi, DISHI_GLOSS);
  const shaRows = glossRows(terms.shensha, SHENSHA_GLOSS);
  const tips = [...terms.gods, ...terms.dishi, ...terms.shensha]
    .slice(0, 6)
    .map((name) => `<li>${esc(termSummaryLine(name))}</li>`)
    .join("");

  const intro = `<p class="gloss-note">${esc(withHonorific(reading.displayName))} 명식에 <strong>실제로 들어 있는</strong> 역할(십신)·12운성(글자의 세기)·특별 신호와, 공통 오행(목·화·토·금·수)을 골라 <strong>쉬운 말을 앞에</strong> 두고 정리한 가이드입니다. 목은 나무처럼 자라는 힘, 화는 불처럼 드러내는 힘, 토는 땅처럼 담는 힘, 금은 쇠처럼 다듬는 힘, 수는 물처럼 흐르는 힘입니다.</p>`;
  const count = reading.chart?.count || {};
  const ys = yongsinSummary(reading.chart);
  const personalWuxing = card(
    "이 명식에서 먼저 볼 오행",
    [
      p(
        `오행 개수 목${count.목 ?? 0} · 화${count.화 ?? 0} · 토${count.토 ?? 0} · 금${count.금 ?? 0} · 수${count.수 ?? 0}. 많다고 무조건 좋고, 적다고 나쁜 것이 아니라 ‘어디에 힘을 쓰는지’를 보는 참고입니다.`,
      ),
      p(
        `지금 우선 들이면 도움이 되는 기운은 ${favorBundlePhrase(ys.hee)}, 과하면 부담이 되기 쉬운 기운은 ${favorBundlePhrase(ys.gi)}입니다.`,
      ),
      p("실천: 이번 주 식탁·옷·책상 중 한곳에 도움이 되는 기운을 떠올리게 하는 색·물건 하나만 두세요. 큰 인테리어 공사는 필요 없습니다."),
    ].join(""),
  );
  const p1 = page(
    `<div class="section-head"><h2>내 사주 핵심 용어 한눈에 보기</h2><span class="num">用語 1</span></div>
    ${intro}
    <h3 style="margin:8px 0 4px;color:#8b1e1e;font-size:12px">오행(목·화·토·금·수) 한눈에 보기</h3>
    <table class="gloss-table">
      <thead><tr><th>오행</th><th>자연 비유 · 삶의 의미</th><th>강점</th><th>주의점</th></tr></thead>
      <tbody>${wuxingGuideRows()}</tbody>
    </table>
    ${personalWuxing}`,
    startNo,
  );
  const godPractice = card(
    "십신을 일상에서 쓰는 법",
    [
      p("표의 ‘강점’은 늘리면 이득인 태도, ‘주의점’은 과하면 피곤해지는 버릇으로 읽으세요."),
      p("이번 주 회의·가족 대화에서 강점 문장 하나와 주의 문장 하나를 메모에 옮기면, 용어가 생활 점검표가 됩니다."),
      p("같은 역할이 여러 기둥에 있으면 ‘어디서 가장 자주 드러나는지’만 먼저 보면 충분합니다."),
    ].join(""),
  );
  const godBody = `<div class="section-head"><h2>핵심 용어 · 십신</h2><span class="num">用語 2</span></div>
    <h3 style="margin:8px 0 4px;color:#8b1e1e;font-size:12px">십신(나와 세상의 관계 역할)</h3>
    <div class="table-wrap"><table class="gloss-table">
      <thead><tr><th>용어</th><th>한자 뜻 · 쉬운 설명</th><th>강점</th><th>주의점</th></tr></thead>
      <tbody>${godRows || `<tr><td colspan="4">십신 데이터를 준비 중입니다.</td></tr>`}</tbody>
    </table></div>
    ${godPractice}`;
  const breathBody = `<div class="section-head"><h2>핵심 용어 · 12운성</h2><span class="num">用語 3</span></div>
    <div class="keep-block">
    <h3 style="margin:8px 0 4px;color:#8b1e1e;font-size:12px">12운성(글자의 세기·단계)</h3>
    <div class="table-wrap"><table class="gloss-table">
      <thead><tr><th>용어</th><th>한자 뜻 · 쉬운 설명</th><th>강점</th><th>주의점</th></tr></thead>
      <tbody>${diRows || `<tr><td colspan="4">12운성 데이터를 준비 중입니다.</td></tr>`}</tbody>
    </table></div>
    </div>
    <div class="summary-panel" style="min-height:auto;margin-top:8px">
      <h3>이 사주에서 먼저 기억할 키워드</h3>
      <ul class="year-points" style="grid-template-columns:1fr">${tips || "<li>명식 용어를 준비 중입니다.</li>"}</ul>
    </div>`;
  const shaBody = `<div class="section-head"><h2>핵심 용어 · 신살·공망</h2><span class="num">用語 4</span></div>
    <div class="keep-block">
    <h3 style="margin:8px 0 4px;color:#8b1e1e;font-size:12px">신살·공망(특별 신호등)</h3>
    <div class="table-wrap"><table class="gloss-table">
      <thead><tr><th>용어</th><th>한자 뜻 · 쉬운 설명</th><th>강점</th><th>주의점</th></tr></thead>
      <tbody>${shaRows || `<tr><td colspan="4">신살·공망 데이터를 준비 중입니다.</td></tr>`}</tbody>
    </table></div>
    </div>`;
  // 십신 / 12운성 / 신살·공망을 각각 한 장 — 제목만 앞쪽에 남는 분할 방지
  return [
    p1,
    page(godBody, startNo + 1, "keep-apart glossary-god"),
    page(breathBody, startNo + 2, "keep-apart glossary-breath"),
    page(shaBody, startNo + 3, "keep-apart glossary-sha"),
  ];
}

/** 단품 신년 차례 시드 — 풀패키지 10부가 아니라 실제 구성만 */
function singleNewyearTocParts(analysisYear, hasConcern) {
  const year = Number.isFinite(Number(analysisYear)) ? Number(analysisYear) : null;
  const y = year ? `${year}년` : "기준연도";
  const parts = [];
  if (hasConcern) {
    parts.push({
      part: "맞춤",
      title: CONCERN_ANSWER_TITLE,
      blurb: year ? `${year}년 기준 · 질문의 핵심 답변과 준비` : "질문의 핵심 답변과 준비",
    });
  }
  parts.push(
    { part: "심층", title: "심층 신년운세", blurb: `${y} 한 해 총운·주의·실천` },
    { part: "월운", title: `${y} 월별 흐름`, blurb: "12개월 점수 표·그래프" },
    { part: "월운", title: `${y} 월별 상세`, blurb: "1~12월 종합·재물·직업·관계·건강" },
  );
  parts.push({ part: "맺음", title: "종합 결론", blurb: "응원·실천 사항" });
  return parts;
}

/** 3. 차례 — 풀패키지·단품·3종 시드. 최종 쪽수는 stampDynamicToc가 data-toc-*로 재작성 */
function tocPage(pageNo, analysisYear, options = {}) {
  const year = Number.isFinite(Number(analysisYear)) ? Number(analysisYear) : null;
  const tenBlurb = year
    ? `${year}~${year + 9}년 세운·해당 대운 곡선`
    : "앞으로 10년 상승·하락 곡선";
  const monthBlurb = year ? `${year}년 월운 달력과 개운 7대 비교표` : "월운 달력과 개운 7대 비교표";
  const seedParts = Array.isArray(options.seedParts)
    ? options.seedParts
    : options.singleNewyear
      ? singleNewyearTocParts(analysisYear, options.hasConcern)
      : TOC_PARTS;
  const concernRow =
    !options.singleNewyear && !options.seedParts && options.hasConcern
      ? `<div class="toc-row"><div class="part">맞춤</div><div class="topic">${esc(CONCERN_ANSWER_TITLE)}<small>${
          year ? `${year}년 기준 · 질문의 핵심 답변·근거·주의 시기·준비` : "질문의 핵심 답변·근거·주의 시기·준비"
        }</small></div></div>`
      : "";
  const rows = seedParts
    .map((row) => {
      let blurb = row.blurb || "";
      if (!options.singleNewyear && !options.seedParts) {
        if (row.part === "제9부") blurb = tenBlurb;
        if (row.part === "제10부") blurb = monthBlurb;
      }
      return `<div class="toc-row"><div class="part">${esc(row.part)}</div><div class="topic">${esc(row.title)}<small>${esc(blurb)}</small></div></div>`;
    })
    .join("");
  const yearNote = year
    ? ` · 운세 분석 기준연도 ${year}년`
    : "";
  const tocTitle = options.tocTitle
    ? options.tocTitle
    : options.singleNewyear
      ? "目次 · 심층 신년 차례"
      : options.seedParts
        ? "目次 · 차례"
        : options.hasConcern
          ? "目次 · 차례"
          : "目次 · 열 부의 차례";
  return page(
    `<div class="toc-page">
    <div class="section-head"><h2>${esc(tocTitle)}</h2><span class="num">CONTENTS</span></div>
    <p class="quiet">전체 __TOTAL_PAGES__페이지${esc(yearNote)}</p>
    <div class="toc">${concernRow}${rows}</div>
    </div>`,
    pageNo,
    "keep-apart",
  );
}

/** 풀패키지 · 고객 질문 심층(2~3p) — 질문 있을 때만 */
function buildWealthDeepBodies(reading, analysisYear, data) {
  const deep = data.wealthDeep || buildWealthCounselDeep(reading, analysisYear);
  if (!deep) return [];
  const pw = (line) => p(line, { plain: true });
  const questionCard = card(
    "고객 질문",
    `<p class="concern-quote">「${escapeConcernHtml(data.concern)}」</p>
    ${pw(`${deep.jieqiNote} ${deep.scoreLegend}`)}`,
  );
  const sectionCards = deep.sections.map((sec) =>
    card(
      sec.title,
      (sec.paragraphs || []).map((line) => pw(line)).join(""),
    ),
  );
  const front = sectionBlocks(CONCERN_ANSWER_TITLE, "맞춤1", [questionCard, ...sectionCards.slice(0, 4)]);
  const mid = sectionBlocks("질문과 맞닿은 재물 흐름", "맞춤2", sectionCards.slice(4));
  const months = reading.yearFortune?.byYear?.[analysisYear]?.months || [];
  const chartCard = svgMonthFlowBars(
    months.map((m) => ({ ...m, score: m.wealthScore ?? m.score })),
    `${analysisYear}년 재물 지수`,
  );
  const monthBodies = deep.months.map((m) =>
    solidCard(
      m.title,
      [
        p(
          `양력 ${m.solarRange || `${m.month}월`} 전체 · 절기 월주 ${m.jieqiLabel || m.gzKo || "—"} · 재물 지수 ${m.wealthScore}점 · 종합 ${m.score}점(${m.level || "—"})`,
          { plain: true },
        ),
        ...(m.paragraphs || []).map((line) => p(line, { plain: true })),
      ].join(""),
    ),
  );
  const monthLead = sectionBlocks(`${analysisYear}년 월별 금전운`, "맞춤2", [
    pw(deep.scoreLegend),
    pw("그래프 막대 높이와 아래 ‘유리한 달·주의할 달’ 순위는 같은 재물 지수를 씁니다."),
    chartCard,
    monthBodies[0],
  ]);
  const restMonths = monthBodies.slice(1);
  const decadeYears = reading.tenYear?.years || [];
  const decadeChart = svgYearThemeFlow(decadeYears, "wealth", `${analysisYear}~${analysisYear + 9}년 재물 지수`);
  const decadeCards = (deep.decade || []).map((d) =>
    card(
      `${d.year}년 · ${d.gzKo || ""} · 재물 ${d.wealthScore ?? "—"}점`,
      (d.paragraphs || []).map((line) => pw(line)).join(""),
    ),
  );
  const decadePacked = packBodies(
    [pw(deep.decadeNote || ""), decadeChart, ...decadeCards].filter(Boolean),
    3,
    900,
  );
  const decadeBodies = decadePacked.map((chunk, idx) =>
    sectionBlocks(
      idx === 0 ? `${analysisYear}~${analysisYear + 9}년 재물운` : `${analysisYear}년 이후 재물 흐름`,
      "맞춤3",
      [chunk],
    ),
  );
  const refine = customerRefineParagraphs(reading.chart, reading.yearFortune?.byYear?.[analysisYear]?.zhi);
  const sol = reading.chart?.solar;
  const hm = /^(\d{2}):(\d{2})$/.exec(String(reading.chart?.clock || ""));
  const jqInspect =
    sol && hm ? inspectJieQi(sol.year, sol.month, sol.day, Number(hm[1]), Number(hm[2])) : null;
  const jieqiLines = jqInspect
    ? [
        `사주 년주·월주는 절기가 바뀌는 시각을 기준으로 합니다. 출생 시각 기준 절기는 ${jqInspect.exact.nameKo}입니다.`,
        jqInspect.mismatch
          ? `같은 날 자정부터 붙는 절기 이름은 ${jqInspect.wholeDay.nameKo}라서, 절기 당일 오전에는 이름과 기둥이 다를 수 있습니다. 시각 기준으로 구분합니다.`
          : `절기 이름과 절입 시각 기준이 같습니다.`,
      ]
    : [];
  if (compactFullLayout()) {
    const bestHard = card("유리한 달과 신중할 달", [
      pw(
        `재물 지수가 상대적으로 높은 달: ${(deep.best || []).map((m) => `${m.month}월(${m.wealthScore}점)`).join(" · ")}`,
      ),
      pw(
        `신중하게 관리할 달: ${(deep.hard || []).map((m) => `${m.month}월(${m.wealthScore}점)`).join(" · ")}`,
      ),
      pw(`${analysisYear}년 1~12월 재물 풀이를 모두 실었습니다. 그래프 막대 높이와 각 달 재물 점수는 같습니다.`),
    ].join(""));
    const monthPacked = [
      ...packBodies([pw(deep.scoreLegend), chartCard, bestHard].filter(Boolean), 2, 1100),
      ...monthBodies.map((body) => `<div class="keep-block month-keep">${body}</div>`),
    ];
    const decadePackedAll = packBodies(
      [
        pw(
          `${analysisYear}~${analysisYear + 9}년 재물 점수는 아래 그래프와 해마다의 설명이 같습니다.`,
        ),
        decadeChart,
        pw(deep.decadeNote || ""),
        ...decadeCards,
      ].filter(Boolean),
      2,
      1050,
    );
    return [
      sectionBlocks(`제2부 · ${CONCERN_ANSWER_TITLE}`, "맞춤1", [questionCard, ...sectionCards.slice(0, 5)]),
      ...monthPacked.map((chunk, idx) =>
        sectionBlocks(
          idx === 0 ? `${analysisYear}년 월별 금전운` : `${analysisYear}년 월별 금전운 · 이어서`,
          "맞춤2",
          [chunk],
        ),
      ),
      ...decadePackedAll.map((chunk, idx) =>
        sectionBlocks(
          idx === 0 ? `${analysisYear}~${analysisYear + 9}년 재물운` : `${analysisYear}년 이후 재물 흐름`,
          "맞춤3",
          [chunk],
        ),
      ),
      sectionBlocks(`${analysisYear}년 금전운 근거`, "맞춤4", [
        card("신강·신약 읽기의 차이", (refine.paragraphs || []).map((line) => pw(line)).join("")),
        jieqiLines.length
          ? card("절기 이름과 절입 시각", jieqiLines.map((line) => pw(line)).join(""))
          : "",
      ]),
    ].filter(Boolean);
  }

  const close = sectionBlocks(`${analysisYear}년 금전운 종합`, "맞춤3", [
    card("유리한 달과 신중할 달", [
      pw(
        `재물 지수가 상대적으로 높은 달: ${(deep.best || []).map((m) => `${m.month}월(${m.wealthScore}점)`).join(" · ")}`,
      ),
      pw(
        `신중하게 관리할 달: ${(deep.hard || []).map((m) => `${m.month}월(${m.wealthScore}점)`).join(" · ")}`,
      ),
      pw(deep.scoreLegend),
    ].join("")),
    card("신강·신약 읽기의 차이", (refine.paragraphs || []).map((line) => pw(line)).join("")),
    jieqiLines.length
      ? card("절기 이름과 절입 시각", jieqiLines.map((line) => pw(line)).join(""))
      : "",
  ].filter(Boolean));
  return [front, mid, monthLead, ...restMonths, ...decadeBodies, close].filter(Boolean);
}

function buildConcernDeepBodies(reading, analysisYear) {
  const data = buildConcernDeepContent(reading, analysisYear);
  if (!data) return [];
  if (
    data.wealthDeep &&
    reportHtmlOptions.improvedWealthCounsel &&
    reportHtmlOptions.mode !== "single" &&
    reportHtmlOptions.mode !== "triple"
  ) {
    return buildWealthDeepBodies(reading, analysisYear, data);
  }

  const topicNote = data.topics.length
    ? `질문과 맞닿은 주제: ${data.topics.map((t) => t.title).join(" · ")}`
    : "주제 키워드가 분명하지 않아, 계산된 원국·세운·월운만으로 신중히 정리했습니다.";

  const questionCard = card(
    "고객 질문",
    `<p class="concern-quote">「${escapeConcernHtml(data.concern)}」</p>
    ${p(`${topicNote} · 기준연도 ${data.analysisYear}년.`)}`,
  );

  const coreLines = (data.page1?.conclusion || data.coreAnswer || []).filter((line) => {
    const text = String(line || "");
    return !/달\([^)]*\).*달\([^)]*\).*(나눠|나누세요)/.test(text);
  });
  const sitNow = resolveLifeSituation(reading, reportHtmlOptions.analysisYear);
  const ocLine = (line) => overlayCareerYearText(line, sitNow);
  const improved = Boolean(reportHtmlOptions.improvedWealthCounsel || reportHtmlOptions.improvedCounsel);
  const coreLead = coreLines.slice(0, 4).map(ocLine);
  const coreRest = coreLines.slice(4).map(ocLine);
  const coreCard = card(
    improved ? "① 질문에 대한 직접 답변" : "질문의 핵심 답변",
    (coreLead.length ? coreLead : coreLines).map((line) => p(line)).join("") ||
      p("바로 붙일 계산 요약이 부족해, 임의 답변은 만들지 않았습니다."),
  );
  const coreMoreCard = coreRest.length
    ? card(improved ? "명식·시기와 이어서" : "이어서 읽는 답변", coreRest.map((line) => p(line)).join(""))
    : "";

  const basisCard = (data.page1?.basis || []).length
    ? card(
        improved ? "② 사주명식에서 확인한 해석 근거" : "역학적 해석 근거",
        data.page1.basis.map((line) => p(line)).join(""),
      )
    : card(
        improved ? "② 사주명식에서 확인한 해석 근거" : "역학적 해석 근거",
        p("질문과 맞닿은 원국·대운·세운·월운 계산만 사용했습니다. 계산에 없는 시기나 사건은 만들지 않았습니다."),
      );

  const situationCard = card(
    improved ? "③ 현재 상황과 대운의 관계" : "고객의 현재 상황",
    (data.page1?.situation || data.originSynthesis || []).map((line) => p(line)).join(""),
  );

  const healthElement = data.healthElement;
  const healthElementCards = healthElement
    ? [
        card(
          "오행과 오장육부의 전통 배속",
          healthElement.traditional.map((line) => p(line)).join(""),
        ),
        svgWuxingBalance(reading.chart?.count || {}),
        organTableHtml(healthElement.rows),
        card(
          "이 명식의 오행·월령·보완",
          healthElement.personal.map((line) => p(line)).join(""),
        ),
        card(
          "대운·세운·계절과 5년",
          healthElement.yearFlow.map((line) => p(line)).join(""),
        ),
        card(
          "연령에 맞춘 생활 관리",
          healthElement.modern.map((line) => p(line)).join(""),
        ),
      ].join("")
    : "";

  const paceCard = (data.pace || []).length
    ? card(
        "지금 추진할 경우와 기다릴 경우",
        data.pace.map((line) => p(line)).join(""),
      )
    : "";

  const halfCard = (data.halves || []).length
    ? card(
        `${data.analysisYear}년 상반기·하반기 흐름`,
        data.halves.map((line) => p(line)).join(""),
      )
    : "";

  const monthLineList = (data.monthly.lines || []).filter((line) => /^\d{1,2}월/.test(String(line)));
  const monthExtra = (data.monthly.lines || []).filter((line) => !/^\d{1,2}월/.test(String(line)));
  const toMonthRow = (line) => {
    const m = String(line).match(/^(\d{1,2})월/);
    const mon = m ? m[1] : "";
    const body = String(line).replace(/^\d{1,2}월[^—–-]*[—–-]\s*/, "").trim() || line;
    const bodyHtml = esc(body).replace(/\n/g, "<br>");
    return `<tr><td style="width:2.2em;white-space:nowrap;vertical-align:top">${esc(mon ? `${mon}월` : "—")}</td><td style="white-space:normal;word-break:break-word;overflow-wrap:anywhere">${bodyHtml}</td></tr>`;
  };
  const monthTable = (rows) =>
    rows.length
      ? `<table class="data-table" style="font-size:10.5pt;line-height:1.5"><tbody>${rows.map(toMonthRow).join("")}</tbody></table>`
      : "";
  const half = Math.ceil(monthLineList.length / 2) || 6;
  const firstMonthRows = monthLineList.slice(0, half);
  const secondMonthRows = monthLineList.slice(half);
  const creativeAxis = /창작/.test(String(data.monthly?.axisLabel || data.topics?.[0]?.title || ""));
  const monthSpanTitle = (rows, fallback) => {
    const start = rows[0]?.match(/^(\d{1,2})/)?.[1];
    const end = rows[rows.length - 1]?.match(/^(\d{1,2})/)?.[1];
    return start && end ? `${data.analysisYear}년 ${start}~${end}월 주제별 흐름` : fallback;
  };
  const monthGroupCard = (rows, intro = "", extras = []) => {
    const cards = rows.map((line) => {
      const m = String(line).match(/^(\d{1,2})월/);
      const mon = m ? Number(m[1]) : 0;
      const body = filledMonthLine(
        String(line).replace(/^\d{1,2}월[^—–-]*[—–-]\s*/, "").trim(),
        `${mon}월에는 할 일 하나와 미룰 일 하나를 나누세요.`,
      );
      return card(`${mon}월`, p(body));
    });
    return `<div class="month-pack">${keepHead(
      monthSpanTitle(rows, `${data.analysisYear}년 주제별 흐름`),
      "월운",
      intro ? p(intro) : "",
    )}${cards.join("")}${extras.join("")}</div>`;
  };
  const monthChunk = (data.topics || []).length >= 3 ? 2 : 3;
  const firstHalfGroups = [];
  for (let i = 0; i < firstMonthRows.length; i += monthChunk) {
    firstHalfGroups.push(firstMonthRows.slice(i, i + monthChunk));
  }
  const secondHalfGroups = [];
  for (let i = 0; i < secondMonthRows.length; i += monthChunk) {
    secondHalfGroups.push(secondMonthRows.slice(i, i + monthChunk));
  }
  const monthCardsFirst = firstHalfGroups.map((rows, idx) =>
    monthGroupCard(rows, idx === 0 ? data.monthly.intro : ""),
  );
  const monthCardsSecond = secondHalfGroups.map((rows, idx) =>
    monthGroupCard(rows, "", idx === secondHalfGroups.length - 1 ? monthExtra.map((line) => p(line)) : []),
  );

  const hardOnly = (data.monthly.hard || []).filter(
    (m) => !data.monthly.best?.some((b) => Number(b.month) === Number(m.month)),
  );
  const yearOppCard = card(
    improved ? `④ ${data.analysisYear}년 세운과 질문의 관계` : `${data.analysisYear}년 기회·주의 달`,
    [
      data.monthly.bestNote
        ? p(data.monthly.bestNote)
        : data.monthly.best?.length
          ? p(
              creativeAxis
                ? `작성·수정에 힘이 실리는 달: ${data.monthly.best.map((m) => `${m.month}월`).join(" · ")}. 초고와 개고를 이 달에 두세요.`
                : `추진하기 좋은 달: ${data.monthly.best.map((m) => `${m.month}월`).join(" · ")}. 질문하신 일 하나만 이 달에 옮기세요.`,
            )
          : "",
      data.monthly.hardNote
        ? p(data.monthly.hardNote)
        : hardOnly.length
          ? p(
              creativeAxis
                ? `수정·휴식에 둘 달: ${hardOnly.map((m) => `${m.month}월`).join(" · ")}. 새 투고보다 개고와 쉼에 두세요.`
                : `속도를 낮출 달: ${hardOnly.map((m) => `${m.month}월`).join(" · ")}. 큰 결정은 미루고 이미 시작한 것만 마무리하세요.`,
            )
          : "",
      p(data.monthly.note || "위 달은 질문하신 주제로만 골랐습니다. 점수가 높은 달에는 준비하고, 점검이 필요한 달에는 보완하시면 됩니다."),
    ]
      .filter(Boolean)
      .join(""),
  );

  const yearFlowLines = data.outlook.yearFlow || [];
  const yearListHtml = (lines) =>
    `<ul class="year-outlook" data-year-outlook="1">${lines
      .map((line) => {
        const ym = String(line).match(/^(\d{4})년/);
        const rest = String(line).replace(/^\d{4}년\s*/, "");
        return `<li><strong>${esc(ym ? `${ym[1]}년` : "연도")}</strong> ${esc(rest)}</li>`;
      })
      .join("")}</ul>`;
  const outlookTopic =
    (data.topics || []).map((t) => t.title).filter(Boolean).join(" · ") || "적어 주신 질문";
  const outlookIntroLine = p(
    hiringCopyContext()
      ? `${data.outlook.rangeLabel} 각 해를 「${outlookTopic}」 질문과 이었습니다. 점수로 합격·채용을 정하지 마세요.${data.outlook.summary ? ` ${data.outlook.summary}` : ""}`
      : `${data.outlook.rangeLabel} 각 해를 「${outlookTopic}」 질문과 이었습니다. 점수로 송금·계약을 정하지 마세요.${data.outlook.summary ? ` ${data.outlook.summary}` : ""}`,
  );

  const yeonhwaCard = solidCard(
    improved ? "⑧ 고객을 위한 종합 조언" : "연화선생의 따뜻한 인생 조언",
    data.yeonhwa.map((line) => p(line)).join(""),
    "closing-card",
  );

  const cautionPeriodCard = card(
    improved ? "⑥ 신중하게 판단할 부분" : "주의할 시기",
    [
      data.monthly.hardNote
        ? p(data.monthly.hardNote)
        : data.monthly.hard?.length
          ? p(
              `속도를 낮출 달: ${data.monthly.hard.map((m) => `${m.month}월`).join(" · ")}. 큰 결정은 미루고 이미 시작한 일부터 정리하세요.`,
            )
          : "",
      p(data.monthly.note || "위 시기는 질문하신 주제의 계산된 월운·세운만으로 골랐습니다. 특정 사건이 생긴다는 뜻은 아닙니다."),
    ]
      .filter(Boolean)
      .join(""),
  );

  const frontActionCard = card(
    improved ? "⑦ 구체적인 준비 방법" : "현실적인 준비 방법",
    (data.actions || []).map((line) => p(line)).join("") ||
      p("월운 표의 점검일을 달력에 옮기고, 이번 주 지킬 규칙 하나만 정해 보세요."),
  );

  const page1 = `${keepHead(CONCERN_ANSWER_TITLE, "맞춤1", `${questionCard}${coreCard}`)}${coreMoreCard}${basisCard}${situationCard}`;
  // 월별 문장 잘림 방지 — 3개월씩 나눠 제목과 표가 한 장에 남게
  const monthBodies = [
    ...(monthCardsFirst.length
      ? [
          sectionBlocks(`맞춤 심층 · ${data.analysisYear}년 월별 흐름`, "맞춤2", [monthCardsFirst[0]]),
          ...monthCardsFirst.slice(1),
        ]
      : []),
    ...monthCardsSecond,
    yearOppCard,
  ];
  const page2Bodies = monthBodies;
  const page3YearsA = `<div data-keep-apart="1">${sectionBlocks(
    `맞춤 심층 · ${data.outlook.rangeLabel}`,
    "맞춤3",
    [outlookIntroLine, yearListHtml(yearFlowLines)],
  )}</div>`;
  const page3YearsB = "";
  const page3Act = sectionBlocks(`맞춤 심층 · 실천`, "맞춤3", [
    cautionPeriodCard,
    frontActionCard,
    yeonhwaCard,
  ]);

  const extraLead = [healthElementCards, paceCard, halfCard].filter(Boolean);
  const extraPage = extraLead.length
    ? sectionBlocks("질문과 맞닿은 현재 흐름", "맞춤2", extraLead)
    : "";

  return [page1, extraPage, ...page2Bodies, page3YearsA, page3YearsB, page3Act].filter(Boolean);
}

function appendConcernAnswerPages(pages, reading, analysisYear, n) {
  const topic = reportHtmlOptions.topicId || reportHtmlOptions.selected?.[0];
  if (topic === "compatibility") return n;
  if (!hasConcernDeepSection(reading)) return n;
  const concernPages = appendBodies(pages, buildConcernDeepBodies(reading, analysisYear), n, {
    chapterFirst: true,
    keepApart: !compactPaidLayout(),
  });
  if (concernPages.pages[0]) {
    concernPages.pages[0] = markFirstToc(
      concernPages.pages[0],
      compactFullLayout() ? "제2부" : "맞춤",
      compactFullLayout() ? "질문 답변 · 재물운" : CONCERN_ANSWER_TITLE,
    );
  }
  pages.push(...concernPages.pages);
  return concernPages.nextNo;
}

function evidenceForTopic(item, chart) {
  const topic = item.id || "origin";
  const pt = withTopic(topic);
  const gods = (chart.pillars || []).map((pil) => pil.shiShen).filter(Boolean);
  const ys = yongsinSummary(chart);
  const specials = chart.specials || {};
  const chips = [];
  const lines = [];

  const pushGod = (name) => {
    if (gods.includes(name)) chips.push(name);
  };

  switch (item.id) {
    case "wealth":
      ["정재", "편재", "식신", "상관"].forEach(pushGod);
      lines.push(
        `이 명식에서 재물과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.wealth || "—", "wealth")}입니다.`,
      );
      {
        const st = analyzeStrengthRefine(chart);
        lines.push(strengthLayerCopy(chart));
        lines.push(
          `글자 개수 표시는 받치는 기운 ${st.legacySupport} · 쓰이는 기운 ${st.legacyDrain}입니다. 두 층은 보는 기준이 달라 숫자만으로 맞추지 않습니다.`,
        );
        const fire = hiddenElementNoteOnce(chart);
        if (fire.copy) lines.push(fire.copy);
      }
      lines.push(ys.layerNote || `명식표 용신 후보는 ${elementMarks(ys.yong)}, 희신 후보는 ${elementMarks(ys.hee)}입니다. 확정이 아닙니다.`);
      lines.push(
        `기신 후보는 ${elementMarks(ys.gi)}입니다. 억부 용신과 혼용하지 않습니다.${ys.note ? ` ${ys.note}` : ""}`,
      );
      lines.push("이 장은 수입·지출·계약·저축만 기준으로 읽습니다.");
      break;
    case "career":
      ["정관", "편관", "비견"].forEach(pushGod);
      lines.push(
        `자리·책임(관성)과 맞닿는 오행은 ${elementPhrase(chart.strength?.roles?.officer || "—", "career")} 쪽입니다. 천간에 정관·편관이 없어도, 지장간에 있으면 숨은 책임 기운으로 읽고 맡은 일의 성과를 남기시면 됩니다.`,
      );
      {
        const hideGods = shiShenBranchHideRows(chart).flatMap((row) => row.hideGods || []);
        const hideIn = hideGods.filter((g) => /정인|편인/.test(String(g))).join("·");
        const hideGwan = hideGods.filter((g) => /정관|편관/.test(String(g))).join("·");
        const stemIn = gods.filter((g) => g === "정인" || g === "편인").join("·");
        if (hideIn || stemIn || hideGwan) {
          lines.push(
            `인성(정인·편인)은 천간 ${stemIn || "없음"}, 지장간 ${hideIn || "없음"}입니다. 관성(정관·편관) 지장간은 ${hideGwan || "없음"}입니다. 두 층을 한 문장으로 합치지 않습니다.`,
          );
        }
      }
      lines.push(
        `사회에서 자주 드러나는 태도(월주)는 ${chart.monthGod || "—"} 결에 가깝습니다.`,
      );
      lines.push(topicEvidenceGuide("career"));
      break;
    case "business":
      ["식신", "상관", "편재", "편관"].forEach(pushGod);
      lines.push(
        `꾸준히 만들어 내는 힘과 큰 판을 굴리는 힘이 창업·확장의 재료입니다.`,
      );
      lines.push(
        `이동·출장 참고 글자(역마)는 ${koGz(specials.yeokma || "") || "—"}입니다. 그 글자가 있는 달에는 거래처와 동선을 점검하시고, 고정비를 맞춘 뒤에 확장을 보시면 됩니다.`,
      );
      lines.push(topicEvidenceGuide("business"));
      break;
    case "marriage":
    case "compatibility":
      ["정관", "편관", "정재", "편재", "도화"].forEach(pushGod);
      lines.push(
        `배우자·생활 리듬의 자리는 일지 ${chart.pillars?.[2]?.zhiKo || "—"}입니다.`,
      );
      lines.push("매력·소개의 복과 공부·서류의 복을 함께 봅니다.");
      lines.push(topicEvidenceGuide(item.id));
      break;
    case "children":
      ["식신", "상관", "인성"].forEach(pushGod);
      lines.push(
        `자녀·표현과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.child || "—", "children")} 쪽입니다.`,
      );
      lines.push("가르침과 표현의 균형으로 읽으면 이해가 쉽습니다.");
      lines.push(topicEvidenceGuide("children"));
      break;
    case "health":
      lines.push(
        `명식표 글자 개수는 ${strengthPhrase(chart.strength?.label)} 쪽으로 보이지만 확정이 아닙니다. 오행의 많고 적음은 수면·식사 참고일 뿐입니다.`,
      );
      lines.push(
        `과하면 부담이 되는 기운 ${favorBundlePhrase(ys.gi, "health")}이 셀 때는 수면·식사를 먼저 챙기는 편이 안전합니다.`,
      );
      lines.push("이 장은 생활 리듬 참고이며, 사주로 질병이나 신체 상태를 진단하지 않습니다.");
      lines.push(topicEvidenceGuide("health"));
      chips.push(...Object.entries(chart.count || {}).map(([k, v]) => `${k}${v}`));
      break;
    case "retirement":
      lines.push("이 장은 노후 리듬과 적어 주신 생활비·부업 질문만 봅니다. 은퇴 여부는 제도와 몸의 영역이니, 하루 일과와 휴식을 먼저 지키세요.");
      lines.push(
        `지금 대운 풀이는 평생 흐름 장에 있고, 여기서는 고정비·건강 약속만 다룹니다. 명식표 용신(${elementPhrase(ys.yong)})은 후보입니다.`,
      );
      break;
    case "moving":
      lines.push(
        `이동·출장의 복과 약속이 느슨해지기 쉬운 자리(${chart.xunKong || "—"})가 이사·문서운의 길잡이입니다.`,
      );
      lines.push("방위·동선은 본문 해설을 따릅니다.");
      lines.push(topicEvidenceGuide("moving"));
      chips.push("역마", "공망");
      break;
    case "travel":
      lines.push("이동의 복·느슨한 자리가 뜨는 해·달에 여행 일정이 잘 맞습니다.");
      lines.push(
        `도움이 되는 기운 ${favorBundlePhrase(ys.hee, "travel")} 방위를 우선하세요.`,
      );
      lines.push(topicEvidenceGuide("travel"));
      chips.push("역마", favorBundlePhrase(ys.hee, "travel"));
      break;
    default:
      lines.push(
        `명식표 용신 후보는 ${elementPhrase(ys.yong)}이고, 도움이 되는 기운은 ${favorBundlePhrase(ys.hee)}, 과하면 부담인 기운은 ${favorBundlePhrase(ys.gi)}입니다. 확정이 아닙니다.`,
      );
      lines.push(topicEvidenceGuide(topic === "origin" ? "origin" : "default"));
      chips.push(...gods.slice(0, 4));
  }

  const freshEvidence = uniqueParagraphs(lines)
    .map((l) => takeFreshLine(l))
    .filter(Boolean);
  return `<div class="evidence"><h3>명리학적 근거 요약</h3>${freshEvidence.map((l) => pt(l)).join("")}
    <div class="chips">${[...new Set(chips)].filter(Boolean).map((c) => `<span class="chip">${esc(termChip(c))}</span>`).join("")}</div>
  </div>`;
}

function uniqueParagraphs(list) {
  const seen = new Set();
  return (list || []).filter((line) => {
    const key = String(line || "")
      .replace(/\s+/g, "")
      .slice(0, 48);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function topicCoreLine(item) {
  const summary = String(item.summary || "").trim();
  const preview = String(item.preview || item.blurb || "").trim();
  if (summary && preview && summary.replace(/\s+/g, "").slice(0, 36) === preview.replace(/\s+/g, "").slice(0, 36)) {
    return summary;
  }
  return summary || preview || "";
}

function engineMap(reading) {
  const list = reading.engines || [];
  const byName = Object.fromEntries(list.map((e) => [e.name || e.id || e.title, e]));
  return {
    ziwei: list.find((e) => /자미|紫微|ziwei/i.test(String(e.name || e.id || ""))) || byName["자미두수"],
    qimen: list.find((e) => /기문|奇門|qimen/i.test(String(e.name || e.id || ""))) || byName["기문둔갑"],
    yijing: list.find((e) => /주역|周易|역경/i.test(String(e.name || e.id || ""))) || byName["주역"],
    bazi: list.find((e) => /사주|八字|명리/i.test(String(e.name || e.id || ""))) || byName["사주명리"],
  };
}

function parasChunk(paragraphs, size = 3) {
  const list = (paragraphs || []).filter(Boolean);
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out.length ? out : [[]];
}

function head(title, num = "") {
  return `<div class="section-head"><h2>${esc(title)}</h2><span class="num">${esc(num)}</span></div>`;
}

/** 제목과 바로 아래 블록이 페이지 끝에서 갈라지지 않게 */
function keepHead(title, num, firstBlockHtml) {
  return `<div class="keep-block">${head(title, num)}${firstBlockHtml || ""}</div>`;
}

/** 제1부 · 본원 (얇은 장은 아래에서 합침) */
function buildOriginPages(reading, western) {
  const chart = reading.chart;
  const natal = reportNatalContext(chart);
  const ys = natal.yongsin;
  const character = reading.dashboard?.character?.personality;
  const engines = engineMap(reading);
  const pages = [];
  const pt = withTopic("origin");

  // 제1부 앞머리: 정식 사주명식표(동일 엔진) → 중심·월주 해석. 오행 그래프는 다음 장 유지.
  pages.push(
    `${svgOrnamentLandscape()}
    ${sectionBlocks("제1부 · 타고난 본원", "본원", [
      buildNatalChartBoardHtml(chart, { title: "사주명식표", includeWuxingSvg: true }),
      evidenceForTopic({ id: "origin", summary: character?.summary }, chart),
      card("나의 중심 기운", [
        pt(
          `일간 ${chart.dayMasterKo || ""}${chart.dayElement || ""}은 이 명식의 중심입니다. 세상을 대하는 기본 태도의 참고이며, 성격은 여러 기둥을 함께 보시면 더 분명해집니다.`,
        ),
        pt(`배우자·생활의 자리(일지)는 ${chart.pillars?.[2]?.zhiKo || "—"}(${chart.pillars?.[2]?.zhi || ""})이고, 12운성은 ${chart.pillars?.[2]?.diShi || "—"}에 가깝습니다.`),
        pt(character?.summary || reading.guide?.summary || "중심 기운의 결을 생활 언어로 풀면, 선택과 거절의 기준이 또렷해집니다."),
        pt(character?.deep || "깊은 층에서는 익숙한 패턴이 반복됩니다. 패턴에 이름을 붙이면 고치기 쉬워집니다."),
      ].join("")),
      card("사회에서 드러나는 역할(월주)", [
        pt(`월주는 ${chart.pillars?.[1]?.gzKo || "—"}(${chart.pillars?.[1]?.gz || ""})이며, 사회에서 자주 보이는 역할은 ${chart.monthGod || chart.pillars?.[1]?.shiShen || "—"} 결에 가깝습니다.`),
        pt("월주는 직장·바깥에서의 첫인상과 일 처리 방식을 보여 줍니다. 집 안 기운(년주)과 내 중심(일주) 사이에서 번역기 역할을 합니다."),
        pt(
          `납음은 ${chart.pillars?.[1]?.nayin || "—"}, 지장간은 ${(chart.pillars?.[1]?.hide || [])
            .map((h) => {
              const stemMap = { 갑: "甲", 을: "乙", 병: "丙", 정: "丁", 무: "戊", 기: "己", 경: "庚", 신: "辛", 임: "壬", 계: "癸" };
              const han = stemMap[h] || "";
              return han ? `${h}(${han})` : h;
            })
            .join("·") || "—"}입니다. 지장간이 여러 개면 한 달에 여러 역할이 겹칩니다.`,
        ),
        pt(character?.balance || "월주의 결을 존중하되, 중심 기운이 무리하지 않는 선에서 속도를 맞추면 평가와 체력이 함께 갑니다."),
      ].join("")),
    ])}`,
  );
  markSharedCharacterTold();

  const countLines = ["목", "화", "토", "금", "수"].map((k) =>
    pt(`${elementPhrase(k, "origin")} ${natal.count?.[k] ?? 0} — ${WX_COLOR[k]?.label || k} 기운의 비중입니다.`),
  );
  const hideCards = (natal.pillars || [])
    .map((pillar, idx) =>
      card(
        `${pillar.label} 지장간 · ${pillar.gzKo}`,
        [
          pt(
            `지장간: ${(pillar.hide || [])
              .map((h) => {
                const stemMap = { 갑: "甲", 을: "乙", 병: "丙", 정: "丁", 무: "戊", 기: "己", 경: "庚", 신: "辛", 임: "壬", 계: "癸" };
                const han = stemMap[h] || "";
                return han ? `${h}(${han})` : h;
              })
              .join(" · ") || "—"}. 드러난 글자 아래 숨은 재료입니다.`,
          ),
          pt(`지지 오행 ${elementPhrase(BRANCH_ELEMENT[pillar.zhi] || "—", "origin")}, 천간 오행 ${elementPhrase(STEM_ELEMENT[pillar.gan] || "—", "origin")}, 역할은 ${pillar.shiShen || "—"}.`),
          idx === 0
            ? pt(
                "지장간이 나의 중심과 같거나 도움이 되는 기운이면 그 기둥에서 힘이 나고, 과하면 부담이 되는 기운이면 그 시기에 소모가 커집니다.",
              )
            : "",
        ].join(""),
      ),
    )
    .join("");
  // 오행·지장간을 한 흐름으로 묶어 단독 희소 장 방지
  pages.push(
    sectionBlocks("오행·지장간", "본원", [
      svgWuxingBalance(natal.count || {}),
      card("오행 분포", [
        pt(
          natal.hourExcluded
            ? "아래 숫자는 출생 시각이 없어 연·월·일 여섯 글자(천간 셋·지지 셋)의 오행만 센 값입니다. 정오 시주 글자는 세지 않았고, 명식표 신강·신약·용신도 이 기준입니다."
            : "아래 숫자는 사주 여덟 글자(천간 넷·지지 넷)의 오행만 센 값입니다. 지장간(지지 속 숨은 천간)은 더하지 않았고, 명식표 신강·신약·용신도 이 여덟 글자 기준입니다.",
        ),
        countLines.join("") || pt("오행 분포를 준비 중입니다."),
        (() => {
          const fireHide = hiddenElementNoteOnce(chart);
          return fireHide.copy ? pt(fireHide.copy) : "";
        })(),
      ].join("")),
      card("해석", [
        pt(`나를 돕는 기운 ${natal.strength?.support ?? "—"}대 나를 쓰게 하는 기운 ${natal.strength?.drain ?? "—"}의 비교로 기운의 세기를 봅니다. ${natal.hourExcluded ? "연·월·일 글자" : "글자 개수"} 기준이며, 월령·통근 읽기와 다를 수 있습니다.`),
        pt(`도움이 되는 기운은 ${favorBundlePhrase(ys.hee, "origin")}, 과하면 부담인 기운은 ${favorBundlePhrase(ys.gi, "origin")}입니다. 옷·식탁·방위에 도움 기운을 먼저 들이면 고르기가 수월합니다.`),
        pt("오행이 부족한 쪽은 ‘더 하려는 욕심’보다 ‘한 가지를 규칙으로 넣는 일’이 효과가 큽니다."),
      ].join("")),
      hideCards,
      svgShiShenBars(natal.pillars || []),
      shiShenBranchHideTableHtml(chart),
    ]),
  );

  const diShiCards = (natal.pillars || [])
    .map((pillar, idx) =>
      card(
        `${pillar.label} 12운성 · ${pillar.diShi || "—"}`,
        [
          pt(`${pillar.gzKo}의 12운성은 ${pillar.diShi || "—"}입니다. 그 글자가 일간에게 얼마나 힘을 주는지의 온도로 읽습니다.`),
          idx === 0
            ? pt(
                "시작·정점은 추진, 점검·마무리·비움은 정리·휴식이 이득인 때로 읽으면 실전에 가깝습니다.",
              )
            : "",
        ].join(""),
      ),
    )
    .join("");

  const specials = chart.specials || {};
  // 얇은 ‘특별 신호’ 장을 호흡 심층과 한 장으로 묶어 하단 공백을 줄임
  pages.push(
    sectionBlocks("12운성·특별 신호", "본원", [
      card("12운성 계산 기준", [
        pt("이 리포트의 12운성은 화·토가 같은 장생 자리(인)를 쓰는 통용표입니다. 무토 일간이 자(子)를 만나면 ‘태’입니다."),
        pt("토의 장생을 신(申)으로 잡는 학파에서는 무토와 자가 ‘제왕’이 됩니다. 그 표는 쓰지 않으며, 명식표 숫자와 같게 맞춥니다."),
        pt("육합은 자축·인해·묘술·진유·사신·오미 여섯 짝만입니다. 인과 묘는 육합이 아닙니다. 인묘는 인묘진 방합의 이웃 글자입니다."),
        pt("인과 오는 인오술 삼합의 반합입니다. 글자가 모인 것과 합화 성립은 다르며, 이 리포트는 합화를 확정하지 않습니다."),
      ].join("")),
      card("원국 합충과 운에서 생기는 합충을 나누어 보기", [
        pt(`원국 지지는 ${(chart.pillars || []).map((p) => p.zhiKo || koGz(p.zhi)).join("·")}만입니다. 세운·월운 글자를 원국 육합에 넣지 않습니다.`),
        pt("방합은 해자축(북방 수)·인묘진(동방 목)·사오미(남방 화)·신유술(서방 금)입니다. 같은 방의 두 글자는 부분 방합, 세 글자는 완전 방합 구성입니다. 합화는 별개입니다."),
        ...natalLuckCustomerLines(
          analyzeNatalLuckMeet((chart.pillars || []).map((p) => p.zhi), {}),
          { skipNatal: false },
        ).map((line) => pt(line)),
        pt("합이 곧 길함은 아니고, 충이 곧 흉함은 아닙니다. 월별 재물운·종합 월운에는 그달에 새로 붙는 합충만 다시 적습니다."),
        ...(analyzeYunStack(
          chart,
          reading.yearFortune?.byYear?.[reading.yearFortune?.defaultYear || 2027]?.gan,
          reading.yearFortune?.byYear?.[reading.yearFortune?.defaultYear || 2027]?.zhi,
          "",
          reading.yearFortune?.defaultYear || 2027,
        ).customerLines || []).map((line) => pt(line)),
      ].join("")),
      diShiCards,
      card("공부·매력·이동의 복", [
        pt(`공부·서류·글이 붙기 쉬운 글자 ${koGz(specials.munchang || "") || "—"}`),
        pt(`사람·매력·소개가 붙기 쉬운 글자 ${koGz(specials.dohwa || "") || "—"}`),
        pt(
          `이동·출장 참고 글자 ${koGz(specials.yeokma || "") || "—"}(역마: 일지 삼합 그룹). 그 글자가 있는 기둥·세운에만 이동 참고로 읽으며, 글자만으로 이사를 권하지 않습니다.`,
        ),
        pt(`약속이 느슨해지기 쉬운 자리 ${chart.xunKong || "—"} — 중요한 날짜는 문자로 한 번 더 확인하세요.`),
      ].join("")),
      card("기둥별 특별 신호", (chart.pillars || []).map((pillar) => pt(`${pillar.label} ${pillar.gzKo} · ${shenshaForPillar(chart, pillar)}`)).join("")),
    ]),
  );

  pages.push(
    sectionBlocks("기운의 세기와 필요·도움·부담 기운", "본원", [
      card("기운의 세기 요약", [
        pt(
          strengthLayerCopy(chart),
        ),
        pt(
          natal.strength?.strong
            ? "글자 개수로 밀 힘이 커 보여도, 주변 몫까지 혼자 지려 하면 관계가 먼저 피곤해질 수 있습니다. 신강으로 단정하지는 않습니다."
            : "글자 개수로 채움이 필요해 보여도, 역할을 나누면 실력이 드러나기 쉽습니다. 신약으로 단정하지는 않습니다.",
        ),
        pt(ys.layerNote || `명식표 용신 후보는 ${elementMarks(ys.yong)}, 희신 후보는 ${elementMarks(ys.hee)}, 기신 후보는 ${elementMarks(ys.gi)}입니다. 여덟 글자 개수 기준 후보이며 확정이 아닙니다.`),
        pt(`도움이 되는 기운(희신)은 ${favorBundlePhrase(ys.hee, "origin")}이고, 과하면 부담인 기운(기신)은 ${favorBundlePhrase(ys.gi, "origin")}입니다. 억부·조후 후보와 글자가 달라도 맞추지 않습니다.`),
        pt(`역할로 보면, 나를 키우는 쪽은 ${elementPhrase(natal.strength?.roles?.mine || "—", "origin")}, 배움·돌봄은 ${elementPhrase(natal.strength?.roles?.parent || "—", "origin")}, 표현·결과물은 ${elementPhrase(natal.strength?.roles?.child || "—", "origin")}, 재물은 ${elementPhrase(natal.strength?.roles?.wealth || "—", "origin")}, 자리·책임은 ${elementPhrase(natal.strength?.roles?.officer || "—", "origin")}입니다.`),
      ].join("")),
      card("생활 적용", [
        pt(ys.note || "도움이 되는 기운이 들어오는 색·음식·방위를 작은 규칙으로 두면, 운이 막연한 말이 아니라 체크리스트가 됩니다."),
        pt("사주의 뼈대와 방위·동선·서양 점성학을 같은 메모에 적으면 결정이 빨라집니다."),
        pt("이번 분기에는 도움이 되는 기운을 들이는 작은 규칙 하나만 지키세요."),
      ].join("")),
    ]),
  );

  if (compactPaidLayout()) {
    if (!(reportHtmlOptions.improvedWealthCounsel || reportHtmlOptions.improvedCounsel)) {
      pages[pages.length - 1] += card(
        "서양 점성학 참고",
        [
          pt(`태양 ${western.sun?.name || "—"} · 달 ${western.moon?.name || "—"}. 길흉이 아니라 태도와 쉬는 속도 참고입니다.`),
          pt((western.accuracyNotes || [])[0] || "상승·하우스는 시각·출생지 근사입니다. 확정하지 않습니다."),
        ].join(""),
      );
    }
    return mergeSparseBodies(pages, 1350);
  }

  pages.push(
    sectionBlocks("서양 점성학과 동양 역학을 함께 보기", "본원", [
      card(
        "태양·달·상승을 함께 읽기",
        [
          ...(western.accuracyNotes || [
            "상승궁·하우스는 출생 시각·출생지(미선택 시 서울) 기준 근사 계산이며 참고용입니다.",
          ]).map((line) => pt(line)),
          pt(western.summary || "점성학 요약을 준비 중입니다."),
          pt(`태양(삶의 목적): ${western.sun?.text || "—"}`),
          pt(`달(속마음·휴식): ${western.moon?.text || "—"}`),
          pt(`상승(첫인상): ${western.rising?.text || "—"}`),
          pt(`태양 ${western.sun?.name || "—"}자리와 달 ${western.moon?.name || "—"}자리를 겹치면, 말·목표와 ‘언제 쉴지’가 한 메모에 모입니다.`),
          pt("길흉보다 타이밍과 태도를 보세요. 추진할 주와 정리할 주를 달력에 먼저 표시하세요."),
          pt(engines.bazi?.summary || `네 기둥 ${confirmedPillars(chart).map((x) => x.gzKo).join(" ")}${chart.hourUnknown ? " (시주 미상)" : ""}.`),
          pt(engines.ziwei?.summary || reading.dashboard?.character?.ziwei || "자미두수는 명궁·신궁의 별로 성격을 보조 해석합니다."),
          pt(engines.qimen?.summary || reading.bridge || "기문둔갑은 살림·책상·출입 방위를 생활 동선으로 번역합니다."),
          pt(engines.yijing?.summary || "주역 파생은 ‘지금 이 선택의 태도’를 한 줄로 짚어 줍니다."),
        ].join(""),
      ),
    ]),
  );

  return mergeSparseBodies(pages, 1280);
}

/** 제2~8부 주제 — 핵심 결과 → 개인별 해석 → 생활 실천 (기계적 ‘이어서 N’ 제목 없음) */
function buildTopicPages(item, reading, western, partLabel) {
  const chart = reading.chart;
  const pages = [];
  const pt = withTopic(item.id || "default");
  const core = topicCoreLine(item);
  const counsel = buildTopicCounselSections(item, reading, western);
  const year = reading.yearFortune?.defaultYear;
  const months = reading.yearFortune?.byYear?.[year]?.months || [];

  const compactWealthTopic =
    item.id === "wealth" &&
    Boolean(reportHtmlOptions.improvedWealthCounsel) &&
    reportHtmlOptions.mode !== "single" &&
    reportHtmlOptions.mode !== "triple";
  const compactChapter = compactPaidLayout();
  const themeVisualOnce = (key, html) => {
    const token = `${key}-${year || ""}`;
    if (!html || emittedThemeVisuals.has(token)) return "";
    emittedThemeVisuals.add(token);
    return html;
  };
  const topicVisual =
    item.id === "wealth"
      ? themeVisualOnce(
          "wealthScore",
          svgMonthThemeBars(months, "wealthScore", `${year || ""}년 월별 재물 전용 지수(종합과 별도)`),
        )
      : item.id === "career"
        ? themeVisualOnce(
            "careerScore",
            svgMonthThemeBars(months, "careerScore", `${year || ""}년 월별 직업운 지수(종합과 별도)`),
          )
        : item.id === "business"
          ? themeVisualOnce(
              "wealthScore",
              svgMonthThemeBars(months, "wealthScore", `${year || ""}년 월별 사업 참고 지수(재물 흐름을 사업에 적용)`),
            )
        : item.id === "marriage"
          ? themeVisualOnce(
              "relationScore",
              svgMonthThemeBars(months, "relationScore", `${year || ""}년 월별 대인 전용 지수(종합과 별도)`),
            )
          : "";

  const byTitle = (re) => counsel.filter((s) => re.test(s.title));
  let resultSecs = byTitle(/성향|명식|십성 근거|원인|핵심/);
  if (compactTripleLayout()) {
    resultSecs = resultSecs.filter((s) => !/성향/.test(s.title));
    if (item.id === "career") {
      resultSecs = resultSecs.filter((s) => !/적성|잘 맞는 일의 방식/.test(s.title));
    }
  }
  let interpretSecs = byTitle(/대운|세운|현재|기대|주의|역학 포인트|서양/);
  let practiceSecs = byTitle(/생활 조언|실천/);
  const skipWestEast = compactTripleLayout() || (compactChapter && eastWestTopicEmitted && item.id !== "newyear");
  if (skipWestEast) {
    interpretSecs = interpretSecs.filter((s) => !/역학 포인트|서양/.test(s.title));
  } else if (compactChapter) {
    eastWestTopicEmitted = true;
  }
  // 분류에 안 잡힌 나머지
  const used = new Set([...resultSecs, ...interpretSecs, ...practiceSecs]);
  interpretSecs.push(...counsel.filter((s) => !used.has(s)));
  if (skipWestEast) {
    interpretSecs = interpretSecs.filter((s) => !/역학 포인트|서양/.test(s.title));
  }
  if (compactTripleLayout()) {
    interpretSecs = interpretSecs.filter((s) => !/성향|적성|잘 맞는 일의 방식/.test(s.title));
  }

  const toCards = (secs) => secs.map((s) => counselCard(s.title, s.lines, pt)).filter(Boolean);

  const voiceYear = Number(reading.analysisYear) || Number(year) || new Date().getFullYear();
  const voiceCtx = buildVoiceContext(
    reading,
    voiceYear,
    reading.yearFortune?.byYear?.[voiceYear] || reading.yearFortune?.byYear?.[year] || null,
    "",
    reading.concern || reading.concernAdvice?.concern || "",
  );
  const voiceTopic = {
    topicId: item.id,
    title: item.title,
    stayTrack: item.stayTrack,
    creativeTrack: item.creativeTrack,
    studyTrack: item.studyTrack,
    loveTrack: item.loveTrack,
  };
  const topicScope = {
    wealth: "이 장은 생활비·이체·가벼운 부업만 봅니다. 직장 평가·가족 일정은 다른 장입니다.",
    career: "이 장은 일의 속도와 역할만 봅니다. 수입·지출 숫자는 재물 장을 따릅니다.",
    retirement: "이 장은 노후 리듬과 병원 일정만 봅니다. 부업 금액은 재물 장을 따릅니다.",
    family: "이 장은 가족·집안 리듬만 봅니다. 생활비는 재물 장, 일의 속도는 직업 장입니다.",
  };
  const sitNow = resolveLifeSituation(reading, reportHtmlOptions.analysisYear);
  const personalLines = [
    topicScope[item.id] || "",
    ...situationLines([voiceTopic], voiceCtx).map(takeTopicSituationLine),
    ...halfLines([voiceTopic], voiceCtx),
  ]
    .filter(Boolean)
    .map((line) => overlayCareerYearText(line, sitNow));
  if (item.id === "health") {
    personalLines.splice(
      0,
      personalLines.length,
      ...personalLines.filter((line) => !/면접|승진|직장 평가|부업 금액|채용/.test(String(line))),
    );
  }

  // 1) 핵심 결과 + 성향·도표를 가능한 한 같은 흐름으로 (소제목은 강제 새 쪽 금지)
  const resultCards = compactWealthTopic
    ? []
    : [
        compactTripleLayout() && item.id === "wealth" ? "" : evidenceForTopic(item, chart),
        core &&
        !(reportHtmlOptions.mode === "single" && item.id === "wealth") &&
        !String(resultSecs.map((s) => (s.lines || []).join("")).join("")).includes(String(core).slice(0, 24))
          ? counselCard("주제 핵심", [core], pt)
          : "",
        ...toCards(resultSecs),
      ].filter(Boolean);
  const leadBlocks = [...resultCards];
  if (item.id === "health") {
    const healthYear = Number(reading.analysisYear) || Number(year) || 2027;
    const healthPack = buildHealthElementReading(chart, {
      year: healthYear,
      tenYears: reading.tenYear?.years || [],
      months,
    });
    practiceSecs = practiceSecs
      .map((s) => ({
        ...s,
        lines: (s.lines || []).filter(
          (line) => !/수면·식사 시간만 먼저|이번 주 몸: 수면|수면 시간과 식사 간격만/.test(String(line)),
        ),
      }))
      .filter((s) => (s.lines || []).length);
    if (compactTripleLayout()) {
      leadBlocks.push(
        organTableHtml(healthPack.rows),
        counselCard("생활 리듬 참고(진단 아님)", (healthPack.modern || []).slice(0, 2), pt),
      );
    } else if (compactChapter) {
      leadBlocks.push(
        organTableHtml(healthPack.rows),
        counselCard("전통 오행·장부 배속(진단 아님)", healthPack.traditional, pt),
        counselCard("이 명식의 오행·월령·보완", healthPack.personal, pt),
        counselCard("연령에 맞춘 생활 관리", healthPack.modern, pt),
      );
    } else {
      leadBlocks.push(
        svgWuxingBalance(chart.count || {}),
        organTableHtml(healthPack.rows),
        counselCard("오행과 오장육부의 전통 배속", healthPack.traditional, pt),
        counselCard("이 명식의 오행·월령·보완", healthPack.personal, pt),
        counselCard("대운·세운·계절과 5년", healthPack.yearFlow, pt),
        counselCard("연령에 맞춘 생활 관리", healthPack.modern, pt),
      );
    }
  }
  if (topicVisual && !(compactChapter && item.id === "marriage")) {
    // 도표는 본문과 함께 — 단독 희소 페이지 방지. 앞이 과하면 성향 블록 앞으로.
    // 압축본은 결혼·가족·궁합에 동일 대인 그래프를 반복하지 않음.
    if (bodyWeight(leadBlocks.join("")) < 720) leadBlocks.push(topicVisual);
    else leadBlocks.splice(Math.min(2, leadBlocks.length), 0, topicVisual);
  }
  const leadPacked = packBodies(
    leadBlocks,
    compactTripleLayout() ? 5 : compactChapter || item.id === "wealth" ? 4 : 3,
    compactTripleLayout() ? 1280 : compactChapter || item.id === "wealth" ? 1100 : 880,
  );
  leadPacked.forEach((chunk, idx) => {
    const parts = String(chunk).split(/(?=<div class="card[\s"]|<div class="visual-slot|<div class="evidence)/).filter(Boolean);
    const title =
      idx === 0 ? `${partLabel} · ${item.title}` : `${item.title} · 타고난 성향·보완`;
    const next = sectionBlocks(title, idx === 0 ? "핵심" : "보완", parts.length ? parts : [chunk]);
    if (
      pages.length &&
      idx > 0 &&
      bodyWeight(pages[pages.length - 1]) + bodyWeight(next) <= (compactChapter ? 1100 : 900)
    ) {
      pages[pages.length - 1] = `${pages[pages.length - 1]}\n<hr class="rule" />\n${next}`;
    } else {
      pages.push(next);
    }
  });

  if (item.id === "career" && !compactTripleLayout()) {
    pages.push(...buildCareerGuidePages(reading, partLabel));
  }

  // 2) 개인별 해석 — 소제목을 유지한 채 이어 붙이되 A4 오버플로는 피함
  const interpretCards = compactWealthTopic
    ? []
    : [
        ...(personalLines.length ? [counselCard("지금 상황과 상·하반기", personalLines, pt)] : []),
        ...toCards(interpretSecs),
      ];
  const interpretPacked = packBodies(
    interpretCards,
    compactTripleLayout() ? 5 : compactChapter ? 4 : 3,
    compactTripleLayout() ? 1280 : compactChapter ? 1100 : 880,
  );
  while (interpretPacked.length >= 2) {
    const last = interpretPacked[interpretPacked.length - 1];
    const prev = interpretPacked[interpretPacked.length - 2];
    if (bodyWeight(last) < 700 && bodyWeight(prev) + bodyWeight(last) <= 900) {
      interpretPacked[interpretPacked.length - 2] = `${prev}\n${last}`;
      interpretPacked.pop();
    } else break;
  }
  const deferredInterpretCards = [];
  interpretPacked.forEach((chunk, idx) => {
    const parts = String(chunk).split(/(?=<div class="card[\s"])/).filter(Boolean);
    const title =
      idx === 0 ? `${item.title} · 개인별 해석` : `${item.title} · 흐름·주의`;
    const next = sectionBlocks(title, "해석", parts.length ? parts : [chunk]);
    if (pages.length && bodyWeight(pages[pages.length - 1]) + bodyWeight(next) <= (compactChapter ? 1100 : 900)) {
      pages[pages.length - 1] = `${pages[pages.length - 1]}\n<hr class="rule" />\n${next}`;
    } else if (idx > 0 && bodyWeight(next) < 680) {
      deferredInterpretCards.push(...(parts.length ? parts : [chunk]));
    } else {
      pages.push(next);
    }
  });

  // 3) 생활 속 실천 (+ 학과·월별 포인트)
  const practiceCards = [...deferredInterpretCards, ...toCards(practiceSecs)];
  if (item.id === "career" && (item.majors?.lines?.length || item.timing?.lines?.length)) {
    if (item.majors?.lines?.length) {
      practiceCards.push(counselCard(item.majors.title || (seniorLife(reading) ? "은퇴 후 일거리 참고" : "맞춤 학과·전공"), item.majors.lines, pt));
    }
    if (item.timing?.lines?.length) {
      practiceCards.push(
        counselCard(item.timing.title || (seniorLife(reading) ? "앞으로 10년의 일 리듬" : "진학·시험·이직 시기"), item.timing.lines, pt),
      );
    }
  }
  // 월별 리듬은 4개월 단위로 분리 — 후반 카드가 인쇄 overflow로 11·12월이 잘리지 않게 함
  const monthRhythmCards = [];
  if (compactTripleLayout() && item.id === "health" && item.months?.length) {
    monthRhythmCards.push(
      counselCard(
        "월별 생활 리듬 (1~12월)",
        [
          `1~12월(${item.months.map((m) => `${m.month}월`).join("·")}) 건강 점검은 뒤쪽 「${reportHtmlOptions.analysisYear || ""}년 1~12월 월별 운세」와 같은 달력입니다. 이 장에서 병명·검진 시기를 정하지 않습니다.`,
        ],
        pt,
      ),
    );
  } else if (item.months?.length && !compactWealthTopic && !compactChapter) {
    if (item.id === "health" && item.months.length <= 12) {
      monthRhythmCards.push(
        counselCard(
          "월별 생활 리듬 (1~12월)",
          [MIDDLE_MONTH_NOTE, ...item.months.map((m) => `${m.month}월 · ${m.body}${m.tip ? ` — ${m.tip}` : ""}`)],
          pt,
        ),
      );
    } else {
      const CHUNK = 4;
      for (let i = 0; i < item.months.length; i += CHUNK) {
        const slice = item.months.slice(i, i + CHUNK);
        const a = slice[0]?.month;
        const b = slice[slice.length - 1]?.month;
        const rhythmLines = slice.map((m) => `${m.month}월 · ${m.body}${m.tip ? ` — ${m.tip}` : ""}`);
        if (i === 0) rhythmLines.unshift(MIDDLE_MONTH_NOTE);
        monthRhythmCards.push(
          counselCard(
            `월별 리듬 (${a}~${b}월)`,
            rhythmLines,
            pt,
          ),
        );
      }
    }
  }
  if (compactWealthTopic) {
    // 질문 심층과 겹치는 안내 페이지는 넣지 않음
  }
  if (practiceCards.length && !compactWealthTopic) {
    const practicePacked = packBodies(practiceCards, compactChapter ? 3 : 2, compactChapter ? 1100 : 820);
    practicePacked.forEach((chunk, idx) => {
      const parts = String(chunk).split(/(?=<div class="card[\s"])/).filter(Boolean);
      const title = idx === 0 ? `${item.title} · 생활 속 실천` : `${item.title} · 실천·리듬`;
      const next = sectionBlocks(title, "실천", parts.length ? parts : [chunk]);
      if (pages.length && bodyWeight(pages[pages.length - 1]) + bodyWeight(next) <= (compactChapter ? 1100 : 820)) {
        pages[pages.length - 1] = `${pages[pages.length - 1]}\n<hr class="rule" />\n${next}`;
      } else {
        pages.push(next);
      }
    });
  }
  // 월별 리듬 카드는 각각 별도 장 — soft-merge로 하단 월이 삭제·잘리지 않음
  monthRhythmCards.filter(Boolean).forEach((cardHtml, idx) => {
    const title =
      idx === 0 && !practiceCards.length
        ? `${item.title} · 생활 속 실천`
        : `${item.title} · 월별 리듬`;
    pages.push(sectionBlocks(title, "실천", [cardHtml]));
  });

  // 얇은 주제 장: 같은 주제의 요약·실천만 보강(무관 그래프·반복 문장 금지)
  // 월별 리듬 장은 병합 금지 — 11·12월 잘림 방지
  const isMonthRhythm = (html) => /월별 리듬|월별 생활 리듬/.test(String(html || ""));
  let merged = mergeSparseBodies(
    pages.filter((b) => !isMonthRhythm(b)),
    compactChapter ? 1180 : 920,
  );
  const rhythmPages = pages.filter(isMonthRhythm);
  while (merged.length >= 2) {
    const last = merged[merged.length - 1];
    const prev = merged[merged.length - 2];
    if (isMonthRhythm(last) || isMonthRhythm(prev)) break;
    if (bodyWeight(last) < 560 && bodyWeight(prev) + bodyWeight(last) <= 880) {
      merged[merged.length - 2] = `${prev}\n<hr class="rule" />\n${last}`;
      merged.pop();
    } else break;
  }
  merged = [...merged, ...rhythmPages];
  const out = [];
  for (const body of merged) {
    if (isMonthRhythm(body) || bodyWeight(body) >= 540) {
      out.push(body);
      continue;
    }
    const bits = [];
    if (reportHtmlOptions.mode === "single" && item.id === "wealth") {
      out.push(body);
      continue;
    }
    // 핵심 요약은 자르지 않음 — 문장 전체가 들어가도록
    if (item.summary && !item.waitingPartner) {
      const freshSum = takeFreshLine(item.summary);
      const coreNorm = String(core || "").replace(/\s+/g, "");
      const sumNorm = String(freshSum || "").replace(/\s+/g, "");
      if (freshSum && sumNorm && sumNorm !== coreNorm && !coreNorm.startsWith(sumNorm.slice(0, 40))) {
        bits.push(pt(`요약 · ${freshSum}`));
      }
    }
    const act = usableTopicActions(item, reading).slice(0, 2);
    act.forEach((a, i) => bits.push(pt(`실천 ${i + 1} · ${a}`)));
    if (!bits.length) {
      bits.push(pt("이번 장에서 가져갈 실천은 위 해석의 한 줄만 달력에 옮기는 일입니다."));
    }
    if (!bits.length) {
      out.push(body);
      continue;
    }
    const add = card(`${item.title} · 핵심 요약·실천`, bits.join(""));
    if (bodyWeight(body) + bodyWeight(add) > 880) {
      out.push(body);
      out.push(sectionBlocks(`${item.title} · 핵심 요약·실천`, "실천", [add]));
    } else {
      out.push(`${body}\n${add}`);
    }
  }
  const topicGuide = compactChapter ? "" : topicLifeActionGuide(item, reading);
  const skipWealthGuide =
    item.id === "wealth" && Boolean(reportHtmlOptions.improvedWealthCounsel);
  if (topicGuide && !skipWealthGuide) {
    const block = sectionBlocks(`${item.title} · 실생활 행동 지침`, "실천", [topicGuide]);
    const last = out[out.length - 1];
    if (last && bodyWeight(last) + bodyWeight(block) <= 900) {
      out[out.length - 1] = `${last}\n${block}`;
    } else {
      out.push(block);
    }
  }
  if (compactChapter) {
    let dense = mergeSparseBodies(out, 1450);
    const cap = item.id === "career" || item.id === "health" ? 3 : 2;
    while (dense.length > cap) {
      const last = dense.pop();
      dense[dense.length - 1] = `${dense[dense.length - 1]}\n<hr class="rule" />\n${last}`;
    }
    return dense;
  }
  return out;
}

function buildDaYunPages(reading, partLabel = "대운") {
  const chart = reading.chart;
  const cycles = chart.daYun?.cycles || [];
  const birthYear = chart.solar?.year;
  const pages = [];
  const pt = withTopic("year");
  let daYunOrdinal = 0;
  const rows = cycles
    .map((c) => {
      const pre = isPreDaYunCycle(c);
      if (!pre) daYunOrdinal += 1;
      const label = displayDaYunLabel(c);
      const stageBits = lifeStagesOverlappingCycle(c)
        .map((s) => s.shortTitle)
        .join("·");
      return `<tr><td>${esc(pre ? "—" : daYunOrdinal)}</td><td>${esc(label)}</td><td>${esc(c.startYear)}~${esc(c.endYear)}</td><td>${esc(c.startAge)}~${esc(c.endAge)}세</td><td>${esc(pre ? "대운 시작 전" : stageBits || "—")}</td></tr>`;
    })
    .join("");
  pages.push(
    sectionBlocks(`${partLabel} · 평생 대운 흐름표`, "대운", [
      card("대운 개요", [
        pt(
          chart.hourUnknown
            ? `대운은 ${chart.daYun?.forward ? "순행" : "역행"}입니다. 첫 큰 흐름 시기(${chart.daYun?.startText || "—"})는 출생 시각이 없어 추정값입니다. 연·월·일 분석과 섞어 확정하지 않습니다.`
            : `대운은 ${chart.daYun?.forward ? "순행" : "역행"}이며, 첫 큰 흐름은 ${chart.daYun?.startText || "—"} 무렵 시작합니다.`,
        ),
        pt(PAID_LIFE_STAGE_CRITERIA_TEXT),
        pt(PAID_AGE_COUNT_TEXT),
        pt("아래 표의 10년 대운 순번·간지는 명식 계산값 그대로이며, 초년·중년·후반기·노후는 오른쪽 생애 단계 참고란에만 표시합니다."),
        (() => {
          const sum = takeFreshLine(
            reading.tenYear?.summary ||
              "앞으로 10년 세운과 대운을 겹쳐 보면 ‘언제 밀지/기다릴지’가 또렷해집니다.",
          );
          return sum ? pt(sum) : "";
        })(),
        birthYear
          ? pt(`출생 양력 ${birthYear}년 기준, 세는나이와 대운 연도는 ‘연도 ≈ 출생연도 + 세는나이 − 1’로 서로 맞는지 맞춰 읽습니다.`)
          : "",
      ]
        .filter(Boolean)
        .join("")),
      svgDaYunTimeline(cycles),
    ]),
  );
  pages.push(
    sectionBlocks(`${partLabel} · 대운 일람·10년 흐름`, "대운", [
      svgTenYearFlow(reading.tenYear?.years || []),
      tableBlock(
        "대운 구간 일람",
        `<table class="data-table"><thead><tr><th>대운순</th><th>구간</th><th>연도</th><th>세는나이</th><th>겹치는 생애단계</th></tr></thead><tbody>${rows || "<tr><td colspan='5'>대운 데이터를 준비 중입니다.</td></tr>"}</tbody></table>`,
      ),
    ]),
  );

  const ys = yongsinSummary(chart);
  const detailBodies = [];
  daYunOrdinal = 0;
  const analysisY =
    Number(reading.analysisYear) || Number(reading.yearFortune?.defaultYear) || 2027;
  cycles.forEach((c, ci) => {
    const pre = isPreDaYunCycle(c);
    if (!pre) daYunOrdinal += 1;
    if (
      compactPaidLayout() &&
      !(Number(c.endYear) >= analysisY - 5 && Number(c.startYear) <= analysisY + 25)
    ) {
      return;
    }
    const title = daYunDetailTitle(c, daYunOrdinal);
    const headTag = pre ? "시작전" : displayDaYunLabel(c);
    const stages = lifeStagesOverlappingCycle(c)
      .map((s) => `${s.shortTitle || s.title}`)
      .join("·");
    const midAge = (Number(c.startAge) + Number(c.endAge)) / 2;
    const childish = Number.isFinite(midAge) ? midAge < 18 : Number(c.endAge) < 18;
    const detailLines = decadeDetailLines(c, chart);
    detailBodies.push(
      sectionBlocks(`대운 상세 · ${title}`, headTag, [
        card("구간 개요", [
          pt(`${c.startYear}~${c.endYear}년 · 세는나이 ${c.startAge}~${c.endAge}세.`),
          pre
            ? pt("이 구간에는 아직 대운 간지가 배정되지 않습니다. 표기: 대운 시작 전.")
            : pt(`간지 ${displayDaYunLabel(c)} · 도움 기운 ${favorBundlePhrase(ys.hee, "year")} / 과하면 부담 ${favorBundlePhrase(ys.gi, "year")}.`),
          stages ? pt(`겹치는 생애 단계 참고: ${stages}.`) : "",
          ci === 0 && birthYear
            ? pt(`출생 양력 ${birthYear}년 기준, 연도 ≈ 출생연도 + 세는나이 − 1로 맞춰 읽습니다.`)
            : "",
        ]
          .filter(Boolean)
          .join("")),
        card("흐름 해석", detailLines.map((line) => pt(line)).join("")),
        compactPaidLayout()
          ? ""
          : card(
              "실천 포인트",
              [
                childish
                  ? pt("이 구간 실천은 학습·수면·식사 리듬에 맞춥니다. 사업·직업·투자 조언은 적용하지 않습니다.")
                  : pt(
                      (() => {
                        const sitD = resolveLifeSituation(reading, analysisY);
                        const line = daYunPracticeLine(c, chart, reading.profile?.role);
                        if (
                          isSwitching(sitD) &&
                          Number(c.endYear) >= Number(sitD.asked?.startupYear || analysisY)
                        ) {
                          return String(line).replace(/이번 달 일정에/, "직장과 사업 준비 일정에");
                        }
                        return line;
                      })(),
                    ),
                !childish && ci === 0
                  ? pt("10년 안에서도 세운 점수가 낮은 해에는 확장보다 정리·자격·휴식을 우선하세요.")
                  : "",
              ]
                .filter(Boolean)
                .join(""),
            ),
      ]),
    );
  });
  // 대운 상세는 1구간=1장 기준으로 두되, 얇으면 인접 구간과 합침
  pages.push(...mergeSparseBodies(detailBodies, compactTripleLayout() ? 1400 : compactPaidLayout() ? 1150 : 900));

  const lifePhases = phasesOfCycles(cycles, reading.profile || {});
  const lifeFlow = buildDaYunLifeFlow(chart, reading.guide);
  if (compactTripleLayout()) {
    return mergeSparseBodies(pages, 1300);
  }
  pages.push(
    `${head("생애 단계 · 초년·중년·후반기·노후", "생애")}
    ${card("구분 기준", [
      pt(PAID_LIFE_STAGE_CRITERIA_TEXT),
      pt("초년·중년·후반기·노후는 10년 대운 순번(1번째·2번째·3번째)과 같지 않습니다. 어린 나이의 대운을 중년·노후로 부르지 않습니다. 대운 간지와 시작 나이는 명식 계산값 그대로입니다."),
    ].join(""))}
    ${lifePhases
      .map((phase) =>
        card(stageRangeLabel(phase), [pt(`${phase.summary}${phase.roleNote || ""}`)].join("")),
      )
      .join("")}
    ${
      lifeFlow?.lines?.length
        ? card(lifeFlow.title || "생활 속 운의 흐름", lifeFlow.lines.map((line) => pt(line)).join(""))
        : ""
    }`,
  );

  return mergeSparseBodies(pages, compactPaidLayout() ? 1200 : 1000);
}

function buildYearDetailPages(reading, western) {
  const years = reading.tenYear?.years || [];
  const chart = reading.chart;
  const ys = yongsinSummary(chart);
  const pt = withTopic("year");
  const yearGuide = topicEvidenceGuide("year");
  const yearCards = years.map((y, yi) => {
    // 제목+근거 요약을 keep — 첫 해만 가이드를 총평에 녹여 한 장을 넘기지 않음
    const evidenceLead = `<div class="evidence"><h3>이 해를 이렇게 읽습니다</h3>
        ${pt(`${y.gzFull || y.gzKo || ""} · 세는나이 ${y.age}세 · 종합 세운 ${y.score}점(${y.level || ""}) · 별점 ${y.stars || "—"}/5 · 세운 ${y.gzKo || y.gz || ""}`)}
        ${
          String(reportHtmlOptions.topicId || "") === "business"
            ? isSwitching(resolveLifeSituation(reading, reportHtmlOptions.analysisYear)) &&
              !isAfterStartupYear(resolveLifeSituation(reading, y.year), y.year)
              ? pt(
                  `주제별(종합과 별도): 사업 참고 ${y.wealth?.score ?? "—"}점(재물 흐름을 사업 상담에 적용) · 직업운 참고 ${y.career?.score ?? "—"}점 · 종합 ${y.score ?? "—"}점. 세 지표는 계산 축이 다릅니다.`,
                )
              : pt(`주제별(종합과 별도): 사업 참고 ${y.wealth?.score ?? "—"}점(재물 흐름을 사업 상담에 적용) · 종합 ${y.score ?? "—"}점`)
            : pt(`주제별(종합과 별도): 재물 전용 ${y.wealth?.score ?? "—"}점 · 직업 전용 ${y.career?.score ?? "—"}점 · 관계 전용 ${y.love?.score ?? "—"}점`)
        }
      </div>`;
    const pace =
      Number(y.score) >= 64
        ? "종합 세운 점수가 비교적 높은 해입니다. 추진하되 수면·쉬는 일정을 지키세요."
        : "종합 세운 점수가 높지 않은 해입니다. 속도를 낮추고 서류·휴식·관계를 먼저 점검하세요.";
    const lifeLines = uniqueParagraphs(y.lifeFlow?.lines || []).slice(0, 2);
    const summaryExtra =
      yi === 0
        ? pt(
            `${yearGuide} 도움 기운 ${favorBundlePhrase(ys.hee, "year")}이 세운과 맞닿으면 기회가, 과하면 부담인 기운 ${favorBundlePhrase(ys.gi, "year")}이 겹치면 속도 조절이 답입니다. 종합 점수와 재물·직업 전용 점수는 서로 다를 수 있습니다.`,
          )
        : pt(`${y.year}년은 종합 세운 ${y.score ?? "—"}점 기준으로 추진·정리의 비중만 조절하세요.`);
    const yearMonths = reading.yearFortune?.byYear?.[y.year]?.months || [];
    const yearMonthChart = yearMonths.length
      ? svgMonthThemeBars(yearMonths, "score", `${y.year}년 월별 종합 지수(전체)`)
      : "";
    return `${keepHead(
      compactPaidLayout() && yi === 0 ? `${y.year}년 신년운세` : `${y.year}년 세운 심층 리포트`,
      y.gzFull || y.gzKo || "",
      evidenceLead,
    )}
      ${card("한 해 총평(종합 세운)", [
        pt(y.headline || `${y.year}년 세운 · ${y.level || "흐름"} 종합 ${y.score ?? ""}점.`),
        summaryExtra,
      ].join(""))}
      ${card("주제별 전용 점수(종합과 구분)", [
        String(reportHtmlOptions.topicId || "") === "business"
          ? pt(`사업 참고 ${y.wealth?.score ?? "—"}점(${y.wealth?.level || ""}) · ${overlayCareerYearText(y.wealth?.text, resolveLifeSituation(reading, reportHtmlOptions.analysisYear)) || "자금·거래처·고정비를 점검하세요."}`)
          : pt(`재물 전용 ${y.wealth?.score ?? "—"}점(${y.wealth?.level || ""}) · ${y.wealth?.text || "수입·지출·계약을 점검하세요."}`),
        String(reportHtmlOptions.topicId || "") === "business" &&
        isSwitching(resolveLifeSituation(reading, reportHtmlOptions.analysisYear)) &&
        !isAfterStartupYear(resolveLifeSituation(reading, y.year), y.year)
          ? pt(
              `직업운 참고 ${y.career?.score ?? "—"}점(${y.career?.level || ""}) · 지금 직장 생활의 참고이며 사업 참고 지수와 같은 점수가 아닙니다. ${overlayCareerYearText(y.career?.text, resolveLifeSituation(reading, reportHtmlOptions.analysisYear)) || "맡은 일과 경제적 기반을 점검하세요."}`,
            )
          : String(reportHtmlOptions.topicId || "") === "business"
            ? ""
            : pt(`직업 전용 ${y.career?.score ?? "—"}점(${y.career?.level || ""}) · ${overlayCareerYearText(y.career?.text, resolveLifeSituation(reading, reportHtmlOptions.analysisYear)) || "보고·마감·협업을 점검하세요."}`),
        String(reportHtmlOptions.topicId || "") === "business"
          ? ""
          : pt(`관계 전용 ${y.love?.score ?? "—"}점(${y.love?.level || ""}) · ${y.love?.text || "대화·소개·가족 일정을 점검하세요."}`),
      ].filter(Boolean).join(""))}
      ${card("속도·실천", [
        pt(pace),
        ...lifeLines.map((line) => pt(line)),
        yi === 0
          ? pt(
              `서양 점성학 참고: 세운 점수는 ‘언제 움직일지’, 태양 ${western.sun?.name || "—"}·달 ${western.moon?.name || "—"}은 ‘어떤 태도·휴식이 맞는지’입니다.`,
            )
          : "",
      ]
        .filter(Boolean)
        .join(""))}
      ${compactPaidLayout() ? "" : yearMonthChart}
      ${compactPaidLayout() ? "" : yearLifeActionGuide(y)}`;
  });
  if (!compactPaidLayout()) return yearCards;
  const rows = years
    .map(
      (y) =>
        `<tr><td>${esc(y.year)}</td><td>${esc(y.gzKo || y.gz || "")}</td><td>${esc(y.score ?? "—")}</td><td>${esc(y.wealth?.score ?? "—")}</td><td>${esc(y.career?.score ?? "—")}</td><td>${esc(y.love?.score ?? "—")}</td><td>${esc(y.level || "")}</td></tr>`,
    )
    .join("");
  const table = tableBlock(
    "10년 세운 요약",
    `<table class="data-table"><thead><tr><th>연</th><th>세운</th><th>종합</th><th>재물</th><th>직업</th><th>관계</th><th>참고</th></tr></thead><tbody>${rows}</tbody></table>`,
  );
  const keysOf = (list) =>
    `<ul class="year-points">${list
      .map((y) => {
        const extra = yearTenCounselLine(y, chart, reading.profile?.role || "");
        return `<li><strong>${esc(String(y.year))}</strong> ${esc(y.gzKo || y.gz || "")} · ${esc(y.level || "")} ${esc(String(y.score ?? "—"))}점 — ${esc(extra)}</li>`;
      })
      .join("")}</ul>`;
  const startY = Number(years[0]?.year) || 2027;
  const firstHalf = years.filter((y) => Number(y.year) <= startY + 4);
  const secondHalf = years.filter((y) => Number(y.year) > startY + 4);
  const tenPage = `${keepHead(
    "향후 10년 세운",
    "세운",
    table +
      p(
        hiringCopyContext(reading)
          ? "세운 글자는 달력 해의 연주 기준입니다. 1월 합충은 입춘 전 글자로 따로 읽습니다. 점수는 합격이나 채용을 정하는 근거가 아닙니다."
          : "세운 글자와 재물 점수는 달력 해의 연주 기준입니다. 1월 합충은 입춘 전 글자로 따로 읽습니다. 점수는 사건 확률이나 수익률이 아니며, 송금·계약·투자를 점수로 정하지 마세요.",
      ) +
      card(`${startY}~${startY + 4}년`, keysOf(firstHalf)) +
      (secondHalf.length
        ? `<div class="keep-block">${card(`${startY + 5}~${startY + 9}년`, keysOf(secondHalf))}</div>`
        : ""),
  )}`;
  const newyearPage = yearCards[0] || "";
  return [tenPage, newyearPage].filter(Boolean);
}

/**
 * 월운 상세.
 * @param {{ oneMonthPerPage?: boolean }} [opts] 단품 신년처럼 카드가 길 때 1개월 1장(빈 month-pack 방지)
 */
function buildMonthDetailPages(reading, opts = {}) {
  const year = reading.yearFortune?.defaultYear || new Date().getFullYear();
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  const pt = withTopic("timing");
  const timingGuide = topicEvidenceGuide("timing");
  const ys = yongsinSummary(reading.chart);
  // 기본 2개월 묶음. 단품 신년 상세 카드는 1개월 1장으로 분할 잔여 빈 장 방지
  const compactMonths = Boolean(opts.compactMonths) || compactPaidLayout();
  const defaultGroup = compactMonths ? 3 : 6;
  let GROUP = opts.oneMonthPerPage
    ? 1
    : compactMonths
      ? defaultGroup
      : Math.min(6, Number(opts.groupSize) > 0 ? Number(opts.groupSize) : defaultGroup);
  const PAGE_SOFT = opts.oneMonthPerPage ? 900 : compactMonths ? 720 : 980;
  const seenHealth = new Set();
  const seenRemedy = new Set();
  const concernText = String(reading.concern || reading.concernAdvice?.concern || reportHtmlOptions.concern || "");
  const intents = detectCareerIntents(concernText);
  const topicId = reportHtmlOptions.topicId || "";
  const selected = reportHtmlOptions.selected || [];
  const hiringAsk = intents.some((row) => row.id === "hiring") || /취업|구직|입사|채용/.test(concernText);
  const jobChangeAsk = intents.some((row) => row.id === "jobChange");
  const promoAsk = intents.some((row) => row.id === "promotion");
  const businessAsk =
    topicId === "business" ||
    selected.includes("business") ||
    intents.some((row) => row.id === "business") ||
    /사업|창업|개업/.test(concernText);
  const marriageAsk =
    topicId === "marriage" ||
    selected.includes("marriage") ||
    /결혼|인연|연애/.test(concernText);
  const wealthAsk =
    topicId === "wealth" ||
    selected.includes("wealth") ||
    /재물|돈|수입|저축|금전/.test(concernText);
  const successAsk = /성공운/.test(concernText) && !hiringAsk;
  const careerAsk =
    topicId === "career" || selected.includes("career") || intents.length > 0 || successAsk;
  const careerBranch = hiringAsk
    ? "hiring"
    : jobChangeAsk
      ? "jobChange"
      : promoAsk
        ? "promotion"
        : businessAsk
          ? "business"
          : careerAsk
            ? "career"
            : "";
  const askedCount = [wealthAsk, Boolean(careerBranch) || successAsk, marriageAsk].filter(Boolean).length;
  if (!opts.oneMonthPerPage && askedCount >= 3) GROUP = Math.min(GROUP, 2);
  const monthFocus =
    askedCount >= 2
      ? "mixed"
      : hiringAsk
        ? "hiring"
        : jobChangeAsk
          ? "jobChange"
          : promoAsk
            ? "promotion"
            : wealthAsk
              ? "wealth"
              : marriageAsk
                ? "relation"
                : businessAsk
                  ? "business"
                  : careerAsk
                    ? "career"
                    : "mixed";

  const HIRING_TG = {
    식신: "보여줄 경험·실습·학업을 한 장으로 정리하기 좋은 달입니다.",
    상관: "지원서 문장만 짧게 다듬으세요.",
    정재: "원하는 근무 조건 하나만 적으세요.",
    편재: "소개가 오면 한 곳만 만나 보세요.",
    정관: "서류 마감일 하나만 메모 맨 위에 두세요.",
    편관: "면접 날짜가 겹치지 않게 두세요.",
    정인: "빠진 자격·서류 하나만 확인하세요.",
    편인: "공고를 한꺼번에 넣지 마세요.",
    비견: "같이 준비하는 사람과 역할을 나누세요.",
    겁재: "지원 수보다 한 곳을 다듬으세요.",
  };
  const CHANGE_TG = {
    식신: "해 온 일을 짧게 정리해 두기 좋은 달입니다.",
    상관: "옮길 이유를 짧게 적어 보세요.",
    정재: "지금 마감과 다음 조건을 나눠 보세요.",
    편재: "한 곳의 조건만 끝까지 확인하세요.",
    정관: "인수인계 목록을 먼저 적으세요.",
    편관: "옮길 날짜와 지금 마감을 같은 주에 몰지 마세요.",
    정인: "모은 조건 중 하나만 비교하세요.",
    편인: "소문만 듣고 결정하지 마세요.",
    비견: "넘길 일과 가져갈 일을 적으세요.",
    겁재: "남의 이동 소식보다 내 조건만 보세요.",
  };

  function monthCareerPlain(m, voice = monthFocus) {
    const use = voice === "mixed" ? careerBranch || "career" : voice;
    const mingliBit = `이달 십성 ${m.tg || "—"} · 12운성 ${m.diShi || "—"}${m.relDay && m.relDay !== "무" ? ` · 일지 ${m.relDay}` : ""}. `;
    if (use === "hiring") {
      return `${m.month}월 취업 준비는 ${mingliBit}${HIRING_TG[m.tg] || "채용공고·이력서·경력·면접·자격 중 하나만 다듬으면 됩니다."}`;
    }
    if (use === "workplace") {
      return `${m.month}월 직장은 ${mingliBit}${String(m.career || "").replace(/채용|이직|지원서|면접/g, "") || "업무 성과·상사·동료·평가 중 하나만 챙기시면 됩니다."}`;
    }
    if (use === "jobChange") {
      return `${m.month}월은 ${mingliBit}${CHANGE_TG[m.tg] || "옮길 조건 한 줄만 적으세요."}`;
    }
    if (use === "business") {
      const BUSINESS_TG = {
        정재: "정산·세금·계약 기한을 맞추기 좋은 달입니다.",
        편재: "상담·만남과 영업이 기회를 엽니다. 한 건만 끝까지 이어 보세요.",
        식신: "상품·샘플을 보여 주면 손님이 붙기 쉬운 달입니다.",
        상관: "새 상품 아이디어는 빠르니, 원가와 단가를 같이 적으세요.",
        정관: "허가·계약·세무 서류가 힘을 받습니다. 기한을 지키세요.",
        편관: "급한 주문·단가가 붙을 수 있습니다. 역할과 대금을 글로 남기세요.",
        정인: "익힌 기술·자격이 상품에 붙습니다. 자료만 모으다 끝내지 마세요.",
        편인: "혼자 파는 기술·틈새 상품이 맞습니다. 숫자는 한 사람에게 보여 주세요.",
        비견: "역할을 나누면 속도가 납니다. 내 할 일을 한 줄로 말해 두세요.",
        겁재: "경쟁·단가 깎기가 센 달입니다. 새 확장보다 받을 돈의 날짜를 지키세요.",
      };
      const PREP_TG = {
        정재: "창업자금과 고정 지출 계획을 숫자로 맞추기 좋은 달입니다.",
        편재: "시장조사와 만날 곳 후보를 한 곳만 만나 보세요.",
        식신: "팔아 볼 상품·서비스 초안 하나만 정리하세요.",
        상관: "사업계획의 빈칸을 숫자로 채우세요. 아이디어만 늘리지 마세요.",
        정관: "허가·계약에 필요한 서류 목록을 먼저 적으세요.",
        편관: "예상치 못한 비용 한 줄을 여유 자금에 넣어 두세요.",
        정인: "직장에서 익힌 실력을 사업계획 한 장에 옮겨 적으세요.",
        편인: "혼자 준비할 일과 물어볼 일을 나누세요.",
        비견: "동업을 가정하지 말고, 내 역할부터 한 줄로 적으세요.",
        겁재: "급하게 돈을 보태기보다 부족한 자금 규모를 먼저 보세요.",
      };
      const sitM = resolveLifeSituation(reading, reportHtmlOptions.analysisYear);
      const yearM = Number(reportHtmlOptions.analysisYear);
      const phase = businessPhaseForMonth(sitM, m.month, yearM);
      const start = sitM?.asked?.startupMonth;
      const w = Number(m.wealthScore ?? m.score);
      const shiBit = `이달 십성 ${m.tg || "—"} · 12운성 ${m.diShi || "—"}${m.relDay && m.relDay !== "무" ? ` · 일지 ${m.relDay}` : ""}. `;
      if (phase === "workplace") {
        return `${m.month}월은 직장생활을 유지하면서 창업자금 마련과 사업계획을 함께 보시면 됩니다. ${shiBit}${PREP_TG[m.tg] || "맡은 일의 마감을 지키면 경제적 기반도 흔들리지 않습니다."}`;
      }
      if (phase === "prep") {
        return `${m.month}월은 시장조사·만날 곳 후보·초기 운영비를 점검하기 좋은 때로 읽습니다. ${shiBit}${PREP_TG[m.tg] || "직장을 지키면서 숫자만 맞춰 두세요."}`;
      }
      if (phase === "switch") {
        const when = start ? `적어 주신 ${start}월 사업전환 예정 달입니다. ` : "적어 주신 전환 예정 달입니다. ";
        const risk =
          Number.isFinite(w) && w < 60
            ? "사업 참고 지수가 낮아 현금이 끊기지 않게 여유 자금과 계약 조건을 더 살피세요. 포기하거나 무조건 미루라는 뜻은 아닙니다. "
            : Number.isFinite(w) && w < 70
              ? "가능성이 있으니 주변 여건을 다시 한번 살피시고 준비된 범위에서 도전해 보세요. "
              : "준비한 범위에서 도전해 보세요. ";
        return `${m.month}월은 ${when}${shiBit}${risk}초기 운영자금·계약 조건·첫 고객 경로·예상치 못한 비용을 점검하세요.`;
      }
      if (phase === "after") {
        const high = Number.isFinite(w) && w >= 70 ? "고객 확보와 영업에 적극적으로 노력해 보세요. " : "";
        return `${m.month}월은 적어 주신 전환 이후 달입니다. 실제로 시작했는지와 관계없이 ${high}준비·시험 운영·고객 경로를 중심으로 보시면 됩니다. ${shiBit}${BUSINESS_TG[m.tg] || ""} 아직 시작 전이라면 준비할 금액만 이어 가세요.`;
      }
      if (phase === "open") {
        return `${m.month}월에는 직장과 사업 준비를 구분해, 지금 단계에 맞는 일 하나만 하세요. ${shiBit}${PREP_TG[m.tg] || ""}`;
      }
      return `${m.month}월은 ${shiBit}${BUSINESS_TG[m.tg] || "만날 곳과 운영 숫자 하나만 맞추세요."}`;
    }
    if (use === "promotion") {
      return filledMonthLine(
        String(m.career || "").replace(/채용|이직|생활비|부업/g, ""),
        `${m.month}월에는 맡은 일의 기록 한 줄만 남기세요.`,
      );
    }
    const raw = String(m.career || "")
      .replace(
        /지원·면접·승진·계약 서류가 힘을 받기 쉽습니다\. 정해진 절차와 기한을 지키세요\./g,
        "보고·계약 서류가 힘을 받기 쉽습니다. 정해진 절차와 기한을 지키세요.",
      );
    if (/생활비|부업/.test(raw) || (/승진|채용/.test(raw) && use === "hiring")) {
      return `${m.month}월에는 맡은 일의 마감과 역할 범위만 정리하세요.`;
    }
    return filledMonthLine(raw, `${m.month}월에는 맡은 일 하나만 끝까지 마무리하세요.`);
  }
  function monthRelationPlain(m) {
    const raw = String(m.relation || "");
    if (/자동결제|고정비|고정 지출|구독/.test(raw)) {
      return `${m.month}월 인연은 짧은 만남이나 다음 약속 날짜만 맞추면 됩니다.`;
    }
    return filledMonthLine(raw, `${m.month}월에는 짧은 연락이나 만남 하나만 유지하면 됩니다.`);
  }
  function monthWealthPlain(m) {
    return filledMonthLine(
      overlayCareerYearText(String(m.wealth || ""), resolveLifeSituation(reading, reportHtmlOptions.analysisYear)),
      `${m.month}월에는 들어올 날짜와 나갈 항목만 맞춰 보세요.`,
    );
  }

  function monthCardCompact(m, showGuide) {
    // 개인별 월운 문장은 자르지 않음 — 문단만 묶어 세로 여백을 줄임
    const watch = (m.watchDates || []).join(" · ") || "주의일을 달력에 표시하세요.";
    const check = (m.checkDates || []).join(" · ");
    const jieqi = m.jieqiLabel || m.jieqi || "";
    const hints = uniqueParagraphs([...(m.specialHints || []), m.traditionNote].filter(Boolean));
    const yongHint = showGuide
      ? `원국 도움 기운 ${favorBundlePhrase(ys.hee, "timing")} · 과하면 부담 ${favorBundlePhrase(ys.gi, "timing")}`
      : "";
    const healthRaw = m.health || "수면·식사를 먼저 챙기세요. 진료는 의료진 일정에 따르세요.";
    const remedyRaw =
      m.remedy || `부담 기운(${favorBundlePhrase(ys.gi, "timing")})이 센 주에는 일정을 하나 줄이세요.`;
    const healthKey = String(healthRaw).slice(0, 28);
    const remedyKey = String(remedyRaw).slice(0, 28);
    const healthLine = seenHealth.has(healthKey)
      ? `${m.month}월도 수면·식사 리듬만 지켜도 충분합니다.`
      : healthRaw;
    const remedyLine = seenRemedy.has(remedyKey)
      ? `${m.month}월 점검: 주의일만 옮기고 신규 약속은 하루 미루세요.`
      : remedyRaw;
    seenHealth.add(healthKey);
    seenRemedy.add(remedyKey);
    const watchShort = (m.watchDates || []).slice(0, 2).join(" · ") || watch;
    const jLuck = jieqiLuckAtMidMonth(year, Number(m.month), 15);
    const monthPack = analyzeNatalLuckMeet(
      (reading.chart.pillars || []).map((p) => p.zhi),
      { yearZhi: jLuck.yearZhi, monthZhi: jLuck.monthZhi || m.zhi },
    );
    const overallLuck = natalLuckCustomerLines(monthPack, {
      skipNatal: true,
      monthLabel: `${m.month}월`,
      yearLabel: `절입 세운 ${jLuck.yearGz}`,
      chart: reading.chart,
      month: Number(m.month),
      includeYearLayer: Boolean(jLuck.beforeLichun),
    });
    const overallMeetLine = overallLuck[0]
      ? `일정 참고: ${overallLuck[0]}`
      : "";
    if (compactMonths) {
      const rel = m.relDay && m.relDay !== "무" ? m.relDay : "";
      const relBit =
        rel === "충"
          ? "일지와 충이라 일정은 하루 여유를 두세요."
          : rel === "합"
            ? "일지와 합이라 약속이 붙기 쉬운 편입니다."
            : rel === "해" || rel === "원진"
              ? "일지와 해·원진이라 말은 짧게 맞추세요."
              : `${m.month}월 일정은 하루 여유를 두고 보시면 됩니다.`;
      const scoreBits = [`종합 ${m.score ?? "—"}`];
      const showBusinessScore = monthFocus === "business" || (monthFocus === "mixed" && businessAsk);
      const showWealthScore =
        (monthFocus === "wealth" || (monthFocus === "mixed" && wealthAsk)) && !showBusinessScore;
      const showCareerScore =
        monthFocus === "hiring" ||
        monthFocus === "jobChange" ||
        monthFocus === "promotion" ||
        monthFocus === "career" ||
        (monthFocus === "mixed" && (hiringAsk || jobChangeAsk || promoAsk || (careerAsk && !businessAsk)));
      if (showWealthScore) scoreBits.push(`재물 ${m.wealthScore ?? "—"}`);
      if (showBusinessScore) scoreBits.push(`사업 ${m.wealthScore ?? "—"}`);
      if (showCareerScore) scoreBits.push(`직업 ${m.careerScore ?? "—"}`);
      if (monthFocus === "relation" || (monthFocus === "mixed" && marriageAsk)) scoreBits.push(`관계 ${m.relationScore ?? "—"}`);
      const careerLabel =
        careerBranch === "hiring"
          ? "취업 준비"
          : careerBranch === "jobChange"
            ? "이직"
            : careerBranch === "promotion"
              ? "승진·평가"
              : careerBranch === "business"
                ? "사업"
                : "직장";
      const topicLines =
        monthFocus === "mixed"
          ? [
              wealthAsk ? pt(`재물: ${monthWealthPlain(m)}`) : "",
              careerBranch || successAsk
                ? pt(
                    `${careerBranch === "business" ? "사업" : successAsk && careerBranch !== "hiring" ? "성공·직장" : careerLabel}: ${monthCareerPlain(m, careerBranch || "career")}`,
                  )
                : "",
              marriageAsk ? pt(`결혼·인연: ${monthRelationPlain(m)}`) : "",
            ].filter(Boolean)
          : [
              pt(
                monthFocus === "hiring"
                  ? `취업 준비: ${monthCareerPlain(m)}`
                  : monthFocus === "jobChange"
                    ? `이직: ${monthCareerPlain(m)}`
                    : monthFocus === "promotion"
                      ? `승진·평가: ${monthCareerPlain(m)}`
                      : monthFocus === "wealth"
                        ? `재물: ${monthWealthPlain(m)}`
                        : monthFocus === "business"
                          ? `사업: ${monthCareerPlain(m, "business")}`
                        : monthFocus === "relation"
                          ? `결혼·인연: ${monthRelationPlain(m)}`
                          : `${careerLabel}: ${monthCareerPlain(m)}`,
              ),
            ];
      return card(
        `${m.month}월 · ${m.gzKo || m.gz || ""} · 십성 ${m.tg || "월운"} · 12운성 ${m.diShi || "흐름"}`,
        [pt(`참고 지수 ${scoreBits.join(" · ")}.`), pt(`${relBit}`), ...topicLines].filter(Boolean).join(""),
      );
    }
    return card(
      `${m.month}월 · ${m.gzKo || m.gz || ""}${jieqi ? ` · ${jieqi}` : ""} · 종합 ${m.score ?? "—"}점(${m.level || ""})`,
      [
        showGuide ? pt(timingGuide) : "",
        pt(`종합운: ${m.summary || `${m.month}월 월운.`}`),
        pt(
          `월간지·호흡: ${m.gzKo || m.gz || "—"} · ${termChip(m.diShi) || m.diShi || "—"}${m.diShiEasy ? `(${m.diShiEasy})` : ""}${jieqi ? ` · ${jieqi}` : ""}${yongHint ? ` · ${yongHint}` : ""}`,
        ),
        pt(
          `점수: 종합 ${m.score ?? "—"} · 재물 ${m.wealthScore ?? "—"} · 직업·사업 ${m.careerScore ?? "—"} · 애정·대인 ${m.relationScore ?? "—"}`,
        ),
        pt(`재물운: ${monthWealthPlain(m)}`),
        pt(`직업·사업운: ${monthCareerPlain(m, monthFocus === "business" ? "business" : undefined)}`),
        pt(`애정·대인관계운: ${monthRelationPlain(m)}`),
        pt(`건강·생활 관리: ${healthLine}`),
        pt(`주의사항: ${watchShort}${check ? ` · 점검: ${check}` : ""}`),
        pt(`생활 참고: ${remedyLine}`),
        hints.length ? pt(hints.slice(0, 2).join(" ")) : "",
        pt(`실천 조언: ${m.practice || `${m.month}월에는 할 일 하나와 하지 않을 일 하나를 나누세요.`}`),
      ]
        .filter(Boolean)
        .join(""),
    );
  }

  // 한 장에 최대 6개월. 그래프는 따로 두고, 넘치면 다음 장으로 넘긴다.
  const bodies = [];
  if (compactMonths && months.length) {
    bodies.push(
      `${p(
        `${hasConcernDeepSection(reading) ? "앞에서 질문에 답했습니다. 아래는 1월부터 12월까지 달력으로 본 흐름입니다. " : ""}월운 간지는 달력 1일이 아니라 절입(입춘·경칩 등) 시각 이후의 월주입니다. 절입 전에는 이전 달 간지로 읽습니다. 점수가 같은 달은 비슷한 참고로 보시면 됩니다. 아래 숫자는 참고용입니다.`,
      )}${svgMonthFlowBars(months, `${year}년`)}`,
    );
  }
  let i = 0;
  let groupIndex = 0;
  while (i < months.length) {
    const remain = months.length - i;
    let take = Math.min(GROUP, remain);
    const titleOf = (n) =>
      n === 1
        ? `${year}년 ${months[i].month}월 운세`
        : `${year}년 ${months[i].month}~${months[i + n - 1].month}월 운세`;
    const packOf = (n, cards) =>
      `<div class="month-pack">${keepHead(titleOf(n), "월운", cards[0])}${cards.slice(1).join("")}</div>`;
    let trialTake = take;
    let cards = months.slice(i, i + trialTake).map((m, j) => monthCardCompact(m, groupIndex === 0 && j === 0));
    let trial = packOf(trialTake, cards);
    while (trialTake > 1 && bodyWeight(trial) > PAGE_SOFT) {
      trialTake -= 1;
      cards = months.slice(i, i + trialTake).map((m, j) => monthCardCompact(m, groupIndex === 0 && j === 0));
      trial = packOf(trialTake, cards);
    }
    bodies.push(
      `${trial}${compactMonths ? "" : monthLifeActionGuide(months.slice(i, i + trialTake), year)}`,
    );
    i += trialTake;
    groupIndex += 1;
  }
  return bodies;
}

function scoreClass(score) {
  if (score >= 74) return "score-good";
  if (score >= 58) return "score-mid";
  return "score-bad";
}

/** 표용 요약 — 중간 글자 절단(…) 없이 완결된 짧은 구만 사용 */
function monthTableKeyword(m) {
  const raw = String(m.summary || "").replace(/\s+/g, " ").trim();
  const first = (raw.split(/(?<=다\.)\s+/)[0] || raw).trim();
  if (first && first.length <= 52) return first;
  const bits = [
    m.level || "",
    m.diShi ? `호흡 ${m.diShi}` : "",
    metaTgFromTradition(m.traditionNote),
  ].filter(Boolean);
  if (bits.length) return bits.join(" · ");
  if (first) {
    const cut = first.slice(0, 52);
    const ended = cut.match(/^[\s\S]*[다요]\./);
    if (ended) return ended[0];
  }
  return `${m.level || "월운"} · 상세는 뒤 장`;
}

function metaTgFromTradition(note) {
  const m = String(note || "").match(/월 십신\s*([가-힣]+)/);
  return m ? `십신 ${m[1]}` : "";
}

function monthTableWatch(m) {
  const firstWatch = Array.isArray(m.watchDates) && m.watchDates[0] ? String(m.watchDates[0]) : "";
  const raw = String(firstWatch || m.watch || m.remedy || "주의일을 달력에 표시하세요.")
    .replace(/\s+/g, " ")
    .trim();
  const parts = raw.split(/\s+[—\-]\s+/);
  if (parts.length >= 2) {
    const dayPart = parts[0].trim();
    const tip = parts.slice(1).join(" — ").trim();
    const joined = `${dayPart} — ${tip}`;
    if (joined.length <= 48) return joined;
    // 날짜는 남기고, 팁은 완결된 짧은 안전 조언으로
    return `${dayPart} · 일정·결정은 하루 여유`;
  }
  if (raw.length <= 48) return raw;
  const ended = raw.slice(0, 48).match(/^[\s\S]*[다요]\./);
  return ended ? ended[0] : "주의일을 달력에 표시하세요.";
}

/** 12개월 월운 표 */
function monthTablePage(reading, pageNo) {
  const year = reading.yearFortune?.defaultYear || new Date().getFullYear();
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  // 배열로 직접 분할 — 문자열 split으로 행이 빠지지 않게 함
  const rowList = months.map((m) => {
    const gz = m.gz ? `${m.gz} (${m.gzKo || ""})` : m.gzKo || "—";
    return `<tr data-month="${esc(String(m.month || ""))}">
        <td class="col-month">${esc(m.month || "")}월</td>
        <td class="col-gz">${esc(gz)}</td>
        <td class="col-score ${scoreClass(Number(m.score) || 0)}">${esc(m.score ?? "—")} · ${esc(m.level || "")}</td>
        <td class="left col-key">${esc(monthTableKeyword(m))}</td>
        <td class="left col-watch">${esc(monthTableWatch(m))}</td>
      </tr>`;
  });

  const half = 6; // 상반기 1~6 · 하반기 7~12 (6월 누락 방지)
  const firstHalf = rowList.slice(0, half);
  const secondHalf = rowList.slice(half);
  const tableHtml = (sliceRows, caption) =>
    tableBlock(
      caption,
      `<table class="data-table month-flow">
      <thead><tr>
        <th class="col-month">월</th>
        <th class="col-gz">간지</th>
        <th class="col-score">길흉 지수</th>
        <th class="col-key">핵심 키워드</th>
        <th class="col-watch">주의점</th>
      </tr></thead>
      <tbody>${sliceRows.join("") || `<tr><td colspan="5">월운 데이터를 준비 중입니다.</td></tr>`}</tbody>
    </table>`,
    );

  if (compactFullLayout()) {
    return [];
  }

  // 그래프만 한 장 + 상반기 표 / 하반기 표 — 그래프+6행이 한 장에서 잘려 6월이 사라지던 문제 방지
  return [
    page(
      sectionBlocks(`${year}년 월운 흐름·상반기`, "월운", [
        `<p class="quiet" style="margin:0 0 2px">1~12월 길흉 그래프와 1~6월 요약표입니다. 상세 문장은 뒤 월별 장에서 이어집니다.</p>`,
        svgMonthFlowBars(months, `${year}년`),
        `<div style="margin-top:2px">${tableHtml(firstHalf, "1~6월 길흉·주의점")}</div>`,
      ]),
      pageNo,
      "chapter keep-apart",
    ),
    page(
      sectionBlocks(`${year}년 7~12월 길흉·주의점`, "월운", [
        tableHtml(secondHalf, "하반기 월별 길흉·주의점"),
        card(
          "종합 월운과 주제별 지수",
          [
            p(
              "위 표의 점수·등급은 그달의 종합 월운 참고입니다. 재물·직장·대인 전용 지수는 각 주제 장·맞춤 심층에서 같은 계산값으로 따로 표시하며, 종합과 순위가 다를 수 있습니다.",
            ),
            p("실천: 주의일·점검일을 달력에 옮기고, 관심 주제 장에서 전용 지수 상위·하위 달만 한 번 더 대조하세요."),
            p(MIDDLE_MONTH_NOTE),
          ].join(""),
        ),
      ]),
      pageNo + 1,
      "keep-apart",
    ),
  ];
}

/** 10년 세운 연도별 요약 — 그래프는 제15부 평생 대운 장에 1회만 배치(중복 방지) */
function tenYearChartPage(reading, pageNo) {
  const years = reading.tenYear?.years || [];
  const list = years
    .map(
      (y) =>
        `<li><strong>${esc(String(y.year))}</strong> ${esc(y.gzFull || y.gzKo || "")} · ${esc(y.level || "")} ${esc(String(y.score ?? ""))} — ${esc(String(y.headline || ""))}</li>`,
    )
    .join("");

  return page(
    `<div class="section-head"><h2>10년 세운 연도별 요약</h2><span class="num">十年要點</span></div>
    ${card("읽는 법", [
      p("제15부·제16부 그래프의 꺾은선은 세운 종합 점수의 상대 흐름입니다. 높은 해는 추진·낮은 해는 정리·휴식의 참고이며, 단정적 예언이 아닙니다."),
      (() => {
        const sum = takeFreshLine(
          reading.tenYear?.summary || "대운 구간과 겹쳐 보면 ‘언제 밀지/기다릴지’가 또렷해집니다.",
        );
        return sum ? p(sum) : "";
      })(),
    ].join(""))}
    <ul class="year-points">${list || "<li>10년 세운 데이터를 준비 중입니다.</li>"}</ul>
    ${card("활용", p("점수와 한 줄 요약을 달력·업무 메모에 옮긴 뒤, 뒤이어지는 연도별 심층 장을 함께 보세요."))}`,
    pageNo,
    "flow",
  );
}

const REPORT_HOME_URL = "https://dalbit-sajugwan.vercel.app/";

function reportProductKind(options = {}) {
  if (options.productId === "dual" || options.mode === "dual") return "dual";
  if (options.mode === "single") return "single";
  if (options.mode === "triple") return "triple";
  return "full";
}

function closingRecommendCard(options = {}) {
  if (options.complimentary) {
    return solidCard(
      "안내",
      [
        p("천기노트와 함께해 주셔서 감사합니다. 이 리포트는 참고용 안내 자료입니다."),
        `<p>천기노트 홈페이지<br><a href="${REPORT_HOME_URL}">${REPORT_HOME_URL}</a></p>`,
      ].join(""),
      "closing-card",
    );
  }
  const kind = reportProductKind(options);
  const copy = {
    single: {
      line: "재물·직업·인간관계 등 더욱 폭넓은 운세가 궁금하시다면 종합 운세를 만나보세요.",
      product: "종합 운세 19,000원",
    },
    triple: {
      line: "인생 전반의 흐름과 앞으로의 삶을 더욱 깊이 이해하고 싶으시다면 프리미엄 평생운세를 만나보세요.",
      product: "프리미엄 평생운세 29,000원",
    },
    full: {
      line: "배우자, 연인 또는 소중한 사람과의 인생 흐름과 관계가 궁금하시다면 2인 종합운세 및 궁합을 만나보세요.",
      product: "2인 종합운세 및 궁합 55,000원",
    },
    dual: {
      line: "천기노트와 함께해 주셔서 감사합니다. 두 분의 삶에 건강과 행복이 함께하기를 바랍니다.",
      product: "",
    },
  }[kind];
  return solidCard(
    "안내",
    [
      p(copy.line),
      copy.product ? p(copy.product) : "",
      `<p>천기노트 홈페이지<br><a href="${REPORT_HOME_URL}">${REPORT_HOME_URL}</a></p>`,
    ].join(""),
    "closing-card",
  );
}

function closingPage(reading, pageNo, options = {}) {
  const chart = reading.chart;
  const pillars =
    (confirmedPillars(chart).map((x) => x.gzKo).filter(Boolean).join(" · ") || "—") +
    (chart.hourUnknown ? " · 시주미상" : "");
  const senior = seniorLife(reading);
  const concern = String(reading.concern || reading.concernAdvice?.concern || "").trim();
  const sunName = reportWestern(reading, options)?.sun?.name;
  const name = stripHonorific(reading.displayName || "고객");
  const sit = resolveLifeSituation(reading, options.analysisYear);
  const intents = detectCareerIntents(concern);
  const topicId = String(options.topicId || "");
  const ageBand = careerAgeBand(sit.age);
  const theme = closingThemeOf({
    topicId,
    sit,
    concern,
    intents,
    selected: options.selected || [],
  });
  const wantHiring = theme === "hiring" || theme === "careerMix";
  const wantWorkplace = theme === "workplace" || theme === "careerMix";
  const wantBusiness = theme === "business" || theme === "switching";
  const practices = closingPracticeLines(theme, { concern, ageBand });
  const lead = senior
    ? `${withHonorific(name)}이 지금까지 지켜 오신 생활과 경험이 앞으로의 힘입니다. 네 기둥 ${eun(pillars)} 그 삶의 뼈대입니다. 지나온 선택은 점수로 깎지 않습니다.`
    : `${withHonorific(name)}의 네 기둥은 ${pillars}입니다. 지금까지 해 오신 일과 질문하신 마음이 앞으로의 준비의 출발점입니다.`;
  const coreAnswer = (() => {
    if (!concern) return "";
    if (theme === "wealth" || ((isRetireeMode(sit) || /생활비|은퇴/.test(concern)) && !wantHiring && !wantWorkplace && !wantBusiness)) {
      return "생활비와 작은 수입은 앞에서 나눠 보았습니다. 들어오는 날짜와 쓸 돈을 한 장에 맞추고, 몸과 시간이 되는 범위에서만 작게 시험하면 충분합니다.";
    }
    if (theme === "switching") {
      const start = sit.asked?.startupMonth;
      const startBit = start
        ? `적어 주신 ${start}월을 기준으로 준비와 도전을 나누되, `
        : "전환 시기를 적어 주시지 않아 날짜를 단정하지 않습니다. ";
      return `지금 직장에서 쌓아 오신 일과 책임감이 앞으로의 밑거름입니다. ${startBit}점수가 낮아도 사업을 포기하거나 무조건 미루라는 뜻은 아닙니다. 부족한 부분은 보완하면서 준비한 길에 도전해 보시면 됩니다.`;
    }
    if (wantBusiness) {
      if (/전환/.test(concern)) {
        return /퇴사|그만두/.test(concern)
          ? "적어 주신 사업전환은 가능합니다. 적어 주신 퇴사 계획을 기준으로 손익분기점 숫자와 첫 거래 한 건을 먼저 적어두시면, 새로운 일의 시작이 조급함이 아니라 준비가 됩니다."
          : "적어 주신 사업전환은 가능합니다. 손익분기점 숫자와 첫 거래 한 건을 먼저 적어두시면, 새로운 일의 시작이 조급함이 아니라 준비가 됩니다.";
      }
      const start = sit.asked?.startupMonth;
      const plan = start
        ? `적어 주신 ${start}월 계획을 우선하되, 창업 시기는 자금과 손님 준비 상황을 보고 정하시면 됩니다. `
        : "";
      return `${plan}자금·거래처·고객·매출·고정비를 맞추시면 운영이 한결 안정됩니다. 숫자를 보신 뒤 한 걸음씩 여세요.`;
    }
    const bits = [];
    if (wantHiring) {
      bits.push(
        ageBand === "youth"
          ? "첫 직장을 찾는 지금은 이력서·자격·면접을 한 장으로 정리하는 일이 가장 힘이 됩니다. 관심 공고에 맞춰 도전해 보세요."
          : ageBand === "senior"
            ? "쌓아 온 경력을 짧게 정리하고, 시간과 체력이 되는 자리부터 살펴보시면 재취업의 문이 열립니다."
            : "경력기술서와 조건을 한 표로 맞춘 뒤, 이력서와 면접을 다듬어 관심 공고에 적극 지원해 보세요.",
      );
    }
    if (wantWorkplace) {
      bits.push(
        ageBand === "senior"
          ? "직장에서는 맡은 성과를 안정되게 남기고, 후배·동료와 역할을 나누는 일이 힘이 됩니다."
          : "직장에서는 업무 성과, 상사와 동료, 평가 기록을 이번 주 마감 하나에 모으시면 자리가 단단해집니다.",
      );
    }
    if (theme === "jobChange") {
      bits.push("이직은 다음 자리의 조건과 지금 일의 인수인계를 나누는 일입니다. 면담과 큰 서명을 같은 날에 두지 마세요.");
    }
    if (theme === "health") {
      return "건강 질문은 병명을 맞히는 일이 아닙니다. 하루 순서를 지키고, 검진과 치료는 의료진 판단을 따르세요.";
    }
    if (theme === "love") {
      return "인연은 여러 대화를 줄이고, 한 사람과 다음 약속 날짜를 정할 때 따뜻해집니다.";
    }
    if (theme === "family") {
      return "가족은 잘잘못을 가르기보다, 함께하는 시간과 짧은 대화를 나누는 일이 먼저입니다.";
    }
    if (bits.length) return bits.join(" ");
    return "앞에서 나눈 흐름을 이번 주 할 일 하나로 옮기시면 됩니다.";
  })();
  const yRow = (reading.tenYear?.years || []).find((x) => Number(x.year) === Number(options.analysisYear));
  const closeVoice =
    wantBusiness
      ? "business"
      : theme === "hiring"
        ? "hiring"
        : theme === "careerMix"
          ? "workplace"
          : wantWorkplace
            ? "workplace"
            : theme === "jobChange"
              ? "jobChange"
              : theme === "wealth"
                ? "wealth"
                : "general";
  const closeScore =
    closeVoice === "business" || closeVoice === "wealth"
      ? yRow?.wealth?.score ?? yRow?.career?.score ?? yRow?.score
      : yRow?.career?.score ?? yRow?.score;
  const closeCounsel = scoreCounsel(closeScore, {
    voice: closeVoice,
    slot: "close",
    seed: options.analysisYear,
  }).line;
  const hope = closingHopeLine(theme, { sunName });
  const warmTitle = closingWarmTitle(theme);
  const seen = new Set();
  const uniqueP = (text) => {
    const line = String(text || "").replace(/\s+/g, " ").trim();
    if (!line) return "";
    const key = line.slice(0, 28);
    if ([...seen].some((prev) => prev.includes(key) || line.includes(prev.slice(0, 28)))) return "";
    seen.add(line);
    return p(line);
  };
  const body = [
    keepHead(
      "맺음말",
      "맺음",
      solidCard(
      warmTitle,
      [
        uniqueP(`${withHonorific(name)}의 천기노트 맞춤 리포트를 마칩니다.`),
        uniqueP(lead),
        coreAnswer ? uniqueP(coreAnswer) : "",
        uniqueP(closeCounsel),
        uniqueP(hope),
      ].join(""),
      "closing-card",
    ),
    ),
    solidCard(
      "앞으로의 실천 사항",
      practices.map((line) => p(line)).join("") || p("이번 주에 할 수 있는 일 하나만 정하세요."),
      "closing-card",
    ),
    solidCard(
      "참고 안내",
      [
        p(FORTUNE_NATURE_NOTE),
        p("풍수 방위·출입 안내는 주소와 현장을 보지 않은 참고이며, 정밀 현장 풍수 분석이 아닙니다."),
      ].join(""),
      "closing-card",
    ),
    closingRecommendCard(options),
  ];
  return [
    page(body[0], pageNo, "keep-apart"),
    page(body.slice(1).join(""), pageNo + 1, "last-page keep-apart"),
  ];
}

function pushClosing(pages, reading, n, options, tocTitle) {
  const list = closingPage(reading, n + 1, options);
  pages.push(markFirstToc(list[0], "맺음", tocTitle));
  pages.push(...list.slice(1));
  return n + list.length;
}

function appendBodies(pages, bodies, startNo, { chapterFirst = false, chapterEach = false, keepApart = false } = {}) {
  let n = startNo;
  const out = [];
  bodies.forEach((html, idx) => {
    n += 1;
    const parts = [];
    if (chapterEach || (chapterFirst && idx === 0)) parts.push("chapter");
    if (keepApart || /data-keep-apart/.test(html)) parts.push("keep-apart");
    else parts.push("flow");
    out.push(page(html, n, parts.join(" ")));
  });
  return { pages: out, nextNo: n };
}

/** 단품 — 표지·한눈·주제 심층(약 8~10p). 신년은 월별 상세·그래프·맞춤질문 포함 */
export function generateSingleProductHtml(reading, topicId, options = {}) {
  const pack = fortunePack(reading);
  const western = reportWestern(reading, options);
  const catalogItem = pack.items.find((row) => row.id === topicId) || pack.items[0];
  const topicLabel = catalogItem?.id === "career" ? displayCareerTitle(reading) : catalogItem.title;
  const item = catalogItem?.id === "career" ? { ...catalogItem, title: topicLabel } : catalogItem;
  const planLabel = resolveCoverPlanLabel("single", topicLabel, options);
  const analysisYear = resolveReportAnalysisYear(reading, options);
  const isNewyear = item?.id === "newyear" || topicId === "newyear";
  const hasConcern = hasConcernDeepSection(reading);
  const pages = [];
  let n = 0;
  const singleOpts = {
    ...options,
    mode: options.mode || "single",
    singleNewyear: isNewyear,
    singleTopicTitle: topicLabel,
  };
  pages.push(traditionalCover(reading, planLabel, singleOpts));
  n = 1;
  pages.push(reportIntroPage(reading, ++n, singleOpts));
  {
    const ovs = overviewPages(reading, n + 1);
    ovs[0] = markFirstToc(ovs[0], "한눈", "사주명식표");
    pages.push(...ovs);
    n += ovs.length;
  }
  {
    const gloss = glossaryGuidePages(reading, n + 1);
    if (gloss[0]) gloss[0] = markFirstToc(gloss[0], "용어", "핵심 용어");
    pages.push(...gloss);
    n += gloss.length;
  }
  const isCompatDual =
    Boolean(reading.partner?.dangSaju) &&
    (item?.id === "compatibility" || topicId === "compatibility");
  const singleSeed = isNewyear
    ? null
    : [
        { part: "한눈", title: "사주명식표", blurb: "네 기둥·십성·오행 한눈에" },
        { part: "용어", title: "핵심 용어", blurb: "이 명식에 실제로 있는 역할·12운성" },
        ...(hasConcern
          ? [{ part: "맞춤", title: CONCERN_ANSWER_TITLE, blurb: "질문의 핵심 답변·근거·주의 시기·준비" }]
          : []),
        { part: "심층", title: topicLabel || "선택 주제", blurb: "원인·성향·현황·흐름·주의·실천" },
        ...(item?.id === "career"
          ? [{ part: "심층", title: "진로 지침서", blurb: "현대 직종·차선·전공 팁" }]
          : []),
        {
          part: "당사주",
          title: isCompatDual ? "두 사람 당사주·관계" : "당사주 참고",
          blurb: "12성 배치·선택 주제 풀이",
        },
        { part: "월운", title: `${analysisYear}년 1~12월 월별 운세`, blurb: "달별 흐름·실천" },
        { part: "맺음", title: "맺음말", blurb: "응원·실천 사항" },
      ];
  pages.push(
    tocPage(++n, analysisYear, {
      hasConcern,
      singleNewyear: isNewyear,
      ...(singleSeed
        ? { seedParts: singleSeed, tocTitle: "目次 · 단품 차례" }
        : {}),
    }),
  );
  n = appendConcernAnswerPages(pages, reading, analysisYear, n);
  const topic = appendBodies(pages, buildTopicPages(item, reading, western, "심층"), n, {
    chapterFirst: true,
  });
  if (topic.pages[0]) {
    topic.pages[0] = markFirstToc(topic.pages[0], "심층", topicLabel || "심층 신년운세");
  }
  if (item?.id === "career") {
    const guideIdx = topic.pages.findIndex((pg) => /진로 지침서/.test(pg));
    if (guideIdx > 0 && !/data-toc-part=/.test(topic.pages[guideIdx])) {
      topic.pages[guideIdx] = markFirstToc(topic.pages[guideIdx], "심층", "진로 지침서");
    }
  }
  pages.push(...topic.pages);
  n = topic.nextNo;

  {
    const dangBodies = buildDangSajuBodies(reading, {
      compact: !isCompatDual,
      topicId: item?.id || topicId || "general",
    });
    if (dangBodies.length) {
      const dang = appendBodies(pages, dangBodies, n, { chapterFirst: true });
      if (dang.pages[0]) {
        dang.pages[0] = markFirstToc(
          dang.pages[0],
          "당사주",
          isCompatDual ? "두 사람 당사주·관계" : "당사주 참고",
        );
      }
      pages.push(...dang.pages);
      n = dang.nextNo;
    }
  }

  // 심층 신년: 기준연도 1~12월 표·그래프·월별 상세(풀패키지와 동일 엔진 데이터)
  // 단품 직장·결혼 등도 같은 월운 데이터를 1~12월 빠짐없이 실음(계산값은 불변)
  if (isNewyear) {
    {
      const monthTablePages = monthTablePage(reading, ++n);
      const list = Array.isArray(monthTablePages) ? monthTablePages : [monthTablePages];
      if (list[0]) list[0] = markFirstToc(list[0], "월운", `${analysisYear}년 월별 흐름`);
      pages.push(...list);
      n += list.length - 1;
    }
    const months = appendBodies(pages, buildMonthDetailPages(reading, { groupSize: 3 }), n, {
      chapterEach: true,
      keepApart: false,
    });
    if (months.pages[0]) {
      months.pages[0] = markFirstToc(months.pages[0], "월운", `${analysisYear}년 월별 상세`);
    }
    pages.push(...months.pages);
    n = months.nextNo;
  } else {
    const months = appendBodies(
      pages,
      buildMonthDetailPages(reading, { groupSize: 6, compactMonths: true }),
      n,
      { chapterEach: true, keepApart: false },
    );
    if (months.pages[0]) {
      months.pages[0] = markFirstToc(months.pages[0], "월운", `${analysisYear}년 1~12월 월별 운세`);
    }
    pages.push(...months.pages);
    n = months.nextNo;
  }

  n = pushClosing(pages, reading, n, singleOpts, "맺음말");
  const bank = createVisualBank(reading, { productTopic: options.topicId || "" });
  const balanced = applyPaidReportArtPass(balanceWrappedPages(pages, bank), reading);
  return wrap(
    `${reading.displayName} · ${topicLabel} · ${analysisYear}년 천기노트`,
    finalizePageList(balanced, options.totalPagesOverride).join("\n"),
  );
}

/** 19,000원 종합 운세 — 인생 전반 핵심 장 + 선택 주제 심층. 29,000원 절삭본이 아님 */
export function generateTripleProductHtml(reading, selectedIds = [], options = {}) {
  const ids = selectedIds.length ? selectedIds.slice(0, 3) : ["wealth", "career", "marriage"];
  const pack = fortunePack(reading);
  const western = reportWestern(reading, options);
  const planLabel = resolveCoverPlanLabel("triple", "", options);
  const analysisYear = resolveReportAnalysisYear(reading, options);
  const pages = [];
  let n = 0;
  const CORE = [
    { id: "wealth", title: "재물운" },
    { id: "career", title: displayCareerTitle(reading) },
    { id: "business", title: "사업운" },
    { id: "health", title: "건강운" },
    { id: "family", title: "가족운 및 인간관계" },
  ];
  const skipExtra = new Set(["newyear", "origin", "wealth", "career", "business", "health", "family"]);
  const extra = ids
    .filter((id) => !skipExtra.has(id))
    .map((id) => {
      const item = pack.items.find((row) => row.id === id);
      return item ? { id, title: item.title } : null;
    })
    .filter(Boolean);
  const topicSeq = [...CORE, ...extra];
  const hasConcern = hasConcernDeepSection(reading);

  pages.push(traditionalCover(reading, planLabel, options));
  n = 1;
  pages.push(reportIntroPage(reading, ++n, options));
  {
    const ovs = overviewPages(reading, n + 1);
    pages.push(...ovs);
    n += ovs.length;
  }
  {
    const gloss = glossaryGuidePages(reading, n + 1);
    pages.push(...gloss);
    n += gloss.length;
  }

  const tripleSeed = [
    { part: "제1부", title: "타고난 본원", blurb: "사주명식표·오행·십성·성향" },
  ];
  if (hasConcern) {
    tripleSeed.push({
      part: "맞춤",
      title: CONCERN_ANSWER_TITLE,
      blurb: "질문의 핵심 답변·근거·주의 시기·준비",
    });
  }
  topicSeq.forEach((meta, index) => {
    const part = `제${index + 2}부`;
    tripleSeed.push({
      part,
      title: meta.title,
      blurb: ids.includes(meta.id) ? "선택 주제 심층 풀이" : "종합 핵심 장",
    });
    if (meta.id === "career" && !compactReportLayout()) {
      tripleSeed.push({
        part,
        title: "진로 지침서",
        blurb: "현대 직종·차선·전공 팁",
      });
    }
  });
  tripleSeed.push(
    { part: "역학", title: "동양 10대 역학", blurb: "이 상품에 포함한 동양 역학 범위" },
    { part: "서양", title: "서양 점성학", blurb: "태양·달·상승 참고" },
    { part: "대운", title: "현재 대운과 앞으로의 흐름", blurb: "정해 대운과 다음 구간" },
    { part: "세운", title: "향후 10년 세운", blurb: `${analysisYear}~${analysisYear + 9}년 연도별 세운` },
    { part: "신년", title: `${analysisYear}년 신년운세`, blurb: "기준연도 한 해 총평" },
    { part: "월운", title: `${analysisYear}년 1~12월 월별 운세`, blurb: "달별 흐름·실천" },
    { part: "개운", title: "생활 조언", blurb: "비교표에서 이번 주 규칙" },
    { part: "맺음", title: "맺음말", blurb: "응원·실천 사항" },
  );
  pages.push(
    tocPage(++n, analysisYear, {
      seedParts: tripleSeed,
      tocTitle: "目次 · 종합 운세 차례",
      hasConcern,
    }),
  );

  let originBodies = buildOriginPages(reading, western);
  if (originBodies.length > 1) originBodies = originBodies.slice(0, 1);
  const origin = appendBodies(pages, originBodies, n, { chapterFirst: true });
  if (origin.pages[0]) origin.pages[0] = markFirstToc(origin.pages[0], "제1부", "타고난 본원");
  pages.push(...origin.pages);
  n = origin.nextNo;

  n = appendConcernAnswerPages(pages, reading, analysisYear, n);

  topicSeq.forEach((meta, index) => {
    const found = pack.items.find((row) => row.id === meta.id);
    if (!found) return;
    const item = found.id === "career" ? { ...found, title: meta.title } : found;
    const part = `제${index + 2}부`;
    let topicBodies = buildTopicPages(item, reading, western, part);
    if (["family", "retirement", "business"].includes(meta.id) && topicBodies.length > 1) {
      topicBodies = topicBodies.slice(0, 1);
    }
    const topic = appendBodies(pages, topicBodies, n, {
      chapterFirst: true,
    });
    if (topic.pages[0]) {
      topic.pages[0] = markFirstToc(topic.pages[0], part, meta.title);
    }
    if (meta.id === "career") {
      const guideIdx = topic.pages.findIndex((pg) => /진로 지침서|일거리·부업 참고/.test(pg));
      if (guideIdx > 0 && !/data-toc-part=/.test(topic.pages[guideIdx])) {
        topic.pages[guideIdx] = markFirstToc(topic.pages[guideIdx], part, "진로 지침서");
      }
    }
    pages.push(...topic.pages);
    n = topic.nextNo;
  });

  if (reportHtmlOptions.improvedWealthCounsel || reportHtmlOptions.improvedCounsel) {
    const tripleEast = buildEastTenTripleSections(reading);
    const ic = buildIntegratedCounsel(reading, { analysisYear });
    const computedCards = tripleEast.computed
      .map((row) =>
        card(
          `${row.title} · ${row.status}`,
          [
            p(`계산 결과: ${row.result}`),
            p(`쉬운 해석: ${row.easy}`),
            row.concern ? p(`질문과 연결: ${row.concern}`) : "",
            p(`생활 참고: ${row.life}`),
          ]
            .filter(Boolean)
            .join(""),
        ),
      )
      .join("");
    const partialCard = tripleEast.partial?.length
      ? card(
          "일부 계산(핵심만)",
          tripleEast.partial
            .map((row) => p(`${row.title} · ${row.status}: ${row.result} ${row.easy}`))
            .join(""),
        )
      : "";
    const refCards = card(
      "정식 점으로 읽지 않는 참고",
      tripleEast.reference.map((row) => p(`${row.title} · ${row.status}: ${row.note}`)).join(""),
    );
    pages.push(
      markFirstToc(
        page(
          `${head("동양 10대 역학", "역학")}
          ${p("같은 명식에서 나온 여러 역학을 한 점수로 합치지 않습니다. 계산이 되는 갈래만 결과를 적고, 점을 새로 치지 않은 갈래는 참고로 구분합니다. 체계별 6단 심층은 프리미엄 평생운세에 있습니다.")}
          ${card("공통으로 보이는 점", p(tripleEast.common))}
          ${computedCards}
          ${partialCard}
          ${refCards}
          ${card("고객 맞춤 종합", [p(`① ${ic[1]}`), p(`② ${ic[2]}`)].join(""))}`,
          ++n,
          "flow chapter",
        ),
        "역학",
        "동양 10대 역학",
      ),
    );
    pages.push(
      markFirstToc(
        page(
          `${head("서양 점성학", "점성학")}
          ${buildWesternIndependentBody(reading, western, { compact: true })}`,
          ++n,
          "flow chapter",
        ),
        "서양",
        "서양 점성학",
      ),
    );
  }

  const dayun = appendBodies(pages, buildDaYunPages(reading, "대운"), n, { chapterFirst: true });
  if (dayun.pages[0]) dayun.pages[0] = markFirstToc(dayun.pages[0], "대운", "현재 대운과 앞으로의 흐름");
  pages.push(...dayun.pages);
  n = dayun.nextNo;

  const years = appendBodies(pages, buildYearDetailPages(reading, western), n, {
    chapterFirst: true,
    chapterEach: false,
    keepApart: false,
  });
  if (years.pages[0]) {
    years.pages[0] = markFirstToc(years.pages[0], "세운", "향후 10년 세운");
  }
  if (years.pages[1]) {
    years.pages[1] = markFirstToc(years.pages[1], "신년", `${analysisYear}년 신년운세`);
  }
  pages.push(...years.pages);
  n = years.nextNo;

  const months = appendBodies(pages, buildMonthDetailPages(reading, { groupSize: 6 }), n, {
    chapterEach: true,
    keepApart: false,
  });
  if (months.pages[0]) {
    months.pages[0] = markFirstToc(months.pages[0], "월운", `${analysisYear}년 1~12월 월별 운세`);
  }
  pages.push(...months.pages);
  n = months.nextNo;

  if (reading.guide) {
    const ys = yongsinSummary(reading.chart);
    const remedy = buildRemedyGuide(reading.chart);
    pages.push(
      markFirstToc(
        page(
          `${keepHead(
            "현실적인 생활 조언",
            "개운1",
            card(
              "좋은 영향과 줄일 영향",
              [
                p(`도움이 되는 기운은 ${favorBundlePhrase(ys.hee)}입니다. 과하면 부담인 기운은 ${favorBundlePhrase(ys.gi)}입니다. 식탁·색·방위는 상징 참고입니다.`),
                tableBlock("비교표", renderRemedyCompareTable(remedy.rows)),
                p(reading.guide.table?.foods?.join(", ") || ""),
                p(reading.guide.table?.habit || ""),
              ].join(""),
            ),
          )}
          ${card("오늘부터 하나", p("비교표의 ‘좋은 영향’에서 이번 주에 지킬 규칙 하나만 고르세요. 작은 규칙이 하루를 받쳐 줍니다."))}`,
          ++n,
          "keep-apart chapter",
        ),
        "개운",
        "생활 조언",
      ),
    );
  }

  n = pushClosing(pages, reading, n, options, "맺음말");
  const bank = createVisualBank(reading, { productTopic: options.topicId || "" });
  const balanced = applyPaidReportArtPass(balanceWrappedPages(pages, bank), reading);
  return wrap(
    `${reading.displayName} · 종합 운세 · ${analysisYear}년 천기노트`,
    finalizePageList(balanced, options.totalPagesOverride).join("\n"),
  );
}

/**
 * 풀 패키지 — 자연 분량(강제 패딩·절삭 없음)
 */
export function generateFullProductHtml(reading, options = {}) {
  const pack = fortunePack(reading);
  const western = reportWestern(reading, options);
  const analysisYear = resolveReportAnalysisYear(reading, options);
  const hasConcern = hasConcernDeepSection(reading);
  const pages = [];
  let n = 0;

  pages.push(
    traditionalCover(reading, resolveCoverPlanLabel("full", "", options), options),
  );
  n = 1;
  pages.push(reportIntroPage(reading, ++n, options));
  {
    const ovs = overviewPages(reading, n + 1);
    pages.push(...ovs);
    n += ovs.length;
  }
  {
    const gloss = glossaryGuidePages(reading, n + 1);
    pages.push(...gloss);
    n += gloss.length;
  }
  pages.push(tocPage(++n, analysisYear, { hasConcern }));

  const origin = appendBodies(pages, buildOriginPages(reading, western), n, { chapterFirst: true });
  if (origin.pages[0]) origin.pages[0] = markFirstToc(origin.pages[0], "제1부", "타고난 본원");
  pages.push(...origin.pages);
  n = origin.nextNo;

  n = appendConcernAnswerPages(pages, reading, analysisYear, n);

  {
    const dangBodies = buildDangSajuBodies(reading, {
      compact: false,
      digest: compactFullLayout(),
    });
    if (dangBodies.length) {
      const dang = appendBodies(pages, dangBodies, n, {
        chapterFirst: true,
        keepApart: !compactFullLayout(),
      });
      if (dang.pages[0]) dang.pages[0] = markFirstToc(dang.pages[0], "당사주", "당사주 종합");
      pages.push(...dang.pages);
      n = dang.nextNo;
    }
  }

  {
    const list = reading.engines || [];
    const mid = Math.ceil(list.length / 2);
    const mk = (slice, title, num, chapter) =>
      page(
        `${head(title, num)}
        ${slice
          .map((e, engineIndex) => {
            const isName = e.id === "name" || /성명/.test(String(e.name || ""));
            let extra = "";
            if (isName && reading.hanja) {
              const syllables = (e.hanja?.syllables || [])
                .map((s) => `${s.ch}${s.stroke != null ? `${s.stroke}획` : ""}`)
                .join(" · ");
              extra = p(
                `적용 한자 성명: ${esc(reading.hanja)}${syllables ? ` (${esc(syllables)})` : ""}. 관리자·고객이 확인한 한자만 성명학에 반영했습니다.`,
              );
            } else if (isName && !reading.hanja) {
              extra = p("한자 성명 미입력 — 한글 자획만 사용했으며, 임의의 한자나 획수를 만들지 않았습니다.");
            }
            const notice =
              engineIndex === 0
                ? p("아래는 입력 명식으로 계산된 요약입니다. 없는 결과는 만들지 않으며, 참고용으로만 읽습니다.")
                : "";
            return card(
              e.name || e.id || "역학",
              `${notice}${extra}${p(e.summary || "이 역학의 상세 요약은 주제 장·본원 장에서 이어서 확인하세요.")}`,
            );
          })
          .join("")}`,
        ++n,
        chapter ? "flow chapter" : "flow",
      );
    if (list.length) {
      if (compactFullLayout() && (reportHtmlOptions.improvedWealthCounsel || reportHtmlOptions.improvedCounsel)) {
        // 동양 10대 장에서 범위·한계를 안내하므로 엔진 목록 장을 반복하지 않음
      } else if (compactFullLayout()) {
        pages.push(mk(list, "열 갈래 역학 읽기", "역학", true));
      } else {
        pages.push(mk(list.slice(0, mid), "열 갈래 역학 읽기 · 1", "역학1", true));
        pages.push(mk(list.slice(mid), "열 갈래 역학 읽기 · 2", "역학2", false));
      }
    }
  }

  if (reportHtmlOptions.improvedWealthCounsel || reportHtmlOptions.improvedCounsel) {
    const east = buildEastTenCounsel(reading);
    const six = (b) =>
      [
        ["1. 고객에게 나타나는 전통적 해석", b.tradition],
        ["2. 계산 근거", b.basis],
        ["3. 현재 고민과의 연관", b.concernLink],
        ["4. 기대할 수 있는 방향", b.hope],
        ["5. 신중하게 판단할 부분", b.caution],
        ["6. 실제 생활에서 준비할 사항", b.prep],
      ]
        .map(([k, v]) => p(`${k} ${v}`))
        .join("");
    const order = [
      "bazi",
      "dangsaju",
      "ziwei",
      "qimen",
      "liuren",
      "yijing",
      "liuyao",
      "tojeong",
      "name",
      "fengshui",
    ];
    const names = {
      bazi: "사주명리",
      dangsaju: "당사주",
      ziwei: "자미두수",
      qimen: "기문둔갑",
      liuren: "육임",
      yijing: "주역",
      liuyao: "육효",
      tojeong: "토정비결",
      name: "성명학",
      fengshui: "풍수",
    };
    const mkEast = (ids, title, num, chapter) =>
      page(
        `${head(title, num)}
        ${p("각 역학의 계산 범위와 한계를 알려 드립니다. 서로 다른 체계의 숫자를 합쳐 점수를 만들지 않으며, 오늘 실천할 방향만 골라 보시면 됩니다.")}
        ${ids
          .map((id) => {
            const b = east.blocks[id];
            const row = east.catalog.find((c) => c.id === id);
            return card(
              `${names[id]} · ${row?.status || b.status}`,
              six(b),
            );
          })
          .join("")}`,
        ++n,
        chapter ? "flow chapter" : "flow",
      );
    if (compactFullLayout()) {
      pages.push(
        page(
          `${head("동서양 역학 종합 상담", "역학상담")}
          ${p("같은 명식에서 나온 여러 역학을 한 점수로 합치지 않습니다. 질문과 맞닿은 부분만 참고하세요.")}
          ${card("공통으로 보이는 점", p(east.cross.common))}
          ${card("서로 다른 해석", east.cross.disagree.map((line) => p(line)).join(""))}
          ${card(
            "질문과 직접 맞닿는 고유 근거",
            order
              .map((id) => {
                const b = east.blocks[id];
                const row = east.catalog.find((c) => c.id === id);
                return p(`${names[id]} (${row?.status || b.status}): ${b.basis} ${b.concernLink}`);
              })
              .join(""),
          )}
          ${card(
            "실천할 수 있는 것 · 단정하지 않는 것",
            [
              p(east.blocks.bazi?.prep || ""),
              p(
                "분석 불가: 질문 시각(육임 정식점), 한자 미입력 시 원획, 주소·향 없는 정밀 풍수, 토정 원문.",
              ),
            ].join(""),
          )}
          ${(() => {
            const ic = buildIntegratedCounsel(reading, { analysisYear });
            return `${card("고객 맞춤 종합 상담", [p(`① ${ic[1]}`), p(`② ${ic[2]}`), p(`③ ${ic[3]}`), p(`④ ${ic[4]}`)].join(""))}
            ${card("동양·서양 보완", [p(`⑤ ${ic[5]}`), p(`⑥ ${ic[6]}`)].join(""))}
            ${card("시기·실천", [p(`⑦ ${ic[7]}`), p(`⑧ ${ic[8]}`)].join(""))}`;
          })()}`,
          ++n,
          "flow chapter",
        ),
      );
    } else {
      pages.push(mkEast(order.slice(0, 5), "역학별 상담 구조 · 1", "역학상담1", true));
      pages.push(mkEast(order.slice(5), "역학별 상담 구조 · 2", "역학상담2", false));
      pages.push(
        page(
          `${head("역학 교차 참고", "역학교차")}
        ${card("여러 체계에서 공통으로 보이는 점", p(east.cross.common))}
        ${card(
          "서로 다른 해석",
          east.cross.disagree.map((line) => p(line)).join(""),
        )}
        ${card(
          "독립 계산으로 읽을 수 있는 체계",
          p(east.cross.independent.map((id) => names[id]).join(" · ")),
        )}
        ${card(
          "약식으로만 참고하는 체계",
          p(
            east.cross.onlyRef.map((id) => names[id]).join(" · ") +
              " — 명식에서 숫자를 뽑아 이어 읽은 것이며, 따로 점을 친 결과가 아닙니다.",
          ),
        )}
        ${card(
          "입력 부족으로 단정하지 않는 항목",
          p(
            "질문 시각(육임·시초점), 한자 성명(한자 미입력 시), 주소·향·평면(풍수), 토정 월별 괘, 자미 큰 운의 구간.",
          ),
        )}`,
          ++n,
          "flow",
        ),
      );
    }
    const westPage = page(
      `${head("서양 점성학", "점성학")}
      ${buildWesternIndependentBody(reading, western)}`,
      ++n,
      "flow chapter",
    );
    pages.push(markFirstToc(westPage, compactFullLayout() ? "서양" : "서양", "서양 점성학"));
  }

  const topicToc = [
    { id: "newyear", title: "신년·연운" },
    { id: "wealth", title: "재물운" },
    { id: "business", title: "사업운" },
    { id: "career", title: displayCareerTitle(reading) },
    { id: "retirement", title: "노후·장기운" },
    { id: "marriage", title: "결혼·애정운" },
    { id: "children", title: "자녀운" },
    { id: "family", title: "가족운" },
    { id: "moving", title: "이사·부동산" },
    { id: "nameology", title: "성명학" },
    { id: "health", title: "건강운" },
    { id: "travel", title: "여행운" },
    { id: "compatibility", title: "타고난 배우자운과 인연 궁합 성향" },
  ];
  let nextPart = compactFullLayout() ? 3 : 2;
  topicToc.forEach((meta) => {
    if (compactFullLayout() && (meta.id === "newyear" || meta.id === "wealth")) {
      return;
    }
    const found = pack.items.find((row) => row.id === meta.id);
    if (!found) return;
    const item = found.id === "career" ? { ...found, title: meta.title } : found;
    const part = `제${nextPart}부`;
    nextPart += 1;
    const topic = appendBodies(pages, buildTopicPages(item, reading, western, part), n, {
      chapterFirst: true,
    });
    if (topic.pages[0]) {
      topic.pages[0] = markFirstToc(topic.pages[0], part, meta.title);
    }
    pages.push(...topic.pages);
    n = topic.nextNo;
  });

  const dayunPart = `제${nextPart}부`;
  nextPart += 1;
  const dayun = appendBodies(pages, buildDaYunPages(reading, dayunPart), n, { chapterFirst: true });
  if (dayun.pages[0]) dayun.pages[0] = markFirstToc(dayun.pages[0], dayunPart, "10년 대운");
  pages.push(...dayun.pages);
  n = dayun.nextNo;

  if (!compactFullLayout()) {
    const tenChart = tenYearChartPage(reading, ++n);
    const tenPart = `제${nextPart}부`;
    nextPart += 1;
    const marked = markFirstToc(
      String(tenChart).replace(/class="page(\s|")/, 'class="page chapter$1'),
      tenPart,
      "세운·10년 흐름",
    );
    pages.push(marked);
  }

  const years = appendBodies(pages, buildYearDetailPages(reading, western), n, {
    chapterEach: true,
    keepApart: false,
  });
  if (years.pages[0]) {
    years.pages[0] = markFirstToc(
      years.pages[0],
      `제${nextPart}부`,
      `${analysisYear}년부터 10년 세운`,
    );
    nextPart += 1;
  }
  pages.push(...years.pages);
  n = years.nextNo;

  let monthTocDone = false;
  {
    const monthTablePages = monthTablePage(reading, n + 1);
    const list = (Array.isArray(monthTablePages) ? monthTablePages : [monthTablePages]).filter(Boolean);
    if (list[0]) {
      list[0] = markFirstToc(list[0], `제${nextPart}부`, "월운");
      nextPart += 1;
      monthTocDone = true;
      pages.push(...list);
      n += list.length;
    }
  }
  // 월별 묶음: 장 시작만 유지, 강제 keep-apart 최소화
  const months = appendBodies(pages, buildMonthDetailPages(reading), n, {
    chapterEach: true,
    keepApart: false,
  });
  if (!monthTocDone && months.pages[0]) {
    months.pages[0] = markFirstToc(months.pages[0], `제${nextPart}부`, "월운");
    nextPart += 1;
  }
  pages.push(...months.pages);
  n = months.nextNo;

  if (reading.guide) {
    const ys = yongsinSummary(reading.chart);
    const qimen = engineMap(reading).qimen;
    const remedy = buildRemedyGuide(reading.chart);
    const compactRemedy = compactFullLayout();
    pages.push(
      markFirstToc(
        page(
          `${keepHead(
            "운을 좋게 하는 비법 · 7대 비교표",
            "개운1",
            `<div class="evidence"><h3>명리학적 근거 요약</h3>
            ${p(remedy.intro)}
            ${p(`도움이 되는 기운은 ${favorBundlePhrase(ys.hee)}입니다. 식탁·색·방위는 상징 참고입니다. 과하면 부담인 기운은 ${favorBundlePhrase(ys.gi)}입니다.`)}
          </div>`,
          )}
          ${card("좋은 영향과 줄일 영향", tableBlock("비교표", renderRemedyCompareTable(remedy.rows)))}
          ${
            compactRemedy
              ? `${card("음식·습관", [p(reading.guide.table?.foods?.join(", ")), p(reading.guide.table?.habit)].join(""))}
          ${card("오늘부터 하나", p("비교표의 ‘좋은 영향’에서 음식 하나만 이번 주 식탁에 올리세요."))}`
              : ""
          }`,
          ++n,
          "flow chapter",
        ),
        `제${nextPart}부`,
        "개운법",
      ),
    );
    nextPart += 1;
    if (!compactRemedy) {
    pages.push(
      page(
        `${keepHead(
          "맞춤 개운법 · 생활 적용 체크",
          "개운2",
          card("음식·습관", [p(reading.guide.table?.foods?.join(", ")), p(reading.guide.table?.habit)].join("")),
        )}
        ${card("색", (reading.guide.palette?.items || []).map((item) => p(`${item.title} · ${item.name} — ${item.text}`)).join(""))}
        ${card("방위", p(qimen?.summary || reading.bridge || "생문·개문 쪽을 밝히고 사문만 피하세요."))}
        ${card("오늘부터 하나", p("위 비교표에서 ‘좋은 영향’ 칸 중 음식·색깔·숫자만 골라 이번 주 규칙 3개로 적으세요."))}`,
        ++n,
        "flow",
      ),
    );
    }
    if (!compactFullLayout()) {
      pages.push(
        page(
          `${head("관재·안전·갈등 예방 개운", "개운3")}
        ${(reading.guide.risks || []).map((risk) => card(risk.title, [p(risk.warning), p(`막는 법 · ${risk.remedy}`)].join(""))).join("") || card("예방", p(hiringCopyContext(reading) ? "확인되지 않은 공고와 겹치는 면접 일정, 수면 부족을 피하는 것이 부담이 가장 적은 조절입니다." : "큰 송금·감정적인 장문·수면 부족을 피하는 것이 부담이 가장 적은 조절입니다."))}
        ${card("택일 원칙", [p("좋은 날짜보다 준비된 서류·수면·관계가 먼저입니다."), p(pack.lifetime?.summary || "평생 총운의 큰 물줄기를 기억하고, 월운·세운으로 미세 조정하세요.")].join(""))}`,
          ++n,
          "flow",
        ),
      );
    }
  }

  const lifetime = pack.lifetime;
  if (lifetime?.sections?.length && compactFullLayout()) {
    const chunks = lifetime.sections.map((section) =>
      card(section.title || "평생 총운", (section.lines || []).slice(0, 6).map((line) => p(line)).join("")),
    );
    pages.push(
      markFirstToc(
        page(
          `${keepHead("평생 총운과 인생의 흐름", "총운", chunks[0] || "")}
          ${chunks.slice(1).join("")}
          ${lifetime.summary ? card("이어서 읽기", p(lifetime.summary)) : ""}`,
          ++n,
          "flow chapter",
        ),
        `제${nextPart}부`,
        "평생 총운",
      ),
    );
  } else if (lifetime?.sections?.length) {
    lifetime.sections.forEach((section, si) => {
      const body = card("구간 풀이", (section.lines || []).map((line) => p(line)).join(""));
      let lifePage = page(
        `${keepHead(
          section.title === "평생 총운" || !section.title
            ? "평생 총운과 인생의 흐름"
            : `평생 총운 · ${section.title}`,
          "총운",
          body,
        )}
        ${si === 0 && lifetime.summary ? card("이어서 읽기", p(lifetime.summary)) : ""}`,
        ++n,
        si === 0 ? "flow chapter" : "flow",
      );
      if (si === 0) lifePage = markFirstToc(lifePage, `제${nextPart}부`, "평생 총운");
      pages.push(lifePage);
    });
  }

  n = pushClosing(pages, reading, n, options, "종합 결론");

  // 전체 페이지: 얇은 장 병합·실데이터 도표/삽화로 하단 공백 보정(임의 수치·반복 삽화 금지)
  const bank = createVisualBank(reading, { productTopic: options.topicId || "" });
  const balanced = applyPaidReportArtPass(balanceWrappedPages(pages, bank), reading);
  return wrap(
    `${reading.displayName} · 천기노트 풀 패키지 · ${analysisYear}년`,
    finalizePageList(balanced, options.totalPagesOverride).join("\n"),
  );
}

/**
 * 공백이 큰 페이지에만 오행·산수 삽화 배치.
 * 본문이 충분한 장은 생략하고, 연속 동일 그림은 교체한다.
 */
function applyPaidReportArtPass(pageList, reading = null) {
  const balanced = [...pageList];
  const used = new Set();
  for (const html of balanced) {
    for (const m of String(html).matchAll(/data-art="([^"]+)"/g)) used.add(m[1]);
  }
  const chart = reading?.chart || {};
  const chartCtx = {
    dayElement: chart.dayElement || "",
    favorable: chart.strength?.favorable || [],
    count: chart.count || {},
  };
  const recent = [];
  const recentKinds = [];

  const topicFrom = (dense) => {
    const t = String(dense || "");
    if (/주의할 점|관재|갈등 예방/.test(t)) return "caution";
    if (/맞춤[123]|궁금한 질문/.test(t)) return "concern";
    if (/오행|지장간|본원|십신|십성|용어|data-visual="wuxing"|data-visual="shishen"/.test(t)) {
      return "origin";
    }
    if (/재물|금전/.test(t)) return "wealth";
    if (/사업|창업/.test(t)) return "business";
    if (/직업|진로|직장/.test(t)) return "career";
    if (/결혼|가족|자녀|궁합|애정/.test(t)) return "family";
    if (/건강/.test(t)) return "health";
    if (/대운|평생|data-visual="dayun"|data-visual="tenyear"/.test(t)) return "dayun-only";
    if (/월운|월별/.test(t)) return "month";
    if (/신년|연운/.test(t)) return "newyear";
    return "general";
  };

  for (let i = 0; i < balanced.length; i += 1) {
    const html = balanced[i];
    if (
      /cover-page|toc-page|目次|book-cover|맺음|closing-card|intro-card|natal-board|사주명식표|四柱圖表|핵심 기질과 인생 흐름 총평|리포트 시작 안내|읽기 순서 안내|이 보고서를 읽는 방법|명리학적 근거 요약|고객님이 가장 궁금해|고객 질문|질문에 대한 직접|맞춤[1-4]/.test(
        html,
      )
    ) {
      continue;
    }
    if (/data-art=/.test(html)) {
      for (const m of String(html).matchAll(/data-art="([^"]+)"/g)) {
        recentKinds.unshift(m[1]);
        const el = REPORT_ART_CATALOG[m[1]]?.element;
        if (el) recent.unshift(el);
      }
      if (recentKinds.length > 6) recentKinds.length = 6;
      if (recent.length > 4) recent.length = 4;
      continue;
    }
    const denseMatch = html.match(
      /<div class="dense[^"]*">([\s\S]*)<\/div>\s*<div class="footer">/,
    );
    const dense = denseMatch?.[1];
    if (dense == null) continue;
    if (/action-guide-card/.test(dense)) continue;
    const w = estimateBodyWeight(dense);
    const textLen = String(dense).replace(/<[^>]+>/g, "").replace(/\s+/g, "").length;
    const chartish =
      /data-visual="(wuxing|shishen|dayun|tenyear)"/.test(dense) ||
      /오행 분포|오행 균형|십성 분포|십신 분포|대운 타임|평생 대운/.test(dense);
    if (textLen < 220 && !chartish) continue;
    const weightForArt = chartish ? Math.max(100, w - 120) : w;
    let size = artSizeForWeight(weightForArt, 680);
    if (!size && chartish && w < 620) size = "large";
    if (!size && w < 420) size = "medium";
    if (!size) continue;
    if (weightForArt >= 560 && !chartish) continue;
    if (size === "medium" && weightForArt >= 480 && !chartish) continue;
    const hint = topicFrom(dense);
    const picked = pickReportArt(hint, size, used, chartCtx, recent, recentKinds);
    if (!picked?.html) continue;
    used.add(picked.kind);
    recentKinds.unshift(picked.kind);
    if (recentKinds.length > 6) recentKinds.length = 6;
    if (picked.element) {
      recent.unshift(picked.element);
      if (recent.length > 4) recent.length = 4;
    }
    balanced[i] = html
      .replace(/<div class="dense(?: has-report-art)?"/, '<div class="dense has-report-art"')
      .replace(
        /(<div class="dense has-report-art">)([\s\S]*)(<\/div>\s*<div class="footer">)/,
        `$1$2\n${picked.html}$3`,
      );
  }

  let prevKind = "";
  for (let i = 0; i < balanced.length; i += 1) {
    const kind = (String(balanced[i]).match(/data-art="([^"]+)"/) || [])[1] || "";
    if (!kind) {
      prevKind = "";
      continue;
    }
    if (kind !== prevKind) {
      prevKind = kind;
      continue;
    }
    const size = (String(balanced[i]).match(/data-art-size="([^"]+)"/) || [])[1] || "medium";
    const dense =
      (String(balanced[i]).match(
        /<div class="dense(?: has-report-art)?">([\s\S]*)<\/div>\s*<div class="footer">/,
      ) || [])[1] || "";
    const hint = topicFrom(dense);
    const avoid = new Set([kind, prevKind]);
    const alt = pickReportArt(hint, size, avoid, chartCtx, [], [kind, prevKind]);
    if (!alt?.html) {
      prevKind = kind;
      continue;
    }
    balanced[i] = String(balanced[i]).replace(/<div class="report-art[\s\S]*?<\/div>/, alt.html);
    used.add(alt.kind);
    prevKind = alt.kind;
  }
  return balanced;
}

export function generateProductReportHtml(reading, options = {}) {
  reportSubject = reading;
  reportHtmlOptions = options || {};
  resetReportDedupe();
  try {
    const mode = options.mode || "full";
    let html;
    if (mode === "single") {
      html = generateSingleProductHtml(
        reading,
        options.topicId || options.selected?.[0] || "wealth",
        options,
      );
    } else if (mode === "triple") {
      html = generateTripleProductHtml(reading, options.selected || [], options);
    } else {
      html = generateFullProductHtml(reading, options);
    }
    html = rewriteAwkwardCounsel(html);
    assertPaidReportIntegrity(reading, html);
    return html;
  } finally {
    reportSubject = null;
    reportHtmlOptions = {};
    resetReportDedupe();
  }
}
