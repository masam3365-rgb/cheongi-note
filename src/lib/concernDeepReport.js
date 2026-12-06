/**
 * 풀패키지 전용 — ‘가장 궁금한 한 가지’ 심층 분석 본문 조립.
 * 계산된 원국·대운·세운·월운·주제 pack만 사용. 임의 수치·예언 생성 금지.
 * 질문 원문은 보고서 생성 범위에서만 사용(저장·로그 없음).
 */

import { sanitizeConcern, matchConcernTopics } from "./concernAdvice.js";
import { decadeAdviceForCycle, displayDaYunLabel, isPreDaYunCycle } from "./lifeStages.js";
import { dayMasterPhrase, strengthPhrase, favorBundlePhrase } from "./plainTerms.js";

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

const TOPIC_MONTH_FIELD = {
  wealth: "wealth",
  business: "wealth",
  career: "career",
  retirement: "career",
  marriage: "relation",
  compatibility: "relation",
  family: "relation",
  children: "relation",
  health: "summary",
  travel: "summary",
  moving: "summary",
  newyear: "summary",
  nameology: "summary",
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
  return (reading.customFortune?.items || reading.customFortune?.pack?.items || []).find(
    (row) => row.id === topicId,
  );
}

function forecastRow(reading, topicId) {
  return (reading.forecast || []).find((row) => row.id === topicId);
}

function yearRow(tenYears, year) {
  return (tenYears || []).find((y) => Number(y.year) === Number(year));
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

function sortMonthsByTopic(months, topicId) {
  const field =
    topicId === "wealth" || topicId === "business"
      ? "wealthScore"
      : topicId === "career" || topicId === "retirement"
        ? "careerScore"
        : topicId === "marriage" || topicId === "compatibility" || topicId === "family" || topicId === "children"
          ? "relationScore"
          : "score";
  return [...(months || [])].sort((a, b) => (b[field] || 0) - (a[field] || 0));
}

function monthTip(m, topicId) {
  if (!m) return "";
  const field = TOPIC_MONTH_FIELD[topicId] || "summary";
  if (field === "wealth") return m.wealth || m.summary;
  if (field === "career") return m.career || m.summary;
  if (field === "relation") return m.relation || m.summary;
  return m.summary;
}

function topicLabels(topics) {
  return topics.map((t) => t.title).join(" · ");
}

function buildCoreAnswer(reading, analysisYear, topics, yearPack, tenSlice) {
  const chart = reading.chart;
  const name = reading.displayName || "고객";
  const primary = topics[0];
  const secondary = topics[1];
  const axis = TOPIC_AXIS[primary?.topicId] || "overall";
  const yRow = yearRow(tenSlice, analysisYear);
  const bestYears = [...(tenSlice || [])]
    .map((y) => ({ y, s: scoreOfYear(y, axis) }))
    .filter((x) => x.s != null)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);
  const hardYears = [...(tenSlice || [])]
    .map((y) => ({ y, s: scoreOfYear(y, axis) }))
    .filter((x) => x.s != null)
    .sort((a, b) => a.s - b.s)
    .slice(0, 2);

  const item = primary ? packItem(reading, primary.topicId) : null;
  const forecast = primary ? forecastRow(reading, primary.topicId) : null;
  const lines = [];

  lines.push(
    `${name} 님께서 남겨 주신 질문은 「${topicLabels(topics) || "종합 흐름"}」 주제로 읽어, ${analysisYear}년 기준 세운·월운·대운 계산 결과만으로 답합니다. 단정적인 예언이 아니라 점검·준비의 참고 방향입니다.`,
  );

  if (primary?.topicId === "business" || secondary?.topicId === "business") {
    const biz = packItem(reading, "business");
    const wealthPeak = bestYears.map((x) => `${x.y.year}년(${levelOfYear(x.y, "wealth")})`).join(", ");
    lines.push(
      biz?.summary ||
        "사업은 ‘언제 크게 터질지’보다 입금·미수·장부가 안정되는 해가 먼저입니다. 판을 키우기 전에 현금 흐름을 잠그는 쪽이 실속을 남깁니다.",
    );
    if (wealthPeak) {
      lines.push(
        `${analysisYear}년 이후 재물·사업 기운이 비교적 수월해 보이는 해는 ${wealthPeak} 부근입니다. 그해에도 점포·채용·광고를 한 번에 늘리기보다 하나만 선택하세요.`,
      );
    }
  }

  if (primary?.topicId === "career" || secondary?.topicId === "career") {
    const car = packItem(reading, "career");
    const careerPeak = [...(tenSlice || [])]
      .map((y) => ({ y, s: scoreOfYear(y, "career") }))
      .filter((x) => x.s != null)
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .map((x) => `${x.y.year}년(${levelOfYear(x.y, "career")})`)
      .join(", ");
    lines.push(
      car?.summary ||
        forecast?.summary ||
        reading.profile?.career ||
        "직업의 안정은 한 번의 큰 이동보다, 역할·성과·자격이 문서로 쌓이는 해에 가까워집니다.",
    );
    if (careerPeak) {
      lines.push(
        `일·평가·이직 기운이 비교적 열리는 해는 ${careerPeak} 부근입니다. 지원·면접·계약은 이 해의 점수가 높은 달에 서류부터 맞추는 편이 안전합니다.`,
      );
    }
  }

  if (primary && !["business", "career"].includes(primary.topicId)) {
    if (item?.summary) lines.push(item.summary);
    else if (forecast?.summary) lines.push(forecast.summary);
  }

  if (yRow) {
    const tip = textOfYear(yRow, axis);
    lines.push(
      `${analysisYear}년 세운은 ${yRow.gzLabel || yRow.gzKo || ""} · ${levelOfYear(yRow, axis) || yRow.level}입니다.${tip ? ` ${tip}` : ""}`,
    );
  } else if (yearPack?.summary) {
    lines.push(yearPack.summary);
  }

  if (hardYears.length) {
    lines.push(
      `속도를 낮추는 편이 나은 해는 ${hardYears.map((x) => `${x.y.year}년(${levelOfYear(x.y, axis) || x.y.level})`).join(", ")} 부근입니다. 이때는 확장·충동 계약보다 정리·자격·휴식을 우선하세요.`,
    );
  }

  if (primary?.topicId === "health") {
    lines.push(
      "건강 관련 내용은 생활 리듬·휴식의 참고이며, 진료·검사·치료 결정은 반드시 의료 전문가의 판단을 따르세요. 운세가 진단을 대신하지 않습니다.",
    );
  }
  if (primary?.topicId === "wealth" || primary?.topicId === "business") {
    lines.push(
      "재물·사업·투자 관련 안내는 점검 체크리스트일 뿐, 특정 수익이나 손실을 보장·단정하지 않습니다. 큰 결정은 전문가·서류·수면을 함께 보세요.",
    );
  }

  lines.push(
    `${dayMasterPhrase(chart.dayMasterKo, chart.dayElement)}. ${strengthPhrase(chart.strength?.label)}. 이 바탕 위에서 ${analysisYear}년 이후 흐름을 달력에 옮겨 보시면, ‘언제 밀지/기다릴지’가 또렷해집니다.`,
  );

  return [...new Set(lines.map((l) => String(l || "").trim()).filter(Boolean))];
}

function buildOriginSynthesis(reading, analysisYear, topics) {
  const chart = reading.chart;
  const pillars = (chart.pillars || []).map((p) => p.gzKo || p.gz).filter(Boolean).join(" · ") || "—";
  const ys = yongsinBundle(chart);
  const cycle = cycleForYear(chart.daYun?.cycles, analysisYear);
  const lines = [];
  lines.push(`원국 네 기둥은 ${pillars}입니다. ${dayMasterPhrase(chart.dayMasterKo, chart.dayElement)}이 중심이고, ${strengthPhrase(chart.strength?.label)}.`);
  if (cycle) {
    lines.push(
      `${analysisYear}년이 속하는 대운은 ${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년, 세는나이 ${cycle.startAge}~${cycle.endAge}세)입니다. ${decadeAdviceForCycle(cycle)}`,
    );
  } else if (chart.daYun?.startText) {
    lines.push(`대운은 ${chart.daYun.forward ? "순행" : "역행"}이며, 첫 큰 흐름은 ${chart.daYun.startText} 무렵입니다.`);
  }
  if (ys.hee && ys.hee !== "—") {
    lines.push(
      `도움이 되는 기운 ${favorBundlePhrase(ys.hee)}을 생활·서류·관계에 들이고, 과하면 부담인 기운 ${favorBundlePhrase(ys.gi)}이 센 날에는 큰 결정을 하루 미루는 편이 실속을 남깁니다.`,
    );
  }
  const topicHint = topics.map((t) => t.title).join("·");
  if (topicHint) {
    lines.push(
      `질문 주제(${topicHint})는 원국의 기운과 ${analysisYear}년 세운이 겹치는 지점에서 읽습니다. 아래 월별·연도별 점수는 이미 계산된 값만 옮긴 것입니다.`,
    );
  }
  const guide = reading.guide?.summary;
  if (guide) lines.push(guide);
  return lines.filter(Boolean);
}

function buildMonthlyFlow(reading, analysisYear, topics) {
  const yearPack = reading.yearFortune?.byYear?.[analysisYear];
  if (!yearPack?.months?.length) {
    return {
      intro: `${analysisYear}년 월운 데이터가 준비되지 않아, 임의로 달을 만들지 않았습니다. 제10부 월운 장을 함께 보세요.`,
      best: [],
      hard: [],
      lines: [],
    };
  }
  const primary = topics[0];
  const topicId = primary?.topicId || "newyear";
  const sorted = sortMonthsByTopic(yearPack.months, topicId);
  const best = sorted.slice(0, 3);
  const hard = [...sorted].reverse().slice(0, 3);
  const lines = [];
  lines.push(yearPack.summary || `${analysisYear}년 세운·월운을 질문 주제에 맞춰 읽습니다.`);
  if (yearPack.bestMonths?.length) {
    lines.push(
      `한 해 종합으로 비교적 밝은 달: ${yearPack.bestMonths.map((m) => `${m.month}월(${m.level})`).join(" · ")}.`,
    );
  }
  best.forEach((m) => {
    const tip = monthTip(m, topicId);
    lines.push(`${m.month}월(${m.level}) — ${tip}`);
  });
  hard.forEach((m) => {
    lines.push(
      `주의 ${m.month}월(${m.level}) — ${m.summary}${m.watchDates?.[0] ? ` · ${m.watchDates[0]}` : ""}`,
    );
  });
  const guide = (yearPack.guides || []).find((g) => {
    if (topicId === "career" || topicId === "business" || topicId === "retirement") return g.id === "job";
    if (topicId === "wealth") return g.id === "money";
    if (topicId === "health") return g.id === "health";
    if (["marriage", "family", "compatibility", "children"].includes(topicId)) return g.id === "people";
    return false;
  });
  if (guide?.answer) lines.push(guide.answer);

  return {
    intro: `${analysisYear}년 월별 흐름(질문 주제 기준 점수 상위·하위 달). 점수는 계산 엔진 값이며, ‘반드시 일이 일어난다’는 뜻이 아닙니다.`,
    best,
    hard,
    lines,
  };
}

function buildMultiYearOutlook(reading, analysisYear, topics) {
  const axis = TOPIC_AXIS[topics[0]?.topicId] || "overall";
  const horizon = Math.min(5, Math.max(3, 5));
  const years = (reading.tenYear?.years || []).filter(
    (y) => y.year >= analysisYear && y.year < analysisYear + horizon,
  );
  const opportunities = [...years]
    .map((y) => ({ y, s: scoreOfYear(y, axis) }))
    .filter((x) => x.s != null)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);
  const cautions = [...years]
    .map((y) => ({ y, s: scoreOfYear(y, axis) }))
    .filter((x) => x.s != null)
    .sort((a, b) => a.s - b.s)
    .slice(0, 3);

  const oppLines = opportunities.map((x) => {
    const tip = textOfYear(x.y, axis);
    return `${x.y.year}년 ${x.y.gzLabel || ""} · ${levelOfYear(x.y, axis) || x.y.level} — ${tip || x.y.headline || "준비가 기회를 만납니다."}`;
  });
  const cautionLines = cautions.map((x) => {
    return `${x.y.year}년 ${x.y.gzLabel || ""} · ${levelOfYear(x.y, axis) || x.y.level} — 확장·충동 결정보다 정리·점검·휴식이 이득인 해로 읽습니다.`;
  });

  return {
    rangeLabel: `${analysisYear}~${analysisYear + horizon - 1}년`,
    opportunities: oppLines,
    cautions: cautionLines,
    summary: reading.tenYear?.summary || "",
  };
}

function buildActions(reading, analysisYear, topics, monthly, outlook) {
  const actions = [];
  const primary = topics[0];
  const item = primary ? packItem(reading, primary.topicId) : null;
  if (item?.actions?.length) {
    item.actions.slice(0, 3).forEach((a) => actions.push(a));
  } else if (item?.lifePlain?.lines?.length) {
    item.lifePlain.lines.slice(0, 2).forEach((a) => actions.push(a));
  }

  const bestMonth = monthly.best?.[0];
  if (bestMonth) {
    actions.push(
      `${analysisYear}년 ${bestMonth.month}월 전후를 달력에 표시하고, 그달에 서류·미팅·정산 중 하나만 ‘끝까지’ 마무리하세요.`,
    );
  }
  if (outlook.opportunities?.[0]) {
    actions.push(
      `기회가 비교적 열리는 해(${outlook.opportunities[0].slice(0, 24)}…)에는 목표를 하나로 좁히고, 준비물(이력·견적·계약 초안)을 그 전 해부터 쌓으세요.`,
    );
  }
  if (outlook.cautions?.[0]) {
    actions.push(
      `주의 해에는 새 판을 열기보다 장부·수면·관계 중 약한 한 곳을 고치는 규칙을 하나 두세요.`,
    );
  }

  const topicId = primary?.topicId;
  if (topicId === "business") {
    actions.push("매출보다 입금일·미수금·고정비를 같은 메모에 두고, ‘통장에 들어왔다’를 기준으로 보세요.");
  } else if (topicId === "career") {
    actions.push("이번 주 안에 역할·성과·자격 중 하나를 한 줄로 남겨 두면, 평가·이직 때 설명이 빨라집니다.");
  } else if (topicId === "wealth") {
    actions.push("큰 베팅보다 새는 구멍(구독·미수·충동 지출) 하나를 막는 것이 가장 빠른 재물 개운입니다.");
  } else if (topicId === "health") {
    actions.push("수면·식사 시간·가벼운 걷기 중 하나만 이번 주 규칙으로 정하세요. 증상은 운세가 아니라 의료진과 상의하세요.");
  } else if (["marriage", "family", "compatibility"].includes(topicId)) {
    actions.push("긴 설득보다 다음 약속(날짜·장소)을 짧게 정하는 쪽이 관계를 안정시킵니다.");
  }

  const ys = yongsinBundle(reading.chart);
  if (ys.hee && ys.hee !== "—") {
    actions.push(`도움 기운 ${favorBundlePhrase(ys.hee)}을 들이는 작은 규칙(색·음식·방위) 하나를 이번 주 메모에 적으세요.`);
  }

  return [...new Set(actions.map((a) => String(a || "").trim()).filter(Boolean))].slice(0, 7);
}

function buildYeonhwaAdvice(reading, analysisYear, topics) {
  const name = reading.displayName || "당신";
  const topic = topicLabels(topics) || "삶의 흐름";
  const lines = [];
  lines.push(
    `${name} 님, 적어 주신 한 가지는 이미 마음이 가리키는 나침반입니다. 「${topic}」에 대한 궁금함은 조급함이 아니라, 더 단단히 살고 싶다는 신호로 읽습니다.`,
  );
  lines.push(
    `${analysisYear}년 이후의 숫자는 ‘운명이 정해졌다’는 판결이 아니라, 언제 준비하고 언제 쉬면 좋은지 알려 주는 날씨 예보에 가깝습니다. 밝은 해에도 준비가 없으면 흘러가고, 조심할 해에도 정리하면 다음이 열립니다.`,
  );
  lines.push(
    "연화선생은 성공이나 특정 사건을 단정하지 않습니다. 다만 원국과 세운이 가리키는 리듬 위에서, 오늘 할 수 있는 작은 일 하나만 고르시길 권합니다. 그 한 걸음이 모여 물줄기가 됩니다.",
  );
  if (reading.bridge) lines.push(reading.bridge);
  lines.push(
    "마음이 급할수록 수면과 한 끼를 지키세요. 몸이 안정되면 판단이 맑아지고, 맑은 판단이 곧 가장 가까운 개운입니다.",
  );
  return lines.filter(Boolean);
}

/**
 * @returns {null | {
 *   concern: string,
 *   topics: Array<{topicId:string,title:string,score:number}>,
 *   analysisYear: number,
 *   coreAnswer: string[],
 *   originSynthesis: string[],
 *   monthly: object,
 *   outlook: object,
 *   actions: string[],
 *   yeonhwa: string[],
 * }}
 */
export function buildConcernDeepContent(reading, analysisYear) {
  const concern = sanitizeConcern(reading?.concernAdvice?.concern || reading?.concern || "");
  if (!concern) return null;

  const year =
    Number.isFinite(Number(analysisYear)) && Number(analysisYear) >= 1900
      ? Number(analysisYear)
      : Number(reading?.analysisYear ?? reading?.yearFortune?.defaultYear) || new Date().getFullYear();

  const topics = matchConcernTopics(concern, { limit: 3 });
  const yearPack = reading.yearFortune?.byYear?.[year] || null;
  const tenSlice = (reading.tenYear?.years || []).filter((y) => y.year >= year && y.year < year + 5);

  const monthly = buildMonthlyFlow(reading, year, topics);
  const outlook = buildMultiYearOutlook(reading, year, topics);

  return {
    concern,
    topics,
    analysisYear: year,
    coreAnswer: buildCoreAnswer(reading, year, topics, yearPack, tenSlice),
    originSynthesis: buildOriginSynthesis(reading, year, topics),
    monthly,
    outlook,
    actions: buildActions(reading, year, topics, monthly, outlook),
    yeonhwa: buildYeonhwaAdvice(reading, year, topics),
  };
}

export function hasConcernDeepSection(reading) {
  return Boolean(sanitizeConcern(reading?.concernAdvice?.concern || reading?.concern || ""));
}
