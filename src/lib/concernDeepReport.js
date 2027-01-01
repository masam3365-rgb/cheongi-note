/**
 * ‘가장 궁금한 한 가지’ 심층 분석 본문 조립(풀패키지·단품 신년 등).
 * 계산된 원국·대운·세운·월운·주제 pack만 사용. 임의 수치·예언 생성 금지.
 * 질문 원문은 보고서 생성 범위에서만 사용(저장·로그 없음).
 *
 * 페이지 구성:
 * 1) 질문에 대한 핵심 직답 → 명리 해석
 * 2) 기준연도 1~12월 주제별 흐름·기회·주의·실천
 * 3) 향후 5년 상대 흐름·현실 대응·연화선생 조언
 */

import { sanitizeConcern, matchConcernTopics } from "./concernAdvice.js";
import { displayDaYunLabel, isPreDaYunCycle } from "./lifeStages.js";
import { tenGod } from "./ganzhi.js";
import { favorBundlePhrase } from "./plainTerms.js";
import {
  basisLines,
  buildVoiceContext,
  conclusionLines,
  expandConcernTopics,
  halfLines,
  lifeStage,
  monthPack,
  namedMonthsClause,
  outlookPack,
  paceChoiceLines,
  situationLines,
} from "./concernTopicCopy.js";
import { buildHealthElementReading } from "./healthElementReading.js";
import { buildWealthCounselDeep, isWealthConcern } from "./wealthCounselDeep.js";
import { scoreCounsel, withHonorific } from "./counselTone.js";
import {
  allowsSideJobCopy,
  isRetireeMode,
  overlayCareerYearText,
  resolveLifeSituation,
} from "./lifeSituation.js";

const TOPIC_AXIS = {
  wealth: "wealth",
  business: "wealth",
  career: "career",
  retirement: "career",
  marriage: "love",
  compatibility: "love",
  family: "love",
  children: "love",
  health: "overall",
  travel: "overall",
  moving: "overall",
  newyear: "overall",
  nameology: "overall",
};

function yongsinBundle(chart) {
  const fav = chart?.strength?.favorable || [];
  const avoid = chart?.strength?.unfavorable || [];
  return {
    hee: fav.slice(0, 2).join("·") || "—",
    gi: avoid.slice(0, 2).join("·") || "—",
  };
}

function cycleForYear(cycles, year) {
  const list = cycles || [];
  return (
    list.find((c) => year >= Number(c.startYear) && year <= Number(c.endYear)) ||
    list.find((c) => !isPreDaYunCycle(c) && year >= Number(c.startYear)) ||
    null
  );
}

function packItem(reading, topicId) {
  return (reading.customFortune?.items || []).find((row) => row.id === topicId);
}

function forecastRow(reading, topicId) {
  return (reading.forecast || []).find((row) => row.id === topicId);
}

function yearsInWindow(years, startYear, horizon) {
  const start = Number(startYear);
  const end = start + horizon - 1;
  return (years || []).filter((y) => Number(y.year) >= start && Number(y.year) <= end);
}

function scoreOfYear(row, axis) {
  if (!row) return null;
  if (axis === "wealth") return row.wealth?.score ?? row.score;
  if (axis === "career") return row.career?.score ?? row.score;
  if (axis === "love") return row.love?.score ?? row.score;
  return row.score;
}

function textOfYear(row, axis, reading) {
  if (!row) return "";
  if (axis === "wealth") return row.wealth?.text || "";
  if (axis === "career") {
    return overlayCareerYearText(row.career?.text || "", resolveLifeSituation(reading));
  }
  if (axis === "love") return row.love?.text || "";
  if (row.headline) return row.headline;
  const flow = row.lifeFlow;
  if (typeof flow === "string") return flow;
  if (Array.isArray(flow?.lines) && flow.lines[0]) return flow.lines[0];
  return "";
}

function levelOfYear(row, axis) {
  if (!row) return "";
  if (axis === "wealth") return row.wealth?.level || row.level;
  if (axis === "career") return row.career?.level || row.level;
  if (axis === "love") return row.love?.level || row.level;
  return row.level;
}

function topicScoreField(topicId) {
  if (topicId === "wealth" || topicId === "business") return "wealthScore";
  if (topicId === "career" || topicId === "retirement") return "careerScore";
  if (["marriage", "compatibility", "family", "children"].includes(topicId)) return "relationScore";
  return "score";
}

function sortMonthsByTopic(months, topicId) {
  const field = topicScoreField(topicId);
  return [...(months || [])].sort((a, b) => {
    const dv = (b[field] || 0) - (a[field] || 0);
    if (dv !== 0) return dv;
    return Number(a.month) - Number(b.month);
  });
}

function isCreativeTopic(topic) {
  return Boolean(topic?.creativeTrack) || /창작|작품|시나리오|작가|영화|출판/.test(String(topic?.title || ""));
}

function monthTip(m, topicId, creative = false) {
  if (!m) return "";
  if (creative) {
    // 창작 질문은 직업·표현 기운을 우선하고, 없으면 종합
    return m.career || m.summary || m.practice || "";
  }
  if (topicId === "wealth" || topicId === "business") return m.wealth || m.summary;
  if (topicId === "career" || topicId === "retirement") return m.career || m.summary;
  if (["marriage", "compatibility", "family", "children"].includes(topicId)) {
    return m.relation || m.summary;
  }
  return m.summary;
}

function topicAxisLabel(topicId, creative = false) {
  if (creative) return "창작·성과 지수";
  if (topicId === "wealth" || topicId === "business") return "재물 지수";
  if (topicId === "career" || topicId === "retirement") return "직장 지수";
  if (["marriage", "compatibility", "family", "children"].includes(topicId)) return "대인 지수";
  return "종합 지수";
}

/** 문장 중간 절단 없이 완결 — 길면 마지막 완결 문장까지만 */
function completeTip(text, max = 220) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (!s) return "월운 참고";
  if (s.length <= max) return s;
  const head = s.slice(0, max);
  const ended = head.match(/^[\s\S]*[다요까]\./);
  if (ended && ended[0].length >= Math.floor(max * 0.45)) return ended[0];
  const spaced = head.replace(/\s+\S*$/, "").trim();
  return spaced || s.slice(0, max);
}

/** 직업·면접 문구가 금전/창작 질문에 섞이지 않게 필터 */
function isOffTopicLine(line, topics) {
  const text = String(line || "");
  const creative = topics.some((t) => isCreativeTopic(t));
  if (creative) {
    return /면접|승진|취업|이직|보직|영업|전공|입시|모의고사|원서|필기|합격|연봉|퇴사|평가 면담|학과/.test(text);
  }
  const ids = new Set(topics.map((t) => t.topicId));
  const moneyOnly = ids.has("wealth") && !ids.has("career") && !ids.has("business");
  if (!moneyOnly) return false;
  return /면접|승진|취업|이직|원서|필기|포트폴리오|합격/.test(text);
}

/** 올해 말 ↔ 내년 초 비교 질문 여부 */
function wantsYearBoundaryCompare(concern) {
  return /올해\s*말|연말|내년\s*초|연초|올해.*내년|내년.*올해|연말.*연초|연초.*연말/.test(
    String(concern || ""),
  );
}

function monthScore(m, topicId) {
  const field = topicScoreField(topicId);
  return Number(m?.[field] ?? m?.score ?? 0);
}

function avgMonthScore(months, topicId) {
  if (!months?.length) return null;
  const sum = months.reduce((s, m) => s + monthScore(m, topicId), 0);
  return Math.round(sum / months.length);
}

function creativeMonthAdvice(m, tag) {
  const score = Number(m?.careerScore ?? m?.score ?? 0);
  const rel = m?.traditionNote && /합|충|원진/.test(m.traditionNote) ? ` (${m.traditionNote})` : "";
  if (tag.includes("작성·제안") || tag.includes("기회")) {
    return `시나리오 초고·장면 확장과 개고에 진도를 내기 좋은 호흡입니다${rel}. 완성도를 올린 뒤 제작사 제출·피칭을 검토하세요.`;
  }
  if (tag.includes("수정·휴식") || tag.includes("속도")) {
    return `새 제출보다 기존 원고 수정·피드백 반영·구성 점검에 두기 좋은 달입니다${rel}. 마감이 있어도 완성도 미달이면 하루 미루세요.`;
  }
  if (score >= 70) {
    return `표현·집필 페이스가 비교적 열린 달입니다${rel}. ‘쓸 장면 하나·고칠 장면 하나’만 완결하세요.`;
  }
  if (score < 55) {
    return `집필 속도를 낮추고 휴식·독서·피드백 정리에 두세요${rel}. 무리한 투고는 완성도를 깎습니다.`;
  }
  return `하루 분량만 꾸준히 쓰며 인물·갈등·결말 체크리스트를 짧게 점검하세요${rel}.`;
}

function buildYearBoundaryCompare(reading, analysisYear, topicId) {
  const y0 = reading.yearFortune?.byYear?.[analysisYear];
  const y1 = reading.yearFortune?.byYear?.[analysisYear + 1];
  const late = (y0?.months || []).filter((m) => Number(m.month) >= 11);
  const early = (y1?.months || []).filter((m) => Number(m.month) <= 3);
  const lateAvg = avgMonthScore(late, topicId);
  const earlyAvg = avgMonthScore(early, topicId);
  if (lateAvg == null && earlyAvg == null) return "";
  if (lateAvg != null && earlyAvg != null) {
    if (lateAvg >= earlyAvg + 3) {
      return `올해 말(${analysisYear}년 11~12월, 지수 평균 ${lateAvg})이 내년 초(${analysisYear + 1}년 1~3월, 평균 ${earlyAvg})보다 작성·마감 페이스에 비교적 유리합니다. 연말에는 개고·완성도 점검, 연초에는 여유를 두고 제출을 검토하세요. 실제 마감일과 완성도를 우선하시면 다음 단계가 열립니다.`;
    }
    if (earlyAvg >= lateAvg + 3) {
      return `내년 초(${analysisYear + 1}년 1~3월, 지수 평균 ${earlyAvg})가 올해 말(${analysisYear}년 11~12월, 평균 ${lateAvg})보다 제출·제안 페이스에 비교적 유리합니다. 연말에는 초고·개고를 쌓고, 연초에 완성도를 본 뒤 제작사 제출을 검토하세요.`;
    }
    return `올해 말(평균 ${lateAvg})과 내년 초(평균 ${earlyAvg}) 지수는 큰 차이가 없습니다. 시기를 가르기보다 실제 마감일과 작품 완성도(주제·인물·갈등·결말)를 기준으로 제출 여부를 정하세요.`;
  }
  if (lateAvg != null) {
    return `올해 말(${analysisYear}년 11~12월) 참고 지수 평균 ${lateAvg}점입니다. 연말 마감이 있으면 완성도 체크 후 제출하고, 미달이면 연초로 미루는 편이 안전합니다.`;
  }
  return `내년 초(${analysisYear + 1}년 1~3월) 참고 지수 평균 ${earlyAvg}점입니다. 연초에 제출하려면 연말까지 개고를 끝내 두는 편이 실속을 남깁니다.`;
}

function filterYearsMentioned(text, startYear, horizon) {
  const start = Number(startYear);
  const end = start + horizon - 1;
  const years = String(text || "").match(/20\d{2}/g) || [];
  if (!years.length) return true;
  return years.every((y) => {
    const n = Number(y);
    return n >= start && n <= end;
  });
}

function roleLabel(reading) {
  const role = reading.profile?.role;
  if (role === "owner") return "사업·자영업";
  if (role === "seeker") return "구직·취업 준비";
  if (role === "retiree") return "은퇴 후 생활";
  if (role === "student") return "학업";
  if (role === "employee") return "직장·일";
  return "일상·창작·개인활동";
}

function isCautiousLevel(level) {
  return /신중|주의|무난|보통|낮/.test(String(level || ""));
}

function buildWindowSummary(windowYears, axis, startYear, horizon) {
  if (!windowYears.length) {
    return `${startYear}~${startYear + horizon - 1}년 구간의 세운 요약을 준비 중입니다.`;
  }
  const ranked = [...windowYears]
    .map((y) => ({ y, s: scoreOfYear(y, axis) }))
    .filter((x) => x.s != null)
    .sort((a, b) => b.s - a.s);
  const best = ranked[0];
  const hard = ranked[ranked.length - 1];
  const bits = [
    `${startYear}~${startYear + horizon - 1}년 ${horizon}년 구간을 주제 지수 기준으로 비교합니다. ‘기회’는 절대 길흉이 아니라 같은 구간 안에서의 상대 순위입니다.`,
  ];
  if (best) {
    const lv = levelOfYear(best.y, axis) || best.y.level;
    bits.push(
      isCautiousLevel(lv)
        ? `상대적으로 적극적으로 추진하기 좋은 해는 ${best.y.year}년(${lv})입니다. 등급 이름만 보면 신중해도, ${horizon}년 안에서는 준비가 붙기 쉬운 쪽에 가깝습니다.`
        : `비교적 흐름이 열린 해는 ${best.y.year}년(${lv})입니다.`,
    );
  }
  if (hard && hard.y.year !== best?.y.year) {
    bits.push(
      `속도를 낮추는 편이 나은 해는 ${hard.y.year}년(${levelOfYear(hard.y, axis) || hard.y.level})입니다.`,
    );
  }
  return bits.join(" ");
}

function buildDirectAnswer(reading, analysisYear, topic, yearPack, windowYears, concernText = "") {
  if (!isCreativeTopic(topic) && topic.topicId !== "wealth") {
    const cycle = cycleForYear(reading.chart?.daYun?.cycles, analysisYear);
    const ctx = buildVoiceContext(
      reading,
      analysisYear,
      yearPack,
      cycle ? `${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년)` : "",
      concernText,
    );
    return conclusionLines(topic, ctx);
  }
  const axis = TOPIC_AXIS[topic.topicId] || "overall";
  const yRow = windowYears.find((y) => Number(y.year) === Number(analysisYear));
  const ranked = yearPack?.months ? sortMonthsByTopic(yearPack.months, topic.topicId) : [];
  const best = ranked.slice(0, 3);
  const hard = [...ranked].reverse().slice(0, 3).filter((m) => !best.some((b) => Number(b.month) === Number(m.month)));
  const axisLabel = topicAxisLabel(topic.topicId, isCreativeTopic(topic));

  if (topic.topicId === "wealth") {
    const sit = resolveLifeSituation(reading, analysisYear);
    const score = scoreOfYear(yRow, "wealth");
    const chart = reading.chart || {};
    const gods = (chart.pillars || [])
      .filter((p) => p?.shiShen)
      .map((p) => `${p.label || ""} ${p.gzKo || p.gz || ""}(${p.shiShen})`)
      .filter(Boolean);
    const godSet = new Set((chart.pillars || []).map((p) => p.shiShen).filter(Boolean));
    const cycle = cycleForYear(chart.daYun?.cycles, analysisYear);
    const dayBit = chart.dayMasterKo && chart.dayElement
      ? `일간은 ${chart.dayMasterKo}${chart.dayElement}`
      : "일간은 명식표 기준";
    const lines = [];
    const monthPil = (chart.pillars || []).find((p) => p.label === "월주");
    const hourPil = (chart.pillars || []).find((p) => p.label === "시주");
    const daeGan = cycle?.gz ? String(cycle.gz)[0] : "";
    const daeTg = daeGan && chart.dayStem ? tenGod(chart.dayStem, daeGan) : cycle?.tg || cycle?.shiShen || "";
    if (isRetireeMode(sit) || allowsSideJobCopy(sit)) {
      lines.push(
        `생활비 답: ${dayBit}라서 쌓고 지키는 결이 먼저입니다. ${analysisYear}년에는 이미 들어오는 이체와 고정 지출 날짜를 한 장에 맞추세요. 입력에 없는 연금·자산 규모는 추정하지 않고, 적어 주신 생활비와 부업 질문만 기준으로 읽습니다.`,
      );
      lines.push(
        hourPil?.shiShen === "정재" || godSet.has("정재")
          ? `안정 수입 답: 시주 ${hourPil?.gzKo || ""} 정재처럼 횟수와 날짜가 보이는 수입을 뼈대로 두세요. 운세 점수는 참고 지표이며 실제 수익률·송금·계약의 근거가 아닙니다.`
          : `안정 수입 답: 횟수와 날짜가 보이는 수입을 우선하세요. 운세 점수는 참고 지표이며 실제 수익률·송금·계약의 근거가 아닙니다.`,
      );
      lines.push(
        monthPil?.shiShen === "식신" || godSet.has("식신")
          ? `가벼운 부업 답: 월주 ${monthPil?.gzKo || ""} 식신은 이미 아는 일을 나누는 기운입니다. 예시는 짧은 설명·정리처럼 초기 비용과 시간이 적은 형태입니다. 적어 주신 경력만 참고합니다. 시간과 금액을 적어 작게 시험하세요. 은퇴·나이만으로 새 일을 막지 않습니다.`
          : `가벼운 부업 답: 이미 아는 일을 시간과 금액을 적어 작게 시험하세요. 초기 비용이 큰 가게·투자보다 적은 시간부터 보세요. 은퇴·나이만으로 새 일을 막지 않습니다.`,
      );
      if (cycle && daeTg) {
        lines.push(
          overlayCareerYearText(
            `대운과 이어서: ${analysisYear}년은 ${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년, ${daeTg}) 안에 있습니다. ${
              daeTg === "정인" || daeTg === "편인"
                ? "도움·문서·경험 정리 쪽에 가깝습니다. 새 일을 막을 이유는 없고, 조건(시간·금액·몸)을 먼저 적고 작게 시험하면 됩니다."
                : daeTg === "비견" || daeTg === "겁재"
                  ? "내 몫과 지급 날짜를 지키는 쪽이 먼저입니다."
                  : daeTg === "정재" || daeTg === "편재"
                    ? "보이는 수입과 한 건씩의 거래를 나누어 보세요."
                    : "부업 규모는 이 10년 역할에 맞춰 작게 두세요."
            }`,
            sit,
          ),
        );
      }
    } else {
      lines.push(
        `핵심 답: ${analysisYear}년 금전은 ‘한 번에 풀린다’보다 들어온 돈과 나갈 돈을 날짜별로 보고 남는 액수를 먼저 확인하는 해가 맞습니다. ${scoreCounsel(scoreOfYear(yRow, "wealth"), { voice: "wealth", slot: "answer", seed: analysisYear }).line}`,
      );
    }
    if (gods.length) {
      lines.push(`명식 근거: ${dayBit}입니다. 기둥의 역할은 ${gods.join(" · ")}입니다.`);
    }
    if (godSet.has("식신")) {
      lines.push(
        "식신(食神)은 만들어 나누는 기운입니다. 초기 비용이 거의 없는 쪽—이미 아는 일을 짧게 가르치거나, 손·말로 결과물을 남기는 일—이 근무 부담이 적습니다.",
      );
    }
    if (godSet.has("정재")) {
      lines.push(
        "정재(正財)는 날짜가 보이는 수입입니다. 횟수와 시간이 정해진 가벼운 용역이, 가게를 새로 여는 일보다 지속하기 쉽습니다.",
      );
    }
    if (godSet.has("편재")) {
      lines.push(
        "편재(偏財)는 한 건씩 움직이는 돈입니다. 큰 투자 없이 한 번의 중개·거래만 시험하고, 같은 주에 두 건을 겹치지 마세요.",
      );
    }
    if (godSet.has("상관") && !godSet.has("식신")) {
      lines.push(
        "상관(傷官)은 아이디어가 빠른 기운입니다. 제안은 메모만 하고, 지출은 같은 주에 올리지 않는 쪽이 안전합니다.",
      );
    }
    if (!godSet.has("식신") && !godSet.has("정재") && !godSet.has("편재") && !godSet.has("상관")) {
      lines.push(
        "재성·식상이 기둥에 두드러지지 않으면, 새 판을 열기보다 이미 있는 이체와 작은 일거리 한 건만 시험하는 편이 맞습니다.",
      );
    }
    if (cycle && !(isRetireeMode(sit) || allowsSideJobCopy(sit))) {
      const daeGods = cycle.tg || cycle.shiShen || "";
      lines.push(
        overlayCareerYearText(
          `대운 근거: ${analysisYear}년은 ${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년${daeGods ? `, ${daeGods}` : ""}) 안에 있습니다. 이 10년 흐름에 맞춰 부업 규모를 정하세요.`,
          sit,
        ),
      );
    }
    if (score != null) {
      lines.push(
        `세운 근거: ${analysisYear}년 재물 전용 ${score}점(${levelOfYear(yRow, "wealth") || yRow?.level || "—"}) · 종합 세운 ${yRow?.score ?? "—"}점(${yRow?.level || "—"})과 구분해 읽습니다. 재물 전용이 종합보다 낮으면 돈 일정만 따로 속도를 낮추면 됩니다.`,
      );
    }
    const rankedAll = yearPack?.months ? sortMonthsByTopic(yearPack.months, "wealth") : [];
    const mid = rankedAll.filter(
      (m) => !best.some((b) => Number(b.month) === Number(m.month)) && !hard.some((h) => Number(h.month) === Number(m.month)),
    );
    if (mid.length) {
      lines.push(
        `준비 시기: ${mid
          .slice(0, 3)
          .map((m) => `${m.month}월`)
          .join("·")}에는 시간표·서류만 정리하고, 큰돈은 움직이지 마세요.`,
      );
    }
    if (best.length) {
      lines.push(
        `소규모 시험 시기 · ${axisLabel} 기준 비교적 수월한 달: ${best
          .map((m) => `${m.month}월(${m.wealthScore ?? m.score ?? "—"}점)`)
          .join("·")}. 이 달에 작은 일거리 한 건만 시험하세요.`,
      );
    }
    if (hard.length) {
      lines.push(
        `주의 시기 · ${axisLabel} 기준 속도를 낮출 달: ${hard
          .map((m) => `${m.month}월(${m.wealthScore ?? m.score ?? "—"}점)`)
          .join("·")}. 신규 대출·보증보다 이미 나가는 돈을 먼저 보세요.`,
      );
    }
    const wealthTip = overlayCareerYearText(textOfYear(yRow, "wealth") || "", sit);
    if (wealthTip) lines.push(`${analysisYear}년 돈의 흐름: ${wealthTip}`);
    lines.push("적어 주신 수입·경력만 참고합니다. 운세 점수를 실제 수익이나 투자 판단의 근거로 쓰지 마세요.");
    return lines;
  }

  if (topic.topicId === "business") {
    const score = scoreOfYear(yRow, "wealth");
    const peak = best[0];
    const prep = hard[0];
    const peakBit = peak
      ? ` 특히 ${peak.month}월은 상대적으로 사업 참고 지수가 높은 달입니다${peak.wealthScore != null ? `(${peak.wealthScore}점)` : ""}.`
      : "";
    const sitBiz = resolveLifeSituation(reading, analysisYear);
    const start = Number(sitBiz?.asked?.startupMonth);
    const employed = sitBiz?.role === "employee" || sitBiz?.mode === "switching";
    const inventedExit = /퇴사|그만두/.test(String(concernText || ""));
    const extra = inventedExit
      ? " 적어 주신 퇴사 계획을 기준으로, 손익분기점 숫자와 첫 거래 한 건을 먼저 적으세요."
      : "";
    const startRow = (yearPack?.months || []).find((m) => Number(m.month) === start);
    const startScore = startRow ? Number(startRow.wealthScore ?? startRow.score) : null;
    const peakScore = peak != null ? Number(peak.wealthScore ?? peak.score) : null;
    const prepMonths = (yearPack?.months || [])
      .filter((m) => Number(m.month) < start)
      .map((m) => `${m.month}월`)
      .join("·");
    const head =
      start >= 1 && start <= 12
        ? `${analysisYear}년 ${start}월 사업전환을 계획하고 계시군요.${
            score != null && Number.isFinite(startScore)
              ? ` ${analysisYear}년 전체 사업 참고 지수는 ${score}점이며, ${start}월은 ${startScore}점으로 상대적으로 준비와 점검이 더 필요한 시기입니다.`
              : ""
          } 그렇다고 사업을 포기하거나 무조건 미루라는 의미는 아닙니다.${
            prepMonths
              ? ` ${prepMonths}에 사업자금과 거래처, 예상 매출 및 초기 운영비를 충분히 검토하고 준비된 범위에서 도전해 보세요.`
              : ""
          }${
            peak && Number(peak.month) !== start && Number.isFinite(peakScore)
              ? ` ${peak.month}월은 사업 참고 지수가 ${peakScore}점으로 올해 상대적으로 좋은 흐름입니다.${
                  Number(peak.month) > start
                    ? ` ${start}월에 사업을 시작하신다면 ${peak.month}월에는 고객 확보와 영업 활동에 적극적으로 노력해 보시는 것이 좋겠습니다.`
                    : ""
                }`
              : ""
          }`
        : employed && /전환|창업|개업/.test(String(concernText || ""))
          ? `${analysisYear}년은 현재 직장과 앞으로의 사업 계획을 구분해 읽습니다. 전환 시기는 적어 주신 내용만 따릅니다.${peakBit}`
          : `${analysisYear}년은 새로운 사업을 준비하고 도전해 볼 만한 흐름으로 해석됩니다.${peakBit}${
              prep
                ? ` ${prep.month}월에는 사업자금과 거래처, 예상 매출을 충분히 점검하고 준비가 갖춰졌다면 자신감을 가지고 도전해 보세요.`
                : ` ${scoreCounsel(score, { voice: "business", slot: "answer", seed: analysisYear }).line}`
            }${extra}`;
    return [
      `핵심 답: ${head}`,
      score != null
        ? `계산 근거: ${analysisYear}년 재물·사업 관련 ${score}점(${levelOfYear(yRow, "wealth") || yRow?.level || "—"}) · 종합 ${yRow?.score ?? "—"}점.`
        : "",
      best.length
        ? `시기별 대응 · ${axisLabel}상 비교적 열린 달: ${best.map((m) => `${m.month}월(${m.wealthScore ?? m.score ?? "—"})`).join("·")}. 이 달에 준비한 거래·홍보를 한 가지씩 이어 가세요.`
        : "",
      hard.length
        ? `시기별 대응 · 준비와 점검을 더할 달: ${hard.map((m) => `${m.month}월`).join("·")}. 계약서와 현금흐름표를 같은 날에 몰아넣지 말고, 고정비부터 맞춰 보세요.`
        : "",
    ].filter(Boolean);
  }

  if (topic.topicId === "career") {
    const score = scoreOfYear(yRow, "career");
    const overall =
      yearPack?.score != null ? yearPack.score : yRow?.score;
    const overallLevel = yearPack?.level || yRow?.level || "—";
    if (isCreativeTopic(topic)) {
      const writeMonths = best.slice(0, 2).map((m) => `${m.month}월`).join("·") || "—";
      const submitMonths = best.slice(0, 3).map((m) => `${m.month}월`).join("·") || "—";
      const polishMonths = hard.slice(0, 2).map((m) => `${m.month}월`).join("·") || "—";
      const boundary = wantsYearBoundaryCompare(concernText)
        ? buildYearBoundaryCompare(reading, analysisYear, topic.topicId)
        : "";
      return [
        `핵심 답: ${analysisYear}년 시나리오·작품은 ‘언제 채택될까’보다, 작성·수정으로 완성도를 올리는 달과 제작사 제출·피드백을 받는 달을 나누는 해가 맞습니다. 실제 마감일과 작품 완성도를 우선하시고, 장면을 하나씩 완성해 보세요.`,
        score != null
          ? `명리 근거: ${analysisYear}년 창작·성과 참고 지수 ${score}점(${levelOfYear(yRow, "career") || yRow?.level || "—"}) · 종합 세운 ${overall ?? "—"}점(${overallLevel}). 원국·대운·세운·월운의 표현·성과 흐름을 집필·제출 일정 참고로만 읽습니다.`
          : `명리 근거: 원국·대운·세운·월운의 표현·성과 지수를 시나리오 작성·제출 일정 참고로만 읽습니다.`,
        best.length
          ? `시나리오 작성·수정에 비교적 힘이 실리는 달: ${writeMonths}. 초고·장면 확장·개고를 이 달에 몰아 두면 진도가 납니다.`
          : "",
        best.length
          ? `제작사 제출·피칭·피드백을 참고할 달: ${submitMonths}. 완성도 체크리스트(주제·인물·갈등·결말)를 통과한 뒤에만 일정을 넣으세요.`
          : "",
        hard.length
          ? `수정·휴식에 둘 달: ${polishMonths}. 새 제출보다 기존 원고 점검·피드백 반영·구성 정리에 두세요.`
          : "",
        boundary,
      ].filter(Boolean);
    }
    const stage = lifeStage({ role: reading.profile?.role, concern: concernText });
    const openMonths = best.map((m) => `${m.month}월(${m.careerScore ?? m.score ?? "—"})`).join("·");
    const slowMonths = hard.map((m) => `${m.month}월(${m.careerScore ?? m.score ?? "—"})`).join("·");
    const cautious = score != null && score < 62;
    const scoreLine =
      score != null
        ? `계산 근거: ${analysisYear}년 직장 전용 ${score}점(${levelOfYear(yRow, "career") || yRow?.level || "—"}) · 종합 세운 ${overall ?? "—"}점(${overallLevel}).`
        : "";
    let core = cautious
      ? `핵심 답: ${analysisYear}년 직장 참고 지수는 서두르기보다 맡은 성과와 인간관계를 정리하신 뒤 다음을 보시면 됩니다. ${scoreCounsel(score, { voice: "workplace", slot: "answer", seed: analysisYear }).line}`
      : `핵심 답: ${analysisYear}년에는 역할이 보이기 쉬운 달에 보고와 업무 성과를 하나씩 맞추시면 됩니다. ${scoreCounsel(score, { voice: "workplace", slot: "answer", seed: analysisYear }).line}`;
    let openAct = best.length
      ? `시기별 대응 · 추진하기 좋은 달: ${openMonths}. ${namedMonthsClause(openMonths)} 보고나 준비 중 하나만 잡으세요.`
      : "";
    let slowAct = hard.length
      ? `시기별 대응 · 속도를 낮출 달: ${slowMonths}. ${namedMonthsClause(slowMonths)} 새 지원보다 맡은 일을 마무리하세요.`
      : "";
    if (stage === "retiree" || stage === "left") {
      core = `핵심 답: ${analysisYear}년은 회사 안의 일과 평가를 전제로 읽지 않습니다. 하루 생활과 다음 준비의 속도를 나누시면 됩니다. ${scoreCounsel(score, { voice: "left", slot: "answer", seed: analysisYear }).line}`;
      openAct = best.length
        ? `시기별 대응 · 추진하기 좋은 달: ${openMonths}. ${namedMonthsClause(openMonths)} 하루 일과 하나와 다음 준비 하나만 적으세요.`
        : "";
      slowAct = hard.length
        ? `시기별 대응 · 속도를 낮출 달: ${slowMonths}. ${namedMonthsClause(slowMonths)} 새 일정 대신 숨 고를 시간과 이미 시작한 정리만 하세요.`
        : "";
    } else if (stage === "seeker") {
      core = `핵심 답: ${analysisYear}년 취업은 채용정보·이력서·경력·면접·자격 준비를 보는 해입니다. ${scoreCounsel(score, { voice: "hiring", slot: "answer", seed: analysisYear }).line} 관심 공고에 맞춰 적극 지원하시면 만남의 문이 열립니다.`;
      openAct = best.length
        ? `시기별 대응 · 추진하기 좋은 달: ${openMonths}. ${namedMonthsClause(openMonths)} 관심 공고의 서류를 다듬고 면접 일정에 적극 도전해 보세요.`
        : "";
      slowAct = hard.length
        ? `시기별 대응 · 준비와 점검이 필요한 달: ${slowMonths}. ${namedMonthsClause(slowMonths)} 서류 한 건의 부족한 점을 보완하고 꾸준히 도전해 보세요.`
        : "";
    } else if (stage === "owner") {
      core = `핵심 답: ${analysisYear}년은 가게의 역할과 손님, 고정비를 보는 해입니다. ${scoreCounsel(score, { voice: "business", slot: "answer", seed: analysisYear }).line} 숫자를 맞추시면 운영이 안정됩니다.`;
      openAct = best.length
        ? `시기별 대응 · 추진하기 좋은 달: ${openMonths}. ${namedMonthsClause(openMonths)} 손님 반응이나 고정비 중 하나만 점검하세요.`
        : "";
      slowAct = hard.length
        ? `시기별 대응 · 속도를 낮출 달: ${slowMonths}. ${namedMonthsClause(slowMonths)} 확장이나 채용보다 지금 나가는 돈을 보세요.`
        : "";
    }
    return [
      core,
      scoreLine,
      textOfYear(yRow, "career", reading) ? `${analysisYear}년 일의 흐름: ${textOfYear(yRow, "career", reading)}` : "",
      openAct,
      slowAct,
    ].filter(Boolean);
  }

  if (topic.topicId === "health") {
    return [
      "핵심 답: 건강은 생활 리듬·휴식의 참고로만 읽습니다. 증상·치료·회복은 반드시 의료 전문가의 판단을 따르며, 운세가 회복을 보장하지 않습니다.",
      best.length
        ? `시기별 대응 · 리듬을 잡기 쉬운 달: ${best.map((m) => `${m.month}월`).join("·")}. 수면·식사 규칙을 이 달에 고정하세요.`
        : "",
      hard.length
        ? `시기별 대응 · 페이스를 낮출 달: ${hard.map((m) => `${m.month}월`).join("·")}. 일정을 하나 줄이는 것이 개운입니다.`
        : "",
    ].filter(Boolean);
  }

  const item = packItem(reading, topic.topicId);
  const forecast = forecastRow(reading, topic.topicId);
  const score = scoreOfYear(yRow, TOPIC_AXIS[topic.topicId] || "overall");
  return [
    `핵심 답: ${item?.summary || forecast?.summary || `${analysisYear}년 「${topic.title}」은 준비와 점검을 우선하는 흐름으로 읽습니다.`}`,
    score != null
      ? `계산 근거: ${analysisYear}년 ${axisLabel} ${score}점(${levelOfYear(yRow, TOPIC_AXIS[topic.topicId] || "overall") || yRow?.level || "—"}) · 종합 ${yRow?.score ?? "—"}점.`
      : "",
    best.length
      ? `시기별 대응 · 비교적 열린 달: ${best.map((m) => `${m.month}월`).join("·")}.`
      : "",
    hard.length
      ? `시기별 대응 · 속도를 낮출 달: ${hard.map((m) => `${m.month}월`).join("·")}.`
      : "",
  ].filter(Boolean);
}

function buildCoreForTopic(reading, analysisYear, topic, yearPack, windowYears, concernText = "") {
  const lines = [...buildDirectAnswer(reading, analysisYear, topic, yearPack, windowYears, concernText)];
  const cap = topic.topicId === "wealth" ? 14 : 8;
  return lines.filter(Boolean).slice(0, cap);
}

function buildPage1(reading, analysisYear, topics, yearPack, windowYears, concernText = "") {
  const name = reading.displayName || "고객";
  const chart = reading.chart;
  const cycle = cycleForYear(chart.daYun?.cycles, analysisYear);
  const lines = {
    conclusion: [],
    situation: [],
  };

  const wealthLead = topics.some((t) => t.topicId === "wealth");
  // 질문에 대한 직답을 가장 먼저. 재물 질문이면 노후 주제 중복 직답을 붙이지 않음.
  for (const topic of topics) {
    if (wealthLead && topic.topicId === "retirement") continue;
    const core = buildCoreForTopic(reading, analysisYear, topic, yearPack, windowYears, concernText);
    if (topics.filter((t) => !(wealthLead && t.topicId === "retirement")).length > 1) {
      lines.conclusion.push(`【${topic.title}】`);
    }
    core.forEach((c) => lines.conclusion.push(c));
  }

  const creative = topics.some((t) => isCreativeTopic(t));
  if (!creative) {
    const ctx = buildVoiceContext(
      reading,
      analysisYear,
      yearPack,
      cycle ? `${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년)` : "",
      concernText,
    );
    lines.basis = basisLines(topics, ctx);
    lines.situation = situationLines(topics, ctx);
    lines.halves = halfLines(topics, ctx);
    lines.pace = paceChoiceLines(topics, ctx);
    return lines;
  }

  lines.conclusion.push(
    `${name} 님 질문은 ${analysisYear}년 기준 준비·점검의 참고로 읽습니다. 단정적 예언이 아닙니다.`,
  );

  const sit = [];
  sit.push(
    creative
      ? "지금 위치는 시나리오·작품 창작 일정 관점에서 읽습니다."
      : `지금 위치는 ${roleLabel(reading)} 관점에서 읽습니다.`,
  );
  if (cycle) {
    sit.push(
      `${analysisYear}년이 속하는 큰 흐름(대운)은 ${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년)입니다.`,
    );
  }
  const ys = yongsinBundle(chart);
  if (ys.hee !== "—") {
    sit.push(
      creative
        ? `집필에 들이면 도움이 되는 기운은 ${favorBundlePhrase(ys.hee)}, 과하면 부담이 되는 기운은 ${favorBundlePhrase(ys.gi)} 쪽입니다.`
        : `들이면 도움이 되는 기운은 ${favorBundlePhrase(ys.hee)}, 과하면 부담이 되는 기운은 ${favorBundlePhrase(ys.gi)} 쪽입니다.`,
    );
  }
  sit.push(
    creative
      ? "아래 달·해 순위는 창작·작품 참고 지수로만 매겼으며, 시나리오 작성·수정·제출 일정에만 연결합니다."
      : "아래 달·해 순위는 질문 주제 전용 지수로만 매겼으며, 일반 운세 문장을 다시 붙여 넣지 않습니다.",
  );
  lines.situation = sit.slice(0, 4);
  lines.pace = paceChoiceLines(topics, {
    months: yearPack?.months || [],
    concern: concernText,
    year: analysisYear,
    name: reading.displayName || "고객",
    role: reading.profile?.role || "",
    status: reading.profile?.status || "",
    chart: reading.chart || {},
  });

  return lines;
}

function buildPage2(reading, analysisYear, topics) {
  const yearPack = reading.yearFortune?.byYear?.[analysisYear];
  const primary = topics[0];
  const topicId = primary?.topicId || "newyear";
  const creative = isCreativeTopic(primary);
  if (!creative) {
    const cycle = cycleForYear(reading.chart?.daYun?.cycles, analysisYear);
    const ctx = buildVoiceContext(
      reading,
      analysisYear,
      yearPack,
      cycle ? `${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년)` : "",
      reading.concern || reading.concernAdvice?.concern || "",
    );
    return monthPack(topics, ctx);
  }
  const axisLabel = topicAxisLabel(topicId, creative);
  const months = [...(yearPack?.months || [])].sort((a, b) => Number(a.month) - Number(b.month));
  const ranked = yearPack?.months ? sortMonthsByTopic(yearPack.months, topicId) : [];
  const best = ranked.slice(0, 3);
  const hard = [...ranked]
    .reverse()
    .filter((m) => !best.some((b) => Number(b.month) === Number(m.month)))
    .slice(0, 3);
  const bestSet = new Set(best.map((m) => Number(m.month)));
  const hardSet = new Set(hard.map((m) => Number(m.month)));

  const intro = yearPack
    ? creative
      ? `${analysisYear}년 1~12월은 「${primary?.title || "창작·작품·성과"}」 ${axisLabel}(창작·작품 참고 지수)로 읽습니다. 작성·수정에 힘이 실리는 달과 제작사 제출·피드백을 미룰 달을 나누어, 장면을 하나씩 완성해 보세요.`
      : `${analysisYear}년 1~12월은 「${primary?.title || "종합"}」 ${axisLabel}로 읽습니다. 아래 기회·주의 달은 모두 같은 ${axisLabel} 순위이며, 종합 월운(전체 점수)과 섞지 않았습니다. 지수는 참고 지표일 뿐 사건 발생을 뜻하지 않습니다.`
    : `${analysisYear}년 월운 데이터가 없어 임의로 달을 만들지 않았습니다.`;

  const monthLines = [];
  months.forEach((m) => {
    const tag = bestSet.has(Number(m.month))
      ? creative
        ? "작성·제안에 가까운 달"
        : "기회에 가까운 달"
      : hardSet.has(Number(m.month))
        ? creative
          ? "수정·휴식에 둘 달"
          : "속도를 낮출 달"
        : "흐름 점검";
    if (creative) {
      const practice = bestSet.has(Number(m.month))
        ? "초고·개고 진도"
        : hardSet.has(Number(m.month))
          ? "제출 보류·피드백 반영"
          : "하루 장면만 완결";
      const advice = creativeMonthAdvice(m, tag);
      monthLines.push(`${m.month}월(${m.level || "—"}) · ${tag} — ${advice} · ${practice}`);
      return;
    }
    const tip = monthTip(m, topicId, false) || m.summary || "";
    const practice =
      topicId === "wealth" || topicId === "business"
        ? bestSet.has(Number(m.month))
          ? "입금·장부 맞추기"
          : hardSet.has(Number(m.month))
            ? "신규 빚보다 상환 점검"
            : "고정비·수입 메모"
        : topicId === "career" || topicId === "retirement"
          ? bestSet.has(Number(m.month))
            ? "성과·역할 한 줄"
            : hardSet.has(Number(m.month))
              ? "범위 정리·속도 조절"
              : "할 일 하나 확정"
          : bestSet.has(Number(m.month))
            ? "중요 약속 짧게"
            : hardSet.has(Number(m.month))
              ? "결정은 하루 미루기"
              : "일정만 가볍게 점검";
    monthLines.push(`${m.month}월(${m.level || "—"}) · ${tag} — ${completeTip(tip, 200)} · ${practice}`);
  });

  // 가이드는 같은 주제 지수로 맞춘 문장만 — 창작 질문에는 일반 이직 가이드를 붙이지 않음
  const guideId =
    creative
      ? null
      : topicId === "career" || topicId === "business" || topicId === "retirement"
        ? "job"
        : topicId === "wealth"
          ? "money"
          : topicId === "health"
            ? "health"
            : ["marriage", "family", "compatibility", "children"].includes(topicId)
              ? "people"
              : null;
  const guide = (yearPack?.guides || []).find((g) => g.id === guideId);
  if (guide?.answer && !isOffTopicLine(guide.answer, topics)) {
    const g = String(guide.answer).trim();
    const cautionOk =
      !guide.cautionMonth ||
      hardSet.has(Number(guide.cautionMonth)) ||
      bestSet.has(Number(guide.targetMonth));
    if (g && cautionOk) {
      monthLines.push(`${axisLabel} 요약: ${completeTip(g, 240)}`);
    }
  }
  if (creative && best.length) {
    monthLines.push(
      `창작 일정 요약: 시나리오 작성·수정은 ${best
        .slice(0, 2)
        .map((m) => `${m.month}월`)
        .join("·")}에 진도를 두고, 제작사 제출·피드백은 완성도가 오른 뒤에만 잡으세요. 장면을 하나씩 완성해 보시면 다음 만남이 열립니다.`,
    );
  }

  return { intro, monthLines, best, hard, axisLabel };
}

function buildPage3(reading, analysisYear, topics, horizon) {
  if (!topics.some((t) => isCreativeTopic(t))) {
    const yearPack = reading.yearFortune?.byYear?.[analysisYear];
    const cycle = cycleForYear(reading.chart?.daYun?.cycles, analysisYear);
    const ctx = buildVoiceContext(
      reading,
      analysisYear,
      yearPack,
      cycle ? `${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년)` : "",
      reading.concern || reading.concernAdvice?.concern || "",
    );
    const windowYears = yearsInWindow(reading.tenYear?.years, analysisYear, horizon);
    return outlookPack(topics, windowYears, ctx, horizon);
  }
  const axis = TOPIC_AXIS[topics[0]?.topicId] || "overall";
  const windowYears = yearsInWindow(reading.tenYear?.years, analysisYear, horizon);
  const summary = buildWindowSummary(windowYears, axis, analysisYear, horizon);

  const ranked = [...windowYears]
    .map((y) => ({ y, s: scoreOfYear(y, axis) }))
    .filter((x) => x.s != null)
    .sort((a, b) => b.s - a.s);
  const oppRows = ranked.slice(0, 3);
  const oppYears = new Set(oppRows.map((x) => x.y.year));
  const cautionRows = [...ranked]
    .reverse()
    .filter((x) => !oppYears.has(x.y.year))
    .slice(0, 3);

  const creativePrimary = isCreativeTopic(topics[0]);
  const opportunities = oppRows.map((x) => {
    const tip = creativePrimary ? "" : textOfYear(x.y, axis, reading);
    const lv = levelOfYear(x.y, axis) || x.y.level;
    const rel = isCautiousLevel(lv)
      ? `${horizon}년 구간 안에서의 상대적 상위(등급명은 신중해도 ‘덜 무거운 해’)`
      : "구간 안 상대적 상위";
    const body = creativePrimary
      ? "시나리오 완성·개고·제출 준비가 붙기 쉬운 해로 읽습니다. 마감일과 완성도를 맞춰 한 장면씩 밀어 보세요."
      : tip || "준비·점검이 붙기 쉬운 해로 읽습니다.";
    return `${x.y.year}년 ${x.y.gzLabel || ""} · ${lv} · ${rel} — ${body}`;
  });

  const cautions = cautionRows.map((x) => {
    const lv = levelOfYear(x.y, axis) || x.y.level;
    return creativePrimary
      ? `${x.y.year}년 ${x.y.gzLabel || ""} · ${lv} · 구간 안 상대적 하위 — 새 제출보다 개고·피드백·휴식에 두는 해가 맞습니다.`
      : `${x.y.year}년 ${x.y.gzLabel || ""} · ${lv} · 구간 안 상대적 하위 — 새 판보다 정리·점검·휴식이 이득인 해로 읽습니다.`;
  });

  const actions = [];
  const primary = topics[0];
  const item = primary ? packItem(reading, primary.topicId) : null;
  // 창작 질문에는 카탈로그 직업·진학 액션을 넣지 않음
  if (!isCreativeTopic(primary) && item?.actions?.length) {
    item.actions
      .filter((a) => !isOffTopicLine(a, topics))
      .filter((a) => filterYearsMentioned(a, analysisYear, horizon))
      .slice(0, 2)
      .forEach((a) => actions.push(a));
  }

  if (isCreativeTopic(primary)) {
    actions.push(
      "이번 주, 시나리오의 ‘오늘 쓸 장면 하나·고칠 장면 하나’만 메모에 적으세요. 분량보다 완결된 장면이 우선입니다.",
    );
    actions.push(
      "제작사 제출·피칭은 실제 마감일과 완성도 체크리스트(주제·인물·갈등·결말)를 통과한 뒤에만 달력에 올리세요. 장면을 하나씩 완성해 보시면 다음 만남이 열립니다.",
    );
    actions.push(
      "피드백은 한 번에 하나만 반영하고, 지수가 낮은 달에는 새 제출보다 개고·구성 정리·휴식에 두세요.",
    );
  } else if (primary?.topicId === "wealth") {
    actions.push(
      "이번 주, 수입·고정비·빚 상환액을 한 장에 적어 ‘남은 돈’을 먼저 확인하세요. 큰 투자나 보증은 하루 미루는 편이 안전합니다.",
    );
    actions.push(
      "청구·정산·상환 날짜를 달력에 옮기고, 재물 지수가 낮은 달에는 신규 대출보다 기존 빚 줄이기에 집중하세요. 나가는 돈부터 맞춰 보시면 숨이 트입니다.",
    );
  } else if (primary?.topicId === "business") {
    actions.push("매출보다 입금일·미수금·고정비를 같은 메모에 두고, ‘통장에 들어왔다’를 기준으로 보세요.");
  } else if (primary?.topicId === "career") {
    actions.push("이번 주 안에 맡은 역할·성과·자격 중 하나를 한 줄로 남겨 두면, 다음 선택이 또렷해집니다.");
  } else if (primary?.topicId === "children") {
    actions.push(
      "자녀와 함께 ‘관심 분야 3개·준비물 1개’만 짧게 적어 보세요. 부모의 조급함보다 자녀의 리듬이 먼저입니다.",
    );
  } else if (primary?.topicId === "health") {
    actions.push(
      "수면·식사 시간·가벼운 걷기 중 하나만 이번 주 규칙으로 정하세요. 증상은 운세가 아니라 의료진과 상의하세요.",
    );
  }

  if (opportunities[0] && !isCreativeTopic(primary)) {
    actions.push(
      `${analysisYear}~${analysisYear + horizon - 1}년 안에서 상대적으로 열린 해에는 목표를 하나로 좁히고, 그 전 해부터 서류·장부·관계를 쌓아 두세요.`,
    );
  } else if (opportunities[0] && isCreativeTopic(primary)) {
    actions.push(
      `${analysisYear}~${analysisYear + horizon - 1}년 안에서 상대적으로 열린 해에는 작품 한 편을 끝까지 완성하는 목표만 두고, 그 전 해부터 개고·피드백을 쌓아 두세요.`,
    );
  }

  const ys = yongsinBundle(reading.chart);
  if (ys.hee !== "—" && !isCreativeTopic(primary)) {
    actions.push(
      `도움이 되는 기운(${favorBundlePhrase(ys.hee)})을 들이는 작은 규칙 하나를 이번 주 메모에 적어 보세요.`,
    );
  } else if (ys.hee !== "—" && isCreativeTopic(primary)) {
    actions.push(
      `도움이 되는 기운(${favorBundlePhrase(ys.hee)})을 책상·조명·짧은 산책처럼 창작 루틴에 하나만 들이세요.`,
    );
  }

  const uniqueActions = [...new Set(actions.map((a) => String(a || "").trim()).filter(Boolean))].slice(
    0,
    6,
  );

  const name = reading.displayName || "고객";
  const topic = topics.map((t) => t.title).join(" · ") || "삶의 흐름";
  const openYear = oppRows[0]?.y?.year;
  const yeonhwa = isCreativeTopic(primary)
    ? [
        `${withHonorific(name)}, 남겨 주신 시나리오·작품 질문은 이미 ‘쓰고 싶은 마음’이 나침반이 되어 있다는 뜻입니다. 조급함보다, 한 장면을 끝까지 밀고 가려는 성실함이 먼저입니다.`,
        `${analysisYear}~${analysisYear + horizon - 1}년은 언제 쓰고 언제 고치고 언제 제출하면 좋은지를 알려 드립니다. 완성도를 쌓으시면 제출의 문이 열립니다.`,
        openYear
          ? `비교적 열린 해(${openYear}년)에는 작품 한 편의 완성도를 목표로 삼고, 그 전 해부터 개고와 피드백을 쌓으세요. 오늘 쓸 장면 하나만 고르시면 그 한 장이 모여 작품이 됩니다.`
          : "오늘 쓸 수 있는 장면 하나만 고르시면, 그 한 장이 모여 작품이 됩니다.",
        "마음이 급할수록 수면과 한 끼, 그리고 ‘오늘은 여기까지’라는 마감을 지키세요. 몸이 안정되면 문장이 맑아지고, 맑은 문장이 곧 가장 가까운 개운입니다.",
        `연화선생의 종합 조언: ${withHonorific(name)}의 시나리오는 ‘빠른 제출’이 아니라 ‘믿을 수 있는 완성도’에서 힘을 얻습니다. 실제 마감일을 달력에 먼저 적고, 그 전에 인물·갈등·결말만은 스스로 통과할 수 있게 다듬으세요. 오늘 고칠 장면 하나만 선택하시면 작품이 앞으로 나아갑니다.`,
      ]
    : [
        `${withHonorific(name)}, 남겨 주신 한 줄은 이미 마음이 가리키는 나침반입니다. 「${topic}」에 대한 궁금함은 조급함이 아니라, 더 단단히 살고 싶다는 신호로 읽습니다.`,
        `${analysisYear}~${analysisYear + horizon - 1}년은 언제 준비하고 언제 쉬면 좋은지를 알려 드립니다. 가벼운 해에는 도전하고, 무거운 해에는 부족한 부분을 보완하시면 됩니다.`,
        openYear
          ? `비교적 열린 해(${openYear}년)에는 목표를 하나로 좁히고 그 전 해부터 서류·장부·관계를 쌓으세요. 오늘 할 작은 일 하나만 고르시면 그 한 걸음이 모여 물줄기가 됩니다.`
          : "오늘 할 수 있는 작은 일 하나만 고르시면, 그 한 걸음이 모여 물줄기가 됩니다. 건강 회복은 의료진 판단을 따르세요.",
        "마음이 급할수록 수면과 한 끼를 지키세요. 몸이 안정되면 판단이 맑아지고, 맑은 판단이 곧 가장 가까운 개운입니다.",
      ];

  return {
    rangeLabel: `${analysisYear}~${analysisYear + horizon - 1}년`,
    summary,
    opportunities,
    cautions,
    actions: uniqueActions,
    yeonhwa,
  };
}

/**
 * @returns {null | object}
 */
export function buildConcernDeepContent(reading, analysisYear) {
  const concern = sanitizeConcern(reading?.concernAdvice?.concern || reading?.concern || "");
  if (!concern) return null;

  const year =
    Number.isFinite(Number(analysisYear)) && Number(analysisYear) >= 1900
      ? Number(analysisYear)
      : Number(reading?.analysisYear ?? reading?.yearFortune?.defaultYear) || new Date().getFullYear();

  const topics = expandConcernTopics(concern, matchConcernTopics(concern, { limit: 3 }), {
    role: reading?.profile?.role || "",
    concern,
  });
  const horizon = 5;
  const yearPack = reading.yearFortune?.byYear?.[year] || null;
  const windowYears = yearsInWindow(reading.tenYear?.years, year, horizon);

  const page1 = buildPage1(reading, year, topics, yearPack, windowYears, concern);
  const page2 = buildPage2(reading, year, topics);
  const page3 = buildPage3(reading, year, topics, horizon);
  const healthElement = topics.some((topic) => topic.topicId === "health")
    ? buildHealthElementReading(reading.chart, {
        year,
        tenYears: reading.tenYear?.years || [],
        months: yearPack?.months || [],
      })
    : null;

  const wealthDeep = isWealthConcern(reading) ? buildWealthCounselDeep(reading, year) : null;

  return {
    concern,
    topics,
    wealthDeep,
    analysisYear: year,
    horizon,
    page1,
    page2,
    page3,
    coreAnswer: page1.conclusion,
    originSynthesis: page1.situation,
    halves: page1.halves || [],
    pace: page1.pace || [],
    healthElement,
    monthly: {
      intro: page2.intro,
      lines: page2.monthLines,
      best: page2.best,
      hard: page2.hard,
      axisLabel: page2.axisLabel,
      bestNote: page2.bestNote || "",
      hardNote: page2.hardNote || "",
      note: page2.note || "",
    },
    outlook: {
      rangeLabel: page3.rangeLabel,
      summary: page3.summary,
      yearFlow: page3.yearFlow || [],
      opportunities: page3.opportunities,
      cautions: page3.cautions,
    },
    actions: page3.actions,
    yeonhwa: page3.yeonhwa,
  };
}

export function hasConcernDeepSection(reading) {
  return Boolean(sanitizeConcern(reading?.concernAdvice?.concern || reading?.concern || ""));
}
