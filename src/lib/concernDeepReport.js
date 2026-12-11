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
import { isRetiredRole, isSeekingRole, isBusinessRole } from "./economyProfile.js";
import { displayDaYunLabel, isPreDaYunCycle } from "./lifeStages.js";
import { favorBundlePhrase } from "./plainTerms.js";
import { plainGuestName } from "./guestName.js";

/** PDF·화면 공통 제목 — 질문이 있을 때만 페이지 생성 */
export const CONCERN_CUSTOM_TITLE = "가장 궁금한 질문에 대한 맞춤 풀이";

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

function textOfYear(row, axis) {
  if (!row) return "";
  if (axis === "wealth") return row.wealth?.text || "";
  if (axis === "career") return row.career?.text || "";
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
  return [...(months || [])].sort((a, b) => (b[field] || 0) - (a[field] || 0));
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
      return `올해 말(${analysisYear}년 11~12월, 지수 평균 ${lateAvg})이 내년 초(${analysisYear + 1}년 1~3월, 평균 ${earlyAvg})보다 작성·마감 페이스에 비교적 유리합니다. 연말에는 개고·완성도 점검, 연초에는 여유를 두고 제출을 검토하세요. 채택은 단정하지 않으며 실제 마감일과 완성도가 우선입니다.`;
    }
    if (earlyAvg >= lateAvg + 3) {
      return `내년 초(${analysisYear + 1}년 1~3월, 지수 평균 ${earlyAvg})가 올해 말(${analysisYear}년 11~12월, 평균 ${lateAvg})보다 제출·제안 페이스에 비교적 유리합니다. 연말에는 초고·개고를 쌓고, 연초에 완성도를 본 뒤 제작사 제출을 검토하세요. 채택은 단정하지 않습니다.`;
    }
    return `올해 말(평균 ${lateAvg})과 내년 초(평균 ${earlyAvg}) 지수는 큰 차이가 없습니다. 시기를 가르기보다 실제 마감일과 작품 완성도(주제·인물·갈등·결말)를 기준으로 제출 여부를 정하세요. 채택·흥행은 단정하지 않습니다.`;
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
  if (reading.profile?.roleLabel && role && role !== "general") {
    return reading.profile.roleLabel;
  }
  if (role === "owner" || role === "self_employed") return "사업·자영업";
  if (role === "seeker" || role === "job_change") return "구직·이직 준비";
  if (role === "retiree") return "은퇴 후 생활";
  if (role === "homemaker") return "가정·돌봄";
  if (role === "freelance") return "프리랜서·독립 업무";
  if (role === "student") return "학업";
  if (role === "employee") return "직장·일";
  if (role === "undisclosed") return "직업 미특정";
  return "일상·창작·개인활동";
}

/** 질문 원문은 데이터로만 취급 — 지시문·코드로 실행하지 않음 */
function concernAsData(text) {
  return sanitizeConcern(text);
}

function summarizeConcernCore(concern, topics) {
  const titles = topics.map((t) => t.title).filter(Boolean);
  if (titles.length) {
    return `질문의 핵심은 「${titles.join(" · ")}」 쪽으로 읽힙니다. 아래는 원국·대운·세운·선택하신 생활 상황을 맞춘 참고 풀이이며, 질문 문장을 지시로 실행하지 않습니다.`;
  }
  const clipped = String(concern || "").replace(/\s+/g, " ").trim().slice(0, 80);
  return clipped
    ? `질문의 핵심은 ‘${clipped}${String(concern).length > 80 ? "…" : ""}’에 가깝습니다. 주제 키워드가 분명하지 않아 원국·세운만으로 신중히 정리합니다.`
    : "질문의 핵심을 한 줄로 압축하기 어려워, 계산된 원국·세운·월운만으로 신중히 정리합니다.";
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
        ? `상대적으로 덜 무거운 해는 ${best.y.year}년(${lv})입니다. 등급 이름만 보면 신중해도, ${horizon}년 안에서는 준비가 붙기 쉬운 쪽에 가깝습니다.`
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
  const axis = TOPIC_AXIS[topic.topicId] || "overall";
  const yRow = windowYears.find((y) => Number(y.year) === Number(analysisYear));
  const ranked = yearPack?.months ? sortMonthsByTopic(yearPack.months, topic.topicId) : [];
  const best = ranked.slice(0, 3);
  const hard = [...ranked].reverse().slice(0, 3).filter((m) => !best.some((b) => Number(b.month) === Number(m.month)));
  const axisLabel = topicAxisLabel(topic.topicId, isCreativeTopic(topic));

  if (topic.topicId === "wealth") {
    const score = scoreOfYear(yRow, "wealth");
    const lines = [
      `핵심 답: ${analysisYear}년 금전·부채는 ‘한 번에 풀린다’보다 수입·고정 지출·상환액을 같은 장부에 올려 남는 돈을 먼저 보는 해가 맞습니다. 사주 점수만으로 빚 상환 성공을 보장하지 않습니다.`,
    ];
    if (score != null) {
      lines.push(
        `계산 근거: ${analysisYear}년 재물 전용 ${score}점(${levelOfYear(yRow, "wealth") || yRow?.level || "—"}) · 종합 세운 ${yRow?.score ?? "—"}점(${yRow?.level || "—"})과 구분해 읽습니다. 재물 전용이 종합보다 낮으면 돈 일정만 따로 속도를 낮추면 됩니다.`,
      );
    }
    if (best.length) {
      lines.push(
        `시기별 대응 · ${axisLabel} 기준 비교적 숨이 트이기 쉬운 달: ${best
          .map((m) => `${m.month}월(${m.wealthScore ?? m.score ?? "—"}점)`)
          .join("·")}. 청구·정산·회수 일정을 이 달에 맞춰 보세요.`,
      );
    }
    if (hard.length) {
      lines.push(
        `시기별 대응 · ${axisLabel} 기준 속도를 낮출 달: ${hard
          .map((m) => `${m.month}월(${m.wealthScore ?? m.score ?? "—"}점)`)
          .join("·")}. 신규 대출·보증보다 기존 상환·고정비 점검이 우선입니다.`,
      );
    }
    const wealthTip = textOfYear(yRow, "wealth");
    if (wealthTip) lines.push(`${analysisYear}년 돈의 온도: ${wealthTip}`);
    return lines;
  }

  if (topic.topicId === "business") {
    const score = scoreOfYear(yRow, "wealth");
    return [
      `핵심 답: 사업은 ‘언제 크게 터질지’보다 입금·미수·고정비가 안정되는 달을 먼저 보는 편이 실속을 남깁니다. 성패를 단정하지 않습니다.`,
      score != null
        ? `계산 근거: ${analysisYear}년 재물·사업 관련 ${score}점(${levelOfYear(yRow, "wealth") || yRow?.level || "—"}) · 종합 ${yRow?.score ?? "—"}점.`
        : "",
      best.length
        ? `시기별 대응 · ${axisLabel}상 비교적 열린 달: ${best.map((m) => `${m.month}월(${m.wealthScore ?? m.score ?? "—"})`).join("·")}. 확장·채용은 이 달에만 하나씩.`
        : "",
      hard.length
        ? `시기별 대응 · 속도를 낮출 달: ${hard.map((m) => `${m.month}월`).join("·")}. 계약서와 현금흐름표를 같은 날에 맞추지 마세요.`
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
        `핵심 답: ${analysisYear}년 시나리오·작품은 ‘언제 채택될까’보다, 작성·수정으로 완성도를 올리는 달과 제작사 제출·피드백을 받는 달을 나누는 해가 맞습니다. 채택·흥행을 단정하지 않으며, 실제 마감일과 작품 완성도를 우선하세요.`,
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
    const role = reading.profile?.role;
    if (isRetiredRole(role)) {
      return [
        `핵심 답: 은퇴·퇴직으로 입력하셨습니다. ${analysisYear}년은 승진·취업·이직보다 생활 리듬·가벼운 활동·건강 페이스로 읽습니다. 합격·승진을 적용하지 않습니다.`,
        score != null
          ? `계산 근거: ${analysisYear}년 활동·리듬 참고 ${score}점(${levelOfYear(yRow, "career") || yRow?.level || "—"}) · 종합 ${overall ?? "—"}점(${overallLevel}).`
          : "",
        best.length
          ? `시기별 대응 · 활동·정리가 비교적 수월한 달: ${best.map((m) => `${m.month}월`).join("·")}.`
          : "",
        hard.length
          ? `시기별 대응 · 무리한 일정을 미룰 달: ${hard.map((m) => `${m.month}월`).join("·")}.`
          : "",
      ].filter(Boolean);
    }
    const roleHint = isSeekingRole(role)
      ? "지금은 구직·서류·면접 페이스를 달력에 맞추는 해가 실속을 남깁니다."
      : isBusinessRole(role)
        ? "사업·자영업이라면 확장보다 역할·현금흐름·계약 범위를 먼저 적는 편이 안전합니다."
        : role === "employee"
          ? "직장 생활이라면 보고·평가·이직 서류 중 올해 손댈 항목을 하나만 고르는 편이 흔들림을 줄입니다."
          : "직장·사업으로 단정하지 않고, 창작·개인활동·학습·돌봄 중 올해 손댈 일·미룰 일을 하나씩만 달력에 옮기는 편이 흔들림을 줄입니다.";
    const cautious = score != null && score < 62;
    return [
      cautious
        ? `핵심 답: ${analysisYear}년 직장 전용 지수가 높지 않아, 급이직보다 역할·성과·자격 정리 후 이동을 검토하는 편이 맞습니다. 합격·승진을 보장하지 않습니다. ${roleHint}`
        : `핵심 답: ${analysisYear}년에는 역할·성과가 보이는 달에 이직·보고 일정을 맞추면 힘이 실립니다. 한 번의 이동이 모든 문제를 풀지는 않습니다. ${roleHint}`,
      score != null
        ? `계산 근거: ${analysisYear}년 직장 전용 ${score}점(${levelOfYear(yRow, "career") || yRow?.level || "—"}) · 종합 세운 ${overall ?? "—"}점(${overallLevel}).`
        : "",
      textOfYear(yRow, "career") ? `${analysisYear}년 일의 흐름: ${textOfYear(yRow, "career")}` : "",
      best.length
        ? `시기별 대응 · 비교적 열린 달: ${best.map((m) => `${m.month}월(${m.careerScore ?? m.score ?? "—"})`).join("·")}. 면접·보고·이직 서류는 이 달에.`
        : "",
      hard.length
        ? `시기별 대응 · 속도를 낮출 달: ${hard.map((m) => `${m.month}월`).join("·")}. 새 지원보다 포트폴리오·관계 정리.`
        : "",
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

function slimTopicSummary(summary) {
  const text = String(summary || "").trim();
  if (!text) return "";
  // 맞춤 심층에는 학과·입시 안내처럼 질문과 무관한 꼬리를 붙이지 않음
  const cut = text.split(/아래\s*[‘']?맞춤|진학·입시|학과·전공/)[0].trim();
  return cut.slice(0, 160);
}

function buildCoreForTopic(reading, analysisYear, topic, yearPack, windowYears, concernText = "") {
  const item = packItem(reading, topic.topicId);
  const lines = [...buildDirectAnswer(reading, analysisYear, topic, yearPack, windowYears, concernText)];

  // 창작 질문에는 일반 직업·학과 summary를 붙이지 않음
  if (!isCreativeTopic(topic) && (topic.topicId === "business" || topic.topicId === "career" || topic.topicId === "children")) {
    const slim = slimTopicSummary(item?.summary);
    if (slim && !isOffTopicLine(slim, [topic]) && !lines[0]?.includes(slim.slice(0, 16))) {
      lines.push(`추가 근거: ${slim}`);
    }
  }

  return lines.filter(Boolean).slice(0, 8);
}

function buildPage1(reading, analysisYear, topics, yearPack, windowYears, concernText = "") {
  const name = plainGuestName(reading.displayName);
  const chart = reading.chart;
  const cycle = cycleForYear(chart.daYun?.cycles, analysisYear);
  const lines = {
    conclusion: [],
    situation: [],
  };

  // 질문에 대한 직답을 가장 먼저
  for (const topic of topics) {
    const core = buildCoreForTopic(reading, analysisYear, topic, yearPack, windowYears, concernText);
    if (topics.length > 1) lines.conclusion.push(`【${topic.title}】`);
    core.forEach((c) => lines.conclusion.push(c));
  }

  const ids = new Set(topics.map((t) => t.topicId));
  if (ids.has("career") && (ids.has("marriage") || ids.has("compatibility"))) {
    const status = reading.profile?.status;
    const statusHint =
      status === "dating"
        ? "연애 중이라면 이직 준비와 관계 일정을 같은 주에 몰아넣지 마세요. 서류 달과 대화 달을 나누는 편이 갈등을 줄입니다."
        : status === "married"
          ? "기혼이라면 이직·근무 변화는 배우자 일정·가계부와 같은 달에 맞추는 편이 안전합니다."
          : "일과 인연을 동시에 물으셨다면, 한 달에는 직장 일정·다른 달에는 관계 약속만 올리는 식으로 힘을 나누세요.";
    lines.conclusion.push(`일과 인연을 함께 볼 때: ${statusHint}`);
  }

  lines.conclusion.push(
    `${name} 님 질문은 ${analysisYear}년 기준 준비·점검의 참고로 읽습니다. 단정적 예언이 아닙니다.`,
  );

  const sit = [];
  const creative = topics.some((t) => isCreativeTopic(t));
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
        ? `집필에 들이면 숨이 트이기 쉬운 기운은 ${favorBundlePhrase(ys.hee)}, 과하면 부담이 되는 기운은 ${favorBundlePhrase(ys.gi)} 쪽입니다.`
        : `들이면 숨이 트이기 쉬운 기운은 ${favorBundlePhrase(ys.hee)}, 과하면 부담이 되는 기운은 ${favorBundlePhrase(ys.gi)} 쪽입니다.`,
    );
  }
  sit.push(
    creative
      ? "아래 달·해 순위는 창작·작품 참고 지수로만 매겼으며, 시나리오 작성·수정·제출 일정에만 연결합니다."
      : "아래 달·해 순위는 질문 주제 전용 지수로만 매겼으며, 일반 운세 문장을 다시 붙여 넣지 않습니다.",
  );
  lines.situation = sit.slice(0, 4);

  return lines;
}

function buildPage2(reading, analysisYear, topics) {
  const yearPack = reading.yearFortune?.byYear?.[analysisYear];
  const primary = topics[0];
  const topicId = primary?.topicId || "newyear";
  const creative = isCreativeTopic(primary);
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
      ? `${analysisYear}년 1~12월은 「${primary?.title || "창작·작품·성과"}」 ${axisLabel}(창작·작품 참고 지수)로 읽습니다. 작성·수정에 힘이 실리는 달과 제작사 제출·피드백을 미룰 달을 나누며, 채택·성공을 단정하지 않습니다.`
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
        .join("·")}에 진도를 두고, 제작사 제출·피드백은 완성도가 오른 뒤에만 잡으세요. 채택은 단정하지 않습니다.`,
    );
  }

  return { intro, monthLines, best, hard, axisLabel };
}

function buildPage3(reading, analysisYear, topics, horizon) {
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
    const tip = creativePrimary ? "" : textOfYear(x.y, axis);
    const lv = levelOfYear(x.y, axis) || x.y.level;
    const rel = isCautiousLevel(lv)
      ? `${horizon}년 구간 안에서의 상대적 상위(등급명은 신중해도 ‘덜 무거운 해’)`
      : "구간 안 상대적 상위";
    const body = creativePrimary
      ? "시나리오 완성·개고·제출 준비가 붙기 쉬운 해로 읽습니다. 채택은 단정하지 않습니다."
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
      "제작사 제출·피칭은 실제 마감일과 완성도 체크리스트(주제·인물·갈등·결말)를 통과한 뒤에만 달력에 올리세요. 채택을 단정하지 않습니다.",
    );
    actions.push(
      "피드백은 한 번에 하나만 반영하고, 지수가 낮은 달에는 새 제출보다 개고·구성 정리·휴식에 두세요.",
    );
  } else if (primary?.topicId === "wealth") {
    actions.push(
      "이번 주, 수입·고정비·빚 상환액을 한 장에 적어 ‘남은 돈’을 먼저 확인하세요. 큰 투자나 보증은 하루 미루는 편이 안전합니다.",
    );
    actions.push(
      "청구·정산·상환 날짜를 달력에 옮기고, 재물 지수가 낮은 달에는 신규 대출보다 기존 빚 줄이기에 집중하세요. 상환 성공을 보장하지는 않습니다.",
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
      `숨이 트이기 쉬운 기운(${favorBundlePhrase(ys.hee)})을 들이는 작은 규칙 하나를 이번 주 메모에 적어 보세요.`,
    );
  } else if (ys.hee !== "—" && isCreativeTopic(primary)) {
    actions.push(
      `숨이 트이기 쉬운 기운(${favorBundlePhrase(ys.hee)})을 책상·조명·짧은 산책처럼 창작 루틴에 하나만 들이세요.`,
    );
  }

  const uniqueActions = [...new Set(actions.map((a) => String(a || "").trim()).filter(Boolean))].slice(
    0,
    6,
  );

  const name = plainGuestName(reading.displayName, "당신");
  const topic = topics.map((t) => t.title).join(" · ") || "삶의 흐름";
  const openYear = oppRows[0]?.y?.year;
  const yeonhwa = isCreativeTopic(primary)
    ? [
        `${name} 님, 남겨 주신 시나리오·작품 질문은 이미 ‘쓰고 싶은 마음’이 나침반이 되어 있다는 뜻입니다. 조급함보다, 한 장면을 끝까지 밀고 가려는 성실함이 먼저입니다.`,
        `${analysisYear}~${analysisYear + horizon - 1}년의 숫자는 채택·흥행을 약속하는 판결이 아니라, 언제 쓰고 언제 고치고 언제 제출하면 좋은지 알려 주는 날씨 예보에 가깝습니다.`,
        openYear
          ? `비교적 열린 해(${openYear}년)에는 작품 한 편의 완성도를 목표로 삼고, 그 전 해부터 개고와 피드백을 쌓으세요. 연화선생은 제작사 채택을 보장하지 않으니, 오늘 쓸 장면 하나만 고르시면 됩니다.`
          : "연화선생은 제작사 채택·공모 합격을 단정하거나 보장하지 않습니다. 오늘 쓸 수 있는 장면 하나만 고르시면, 그 한 장이 모여 작품이 됩니다.",
        "마음이 급할수록 수면과 한 끼, 그리고 ‘오늘은 여기까지’라는 마감을 지키세요. 몸이 안정되면 문장이 맑아지고, 맑은 문장이 곧 가장 가까운 개운입니다.",
        `연화선생의 종합 조언: ${name} 님의 시나리오는 ‘빠른 제출’이 아니라 ‘믿을 수 있는 완성도’에서 힘을 얻습니다. 실제 마감일을 달력에 먼저 적고, 그 전에 인물·갈등·결말만은 스스로 통과할 수 있게 다듬으세요. 채택 여부는 하늘의 단정이 아니라 작품과 타이밍의 만남이니, 오늘 고칠 장면 하나만 선택하시면 됩니다.`,
      ]
    : [
        `${name} 님, 남겨 주신 한 줄은 이미 마음이 가리키는 나침반입니다. 「${topic}」에 대한 궁금함은 조급함이 아니라, 더 단단히 살고 싶다는 신호로 읽습니다.`,
        `${analysisYear}~${analysisYear + horizon - 1}년의 숫자는 ‘운명이 정해졌다’는 판결이 아니라, 언제 준비하고 언제 쉬면 좋은지 알려 주는 날씨 예보에 가깝습니다.`,
        openYear
          ? `비교적 열린 해(${openYear}년)에는 목표를 하나로 좁히고 그 전 해부터 서류·장부·관계를 쌓으세요. 연화선생은 성공·상환을 보장하지 않으니, 오늘 할 작은 일 하나만 고르시면 됩니다.`
          : "연화선생은 성공·부채 상환·건강 회복을 단정하거나 보장하지 않습니다. 오늘 할 수 있는 작은 일 하나만 고르시면, 그 한 걸음이 모여 물줄기가 됩니다.",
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
 * 유료 PDF 8구성 — 질문·사주·선택 상황 반영. 질문 없으면 null.
 * 질문 원문은 데이터로만 사용(지시문 실행 금지).
 */
function buildEightSections(reading, year, topics, yearPack, windowYears, concern) {
  const chart = reading.chart || {};
  const name = plainGuestName(reading.displayName);
  const cycle = cycleForYear(chart.daYun?.cycles, year);
  const ys = yongsinBundle(chart);
  const page1 = buildPage1(reading, year, topics, yearPack, windowYears, concern);
  const page2 = buildPage2(reading, year, topics);
  const page3 = buildPage3(reading, year, topics, 5);
  const pillars = (chart.pillars || [])
    .map((p) => `${p.ganKo || ""}${p.zhiKo || ""}`)
    .filter(Boolean)
    .join(" · ");
  const moneyBit = reading.profile?.moneyFocusLabel
    ? `경제적 관심(선택): ${reading.profile.moneyFocusLabel}.`
    : "";
  const statusBit = reading.profile?.statusLabel
    ? `관계 상태(선택): ${reading.profile.statusLabel}.`
    : "";

  const coreLines = (page1.conclusion || []).filter((l) => !/단정적 예언/.test(l));
  const cautionLines = [
    ...(page3.cautions || []).slice(0, 3).map((l) => `흐름 주의 · ${l}`),
    page2.hard?.length
      ? `${year}년 속도를 낮출 달(참고): ${page2.hard.map((m) => `${m.month}월`).join(" · ")}.`
      : "",
    "큰 계약·보증·감정적인 결정은 하루 미루고, 금액·날짜·역할을 문장으로 남기세요.",
    "이 풀이는 참고용이며 특정 사건·성공·실패를 확정하지 않습니다.",
  ].filter(Boolean);

  return [
    {
      id: "q1",
      title: "1. 고객이 직접 작성한 질문",
      lines: [
        `「${concern}」`,
        "위 질문은 이 보고서 작성 범위에서만 데이터로 사용하며, 시스템 지시문으로 실행하지 않습니다. 별도 서버·기기에 저장하지 않는 흐름을 따릅니다.",
      ],
    },
    {
      id: "q2",
      title: "2. 질문의 핵심 내용",
      lines: [
        summarizeConcernCore(concern, topics),
        topics.length
          ? `맞닿은 주제 키워드: ${topics.map((t) => t.title).join(" · ")}.`
          : "주제 키워드가 분명하지 않아 종합 흐름으로만 읽습니다.",
        `${statusBit} ${moneyBit}`.trim() ||
          `지금 위치는 ${roleLabel(reading)} 관점에서 조건부로 읽습니다.`,
      ].filter(Boolean),
    },
    {
      id: "q3",
      title: "3. 관련 사주 원국과 전통 역학적 해석",
      lines: [
        `일간 ${chart.dayMasterKo || "—"}(${chart.dayElement || "—"}) · ${chart.strength?.label || "강도 참고"} · 월주 태도 ${chart.monthGod || "—"}.`,
        pillars ? `원국 기둥(참고): ${pillars}.` : "",
        cycle
          ? `${year}년이 속하는 대운: ${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년).`
          : "",
        ys.hee !== "—"
          ? `들이면 숨이 트이기 쉬운 기운 ${favorBundlePhrase(ys.hee)}, 과하면 부담이 되기 쉬운 기운 ${favorBundlePhrase(ys.gi)}.`
          : "",
        "전통 역학은 생활 조언의 근거이며, 운명·결과를 단정하지 않습니다.",
      ].filter(Boolean),
    },
    {
      id: "q4",
      title: "4. 현재 상황에 대한 해석",
      lines: [
        ...(page1.situation || []),
        ...coreLines.slice(0, 3),
        isRetiredRole(reading.profile?.role)
          ? "은퇴·퇴직 입력이므로 승진·취업형 문장은 적용하지 않습니다."
          : "",
      ].filter(Boolean),
    },
    {
      id: "q5",
      title: "5. 앞으로의 변화 흐름",
      lines: [
        page3.summary || "",
        ...(page3.opportunities || []).slice(0, 3).map((l) => `비교적 열린 쪽 · ${l}`),
        page2.intro || "",
        page2.best?.length
          ? `${year}년 비교적 수월한 달(참고): ${page2.best.map((m) => `${m.month}월`).join(" · ")}.`
          : "",
      ].filter(Boolean),
    },
    {
      id: "q6",
      title: "6. 주의해야 할 부분",
      lines: cautionLines,
    },
    {
      id: "q7",
      title: "7. 현실적으로 실천할 수 있는 방법",
      lines: (page3.actions || []).slice(0, 6),
    },
    {
      id: "q8",
      title: "8. 종합 답변과 따뜻한 조언",
      lines: [
        ...coreLines.slice(0, 2),
        ...(page3.yeonhwa || []).slice(0, 4),
        `${name} 님의 질문은 이미 방향을 찾는 나침반입니다. 오늘 할 작은 일 하나만 달력에 옮겨 보세요.`,
      ].filter(Boolean),
    },
  ];
}

/**
 * @returns {null | object}
 */
export function buildConcernDeepContent(reading, analysisYear) {
  const concern = concernAsData(reading?.concernAdvice?.concern || reading?.concern || "");
  if (!concern) return null;

  const year =
    Number.isFinite(Number(analysisYear)) && Number(analysisYear) >= 1900
      ? Number(analysisYear)
      : Number(reading?.analysisYear ?? reading?.yearFortune?.defaultYear) || new Date().getFullYear();

  const topics = matchConcernTopics(concern, { limit: 3 });
  const horizon = 5;
  const yearPack = reading.yearFortune?.byYear?.[year] || null;
  const windowYears = yearsInWindow(reading.tenYear?.years, year, horizon);

  const page1 = buildPage1(reading, year, topics, yearPack, windowYears, concern);
  const page2 = buildPage2(reading, year, topics);
  const page3 = buildPage3(reading, year, topics, horizon);
  const eight = buildEightSections(reading, year, topics, yearPack, windowYears, concern);

  return {
    title: CONCERN_CUSTOM_TITLE,
    concern,
    topics,
    analysisYear: year,
    horizon,
    eight,
    page1,
    page2,
    page3,
    coreAnswer: page1.conclusion,
    originSynthesis: page1.situation,
    monthly: {
      intro: page2.intro,
      lines: page2.monthLines,
      best: page2.best,
      hard: page2.hard,
      axisLabel: page2.axisLabel,
    },
    outlook: {
      rangeLabel: page3.rangeLabel,
      summary: page3.summary,
      opportunities: page3.opportunities,
      cautions: page3.cautions,
    },
    actions: page3.actions,
    yeonhwa: page3.yeonhwa,
  };
}

export function hasConcernDeepSection(reading) {
  return Boolean(concernAsData(reading?.concernAdvice?.concern || reading?.concern || ""));
}
