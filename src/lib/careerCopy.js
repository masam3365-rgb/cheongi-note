/** 직업운 생활 설명 — 기존 전문 해석 뒤에만 붙임 (계산된 값만 사용) */

const LIFE_BY_STEM = {
  갑: "내 중심 기운이 곧은 나무에 가깝습니다. 일을 크게 벌리는 힘이 있으니, 시작한 일을 마감표로 닫는 습관이 강점이 됩니다.",
  을: "내 중심 기운이 유연한 줄기에 가깝습니다. 여러 사람과 맞춰 가는 힘이 있으니, 역할을 나누면 직장 생활이 한결 편해집니다.",
  병: "내 중심 기운이 밝은 불에 가깝습니다. 자리를 데우는 힘이 있으니, 발표·미팅 뒤에는 핵심만 짧게 남겨 두면 좋습니다.",
  정: "내 중심 기운이 은은한 등불에 가깝습니다. 꾸준히 밝히는 힘이 있으니, 주간 성과를 한 줄로 적어두면 평가가 또렷해집니다.",
  무: "내 중심 기운이 산처럼 든든한 편입니다. 받쳐 주는 힘이 있으니, 급한 결정보다 일정과 책임을 먼저 정리하면 흔들림이 덜합니다.",
  기: "내 중심 기운이 밭을 가꾸는 결에 가깝습니다. 실무를 챙기는 힘이 있으니, 작은 일을 끝까지 마감하는 편이 신뢰를 만듭니다.",
  경: "내 중심 기운이 잘라 정리하는 결에 가깝습니다. 기준을 세우는 힘이 있으니, 맞는 말도 한 톤 낮추면 관계가 덜 마르습니다.",
  신: "내 중심 기운이 다듬어진 결에 가깝습니다. 품질을 보는 눈이 있으니, 완성도를 지키는 일이 강점으로 이어지기 쉽습니다.",
  임: "내 중심 기운이 큰 물결에 가깝습니다. 흐름을 읽는 힘이 있으니, 혼자 결론 내기 전에 공유 시점을 정해 두면 좋습니다.",
  계: "내 중심 기운이 가는 물줄기에 가깝습니다. 세밀히 살피는 힘이 있으니, 자료와 메모를 정리해 두면 팀에 도움이 됩니다.",
};

const LIFE_BY_YONG = {
  목: "지금은 새 일·배움·확장을 조금씩 열어 두면 좋습니다. 배움이나 제안은 주 1개만 실행하고, 나머지는 대기열에 두세요.",
  화: "지금은 사람·표현·연결이 힘이 됩니다. 미팅이 있는 날에는 다음 할 일을 한 줄로 남겨 두세요.",
  토: "지금은 운영·안정·정리를 우선해 보세요. 업무 범위를 문장으로 적어 두면 과로가 줄어듭니다.",
  금: "지금은 마감·기준·정산이 평가를 또렷하게 만듭니다. 기한과 결과물을 같은 메모에 두면 좋습니다.",
  수: "지금은 전략·정보·타이밍을 천천히 보는 편이 맞습니다. 급하게 답하기보다 하루를 자고 회신하는 규칙이 도움이 됩니다.",
};

const LIFE_MONTH_GOD = {
  비견: "사회에서 자주 드러나는 태도는 ‘함께 어깨를 맞대는’ 결에 가깝습니다. 동료와 역할을 나누면 속도가 납니다.",
  겁재: "사회에서 자주 드러나는 태도는 ‘경쟁·돌파’ 결에 가깝습니다. 승부욕은 강점으로 쓰되, 편 가르기는 줄이세요.",
  식신: "사회에서 자주 드러나는 태도는 ‘만들어 보여주는’ 결에 가깝습니다. 결과물을 먼저 보여 주면 설득이 쉬워집니다.",
  상관: "사회에서 자주 드러나는 태도는 ‘아이디어로 판을 여는’ 결에 가깝습니다. 말은 짧게, 근거는 붙이면 좋습니다.",
  편재: "사회에서 자주 드러나는 태도는 ‘바깥 기회와 판’을 살피는 결에 가깝습니다. 새 일감도 마감 가능 여부부터 보세요.",
  정재: "사회에서 자주 드러나는 태도는 ‘차곡차곡 실무’ 결에 가깝습니다. 숫자와 기한을 지키면 신뢰가 쌓입니다.",
  편관: "사회에서 자주 드러나는 태도는 ‘책임·압박을 떠안는’ 결에 가깝습니다. 권한과 마감을 먼저 확인하면 부담이 줄습니다.",
  정관: "사회에서 자주 드러나는 태도는 ‘원칙·자리’ 결에 가깝습니다. 공식 절차를 따르면 일이 덜 꼬입니다.",
  편인: "사회에서 자주 드러나는 태도는 ‘남다른 시각·특수 분야’ 결에 가깝습니다. 혼자 파는 기술을 한 사람에게만 보여 주세요.",
  정인: "사회에서 자주 드러나는 태도는 ‘배움·문서·도움’ 결에 가깝습니다. 자격·자료가 다음 자리를 받쳐 줍니다.",
};

const LIFE_OFFICER = {
  정관: "원국에 ‘원칙과 자리’ 기운이 보입니다. 보고·기한·절차를 지키면 직장에서 믿음이 쌓이기 쉽습니다.",
  편관: "원국에 ‘책임과 돌파’ 기운이 보입니다. 급한 일을 맡을 때일수록 역할 범위를 글로 남겨 두세요.",
};

const LIFE_RESOURCE = {
  정인: "원국에 ‘배움과 문서’ 기운이 보입니다. 공부·자료를 쌓아 두면 나중에 평가나 이동에 도움이 됩니다.",
  편인: "원국에 ‘특수 분야·직관’ 기운이 보입니다. 남이 안 보는 자료를 정리해 두면 실력이 드러납니다.",
};

export function buildCareerLifePlain(chart, guide, nature, profile) {
  const lines = [];
  const stem = chart?.dayMasterKo;
  const yong = chart?.strength?.favorable?.[0];
  const monthGod = chart?.monthGod;
  const gods = (chart?.pillars || [])
    .filter((p) => !(chart?.hourUnknown && p.label === "시주"))
    .map((p) => p.shiShen)
    .filter(Boolean);
  const officerHit = ["정관", "편관"].filter((g) => gods.includes(g));
  const resourceHit = ["정인", "편인"].filter((g) => gods.includes(g));

  if (stem && LIFE_BY_STEM[stem]) lines.push(LIFE_BY_STEM[stem]);
  else {
    lines.push(
      "내 중심 기운 정보가 충분하지 않아 일반적인 참고로만 말씀드립니다. 맡은 일과 마감을 한 줄로 적어 두는 습관부터 두시면 됩니다.",
    );
  }

  if (nature?.fit || nature?.trait) {
    const parts = [];
    if (nature.trait) parts.push(nature.trait);
    if (nature.fit) parts.push(`잘 맞는 일의 결은 ${nature.fit} 쪽입니다.`);
    lines.push(
      `직장에서의 강점: ${parts.join(" ")} 다만 이 안내가 특정 직업의 성공이나 취업을 보장하지는 않습니다.`,
    );
  } else {
    lines.push(
      "직업 성향 자료가 충분하지 않습니다. 추측하지 않고, 지금 맡은 일에서 ‘끝까지 마감한 일’ 하나만 기록해 보세요.",
    );
  }

  if (nature?.slip) {
    lines.push(`주의할 점: ${nature.slip}입니다. 짧게 메모로 보완하면 실수가 눈에 띄게 줄어듭니다.`);
  } else if (monthGod && LIFE_MONTH_GOD[monthGod]) {
    lines.push(LIFE_MONTH_GOD[monthGod]);
  } else {
    lines.push(
      "월주 태도 값이 뚜렷하지 않으면, 상사·동료에게 보이는 말투만 한 톤 낮춰도 관계가 편해지는 경우가 많습니다.",
    );
  }

  if (yong && LIFE_BY_YONG[yong]) lines.push(LIFE_BY_YONG[yong]);
  else {
    lines.push(
      "도움이 되는 기운 값이 뚜렷하지 않습니다. 이럴 때는 새 일보다 이번 주 마감 하나부터 정리하시는 편이 안전합니다.",
    );
  }

  if (officerHit.length) {
    officerHit.forEach((g) => {
      if (LIFE_OFFICER[g]) lines.push(LIFE_OFFICER[g]);
    });
  } else if (resourceHit.length) {
    resourceHit.forEach((g) => {
      if (LIFE_RESOURCE[g]) lines.push(LIFE_RESOURCE[g]);
    });
  } else {
    lines.push(
      "자리·책임이나 배움 관련 글자가 원국에서 뚜렷하지 않습니다. 무리해 해석하지 말고, 맡은 범위를 문장으로만 적어 두세요.",
    );
  }

  const decades = (guide?.decades || []).filter((c) => c?.gzKo && c.gzKo !== "대운 전" && c.startYear && c.endYear);
  const focus = decades.find((c) => typeof c.score === "number" && c.score >= 70) || decades[0];
  if (focus) {
    const level = focus.level ? `(${focus.level})` : "";
    lines.push(
      profile?.role === "retiree"
        ? `큰 흐름(대략 10년)으로 ${focus.startYear}–${focus.endYear}년 ${focus.gzKo}${level} 구간이 자료에 있습니다. 이 시기에도 생활비와 컨디션을 먼저 맞추고, 수입을 단정하지 않습니다.`
        : `큰 흐름(대략 10년)으로 ${focus.startYear}–${focus.endYear}년 ${focus.gzKo}${level} 구간이 자료에 있습니다. 이 시기에도 승진·이직을 단정하지 말고, 기록·수면·역할 분담부터 챙기시면 됩니다.`,
    );
  } else {
    lines.push(
      "지금은 대운 구간 자료가 충분하지 않습니다. 대운을 추측하기보다, 이번 달 할 일 목록만 먼저 정리해 두세요.",
    );
  }

  // 지금 실천할 일 한 가지
  if (nature?.slip) {
    lines.push(`지금 실천할 일 한 가지: ‘${nature.slip}’이 나오기 쉬운 날에는, 중요한 메일·보고를 보내기 전 한 번만 다시 읽어 보세요.`);
  } else if (yong === "금") {
    lines.push("지금 실천할 일 한 가지: 이번 주 마감 일정을 달력에 한 줄로만 적어 두세요.");
  } else if (yong === "화") {
    lines.push("지금 실천할 일 한 가지: 사람 만난 날에는 다음 할 일 하나만 메모로 남기세요.");
  } else if (yong === "목") {
    lines.push("지금 실천할 일 한 가지: 새 제안은 주 1개만 실행하고, 나머지는 대기열에 두세요.");
  } else if (yong === "토") {
    lines.push("지금 실천할 일 한 가지: 맡은 업무 범위를 세 줄 이내로 적어 동료와 맞춰 보세요.");
  } else if (yong === "수") {
    lines.push("지금 실천할 일 한 가지: 급한 회신은 하루를 자고 보내 보세요.");
  } else {
    lines.push("지금 실천할 일 한 가지: 이번 주 꼭 마칠 일 하나만 골라 달력에 적어 두세요.");
  }

  lines.push("이 안내는 직장 생활 습관을 돕는 참고이며, 특정 직업의 성공·취업·승진을 약속하지 않습니다.");

  return {
    title: "생활 속 직업운 풀이",
    lines: lines.filter(Boolean),
  };
}
