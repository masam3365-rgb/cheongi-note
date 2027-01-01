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
    high: ["거래처와 고객 한 곳을 끝까지 밀어 보세요.", "매출과 고정비를 맞춰 보신 뒤 한 걸음 키워 보세요."],
    possible: ["자금·고객·고정비를 다시 한번 살피시고 충분히 준비하여 도전해 보세요."],
    below: ["손익과 거래처에서 부족한 부분을 보완하고 최선을 다해 보세요."],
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
    "단골 고객 한 곳의 반응만 확인하세요.",
    "미수금 날짜를 달력에 옮기세요.",
    "거래처 조건 한 건만 다시 보세요.",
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
    if (band === "below") {
      return `${year}년은 부족한 부분을 보완하고 꾸준히 도전해 볼 해입니다. ${act}${ageBit ? ` ${ageBit}` : ""}`;
    }
    if (band === "possible") {
      return `${year}년은 가능성이 있으니 여건을 살피며 준비해 볼 해입니다. ${act}`;
    }
    return `${year}년은 준비한 일을 적극적으로 추진하기 좋은 해입니다. ${act}`;
  }
  const label = month ? `${month}월` : "이 달";
  if (band === "below") {
    return `${label}은 준비와 점검이 필요한 달입니다. ${act} 부족한 부분을 보완하고 꾸준히 도전해 보세요.`;
  }
  if (band === "possible") {
    return `${label}은 가능성을 살피며 준비하기 좋은 달입니다. ${act}`;
  }
  return `${label}은 적극적으로 추진하기 좋은 달입니다. ${act}`;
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
        ? "준비를 갖추고 한 걸음 나아가 보세요."
        : slot === "month"
          ? hint
          : `${hint}`;
    return { band, line: `${head} ${extra}`.replace(/\s+/g, " ").trim() };
  }
  if (band === "possible") {
    const hint = pickHint(voice, "possible", seed);
    return {
      band,
      line: `가능성이 있으니 ${hint}`.replace(/가능성이 있으니 가능성이 있으니/g, "가능성이 있으니 "),
    };
  }
  const hint = pickHint(voice, "below", seed);
  return {
    band,
    line: `${hint} 준비와 노력에 따라 결과는 달라질 수 있습니다.`,
  };
}

export function appendScoreCounsel(text, score, options = {}) {
  const { line } = scoreCounsel(score, options);
  const base = String(text || "").replace(/\s+/g, " ").trim();
  if (!line) return base;
  const key = line.slice(0, 18);
  if (base.includes(key) || base.includes(line)) return base;
  return `${base} ${line}`.replace(/\s+/g, " ").trim();
}

export function polishCustomerCopy(text) {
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
    .replace(/\s+/g, " ")
    .trim();
}

export const SCORE_READING_GUIDE =
  "점수 읽는 법: 90점 이상은 매우 좋은 흐름이니 적극적으로 준비하고 도전해 보세요. 80~89점은 좋은 기회이니 자신감을 가지고 추진해 보세요. 70~79점은 긍정적인 흐름으로 충분히 도전해 볼 만합니다. 60~69점은 가능성이 있으니 주변 여건을 다시 한번 살피시고 충분히 준비하여 도전해 보세요. 60점 미만은 부족한 부분을 보완하고 최선을 다해 보세요. 준비와 노력에 따라 결과는 달라질 수 있습니다. 점수는 합격률·성공률·수익률이 아니며, 활동을 멈추라는 뜻이 아닙니다.";

export const FORTUNE_NATURE_NOTE =
  "이 보고서는 동양 10대 역학과 서양 점성학으로 기질과 시기별 흐름을 읽는 참고 자료입니다. 의료·법률·투자처럼 몸과 원금이 걸린 결정은 해당 전문가의 판단을 따르세요.";
