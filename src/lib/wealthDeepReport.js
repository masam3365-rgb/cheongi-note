/**
 * 재물운 심층 14항목 — 기존 재물 장을 보완.
 * 투자 수익·횡재·사업 성공·부동산 상승을 보장·확정하지 않음.
 */

import {
  isBusinessRole,
  isRetiredRole,
  isSeekingRole,
  normalizeMoneyFocus,
  normalizeWorkRole,
} from "./economyProfile.js";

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

function ys(chart) {
  return {
    yong: chart?.strength?.favorable?.[0] || "—",
    hee: (chart?.strength?.favorable || []).slice(0, 2).join("·") || "—",
    gi: (chart?.strength?.burden || chart?.strength?.unfavorable || []).slice(0, 2).join("·") || "—",
    wealth: chart?.strength?.roles?.wealth || "—",
    child: chart?.strength?.roles?.child || "—",
    officer: chart?.strength?.roles?.officer || "—",
    mine: chart?.strength?.roles?.mine || "—",
  };
}

function wealthPeaks(reading, limit = 4) {
  const wealth = (reading.forecast || []).find((f) => f.id === "wealth");
  return (wealth?.years || []).filter((y) => y.score >= 68).slice(0, limit);
}

function wealthSoft(reading, limit = 3) {
  const wealth = (reading.forecast || []).find((f) => f.id === "wealth");
  return (wealth?.years || [])
    .filter((y) => typeof y.score === "number" && y.score < 58)
    .slice(0, limit);
}

function decadePeaks(reading) {
  return (reading.guide?.decades || [])
    .filter((c) => c?.gzKo && c.gzKo !== "대운 전" && typeof c.score === "number" && c.score >= 66)
    .slice(0, 2);
}

function monthWealth(reading) {
  const year = reading.yearFortune?.defaultYear || reading.analysisYear || new Date().getFullYear();
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  const soft = [...months]
    .sort((a, b) => (b.wealthScore ?? b.score ?? 0) - (a.wealthScore ?? a.score ?? 0))
    .slice(0, 4)
    .map((m) => `${m.month}월`);
  const hard = [...months]
    .sort((a, b) => (a.wealthScore ?? a.score ?? 100) - (b.wealthScore ?? b.score ?? 100))
    .slice(0, 3)
    .map((m) => `${m.month}월`);
  return { year, soft, hard };
}

function tenWealth(reading) {
  const rows = reading.tenYear?.years || [];
  const ranked = [...rows]
    .map((r) => ({
      year: r.year,
      score: r.wealth?.score ?? r.wealthScore ?? r.score ?? 0,
      gz: r.gzKo || "",
    }))
    .filter((r) => r.year >= 2027 && r.year <= 2036)
    .sort((a, b) => b.score - a.score);
  const top = ranked.filter((r) => r.score >= 66).slice(0, 3);
  const low = ranked.filter((r) => r.score > 0 && r.score <= 52).slice(0, 2);
  const lines = [];
  if (top.length) {
    lines.push(
      `정산·저축·계약 조율이 비교적 수월해 보이는 해(참고): ${top.map((r) => `${r.year}년`).join(", ")}.`,
    );
  }
  if (low.length) {
    lines.push(
      `지출·보증·충동 소비를 조심할 해(참고): ${low.map((r) => `${r.year}년`).join(", ")}. ‘손실 확정’이 아니라 점검 해로 읽으세요.`,
    );
  }
  if (!lines.length) {
    lines.push("2027~2036년은 큰 기복보다 해마다 고정비·비상금 규칙 하나를 지키는 페이스가 안전합니다.");
  }
  lines.push("10년 재물 흐름은 참고용이며, 투자 수익·횡재·부동산 상승·사업 성공을 보장하지 않습니다.");
  return lines;
}

function focusBoost(focus, id) {
  const f = normalizeMoneyFocus(focus);
  if (!f || f === "other") return 0;
  const map = {
    save: ["innate", "earn", "save", "habit", "life_flow"],
    expand: ["biz", "earn", "job_fit", "invest", "decade"],
    startup: ["biz", "job_fit", "side", "risk", "months"],
    job: ["job_fit", "earn", "side", "months", "decade"],
    side: ["side", "earn", "habit", "months"],
    debt: ["risk", "save", "habit", "mid", "retire_money"],
    estate: ["invest", "risk", "mid", "decade"],
    invest: ["invest", "risk", "habit", "decade"],
    retire: ["retire_money", "mid", "life_flow", "decade"],
  };
  return (map[f] || []).includes(id) ? 1 : 0;
}

/**
 * @returns {{ title: string, items: object[], sections: object[], disclaimer: string }}
 */
export function buildWealthDeepAnalysis(reading) {
  const chart = reading.chart || {};
  const profile = reading.profile || {};
  const role = normalizeWorkRole(profile.role);
  const retired = isRetiredRole(role);
  const business = isBusinessRole(role);
  const seeking = isSeekingRole(role);
  const bundle = ys(chart);
  const peaks = wealthPeaks(reading);
  const soft = wealthSoft(reading);
  const decades = decadePeaks(reading);
  const months = monthWealth(reading);
  const peakLine = peaks.length ? peaks.map((y) => `${y.year}년`).join(", ") : "";
  const softLine = soft.length ? soft.map((y) => `${y.year}년`).join(", ") : "";
  const decadeLine = decades.length
    ? decades.map((c) => `${c.startYear}–${c.endYear}년 ${c.gzKo}`).join(", ")
    : "";
  const focus = profile.moneyFocus || "";
  const focusNote = profile.moneyFocusNote || "";
  const roleLabel = profile.roleLabel || "생활";

  const roleLead = retired
    ? `은퇴·퇴직으로 입력하셨습니다. 승진·취업형 문장보다 생활비·연금·고정 지출 리듬을 중심으로 읽습니다.`
    : seeking
      ? `${roleLabel}으로 입력하셨습니다. 큰 투자보다 준비 비용·첫 수입 시점을 중심으로 읽습니다.`
      : business
        ? `${roleLabel}으로 입력하셨습니다. 매출보다 입금·미수금·고정비가 본체입니다.`
        : role === "undisclosed" || role === "general"
          ? `직업·소득 형태를 특정하지 않았습니다. 직장·사업·가계 가능성을 조건부로만 참고합니다.`
          : `${roleLabel} 기준으로 수입·지출 리듬을 읽습니다.`;

  const items = [
    {
      id: "innate",
      title: "1. 타고난 재물 성향",
      lines: uniq([
        roleLead,
        `일간 ${chart.dayMasterKo || "—"}(${chart.dayElement || "—"}) · ${chart.strength?.label || "강도 참고"}. 재성과 맞닿는 기운은 ${bundle.wealth} 쪽입니다.`,
        `월주 태도(${chart.monthGod || "—"})는 돈을 벌고 쓰는 ‘바깥 페이스’로 드러나기 쉽습니다.`,
        "성향은 참고이며, 부·가난을 단정하지 않습니다.",
      ]),
    },
    {
      id: "earn",
      title: "2. 돈을 버는 방식과 재물 형성 유형",
      lines: uniq([
        `식상(표현·결과물) ${bundle.child}이 수입 통로가 되는지, 관성(자리·규칙) ${bundle.officer}이 수입의 규칙을 만드는지 함께 봅니다.`,
        business
          ? "사업·자영업은 ‘판을 키우는 달’보다 ‘입금이 들어오는 규칙’이 먼저입니다."
          : seeking
            ? "취업·이직 준비기에는 포트폴리오·자격처럼 ‘문서가 되는 수입 준비’가 형성 유형에 가깝습니다."
            : retired
              ? "은퇴 후에는 근로소득보다 연금·저축·고정 수입의 안정이 형성 유형의 중심입니다."
              : "직장 소득은 성과·평가가 문서로 남을 때 형성이 또렷해집니다.",
        "특정 직업·사업의 성공을 보장하지 않습니다.",
      ]),
    },
    {
      id: "save",
      title: "3. 돈을 모으고 관리하는 능력",
      lines: uniq([
        `도움 기운 ${bundle.hee}을 저축·정산 규칙에 먼저 들이면 체감이 빠릅니다.`,
        "관리력은 ‘많이 버는 힘’보다 ‘나가는 날을 잠그는 힘’에 가깝습니다. 고정비 목록 한 장이 기본입니다.",
        profile.children === "yes"
          ? "자녀 있음으로 선택하셨다면, 교육·돌봄 지출을 별도 칸으로 두면 흔들림이 줄어듭니다."
          : "",
      ]),
    },
    {
      id: "habit",
      title: "4. 재물 축적에 유리한 생활 습관",
      lines: uniq([
        "입금·청구를 같은 요일에 확인하는 습관이 축적에 유리합니다.",
        `부담 기운 ${bundle.gi}이 셀 때는 비교 소비·야간 쇼핑을 ‘하지 않을 일’로 메모하세요.`,
        "습관 조언은 참고이며, 특정 금액의 축적을 약속하지 않습니다.",
      ]),
    },
    {
      id: "risk",
      title: "5. 재물의 손실 및 과소비 주의점",
      lines: uniq([
        softLine
          ? `지출·보증을 조심할 해(참고): ${softLine}. ‘망한다’가 아니라 점검이 필요한 때로 읽으세요.`
          : "점수가 낮아 보이는 해에는 신규 빚보다 상환·정리 일정을 우선하세요.",
        "손재는 대개 보증·당일 큰 송금·비교 소비에서 옵니다. 좋은 소식일수록 하루를 자고 금액·날짜를 문장으로 남기세요.",
        "손실·파산을 예언하거나 확정하지 않습니다.",
      ]),
    },
    {
      id: "job_fit",
      title: "6. 직장 소득과 사업 소득의 적합성",
      lines: uniq([
        business
          ? "사업 소득 적합성이 입력 상황과 맞닿아 있습니다. 그래도 직장형 안정 수입(계약·단골)을 일부 남겨 두면 기복이 줄어듭니다."
          : seeking
            ? "지금은 사업 확장보다 안정 소득(취업·계약) 쪽이 우선 후보입니다. 창업은 생활비가 잠긴 뒤로 미뤄도 됩니다."
            : retired
              ? "은퇴 후에는 사업·직장 ‘성공’보다 고정 수입과 지출 상한이 적합성의 기준입니다."
              : `비겁(나와 같은 기운) ${bundle.mine}과 관성 ${bundle.officer}의 균형으로, 조직 안 소득과 바깥 기회 소득의 비율을 조율하세요.`,
        "어느 한쪽만 맞다고 단정하지 않습니다.",
      ]),
    },
    {
      id: "biz",
      title: "7. 창업 및 사업 운영 성향",
      lines: uniq([
        business
          ? "운영 성향은 확장보다 입금·재고·인력 고정비를 먼저 보는 쪽에 가깝습니다."
          : retired || role === "homemaker"
            ? "창업을 재촉하지 않습니다. 관심 있다면 작은 실험·단발 판매부터 위험을 낮춰 보세요."
            : "창업 성향이 보여도, 생활비 3~6개월이 잠기기 전에는 본업을 유지하는 편이 안전합니다.",
        peakLine ? `사업·계약 조율이 비교적 열리는 해(참고): ${peakLine}.` : "",
        "사업 성공·매출 급등을 보장하지 않습니다.",
      ]),
    },
    {
      id: "side",
      title: "8. 부업과 추가 수입에 관한 조언",
      lines: uniq([
        role === "employee" || role === "job_change"
          ? "부업은 회사 규정·근로계약을 확인한 뒤에만 여세요. 본업 평가를 해치는 일정은 피하세요."
          : "추가 수입은 ‘새 판’보다 기존 기술·단골·중고 정리처럼 이미 있는 것에서 시작하는 편이 실속입니다.",
        "부업 소득을 예언하지 않으며, 세금·신고는 별도 확인이 필요합니다.",
      ]),
    },
    {
      id: "invest",
      title: "9. 투자 및 부동산 관련 성향과 위험관리",
      lines: uniq([
        focus === "estate" || focus === "invest"
          ? `선택 관심(‘${profile.moneyFocusLabel}’)을 반영해, 수익 기대보다 원금·유동성·수수료를 먼저 적으세요.`
          : "투자·부동산은 ‘기회’보다 ‘잃어도 생활이 유지되는지’가 기준입니다.",
        "분산·분할 매수·문서 확인이 위험관리의 기본입니다. 지인 권유·당일 결정은 하루 미루세요.",
        "투자 수익·시세 상승·횡재를 확정하거나 보장하지 않습니다.",
      ]),
    },
    {
      id: "life_flow",
      title: "10. 인생 전반의 재물 흐름",
      lines: uniq([
        decadeLine
          ? `대운에서 재물·생활이 움직이기 쉬운 구간(참고): ${decadeLine}.`
          : "대운에서는 화려한 확장보다 정리와 청구가 먼저인 해가 이득인 경우가 많습니다.",
        "초년·중년·말년을 한 문장으로 단정하지 않고, 구간마다 저축·부채·주거 목표만 바꿔 적으세요.",
      ]),
    },
    {
      id: "mid",
      title: "11. 중년 이후 재물 관리 방향",
      lines: uniq([
        "중년 이후는 수익률보다 고정비 상한·보험·의료·주거 점검이 관리의 중심이 됩니다.",
        retired
          ? "이미 은퇴·퇴직 단계라면, 중년형 ‘소득 확대’보다 지출 리듬 유지가 우선입니다."
          : "소득이 올라갈 때일수록 생활 수준을 한꺼번에 올리지 마세요.",
      ]),
    },
    {
      id: "retire_money",
      title: "12. 은퇴 이후 노후 경제생활",
      lines: uniq([
        retired
          ? "노후 경제는 연금·저축·고정 지출의 균형입니다. 큰 투자·보증을 새롭게 열지 않는 편이 안전합니다."
          : "은퇴 전 준비는 ‘얼마나 벌지’보다 ‘매달 나가도 되는 상한’을 정하는 일입니다.",
        "노후 풍요·빈곤을 예언하지 않습니다.",
      ]),
    },
    {
      id: "months",
      title: "13. 2027년 월별 재물운과 생활 조언",
      lines: uniq([
        `${months.year}년 재물 지수가 비교적 무난한 달(참고): ${months.soft.length ? months.soft.join(", ") : "뚜렷한 高峰 없음 — 분기 정산"}.`,
        months.hard.length
          ? `지출을 잠글 달(참고): ${months.hard.join(", ")}. 신규 대출·보증은 미루세요.`
          : "",
        "월별 지수는 참고이며, 그달에 횡재·손실이 난다는 뜻이 아닙니다.",
      ]),
    },
    {
      id: "decade",
      title: "14. 2027~2036년 재물 흐름과 준비 방향",
      lines: uniq([
        ...tenWealth(reading),
        focus === "other" && focusNote ? `직접 입력 관심 참고: ${focusNote.slice(0, 120)}` : "",
        profile.moneyFocusLabel
          ? `선택하신 경제적 관심(‘${profile.moneyFocusLabel}’)에 맞춰 위 시기·점검을 우선 적용해 보세요.`
          : "",
        "해마다 ‘고정비 한 줄·비상금 규칙 하나’만 남겨도 점수 기복보다 생활이 안정됩니다.",
      ]),
    },
  ].map((item) => {
    if (focusBoost(focus, item.id) && item.lines[0] && !item.lines[0].startsWith("〔선택 관심〕")) {
      return { ...item, lines: [`〔선택 관심〕 ${item.lines[0]}`, ...item.lines.slice(1)] };
    }
    return item;
  });

  const groups = [
    { title: "심층 · 재물 성향·형성·관리", ids: ["innate", "earn", "save", "habit"] },
    { title: "심층 · 주의·소득 적합성·사업·부업", ids: ["risk", "job_fit", "biz", "side"] },
    { title: "심층 · 투자·인생·중년·노후", ids: ["invest", "life_flow", "mid", "retire_money"] },
    { title: "심층 · 2027 월별·10년 재물", ids: ["months", "decade"] },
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
    title: "재물운 심층 분석",
    items,
    sections,
    disclaimer:
      "이 심층 분석은 전통 명리의 재물·시기 해석을 생활 조언으로 옮긴 참고용입니다. 투자 수익·횡재·사업 성공·부동산 상승·파산을 예언하거나 보장하지 않습니다.",
  };
}

export function wealthDeepSectionsForPack(reading) {
  const deep = buildWealthDeepAnalysis(reading);
  return [...deep.sections, { title: "심층 분석 안내", lines: [deep.disclaimer] }];
}
