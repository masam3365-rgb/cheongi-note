/**
 * 결혼·배우자·가족운 심층 14항목.
 * 전통 명리(원국·일지 배우자궁·십성·합충형파해·대운·세운)를 생활 문장으로 풀되,
 * 혼인·이혼·사별·외도·질병·사망을 예언·확정하지 않는다.
 */

import {
  isPartneredStatus,
  isStatusUndisclosed,
  normalizeRelationFocus,
  normalizeRelationStatus,
} from "./relationshipProfile.js";

function uniq(lines) {
  const seen = new Set();
  const out = [];
  for (const line of (lines || []).filter(Boolean)) {
    const key = String(line).replace(/\s+/g, "").slice(0, 56);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

function dayBranchKo(chart) {
  return chart?.pillars?.[2]?.zhiKo || (chart?.dayBranch ? String(chart.dayBranch) : "—");
}

function dayGod(chart) {
  return chart?.pillars?.[2]?.god || chart?.dayGod || "—";
}

function monthGod(chart) {
  return chart?.monthGod || "—";
}

function diShi(chart) {
  return chart?.pillars?.[2]?.diShi || "—";
}

function yongsin(chart) {
  return {
    yong: chart?.strength?.favorable?.[0] || "—",
    hee: (chart?.strength?.favorable || []).slice(0, 2).join("·") || "—",
    gi: (chart?.strength?.burden || chart?.strength?.unfavorable || []).slice(0, 2).join("·") || "—",
  };
}

function lovePeaks(reading, limit = 4) {
  const love = (reading.forecast || []).find((f) => f.id === "love");
  return (love?.years || []).filter((y) => y.score >= 68).slice(0, limit);
}

function softYears(reading, limit = 3) {
  const love = (reading.forecast || []).find((f) => f.id === "love");
  return (love?.years || [])
    .filter((y) => typeof y.score === "number" && y.score < 58)
    .slice(0, limit);
}

function decadePeaks(reading, limit = 2) {
  return (reading.guide?.decades || [])
    .filter((c) => c?.gzKo && c.gzKo !== "대운 전" && typeof c.score === "number" && c.score >= 66)
    .slice(0, limit);
}

function monthRelationHints(reading) {
  const year = reading.yearFortune?.defaultYear || reading.analysisYear || new Date().getFullYear();
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  const soft = months
    .filter((m) => (m.relationScore ?? m.score ?? 0) >= 68)
    .sort((a, b) => (b.relationScore ?? b.score) - (a.relationScore ?? a.score))
    .slice(0, 4)
    .map((m) => `${m.month}월`);
  const hard = months
    .filter((m) => (m.relationScore ?? m.score ?? 100) <= 52)
    .sort((a, b) => (a.relationScore ?? a.score) - (b.relationScore ?? b.score))
    .slice(0, 3)
    .map((m) => `${m.month}월`);
  return { year, soft, hard };
}

function tenYearRelationLines(reading) {
  const rows = reading.tenYear?.years || reading.tenYear?.rows || [];
  if (!Array.isArray(rows) || !rows.length) {
    return [
      "2027~2036년 구간은 세운표가 부족하면 대운·연도 점수로만 참고합니다. 관계의 결과를 예언하지 않습니다.",
    ];
  }
  const ranked = [...rows]
    .map((r) => ({
      year: r.year,
      score: r.loveScore ?? r.relationScore ?? r.score ?? 0,
      level: r.loveLevel || r.level || "",
      gz: r.gzKo || r.gz || "",
    }))
    .filter((r) => r.year >= 2027 && r.year <= 2036)
    .sort((a, b) => b.score - a.score);
  const top = ranked.filter((r) => r.score >= 66).slice(0, 3);
  const low = ranked.filter((r) => r.score > 0 && r.score <= 52).slice(0, 2);
  const lines = [];
  if (top.length) {
    lines.push(
      `관계·생활 조율이 비교적 수월해 보이는 해(참고): ${top
        .map((r) => `${r.year}년${r.gz ? `(${r.gz})` : ""}`)
        .join(", ")}.`,
    );
  }
  if (low.length) {
    lines.push(
      `말·일정·돈 이야기를 조심히 나눌 해(참고): ${low.map((r) => `${r.year}년`).join(", ")}. 갈등의 ‘끝’으로 읽지 말고, 대화·휴식을 먼저 두세요.`,
    );
  }
  if (!lines.length) {
    lines.push("2027~2036년은 큰 점수 기복보다 연도마다 약속·일정을 한 칸씩 정리하는 페이스가 안전합니다.");
  }
  lines.push("10년 흐름은 참고용이며, 이혼·사별·외도·질병을 예고하거나 확정하지 않습니다.");
  return lines;
}

function specialSignals(chart) {
  const s = chart?.specials || {};
  const bits = [];
  if (s.dohwa) bits.push(`매력·소개 신호(도화) ${s.dohwaKo || s.dohwa}`);
  if (s.munchang) bits.push(`서류·약속 신호(문창) ${s.munchangKo || s.munchang}`);
  if (s.yeokma) bits.push(`이동·만남 신호(역마) ${s.yeokmaKo || s.yeokma}`);
  return bits;
}

function spouseTypeHint(chart) {
  const god = monthGod(chart);
  const map = {
    비견: "비슷한 속도·독립심을 존중하는 사람과 생활 리듬이 맞기 쉽습니다.",
    겁재: "추진력 있는 사람보다, 확인·약속을 챙기는 사람과 오래 가기 쉽습니다.",
    식신: "챙겨 주는 결의 사람과 편안하나, 과한 간섭은 선을 정해 두면 좋습니다.",
    상관: "솔직한 말의 사람과 잘 맞되, 말투를 짧게 맞추면 마찰이 줄어듭니다.",
    편재: "바깥일·기회를 여는 사람과 호흡이 맞기 쉽고, 집안 약속은 달력에 먼저 두세요.",
    정재: "생활·실무를 같이 챙기는 사람과 안정감이 생깁니다. 돈 이야기는 숫자로 나누세요.",
    편관: "책임감이 큰 사람과 맞기 쉽고, 혼자 짐을 지지 않도록 역할을 나누세요.",
    정관: "예의·규칙을 중시하는 사람과 결이 맞습니다. 따뜻한 한 마디를 먼저 두면 좋습니다.",
    편인: "생각이 깊은 사람과 맞기 쉽고, 결론 전에 서로의 마음을 짧게 말해 보세요.",
    정인: "돌봄·배움을 나누는 사람과 편안합니다. 가르치기보다 듣는 시간이 도움이 됩니다.",
  };
  return map[god] || "화려한 인상보다, 세 번째 약속을 지키는 사람과 생활이 편해지기 쉽습니다.";
}

function statusFrame(status) {
  const s = normalizeRelationStatus(status);
  if (s === "married" || s === "remarried") return "partnered";
  if (s === "dating") return "dating";
  if (s === "divorced" || s === "separated") return "restart";
  if (s === "widowed") return "bereaved";
  if (s === "solo") return "solo";
  if (s === "undisclosed" || s === "other") return "open";
  return "single";
}

function focusBoost(focus, id) {
  const f = normalizeRelationFocus(focus);
  if (!f || f === "other") return 0;
  const map = {
    timing: ["innate", "incoming", "marry_timing", "months_2027", "decade_flow"],
    meeting: ["innate", "spouse_palace", "partner_type", "incoming", "late_solo"],
    spouse: ["spouse_palace", "partner_type", "married_life", "conflict", "mid_late"],
    conflict: ["married_life", "conflict", "change_note", "months_2027"],
    separation: ["change_note", "conflict", "restart", "decade_flow"],
    remarriage: ["restart", "incoming", "partner_type", "decade_flow"],
    solo_life: ["late_solo", "innate", "mid_late", "family_children"],
    family: ["family_children", "married_life", "months_2027", "decade_flow"],
  };
  return (map[f] || []).includes(id) ? 1 : 0;
}

function toneLines(frame, chart, extras = {}) {
  const branch = dayBranchKo(chart);
  const ys = yongsin(chart);
  const children = extras.children;
  const base = {
    single: [
      "미혼으로 입력하셨습니다. 인연·결혼 시기와 준비(주거·일정·양가 조율)를 중심으로 읽습니다. 결혼 여부를 단정하지 않습니다.",
    ],
    dating: [
      "연애 중으로 입력하셨습니다. 새 만남보다 지금 관계의 속도·약속·생활 리듬을 중심으로 읽습니다.",
    ],
    partnered: [
      "기혼·재혼으로 입력하셨습니다. 배우자와의 관계·부부생활·가정 일정을 중심으로 읽습니다. 새 인연을 예단하지 않습니다.",
    ],
    restart: [
      "관계 변화·재출발 상황을 입력하셨습니다. 회복·경계·새로운 인연의 가능성을 참고로만 봅니다. 이혼·별거 결과를 예언하지 않습니다.",
    ],
    bereaved: [
      "사별로 입력하셨습니다. 정서적 안정·가족 관계·앞으로의 생활 리듬을 배려해 읽습니다. 무리한 만남을 재촉하지 않습니다.",
    ],
    solo: [
      "독신 생활로 입력하셨습니다. 독립적인 삶·인간관계·노후 생활의 방향을 중심으로 읽습니다. 결혼 압박으로 읽지 마세요.",
    ],
    open: [
      "혼인 상태를 특정하지 않았습니다. 미혼·연애·기혼·재출발 등 여러 가능성을 조건부로만 참고합니다. 사주로 실제 혼인 여부를 추정하지 않습니다.",
    ],
  };
  const lines = [...(base[frame] || base.open)];
  lines.push(
    `일지(배우자궁 참고) ${branch}, 월주 태도 ${monthGod(chart)}, 도움 기운 ${ys.hee}·부담 ${ys.gi}를 생활 문장으로 풀어 드립니다.`,
  );
  if (children === "yes") {
    lines.push("자녀 있음으로 선택하셨습니다. 가족·양육 일정과 대화 온도를 함께 참고합니다. 자녀의 앞날을 단정하지 않습니다.");
  } else if (children === "no") {
    lines.push("자녀 없음으로 선택하셨습니다. 자녀 유무를 운으로 단정하지 않으며, 가까운 가족·관계 일정으로 바꿔 읽어도 됩니다.");
  }
  return lines;
}

/**
 * @returns {{ title: string, items: {id:string,title:string,lines:string[]}[], sections: {title:string,lines:string[]}[], disclaimer: string }}
 */
export function buildMarriageDeepAnalysis(reading) {
  const chart = reading.chart || {};
  const profile = reading.profile || {};
  const status = normalizeRelationStatus(profile.status);
  const frame = statusFrame(status);
  const focus = profile.relationFocus || "";
  const focusNote = profile.relationFocusNote || "";
  const ys = yongsin(chart);
  const branch = dayBranchKo(chart);
  const peaks = lovePeaks(reading);
  const soft = softYears(reading);
  const decades = decadePeaks(reading);
  const months = monthRelationHints(reading);
  const signals = specialSignals(chart);
  const partnered = isPartneredStatus(status);
  const open = isStatusUndisclosed(status) || status === "other";

  const peakLine = peaks.length
    ? peaks.map((y) => `${y.year}년(${y.gzKo || ""}${y.level ? `, ${y.level}` : ""})`).join(", ")
    : "";
  const softLine = soft.length ? soft.map((y) => `${y.year}년`).join(", ") : "";
  const decadeLine = decades.length
    ? decades.map((c) => `${c.startYear}–${c.endYear}년 ${c.gzKo}`).join(", ")
    : "";

  /** @type {{id:string,title:string,lines:string[]}[]} */
  const rawItems = [
    {
      id: "innate",
      title: "1. 타고난 연애 및 결혼 성향",
      lines: uniq([
        ...toneLines(frame, chart, { children: profile.children }),
        `일간·신강약 결로 보면 ${chart.dayMasterKo || "—"}(${chart.dayElement || "—"}) · ${chart.strength?.label || "강도 참고"}. 관계에서도 이 페이스가 ‘말·속도’로 드러나기 쉽습니다.`,
        `사회 태도(월주·십신 ${monthGod(chart)})는 가까운 사람에게도 역할·말투로 이어지기 쉽습니다.`,
        frame === "partnered"
          ? "이미 가정을 꾸린 경우에는 새 인연 성향보다, 생활 달력·돈 이야기·수면 리듬을 맞추는 힘이 관계를 지킵니다."
          : frame === "solo" || frame === "bereaved"
            ? "독립·안정을 우선하는 성향으로 읽고, 만남은 ‘의무’가 아니라 편안함이 기준이 됩니다."
            : "연애·결혼 성향은 ‘재미있는 사람’과 ‘같이 살 사람’을 메모로 나누면 선택이 흔들리지 않습니다.",
      ]),
    },
    {
      id: "spouse_palace",
      title: "2. 배우자궁과 배우자 인연의 특징",
      lines: uniq([
        `배우자·생활 리듬의 자리(일지)는 ${branch}이고, 기운의 호흡(12운성)은 ${diShi(chart)}에 가깝습니다.`,
        `일지 쪽 십성 참고는 ${dayGod(chart)} 결입니다. ‘누가 맞는지’보다 ‘생활에서 어떤 역할이 편한지’로 읽으세요.`,
        open
          ? "혼인 상태를 특정하지 않았으므로, 배우자궁은 ‘가까운 사람과 사는 리듬’의 참고로만 씁니다."
          : partnered
            ? "이미 배우자가 있다면, 궁의 결은 새 인연 탐색이 아니라 소통·일정 조율의 힌트로 쓰세요."
            : "배우자궁은 인연의 결을 참고할 뿐, 특정인의 등장·이별을 단정하지 않습니다.",
      ]),
    },
    {
      id: "partner_type",
      title: "3. 자신과 잘 어울리는 배우자 유형",
      lines: uniq([
        spouseTypeHint(chart),
        `도움 기운 ${ys.hee}을 떠올리게 하는 사람(안정·정리·경청)과 일정이 자연스럽게 붙는 편입니다.`,
        "유형은 참고이며, 외모·직업·혼인 이력을 운으로 확정하지 않습니다.",
      ]),
    },
    {
      id: "incoming",
      title: "4. 새로운 인연이 들어오는 시기",
      lines: uniq([
        peakLine
          ? `세운으로 인연·소개·관계 조율이 비교적 열리는 해(참고): ${peakLine}.`
          : "당분간은 화려한 새 만남보다 관계의 뼈대(약속·생활 리듬)를 다지는 때에 가깝습니다.",
        signals.length ? `명식 신호 참고: ${signals.join(" · ")}.` : "",
        partnered
          ? "기혼·재혼에서는 ‘새 인연’보다 부부·가족 일정이 열리는 때로 바꿔 읽으세요. 외도·이별을 암시하지 않습니다."
          : frame === "bereaved"
            ? "새 만남은 서두르지 말고, 마음이 편해지는 가벼운 모임부터 두셔도 됩니다."
            : "인연이 ‘들어온다’는 말은 소개·대화 기회가 붙기 쉬운 때로 읽고, 결과를 보장하지 않습니다.",
      ]),
    },
    {
      id: "marry_timing",
      title: "5. 결혼을 고려하기 좋은 시기",
      lines: uniq([
        partnered
          ? peakLine
            ? `가정 행사·기념일·합의가 무난한 해(참고): ${peakLine}. 예식·신고를 새로 단정하지 않습니다.`
            : "큰 가족 행사보다 부부 소통과 생활 리듬을 먼저 맞추는 편이 안전합니다."
          : peakLine
            ? `혼담·예식 준비가 비교적 수월한 해(참고): ${peakLine}. 날짜는 택일·양가 일정으로 나누세요.`
            : "적기는 ‘사람’보다 ‘준비가 되는 때’로 읽습니다. 주거·서류·일정이 열리는 해를 고르세요.",
        decadeLine ? `대운에서 인연·생활이 움직이기 쉬운 구간: ${decadeLine}.` : "",
        "결혼 시기를 단정하거나 강요하지 않으며, 미루는 선택도 존중합니다.",
      ]),
    },
    {
      id: "late_solo",
      title: "6. 만혼 및 독신 생활 성향",
      lines: uniq([
        frame === "solo"
          ? "독신 생활 성향으로 읽으면, 독립 루틴·경제·건강·가까운 친구 관계가 삶의 중심이 됩니다."
          : frame === "bereaved"
            ? "혼자만의 시간과 가까운 가족의 돌봄 균형이 우선입니다. 만혼·재혼을 재촉하는 말로 읽지 마세요."
            : open
              ? "만혼·독신·결혼 모두 가능한 선택지로 두고, 사주로 ‘반드시 만혼/독신’이라고 단정하지 않습니다."
              : partnered
                ? "이미 가정을 두신 경우에도, 혼자만의 휴식 칸이 부부 관계를 오래 가게 합니다."
                : "준비가 늦은 것은 ‘부족’이 아니라 페이스입니다. 주거·재정·마음이 맞춰지는 때를 우선하세요.",
        `부담 기운 ${ys.gi}이 셀 때는 비교·압박 대화를 줄이고, 나만의 루틴을 지키세요.`,
      ]),
    },
    {
      id: "married_life",
      title: "7. 결혼 후 부부관계의 특징",
      lines: uniq([
        partnered || open
          ? `부부·동거 생활에서는 일지 ${branch} 리듬과 월주 ${monthGod(chart)} 태도가 ‘역할 분담’으로 드러나기 쉽습니다.`
          : "결혼 후에는 재미있는 대화보다 일정·돈·수면을 같이 맞추는 힘이 관계를 지킵니다.",
        "갈등이 생겨도 ‘누가 이기는지’보다 ‘이번 주 실천 한 가지’로 끝을 맺으면 온도가 회복되기 쉽습니다.",
        "배우자 개인의 성격·외도·질병을 사주로 확정하지 않습니다.",
      ]),
    },
    {
      id: "conflict",
      title: "8. 배우자와의 갈등 및 주의할 시기",
      lines: uniq([
        softLine
          ? `말·일정·돈 이야기가 예민해지기 쉬운 해(참고): ${softLine}. ‘관계의 끝’으로 읽지 마세요.`
          : "점수가 낮아 보이는 해에는 큰 합의보다 수면·식사·짧은 산책을 먼저 두세요.",
        months.hard.length
          ? `${months.year}년 중 조심해 조율할 달(참고): ${months.hard.join(", ")}.`
          : "",
        "전통적으로 충·원진이 겹치는 날은 말다툼이 커지기 쉬우니, 하루를 자고 사실만 짧게 확인하세요.",
        "갈등 해석은 참고용이며, 이혼·별거·외도를 예언하지 않습니다. 현실적으로는 역할·금액·날짜를 한 줄로 적는 것이 도움이 됩니다.",
      ]),
    },
    {
      id: "change_note",
      title: "9. 별거·이혼 등 관계 변화에 관한 전통적 해석",
      lines: uniq([
        "전통 명리에서 합·충·형·파·해는 ‘관계의 온도·속도 변화’를 읽는 기호이지, 이별·이혼을 확정하는 판결이 아닙니다.",
        frame === "restart"
          ? "이미 관계 변화를 겪으신 경우에는, 과거를 단죄하기보다 생활비·일정·경계(연락·만남)를 정리하는 쪽이 회복에 가깝습니다."
          : "관계 변화의 가능성은 조건부로만 참고하고, 실제 결정은 당사자의 합의·상담·법률 절차를 따릅니다.",
        "개선 방법: ① 큰 이야기는 낮에 ② 금액·날짜는 문장으로 ③ 감정의 정점은 하루 미루기.",
      ]),
    },
    {
      id: "restart",
      title: "10. 재혼 및 새로운 인연의 가능성",
      lines: uniq([
        frame === "restart" || frame === "bereaved" || focus === "remarriage"
          ? peakLine
            ? `생활이 안정된 뒤 새 만남·재출발 조율이 수월해 보이는 해(참고): ${peakLine}.`
            : "새 인연보다 먼저 수면·재정·가까운 지지 관계를 회복하는 편이 안전합니다."
          : partnered
            ? "재혼·새 인연을 암시하지 않습니다. 기존 배우자와의 조율에 집중하세요."
            : peakLine
              ? `새로운 만남이 붙기 쉬운 해(참고): ${peakLine}. 가능성은 열려 있으나 결과를 보장하지 않습니다.`
              : "새 인연의 ‘가능성’만 참고하고, 시기를 강요하지 않습니다.",
        "재혼·재연애 모두 ‘의무’가 아닙니다. 경계·속도를 스스로 정하는 것이 우선입니다.",
      ]),
    },
    {
      id: "mid_late",
      title: "11. 배우자와 함께하는 중년·노년 생활",
      lines: uniq([
        decadeLine
          ? `중장기 대운 구간 ${decadeLine}에서는 확장보다 건강·주거·고정비·관계 리듬이 중심이 되기 쉽습니다.`
          : "중년·노년으로 갈수록 ‘이벤트’보다 하루 루틴과 의료·주거 점검이 관계를 지킵니다.",
        partnered || open
          ? "함께 나이 들 때는 큰 여행보다 짧은 산책·식사 약속이 온도를 유지해 줍니다."
          : "혼자 나이 드는 경우에도 가까운 친구·형제·지역 모임이 생활 안전망이 됩니다.",
        "수명·질병·사별을 예언하지 않습니다.",
      ]),
    },
    {
      id: "family_children",
      title: "12. 자녀와의 관계 및 가족운",
      lines: uniq([
        `자녀·표현과 맞닿는 기운(식상)은 ${chart.strength?.roles?.child || "—"} 쪽으로 참고합니다.`,
        profile.children === "yes"
          ? "자녀 있음으로 선택하셨습니다. 짧은 칭찬·함께하는 20분·양육자 수면이 관계 온도를 좌우하기 쉽습니다."
          : profile.children === "no"
            ? "자녀 없음으로 선택하셨습니다. 조카·동생·가까운 가족과의 짧은 약속으로 바꿔 읽어도 됩니다."
            : "자녀 유무를 입력하지 않으셨습니다. 사주로 자녀 유무·임신·출산을 단정하지 않습니다.",
        "가족운은 부모·형제·배우자·자녀의 ‘일정·말투·돌봄’으로 읽고, 불화·운명을 확정하지 않습니다.",
      ]),
    },
    {
      id: "months_2027",
      title: "13. 2027년 월별 결혼·인연·가족운",
      lines: uniq([
        months.year
          ? `${months.year}년 기준 대인·인연 지수가 비교적 무난한 달(참고): ${months.soft.length ? months.soft.join(", ") : "뚜렷한 高峰 없음 — 분기마다 일정 한 칸"}.`
          : "월별 자료가 부족하면 계절 단위로만 조율하세요.",
        months.hard.length
          ? `조심해 말을 고를 달(참고): ${months.hard.join(", ")}. 큰 합의·충동 결정은 미루세요.`
          : "",
        partnered
          ? "기혼·재혼은 그 달을 가족 행사·대화 조율 달로 쓰고, 미혼은 소개·상견례 후보 달로 참고하세요."
          : open
            ? "혼인 상태가 미입력이면, 같은 달을 ‘만남 준비’와 ‘가정 일정’ 양쪽으로 조건부로만 참고하세요."
            : "달은 ‘기회가 붙기 쉬운지’의 참고이며, 결혼·이별을 확정하지 않습니다.",
      ]),
    },
    {
      id: "decade_flow",
      title: "14. 2027~2036년 관계 변화 흐름과 생활 조언",
      lines: uniq([
        ...tenYearRelationLines(reading),
        focus === "other" && focusNote ? `직접 입력하신 궁금점 참고: ${focusNote.slice(0, 120)}` : "",
        profile.relationFocusLabel
          ? `선택하신 궁금점(‘${profile.relationFocusLabel}’)에 맞춰 위 시기·조언을 우선 적용해 보세요.`
          : "",
        "10년 조언: 해마다 ‘관계에서 지키는 규칙 하나’만 메모에 남기면, 점수 기복보다 생활이 안정됩니다.",
      ]),
    },
  ];

  // 선택 궁금점에 가중 — 문장 앞에 짧은 강조만 (중복 페이지 방지)
  const items = rawItems.map((item) => {
    if (focusBoost(focus, item.id) && item.lines[0] && !item.lines[0].startsWith("〔선택 관심〕")) {
      return {
        ...item,
        lines: [`〔선택 관심〕 ${item.lines[0]}`, ...item.lines.slice(1)],
      };
    }
    return item;
  });

  // PDF용: 14항목을 4개 섹션으로 묶어 불필요한 쪽수 증가 방지
  const groups = [
    { title: "심층 · 성향·배우자궁·유형", ids: ["innate", "spouse_palace", "partner_type", "incoming"] },
    { title: "심층 · 시기·만혼·부부생활", ids: ["marry_timing", "late_solo", "married_life", "conflict"] },
    { title: "심층 · 관계 변화·재출발·중년", ids: ["change_note", "restart", "mid_late", "family_children"] },
    { title: "심층 · 2027 월별·10년 흐름", ids: ["months_2027", "decade_flow"] },
  ];

  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  const sections = groups.map((g) => ({
    title: g.title,
    lines: uniq(
      g.ids.flatMap((id) => {
        const it = byId[id];
        if (!it) return [];
        return [`【${it.title}】`, ...it.lines.slice(0, 3)];
      }),
    ),
  }));

  return {
    title: "결혼·배우자·가족운 심층 분석",
    items,
    sections,
    disclaimer:
      "이 심층 분석은 전통 명리의 관계·시기 해석을 생활 조언으로 옮긴 참고용입니다. 사주만으로 실제 혼인·이혼·사별·외도·질병·사망을 확정하거나 예언하지 않습니다.",
  };
}

/** topicCounsel / pack 에 붙일 때 기존 섹션 뒤에 보강 */
export function marriageDeepSectionsForPack(reading) {
  const deep = buildMarriageDeepAnalysis(reading);
  return [
    ...deep.sections,
    { title: "심층 분석 안내", lines: [deep.disclaimer] },
  ];
}
