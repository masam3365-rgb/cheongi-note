/**
 * 고객용 상담 문구. 계산 점수·공식은 바꾸지 않고, 표현만 긍정 상담형으로 맞춘다.
 */

export function stripHonorific(name) {
  const s = String(name || "")
    .replace(/(?:\s*님)+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return s || "고객";
}

/** 표지·본문 호칭. 이름 뒤 ‘님’이 겹치지 않게 한 번만 붙인다. */
export function withHonorific(name) {
  return `${stripHonorific(name)} 님`;
}

export function scoreBandOf(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return "unknown";
  if (n >= 90) return "peak";
  if (n >= 80) return "strong";
  if (n >= 70) return "good";
  if (n >= 60) return "possible";
  return "below";
}

const HINT = {
  hiring: {
    high: ["이력서와 면접 일정을 자신 있게 잡아 보세요.", "관심 공고에 맞춰 서류를 완성하고 면접에 적극 도전해 보세요.", "경력과 자격을 한 장으로 정리하고 여러 곳의 만남에 도전해 보세요."],
    possible: ["이력서·면접·자격 준비를 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["이력서와 면접에서 부족한 부분을 보완하고 최선을 다해 보세요."],
  },
  seeker: {
    high: ["관심 공고의 서류를 완성하고 면접에 적극 도전해 보세요.", "공고 조건과 경력을 맞춰 자신 있게 지원해 보세요."],
    possible: ["채용정보와 이력서를 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["서류와 면접 준비에서 부족한 부분을 보완하고 최선을 다해 보세요."],
  },
  workplace: {
    high: ["업무 성과를 상사에게 분명히 보여 보세요.", "동료와 역할을 나누며 평가 기록을 남겨 보세요.", "이번 주 마감 하나로 직장 생활의 안정을 지키세요."],
    possible: ["성과와 직장 내 호흡을 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["맡은 성과와 인간관계에서 부족한 부분을 보완하고 최선을 다해 보세요."],
  },
  business: {
    high: ["만날 곳과 문의 온 고객 한 곳을 끝까지 이어 보세요.", "매출과 고정비를 맞춰 보신 뒤 한 걸음 키워 보세요."],
    possible: ["자금·고객·고정비를 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["손익과 준비에서 부족한 부분을 보완하고 최선을 다해 보세요."],
  },
  wealth: {
    high: ["들어올 돈과 나갈 돈을 맞춰 보신 뒤 한 가지를 실행해 보세요."],
    possible: ["생활비와 들어오는 돈을 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["나가는 돈부터 보완하고 최선을 다해 보세요."],
  },
  jobChange: {
    high: ["옮길 조건 한 곳과 지금 마감을 나눠 추진해 보세요."],
    possible: ["다음 자리의 조건과 지금 일을 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["원하는 조건과 넘길 일부터 보완하고 최선을 다해 보세요."],
  },
  promotion: {
    high: ["맡은 일의 기록을 남기고 보고 일정을 잡아 보세요."],
    possible: ["성과 기록과 보고 준비를 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["평가에 쓸 기록부터 보완하고 최선을 다해 보세요."],
  },
  study: {
    high: ["오답과 범위를 줄여 한 단원을 끝까지 보세요."],
    possible: ["공부 범위와 기한을 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["틀린 문제부터 보완하고 최선을 다해 보세요."],
  },
  general: {
    high: ["준비한 일 하나를 자신 있게 이어 가세요.", "오늘 할 수 있는 일 하나를 정해 밀어 보세요."],
    possible: ["주변 여건을 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["부족한 부분을 보완하고 최선을 다해 보세요."],
  },
};

function pickHint(voice, tier, seed = 0) {
  const table = HINT[voice] || HINT.general;
  const list = table[tier] || HINT.general[tier];
  return list[Math.abs(Number(seed) || 0) % list.length];
}

const MONTH_ACT = {
  hiring: [
    "이력서의 경력 한 줄을 그달 공고에 맞춰 고치세요.",
    "면접에서 막힌 질문 하나를 소리 내어 연습하세요.",
    "자격·포트폴리오 중 부족한 한 가지만 보강하세요.",
    "관심 공고의 조건과 내 경력을 표로 맞춰 보세요.",
    "자기소개서 첫 문단만 다시 쓰세요.",
    "면접 복장·이동 경로를 한 번 점검하세요.",
    "추천인이나 경력 증명에 쓸 사실을 정리하세요.",
    "떨어졌던 공고의 부족한 점을 한 줄로 적으세요.",
    "관심 분야의 공고에 맞춰 서류를 준비하고 적극 지원해 보세요.",
    "모의 면접 한 차례를 잡아 보세요.",
    "경력기술서의 숫자와 성과만 다듬으세요.",
    "다음 달 공고 일정과 서류 마감을 달력에 옮기세요.",
  ],
  workplace: [
    "이번 주 마감 하나를 기한 안에 마치세요.",
    "성과 한 줄을 상사에게 짧게 보여 주세요.",
    "동료와 나눌 일 하나만 분명히 하세요.",
    "평가에 쓸 기록을 폴더에 남기세요.",
    "겹치는 업무 하나를 조정하세요.",
    "보고는 한 쪽 이내로 줄이세요.",
    "맡은 일의 우선순위를 세 줄로 적으세요.",
    "회의에서 확인할 질문 하나만 가져가세요.",
    "실수한 일을 같은 방식으로 반복하지 않게 체크하세요.",
    "다음 분기 목표를 한 문장으로 적어 보세요.",
    "협업 일정과 내 마감을 겹치지 않게 두세요.",
    "연말 평가에 쓸 사례 하나를 모아 두세요.",
  ],
  business: [
    "고정비와 들어온 돈을 한 장에 맞춰 보세요.",
    "이미 연결된 고객 한 곳의 반응만 확인하세요.",
    "미수금 날짜를 달력에 옮기세요.",
    "만날 곳의 조건 한 건만 다시 보세요.",
    "이번 달 매출 목표를 현실 숫자로 적으세요.",
    "광고보다 이미 온 문의부터 답하세요.",
    "재고·재료가 남는 항목만 줄이세요.",
    "계약서 기한을 한 건만 점검하세요.",
    "손익분기점에 필요한 손님 수를 적어 보세요.",
    "새 확장보다 단가와 원가를 맞추세요.",
    "세금·공과 날짜를 생활비와 나누세요.",
    "다음 달 운영 시간을 몸에 맞게 조정하세요.",
  ],
  jobChange: [
    "옮길 자리의 조건 한 줄과 지금 마감을 나누세요.",
    "경력기술서에 최근 성과만 반영하세요.",
    "면담과 현재 업무 마감을 같은 날에 두지 마세요.",
    "연봉·근무 조건을 표로 비교하세요.",
    "인수인계 목록을 한 장 적으세요.",
    "이직 사유를 면담에서 말할 한 문장으로 다듬으세요.",
  ],
  general: [
    "오늘 할 수 있는 일 하나만 정하세요.",
    "이미 시작한 일을 한 단계만 진도 내세요.",
    "적극적으로 추진할 일과 신중하게 준비할 일을 한 줄로 나누세요.",
    "약속 날짜를 달력에 옮기세요.",
    "부족한 준비 한 가지를 보완하세요.",
    "도움을 청할 사람 한 명만 정하세요.",
  ],
};

function pickMonthAct(voice, month) {
  const list = MONTH_ACT[voice] || MONTH_ACT.general;
  const idx = ((Number(month) || 1) - 1 + 12) % list.length;
  return list[idx];
}

function ageHiringHint(ageBand) {
  if (ageBand === "youth") return "첫 직장에 맞춰 이력서·자격·면접을 한 장으로 정리하세요.";
  if (ageBand === "senior") return "쌓아 온 경력을 재취업 조건에 맞게 짧게 정리하고, 체력과 시간이 되는 자리부터 살펴보세요.";
  if (ageBand === "mid") return "경력기술서와 이직·재취업 조건을 한 표로 맞춰 보세요.";
  return "";
}

/**
 * 월·연 격려. 같은 머리말을 매 달·매 해 붙이지 않고, 그 시기 할 일만 적는다.
 */
export function periodEncourage(score, options = {}) {
  const band = scoreBandOf(score);
  const voice = options.voice || "general";
  const slot = options.slot || "month";
  const month = Number(options.month) || 0;
  const year = Number(options.year) || 0;
  const ageBand = options.ageBand || "adult";
  const act = slot === "year"
    ? pickMonthAct(voice, ((year || 0) % 12) + 1)
    : pickMonthAct(voice, month || options.seed);
  const ageBit = voice === "hiring" || voice === "seeker" ? ageHiringHint(ageBand) : "";
  if (slot === "year") {
    const age = ageBit ? ` ${ageBit}` : "";
    if (band === "peak") return `${year}년은 매우 좋은 흐름이니 적극적으로 준비하고 도전해 보세요. ${act}${age}`;
    if (band === "strong") return `${year}년은 좋은 기회이니 자신감을 가지고 추진해 보세요. ${act}${age}`;
    if (band === "good") return `${year}년은 긍정적인 흐름으로 충분히 도전해 볼 만합니다. ${act}${age}`;
    if (band === "possible") {
      return `${year}년은 가능성이 있으니 주변 여건을 다시 한번 살피시고 충분히 준비하여 도전해 보세요. ${act}${age}`;
    }
    return `${year}년은 부족한 부분을 보완하면서 최선을 다해 보세요. ${act}${age}`;
  }
  const label = month ? `${month}월` : "이 달";
  if (band === "peak") {
    return `${label}은 매우 좋은 흐름이니 적극적으로 준비하고 도전해 보세요. ${act}`;
  }
  if (band === "strong") {
    return `${label}은 좋은 기회이니 자신감을 가지고 추진해 보세요. ${act}`;
  }
  if (band === "good") {
    return `${label}은 긍정적인 흐름으로 충분히 도전해 볼 만합니다. ${act}`;
  }
  if (band === "possible") {
    return `${label}은 가능성이 있으니 주변 여건을 다시 한번 살피시고 충분히 준비하여 도전해 보세요. ${act}`;
  }
  return `${label}은 부족한 부분을 보완하면서 최선을 다해 보세요. ${act}`;
}

/**
 * 점수별 상담. voice·slot·seed로 문장을 나누어 같은 격려가 기계적으로 반복되지 않게 한다.
 * 점수를 합격률·성공률·수익률로 읽지 않는다.
 */
export function scoreCounsel(score, options = {}) {
  const band = scoreBandOf(score);
  const voice = options.voice || "general";
  const seed = options.seed ?? 0;
  const slot = options.slot || "body";
  if (band === "unknown") {
    return { band, line: "흐름을 참고해 오늘 할 수 있는 일 하나를 정해 보세요." };
  }
  if (band === "peak" || band === "strong" || band === "good") {
    const hint = pickHint(voice, "high", seed);
    const head =
      band === "peak"
        ? "매우 좋은 흐름입니다."
        : band === "strong"
          ? "좋은 기회입니다."
          : "긍정적인 흐름입니다.";
    const extra =
      slot === "close"
        ? `자신감을 가지고 적극적으로 도전해 보세요. ${hint}`
        : slot === "month"
          ? hint
          : `${hint}`;
    return { band, line: `${head} ${extra}`.replace(/\s+/g, " ").trim() };
  }
  if (band === "possible") {
    const extra = possibleExtra(voice);
    return {
      band,
      line: `가능성이 있으니 주변 여건을 다시 한번 살피시고 충분히 준비하여 도전해 보세요.${extra ? ` ${extra}` : ""}`.replace(/\s+/g, " ").trim(),
    };
  }
  const extra = belowExtra(voice);
  return {
    band,
    line: `부족한 부분을 보완하면서 최선을 다해 보세요. 준비와 노력에 따라 결과는 달라질 수 있습니다.${extra ? ` ${extra}` : ""}`.replace(/\s+/g, " ").trim(),
  };
}

function possibleExtra(voice) {
  if (voice === "business") return "자금·고객·고정비를 한 장에 맞춰 보시면 다음이 분명해집니다.";
  if (voice === "hiring" || voice === "seeker") return "이력서 한 줄과 면접에서 말할 경험만 먼저 다듬으세요.";
  if (voice === "workplace") return "맡은 성과 한 줄과 마감 하나만 분명히 하세요.";
  if (voice === "jobChange") return "옮길 조건과 지금 일의 마감을 표로 나눠 보세요.";
  if (voice === "wealth") return "들어올 날짜와 나갈 돈을 같은 메모에 맞춰 보세요.";
  return "";
}

function belowExtra(voice) {
  if (voice === "hiring" || voice === "seeker") return "이력서에서 막힌 칸과 면접 질문 하나만 보완하세요.";
  if (voice === "business") return "손익과 거래처에서 빠지는 숫자부터 맞춰 보세요.";
  if (voice === "workplace") return "맡은 성과와 동료와의 역할부터 정리하세요.";
  if (voice === "jobChange") return "원하는 조건과 넘길 일부터 한 줄로 적으세요.";
  if (voice === "wealth") return "나가는 돈부터 한 줄로 줄여 보세요.";
  return "";
}

export function appendScoreCounsel(text, score, options = {}) {
  const { line } = scoreCounsel(score, options);
  const base = String(text || "").replace(/\s+/g, " ").trim();
  if (!line) return base;
  const key = line.slice(0, 18);
  if (base.includes(key) || base.includes(line)) return base;
  return `${base} ${line}`.replace(/\s+/g, " ").trim();
}

/** 연간·월간 본문에 ‘이번 주’가 섞이지 않게 시간 단위를 맞춘다. */
export function fitTimeScope(text, slot = "body") {
  let s = String(text || "");
  if (slot === "year") {
    s = s
      .replace(/이번 주에는/g, "올해는")
      .replace(/이번 주에/g, "올해")
      .replace(/이번 주/g, "올해")
      .replace(/다음 달/g, "다음 해");
  } else if (slot === "month") {
    s = s
      .replace(/이번 주에는/g, "이 달에는")
      .replace(/이번 주에/g, "이 달에")
      .replace(/이번 주/g, "이 달");
  }
  return s;
}

/** 고객이 읽기 어려운 은어·내부 지시·허위 단정을 생활 언어로 바꾼다. HTML 최종 통과용으로 공백을 합치지 않는다. */
export function rewriteAwkwardCounsel(text) {
  return String(text || "")
    .replace(/쓰지 않을\s*쓰지 않을/g, "쓰지 않을")
    .replace(/반복 반복/g, "반복")
    .replace(/흐름이 가벼운 달/g, "추진하기 좋은 달")
    .replace(/비교적 가벼운 달/g, "기회를 활용하기 좋은 달")
    .replace(/비교적 가볍고/g, "기회를 활용하기 좋고")
    .replace(/준비가 가벼운 달/g, "적극적으로 추진하기 좋은 달")
    .replace(/준비를 밀어 가기 좋은 달/g, "적극적으로 추진하기 좋은 달")
    .replace(/밀어 가기 좋은 달/g, "적극적으로 추진하기 좋은 달")
    .replace(/속도를 낮추는 편이 맞습니다/g, "부족한 부분을 보완하며 꾸준히 도전해 보세요")
    .replace(/정리가 가벼운 달/g, "정리를 마치기 좋은 달")
    .replace(/숨이 가벼운 달/g, "숨 고르며 점검하기 좋은 달")
    .replace(/가벼운 달/g, "추진하기 좋은 달")
    .replace(/무거운 달/g, "준비와 점검이 필요한 달")
    .replace(/가벼운 해(?![가-힣])/g, "추진하기 좋은 해")
    .replace(/무거운 해(?![가-힣])/g, "준비와 점검이 필요한 해")
    .replace(/숨이 트이기 쉬운 달/g, "추진하기 좋은 달")
    .replace(/숨이 트이기 쉬운 해/g, "추진하기 좋은 해")
    .replace(/속도를 낮출 달/g, "준비와 점검이 필요한 달")
    .replace(/속도를 낮출 해/g, "준비와 점검이 필요한 해")
    .replace(/지원을 줄이고/g, "서류를 보완하고")
    .replace(/지원을 줄여 볼 달/g, "서류와 면접을 보완할 달")
    .replace(/지원을 줄일 달/g, "서류를 보완할 달")
    .replace(/새 지원보다 지금 맡은 일을 마무리하세요/g, "서류와 맡은 일을 함께 다듬으세요")
    .replace(/한 곳의 공고에 맞춰 준비하시면/g, "관심 공고에 맞춰 적극 지원하시면")
    .replace(/한 곳의 공고에 맞추시면/g, "관심 공고에 맞춰 적극 지원하시면")
    .replace(/한 곳의 공고에 맞춰 보시면/g, "관심 공고에 맞춰 적극 지원해 보시면")
    .replace(/지원을 늘리기보다/g, "서류를 다듬은 뒤 관심 공고에 적극 지원하고")
    .replace(/열지 않고 준비할 달/g, "기회를 준비하며 도전할 달")
    .replace(/개업·채용·광고는 미루세요/g, "고정비와 손님 반응을 맞춘 뒤, 준비한 개업·홍보는 한 가지씩 이어 가세요")
    .replace(/개업·채용보다 준비만 하세요/g, "초기 투자와 고정비를 맞춘 뒤, 준비한 개업을 한 걸음씩 이어 가세요")
    .replace(/새 확장을 미룰 달은/g, "고정비를 맞추며 다음 도전을 준비할 달은")
    .replace(/확장을 미룰 달은/g, "고정비를 맞추며 다음 도전을 준비할 달은")
    .replace(/기다리며 속도를 낮출 달은/g, "준비와 점검을 더할 달은")
    .replace(/한 번에 답을 내기보다,\s*이번 달에 지킬 약속 하나와 미룰 일 하나를 나누는 일입니다/g, "이번 주에 할 일 하나를 정해 자신 있게 이어 가시면 됩니다")
    .replace(/없는 날짜는 만들지 마세요\.?/g, "")
    .replace(/적어 주시지 않은 전환 날짜는 만들지 않습니다\.?/g, "")
    .replace(/이미 정한 일정만 유지하면 됩니다/g, "일정은 하루 여유를 두고 보시면 됩니다")
    .replace(/이미 정한 일정만 지키세요/g, "준비한 일부터 이어 가세요")
    .replace(/단골 고객/g, "이미 연결된 고객")
    .replace(/거래처나 단골/g, "만날 곳이나 문의 고객")
    .replace(/단골을/g, "이미 연결된 고객을")
    .replace(/단골과/g, "이미 연결된 고객과")
    .replace(/단골/g, "이미 연결된 고객")
    .replace(/열지 않고 준비만 할 달/g, "준비와 점검을 더할 달")
    .replace(/준비 숫자/g, "준비할 금액")
    .replace(/그달의 숨결/g, "그달의 기운")
    .replace(/숨결/g, "기운")
    .replace(/페이스를 낮출/g, "무리하지 않을")
    .replace(/페이스를 지키는/g, "리듬을 지키는")
    .replace(/한 해 페이스/g, "한 해 흐름")
    .replace(/생활 페이스/g, "생활 리듬")
    .replace(/마감 페이스/g, "마감 속도")
    .replace(/작성·마감 페이스/g, "작성·마감 속도")
    .replace(/제출·제안 페이스/g, "제출·제안 속도")
    .replace(/표현·집필 페이스/g, "표현·집필 리듬")
    .replace(/페이스에/g, "속도에")
    .replace(/의 페이스/g, "의 리듬")
    .replace(/페이스로/g, "리듬으로")
    .replace(/페이스가/g, "리듬이")
    .replace(/페이스를/g, "리듬을")
    .replace(/페이스/g, "리듬")
    .replace(/새 판을 열기보다/g, "새 일을 시작하기보다")
    .replace(/새 판을 열지/g, "새 일을 시작하지")
    .replace(/새 판을 열/g, "새 일을 시작")
    .replace(/판을 열고/g, "일을 시작하고")
    .replace(/판을 열/g, "일을 시작")
    .replace(/새 판보다/g, "새 일보다")
    .replace(/살림의 판을 하나씩 여세요/g, "생활 계획을 하나씩 이어 가세요")
    .replace(/판을 키우기보다/g, "규모를 키우기보다")
    .replace(/판을 키울/g, "규모를 키울")
    .replace(/판을 키우/g, "규모를 키우")
    .replace(/적어 주시지 않은 동업·직원은 있다고 보지 않습니다\.?/g, "")
    .replace(/적어 주시지 않은 동업은 있다고 보지 않습니다\.?/g, "")
    .replace(/전환 시기를 적어 주시지 않아 날짜를 단정하지 않습니다\.?/g, "전환 날짜를 따로 적지 않으셨다면 시기를 단정하지 않습니다.")
    .replace(/전환 날짜를 적어 주시지 않아 임의로 만들지 않습니다\.?/g, "전환 날짜가 없으면 시기를 만들지 않습니다.")
    .replace(/같은 점수인 달은 이른 달을 앞에 두며, 점수가 같다고 같은 일정이 아닙니다\.?/g, "점수가 같은 달은 비슷한 참고로 보시면 됩니다.")
    .replace(/같은 점수인 달은 이른 달을 앞에 둡니다\.?/g, "점수가 같은 달은 비슷한 참고로 보시면 됩니다.")
    .replace(/큰 결정을 하루 미루는/g, "숫자와 조건을 맞춘 뒤 진행하는")
    .replace(/동업·직원과 역할을 나누면 속도가 납니다\. 지분을 한 줄로 말해 두세요\./g, "역할을 나누면 속도가 납니다. 내 할 일을 한 줄로 말해 두세요.")
    .replace(/거래처, 동업자, 가족/g, "만날 사람, 함께 일하는 사람, 가족")
    .replace(/동업자와 역할을/g, "역할을")
    .replace(/동업·직원과/g, "함께 일하는 사람과")
    .replace(/거래처 미팅/g, "상담·만남")
    .replace(/거래처 조건/g, "만날 곳의 조건")
    .replace(/계획대로 사업을 시작하셨다면/g, "적어 주신 전환 이후 달이라면, 실제로 시작했는지와 관계없이")
    .replace(/계획대로 시작하셨다면/g, "적어 주신 전환 이후라면");
}

export function polishCustomerCopy(text, options = {}) {
  const slot = options.slot || options.timeSlot || "body";
  return fitTimeScope(rewriteAwkwardCounsel(text).replace(/\s+/g, " ").trim(), slot);
}

export const SCORE_READING_GUIDE =
  "점수 읽는 법: 90점 이상은 매우 좋은 흐름이니 적극적으로 준비하고 도전해 보세요. 80~89점은 좋은 기회이니 자신감을 가지고 추진해 보세요. 70~79점은 긍정적인 흐름으로 충분히 도전해 볼 만합니다. 60~69점은 가능성이 있으니 주변 여건을 다시 한번 살피시고 충분히 준비하여 도전해 보세요. 60점 미만은 부족한 부분을 보완하면서 최선을 다해 보세요. 준비와 노력에 따라 결과는 달라질 수 있습니다. 점수는 합격률·성공률·수익률이 아니며, 활동을 멈추라는 뜻이 아닙니다. 점수가 같은 달은 비슷한 참고로 보시면 됩니다.";

export const FORTUNE_NATURE_NOTE =
  "이 보고서는 동양 10대 역학과 서양 점성학으로 기질과 시기별 흐름을 읽는 참고 자료입니다. 의료·법률·투자처럼 몸과 원금이 걸린 결정은 해당 전문가의 판단을 따르세요.";

const CLOSING_TITLE = {
  switching: "직장에서 쌓아 온 힘을 새 일에 잇는 길을 응원합니다",
  business: "새로운 사업의 시작을 응원합니다",
  hiring: "취업 준비와 도전을 응원합니다",
  workplace: "직장 생활과 다음 성장을 응원합니다",
  careerMix: "직장 생활과 취업 도전을 응원합니다",
  jobChange: "다음 자리로의 한 걸음을 응원합니다",
  wealth: "살림과 돈의 흐름을 응원합니다",
  love: "인연과 마음을 응원합니다",
  family: "가족과 함께하는 일상을 응원합니다",
  health: "몸과 하루 리듬을 응원합니다",
  compat: "두 분의 길을 응원합니다",
  general: "앞으로의 하루를 응원합니다",
};

export function closingThemeOf({ topicId = "", sit = {}, concern = "", intents = [], selected = [] } = {}) {
  const q = String(concern || "");
  const ids = (intents || []).map((row) => row.id || row);
  const topics = [topicId, ...(selected || [])].map(String);
  if (topics.includes("compatibility") || topics.includes("compat")) return "compat";
  if (sit?.mode === "switching" || (sit?.role === "employee" && /전환|창업|개업/.test(q))) {
    return "switching";
  }
  if (topics.includes("business") || sit?.asked?.business || ids.includes("business") || /사업|창업|개업|전환/.test(q)) {
    return "business";
  }
  const hire = ids.includes("hiring") || sit?.mode === "seeker" || /취업|이력서|면접/.test(q);
  const work = ids.includes("workplace") || (sit?.mode === "employee" && !hire);
  if (hire && (work || sit?.mode === "employee" || /직장/.test(q))) return "careerMix";
  if (hire) return "hiring";
  if (ids.includes("jobChange") || sit?.mode === "jobChange") return "jobChange";
  if (work || (topics.includes("career") && sit?.mode === "employee")) return "workplace";
  if (topics.includes("wealth") || /재물|돈|수입|저축/.test(q)) return "wealth";
  if (topics.includes("marriage") || topics.includes("love") || /연애|애정|결혼|인연/.test(q)) return "love";
  if (topics.includes("family") || /가족|자녀|배우자/.test(q)) return "family";
  if (topics.includes("health") || /건강|병원/.test(q)) return "health";
  return "general";
}

export function closingWarmTitle(theme) {
  return CLOSING_TITLE[theme] || CLOSING_TITLE.general;
}

export function closingPracticeLines(theme, { concern = "", ageBand = "adult" } = {}) {
  const q = String(concern || "");
  if (theme === "switching") {
    const startHit = q.match(/(\d{1,2})\s*월/);
    const start = startHit ? Number(startHit[1]) : null;
    return [
      "이번 주 직장 마감 하나와 사업 준비 금액 하나를 나눠 적으세요.",
      start >= 1 && start <= 12
        ? `${start}월 전까지 사업자금·거래처·초기 운영비를 한 장에 맞춰 보세요.`
        : "준비 단계의 숫자와, 전환 이후의 운영을 구분해 적어 보세요.",
      "첫 손님에게 전할 상품과 가격 한 줄만 분명히 하세요.",
    ];
  }
  if (theme === "business") {
    return [
      /전환/.test(q)
        ? "이번 주 손익분기점 숫자와 첫 손님·첫 거래 경로를 한 장에 적어 보세요."
        : "이번 주 고정비와 들어온 돈을 한 장에 맞춰 보세요.",
      "준비한 거래처나 문의 고객 한 곳과 날짜를 맞춰 보세요.",
      "광고를 키우기 전에, 이미 온 문의에 먼저 답하세요.",
    ];
  }
  if (theme === "hiring") {
    return [
      ageBand === "senior"
        ? "쌓아 온 경력을 한 장으로 줄이고, 시간과 체력이 되는 자리부터 공고를 고르세요."
        : "이번 주 이력서 한 줄과 면접에서 말할 경험 세 가지만 다듬으세요.",
      "관심 공고의 조건과 내 경력을 표로 맞춰 지원하세요.",
      "면접에서 막힌 질문 하나를 소리 내어 연습하세요.",
    ];
  }
  if (theme === "careerMix") {
    return [
      "이번 주 맡은 일의 성과 한 줄을 기록으로 남기세요.",
      "관심 공고가 있으면 이력서 한 장만 그 조건에 맞춰 고치세요.",
      "면접·보고 일정을 같은 날에 겹치지 않게 달력에 옮기세요.",
    ];
  }
  if (theme === "workplace") {
    return [
      "이번 주 마감 하나를 기한 안에 마치세요.",
      "성과 한 줄을 상사나 기록에 짧게 남기세요.",
      "동료와 나눌 일 하나만 분명히 하세요.",
    ];
  }
  if (theme === "jobChange") {
    return [
      "옮기고 싶은 조건 한 줄과 지금 일의 마감을 나눠 적으세요.",
      "인수인계 목록을 한 장 만들어 두세요.",
      "면담과 큰 서명을 같은 날에 두지 마세요.",
    ];
  }
  if (theme === "wealth") {
    return [
      "들어올 날짜와 나갈 돈을 같은 메모에 맞춰 보세요.",
      "이번 주 줄일 수 있는 지출 한 가지만 고르세요.",
      "큰돈은 하루 자고 결정하세요.",
    ];
  }
  if (theme === "love") {
    return [
      "다음 만남이나 대화 날짜 하나만 구체적으로 정하세요.",
      "확인하고 싶은 말은 짧게, 한 가지로 남기세요.",
      "여러 대화를 동시에 끌지 마세요.",
    ];
  }
  if (theme === "family") {
    return [
      "이번 주 가족과 함께할 끼니나 짧은 시간 하나를 달력에 두세요.",
      "중요한 이야기는 화난 뒤에 바로 하지 말고, 사실만 짧게 전하세요.",
      "각자 쉴 시간을 한 줄로 나눠 보세요.",
    ];
  }
  if (theme === "health") {
    return [
      "이번 주 취침 시각 하나만 지키세요.",
      "식사와 가벼운 걷기를 같은 시간에 맞춰 보세요.",
      "증상이 있으면 운세가 아니라 의료진과 상담하세요.",
    ];
  }
  if (theme === "compat") {
    return [
      "두 사람이 같이 지킬 약속 날짜 하나만 정하세요.",
      "서로 다른 속도는 맞추려 하지 말고, 다음 할 일만 나눠 보세요.",
      "큰 결정은 같은 날 몰아 서명하지 마세요.",
    ];
  }
  return [
    "이번 주에 할 수 있는 일 하나만 정하세요.",
    "이미 시작한 일을 한 단계만 진도 내세요.",
    "도움이 필요하면 청할 사람 한 명만 정하세요.",
  ];
}

export function closingHopeLine(theme, { sunName = "" } = {}) {
  const sun =
    sunName && sunName !== "미확정"
      ? ` 서양 점성학으로 보면 태양 ${sunName}자리의 속도도 앞으로의 참고입니다.`
      : "";
  if (theme === "switching") {
    return `준비하신 만큼 새 일의 첫 걸음이 단단해집니다. 한 걸음씩 응원합니다.${sun}`;
  }
  if (theme === "business") {
    return `숫자와 손님을 맞추는 하루가 새 일의 바탕이 됩니다. 한 걸음씩 응원합니다.${sun}`;
  }
  if (theme === "hiring" || theme === "careerMix") {
    return `서류와 만남이 쌓이면 다음 문이 열립니다. 준비한 만큼 도전해 보세요.${sun}`;
  }
  if (theme === "workplace") {
    return `맡은 일을 분명히 남기는 하루가 다음 성장을 만듭니다.${sun}`;
  }
  if (theme === "wealth") {
    return `들어오는 돈과 지키는 약속을 맞추면 살림이 한결 편해집니다.${sun}`;
  }
  if (theme === "love" || theme === "family" || theme === "compat") {
    return `짧은 약속과 따뜻한 말 하나가 관계를 지켜 줍니다.${sun}`;
  }
  if (theme === "health") {
    return `잠과 식사와 쉼을 지키는 하루가 몸의 리듬을 받쳐 줍니다.${sun}`;
  }
  return `오늘 할 수 있는 작은 일 하나가 다음 흐름을 엽니다.${sun}`;
}
