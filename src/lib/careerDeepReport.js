/**
 * 직업·사업운 심층 — 나이·경제활동 상태 반영.
 * 은퇴 고객에게 승진·취업 문장이 무조건 나오지 않도록 분기.
 */

import {
  isBusinessRole,
  isRetiredRole,
  isSeekingRole,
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
    child: chart?.strength?.roles?.child || "—",
    officer: chart?.strength?.roles?.officer || "—",
    wealth: chart?.strength?.roles?.wealth || "—",
    mine: chart?.strength?.roles?.mine || "—",
  };
}

function ageOf(reading) {
  const y = Number(reading?.person?.birthYear || reading?.birth?.year);
  const ay = Number(reading?.analysisYear || reading?.yearFortune?.defaultYear || new Date().getFullYear());
  if (!y || y < 1900) return null;
  return ay - y;
}

function careerPeaks(reading, limit = 4) {
  const career = (reading.forecast || []).find((f) => f.id === "career");
  return (career?.years || []).filter((y) => y.score >= 68).slice(0, limit);
}

function monthCareer(reading) {
  const year = reading.yearFortune?.defaultYear || reading.analysisYear || new Date().getFullYear();
  const months = reading.yearFortune?.byYear?.[year]?.months || [];
  const soft = [...months]
    .sort((a, b) => (b.careerScore ?? b.score ?? 0) - (a.careerScore ?? a.score ?? 0))
    .slice(0, 4)
    .map((m) => `${m.month}월`);
  const hard = [...months]
    .sort((a, b) => (a.careerScore ?? a.score ?? 100) - (b.careerScore ?? b.score ?? 100))
    .slice(0, 3)
    .map((m) => `${m.month}월`);
  return { year, soft, hard };
}

function tenCareer(reading, retired) {
  const rows = reading.tenYear?.years || [];
  const ranked = [...rows]
    .map((r) => ({
      year: r.year,
      score: r.career?.score ?? r.careerScore ?? r.score ?? 0,
    }))
    .filter((r) => r.year >= 2027 && r.year <= 2036)
    .sort((a, b) => b.score - a.score);
  const top = ranked.filter((r) => r.score >= 66).slice(0, 3);
  const lines = [];
  if (retired) {
    lines.push(
      "은퇴·퇴직 이후 10년은 ‘승진·취업 곡선’보다 생활 리듬·가벼운 경제활동·건강 페이스로 읽습니다.",
    );
    if (top.length) {
      lines.push(
        `활동·정리·단발 수입이 비교적 수월해 보이는 해(참고): ${top.map((r) => `${r.year}년`).join(", ")}.`,
      );
    }
  } else if (top.length) {
    lines.push(
      `업무·계약·역할 조율이 비교적 열리는 해(참고): ${top.map((r) => `${r.year}년`).join(", ")}.`,
    );
  } else {
    lines.push("2027~2036년은 큰 이직보다 해마다 역할·스킬 하나를 깊게 하는 페이스가 안전합니다.");
  }
  lines.push("10년 직업 흐름은 참고용이며, 승진·취업·창업 성공을 보장하지 않습니다.");
  return lines;
}

/**
 * @returns {{ title: string, items: object[], sections: object[], disclaimer: string }}
 */
export function buildCareerDeepAnalysis(reading) {
  const chart = reading.chart || {};
  const profile = reading.profile || {};
  const role = normalizeWorkRole(profile.role);
  const retired = isRetiredRole(role);
  const business = isBusinessRole(role);
  const seeking = isSeekingRole(role);
  const bundle = ys(chart);
  const peaks = careerPeaks(reading);
  const months = monthCareer(reading);
  const age = ageOf(reading);
  const peakLine = peaks.length ? peaks.map((y) => `${y.year}년`).join(", ") : "";
  const roleLabel = profile.roleLabel || "생활";
  const midAge = age != null && age >= 45;
  const lateAge = age != null && age >= 60;

  const contextLead = retired
    ? `은퇴·퇴직으로 입력하셨습니다. 승진·취업·이직 문장은 생략하고, 제2의 활동·노후 리듬을 중심으로 읽습니다.`
    : seeking
      ? `${roleLabel}으로 입력하셨습니다. 조직 안 승진보다 첫 자리·전환 준비를 중심으로 읽습니다.`
      : business
        ? `${roleLabel}으로 입력하셨습니다. 직함보다 운영·거래·인력 리듬이 본체입니다.`
        : role === "homemaker"
          ? `전업주부로 입력하셨습니다. 가정 리듬과 선택적 경제활동을 함께 봅니다.`
          : role === "undisclosed" || role === "general"
            ? `직업 상태를 특정하지 않았습니다. 직장·사업·전환 가능성을 조건부로만 참고합니다.`
            : `${roleLabel} 기준으로 조직·업무 리듬을 읽습니다.`;

  const items = [
    {
      id: "talent",
      title: "타고난 적성과 재능",
      lines: uniq([
        contextLead,
        `일간 ${chart.dayMasterKo || "—"}(${chart.dayElement || "—"}) · 식상 ${bundle.child} · 관성 ${bundle.officer}.`,
        "재능은 ‘잘한다’보다 ‘오래 해도 지치지 않는 일’로 읽으세요. 특정 직업을 단정하지 않습니다.",
      ]),
    },
    {
      id: "fields",
      title: "성격에 어울리는 직업 분야",
      lines: uniq([
        `도움 기운 ${bundle.hee}과 맞는 환경(문서·현장·사람·숫자 중 본인 강점)을 고르세요.`,
        retired
          ? "분야는 ‘새 직함’보다 취미·봉사·가벼운 기술 전수로 넓혀 봐도 됩니다."
          : "분야 후보는 참고이며, 합격·취업을 보장하지 않습니다.",
      ]),
    },
    {
      id: "type",
      title: "직장인형과 사업가형 성향",
      lines: uniq([
        business
          ? "입력 상황은 사업가·자영업 쪽에 가깝습니다. 그래도 규칙·정산 습관은 직장형 강점을 빌려 오세요."
          : retired
            ? "은퇴 후에는 직장인형·사업가형 경쟁보다, 하루 리듬에 맞는 활동 형태가 중요합니다."
            : seeking
              ? "지금은 사업가형 확장보다 직장·계약형 안정 자리를 먼저 보는 편이 현실적입니다."
              : `비겁 ${bundle.mine}과 관성 ${bundle.officer}의 비율로, 조직 안 성장과 바깥 기회 중 어디에 힘이 가는지 조율하세요.`,
      ]),
    },
    {
      id: "org",
      title: "조직생활과 독립적인 업무 적합성",
      lines: uniq([
        retired
          ? "조직·독립의 적합성은 ‘직장 복귀 필수’가 아니라, 공동 활동 vs 혼자 하는 일의 선호로만 참고하세요."
          : business
            ? "독립 업무가 편해도, 회계·법률·영업처럼 역할이 갈리는 파트너는 조직형 장치를 일부 두세요."
            : "조직 생활은 보고·일정·평가 문서가 있을 때 안정되고, 독립 업무는 마감·정산 규칙을 스스로 걸 때 안정됩니다.",
      ]),
    },
    {
      id: "relation",
      title: "직장 내 인간관계",
      lines: uniq([
        retired
          ? "직장 내 관계는 ‘복귀’ 전제가 아닙니다. 모임·동호회·이웃 관계의 거리 조절로 바꿔 읽으세요."
          : "갈등은 공개 비판보다 날짜·역할·요청을 문장으로 남기는 쪽이 덜 커집니다.",
        "특정인의 배신·퇴사를 예언하지 않습니다.",
      ]),
    },
    {
      id: "promo",
      title: "승진 및 업무 변화에 관한 전통적 해석",
      lines: uniq([
        retired
          ? "은퇴·퇴직 단계에서는 승진 해석을 적용하지 않습니다. 대신 역할·일정·건강 페이스의 변화를 봅니다."
          : seeking
            ? "승진보다 ‘첫 자리·전환 자리’의 조건(업무·보수·출퇴근)을 점검하세요. 승진 시기를 확정하지 않습니다."
            : peakLine
              ? `업무·평가·역할 조율이 비교적 열리는 해(참고): ${peakLine}. 승진을 보장하지 않습니다.`
              : "업무 변화는 직함보다 역할·보고선·업무량이 바뀔 때로 읽으세요. 승진을 확정하지 않습니다.",
      ]),
    },
    {
      id: "switch",
      title: "이직과 전직을 고려할 때 점검할 사항",
      lines: uniq([
        retired
          ? "이직·전직 점검은 생략합니다. 필요하면 ‘가벼운 새 활동’의 시간·체력·비용만 점검하세요."
          : "이직 전에는 ①생활비 3개월 ②새 업무 하루 루틴 ③퇴사 전 인수인계 문장 세 가지를 적으세요.",
        role === "job_change" ? "이직 준비 중으로 입력하셨습니다. 감정 결정보다 조건 표를 먼저 만드세요." : "",
        "합격·연봉 상승을 보장하지 않습니다.",
      ]),
    },
    {
      id: "startup",
      title: "창업과 사업 운영 시 강점 및 약점",
      lines: uniq([
        business
          ? `강점은 판을 여는 추진, 약점은 미수금·고정비 누락인 경우가 많습니다. 재성 ${bundle.wealth} 쪽을 정산 규칙에 연결하세요.`
          : retired || role === "homemaker"
            ? "창업을 권하지 않습니다. 관심 있다면 작은 실험·단발부터 위험을 낮추세요."
            : "창업 강점이 보여도 생활비 잠금 전에는 본업 유지를 권합니다. 성공을 보장하지 않습니다.",
      ]),
    },
    {
      id: "partner",
      title: "동업과 협력관계",
      lines: uniq([
        "동업은 신뢰보다 역할·지분·탈퇴·정산을 문서로 먼저 정할 때 덜 흔들립니다.",
        "동업 성패·배신을 예언하지 않습니다.",
      ]),
    },
    {
      id: "side",
      title: "부업과 새로운 수입원",
      lines: uniq([
        role === "employee"
          ? "부업은 회사 규정 확인 후, 본업 평가를 해치지 않는 범위에서만."
          : "새 수입원은 이미 가진 기술·인맥·물건에서 시작하는 편이 실속입니다.",
        "부업 소득을 예언하지 않습니다.",
      ]),
    },
    {
      id: "second",
      title: "중년 이후 제2의 직업",
      lines: uniq([
        midAge || lateAge || retired
          ? "제2의 직업은 ‘명예 직함’보다 체력이 되는 요일·시간대에 맞는 일이 오래갑니다."
          : age != null && age < 40
            ? "아직 중년 전입니다. 제2의 직업보다 지금 역할의 깊이와 비상 스킬 하나를 쌓으세요."
            : "중년 이후를 대비해, 직장 밖에서도 설명 가능한 기술 하나를 문서화해 두세요.",
        "제2의 직업 성공을 보장하지 않습니다.",
      ]),
    },
    {
      id: "after",
      title: "은퇴 이후 적합한 경제활동",
      lines: uniq([
        retired || lateAge
          ? "적합한 활동은 고강도 사업보다 리듬이 일정한 소규모·시간제·재능 나눔 쪽에 가깝습니다."
          : "은퇴 이후를 미리 적는다면, ‘매주 하는 일·하지 않을 일’ 두 줄이면 충분합니다.",
        "특정 사업·재취업 성공을 약속하지 않습니다.",
      ]),
    },
    {
      id: "months",
      title: "2027년 월별 직업 및 사업운",
      lines: uniq([
        retired
          ? `${months.year}년에는 승진·면접 달력보다, 활동·정리·건강 점검이 수월한 달(참고): ${months.soft.length ? months.soft.join(", ") : "분기 단위로 일정 조율"}.`
          : `${months.year}년 업무·계약 조율이 비교적 수월한 달(참고): ${months.soft.length ? months.soft.join(", ") : "뚜렷한 高峰 없음 — 분기 점검"}.`,
        months.hard.length
          ? retired
            ? `무리한 일정·큰 결정을 미룰 달(참고): ${months.hard.join(", ")}.`
            : `이직·계약 서명을 서두르지 않을 달(참고): ${months.hard.join(", ")}.`
          : "",
        "월별 지수는 참고이며, 그달의 취업·승진·매출을 보장하지 않습니다.",
      ]),
    },
    {
      id: "decade",
      title: "향후 10년간 직업 변화 흐름",
      lines: uniq([
        ...tenCareer(reading, retired),
        age != null ? `참고 나이(분석 연 기준): 약 ${age}세.` : "",
      ]),
    },
  ];

  const groups = [
    { title: "심층 · 적성·분야·성향·조직", ids: ["talent", "fields", "type", "org"] },
    { title: "심층 · 관계·변화·이직·창업", ids: ["relation", "promo", "switch", "startup"] },
    { title: "심층 · 동업·부업·중년·은퇴", ids: ["partner", "side", "second", "after"] },
    { title: "심층 · 2027 월별·10년 직업", ids: ["months", "decade"] },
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
    title: "직업·사업운 심층 분석",
    items,
    sections,
    disclaimer:
      "이 심층 분석은 전통 명리의 직업·시기 해석을 생활 조언으로 옮긴 참고용입니다. 승진·취업·창업 성공·매출을 예언하거나 보장하지 않습니다. 은퇴·퇴직으로 입력한 경우 승진·취업형 문장을 강제하지 않습니다.",
  };
}

export function careerDeepSectionsForPack(reading) {
  const deep = buildCareerDeepAnalysis(reading);
  return [...deep.sections, { title: "심층 분석 안내", lines: [deep.disclaimer] }];
}

export function businessDeepSectionsForPack(reading) {
  const deep = buildCareerDeepAnalysis(reading);
  const bizIds = ["type", "startup", "partner", "side", "months", "decade"];
  const byId = Object.fromEntries(deep.items.map((it) => [it.id, it]));
  const lines = uniq(
    bizIds.flatMap((id) => {
      const it = byId[id];
      if (!it) return [];
      return [`【${it.title}】`, ...it.lines.slice(0, 3)];
    }),
  );
  return [
    { title: "심층 · 사업·운영·협력", lines },
    { title: "심층 분석 안내", lines: [deep.disclaimer] },
  ];
}
