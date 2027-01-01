/**
 * 서양 점성 생활 상담. 계산은 westernRefine 결과만. 예언·점수 없음.
 */

import { ageCounselLine, ageDecadeBand } from "./ageCounsel.js";

function roleLine(role, senior) {
  if (senior) {
    if (role === "retiree") return "몸과 약속을 먼저 맞추고, 경험을 나누는 일은 그다음입니다.";
    return "한 달에 손볼 일은 가게·장부·건강 약속 중 하나만 고르세요.";
  }
  if (role === "employee") return "평가와 큰 지출 서명을 같은 날에 몰지 마세요.";
  if (role === "seeker") return "지원 마감은 한 달에 하나만 옮기세요.";
  return "이번 주 지킬 규칙 하나만 적어두세요.";
}

function planetSign(refine, id) {
  const hit = (refine?.planets || []).find((p) => p.id === id);
  return hit?.sign || "—";
}

function signPhrase(sign) {
  if (!sign || sign === "—" || sign === "미확정" || sign === "당일 미확정") return "미확정";
  return `${sign}자리`;
}

function waGwa(word) {
  const last = [...String(word || "")].pop() || "";
  const code = last.charCodeAt(0);
  const batchim = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
  return batchim ? "과" : "와";
}

function eunNeun(word) {
  const last = [...String(word || "")].pop() || "";
  const code = last.charCodeAt(0);
  const batchim = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
  return batchim ? "은" : "는";
}

function ageBand(birthYear, analysisYear) {
  return ageDecadeBand(birthYear, analysisYear);
}

export function buildWesternLifeCounsel({ refine, concern, role, birthYear, analysisYear = 2027, chart }) {
  const q = String(concern || "").trim() || "질문이 짧아 원국·태양·달만 참고합니다.";
  const age = Number(analysisYear) - Number(birthYear || 0);
  const band = ageBand(birthYear, analysisYear);
  const senior = age >= 50;
  const sun = refine?.sun?.sign || "—";
  const moon = refine?.moonUncertain ? "당일 미확정" : refine?.moon?.sign || "—";
  const venus = planetSign(refine, "venus");
  const mars = planetSign(refine, "mars");
  const jupiter = planetSign(refine, "jupiter");
  const saturn = planetSign(refine, "saturn");
  const mercury = planetSign(refine, "mercury");
  const asc = refine?.angles?.asc?.sign;
  const housesOk = Boolean(refine?.formalHouses);
  const retro = (refine?.planets || []).filter((p) => p.retrograde).map((p) => p.name);
  const jup = refine?.transits2027?.months?.[0];

  const agree = [];
  const differ = [];
  if (chart?.dayElement && sun) {
    differ.push(
      `사주 일간 오행(${chart.dayElement})과 태양 ${sun}자리는 다른 달력입니다. 같아서 검증된 것이 아닙니다.`,
    );
  }
  agree.push("사주명리와 서양 점성학 모두 ‘언제 밀지·언제 쉴지’를 참고로 읽는다는 점은 같습니다. 같은 사건이 일어난다고 보지는 않습니다.");
  if (!housesOk) {
    differ.push("점성 상승·하우스는 시각 또는 좌표가 없어 확정하지 않았습니다. 사주 기둥과 억지로 맞추지 않습니다.");
  }

  return {
    1: `질문 「${q.slice(0, 100)}」에 대해, 계산된 태양·달${housesOk ? "·상승" : ""}과 ${analysisYear}년 위치만 말합니다. 성공·수명·질병을 확정하지 않습니다.`,
    2: `성격 참고: 태양 ${signPhrase(sun)}${eunNeun(signPhrase(sun))} 겉으로 밀고 싶은 목표, 달 ${signPhrase(moon)}${eunNeun(signPhrase(moon))} 지쳤을 때 쉬고 싶은 방식입니다. 수성 ${signPhrase(mercury)}, 금성 ${signPhrase(venus)}, 화성 ${signPhrase(mars)}, 목성 ${signPhrase(jupiter)}, 토성 ${signPhrase(saturn)}를 함께 봅니다.${asc ? ` 상승 ${signPhrase(asc)}${eunNeun(signPhrase(asc))} 처음 드러나는 태도 참고입니다.` : " 상승은 시각 또는 좌표가 없어 확정하지 않습니다."} 이 리포트는 플라시두스 하우스 방식을 쓰지 않습니다. 장점은 그 리듬을 존중할 때이고, 태양만 밀어 달의 휴식을 빼먹을 때 피로가 먼저 옵니다.`,
    3: housesOk
      ? `직업 참고: 태양 ${signPhrase(sun)}의 목표, 수성 ${signPhrase(mercury)}의 일 처리, 토성 ${signPhrase(saturn)}의 책임만 봅니다. 10하우스는 균등 분할 참고이며 플라시두스가 아닙니다. 직종·승진을 별자리로 단정하지 않습니다.`
      : `직업 참고: 태양 ${signPhrase(sun)}·수성 ${signPhrase(mercury)}·토성 ${signPhrase(saturn)}만 봅니다. 상승·하우스를 확정하지 않아 직장·직종을 단정하지 않습니다.`,
    4: `재물 참고: 금성 ${signPhrase(venus)}는 가치·씀씀이 감각, 목성 ${signPhrase(jupiter)}는 넓히고 싶은 욕구입니다.${housesOk ? " 2하우스는 균등 분할 참고일 뿐," : " 하우스는"} 플라시두스가 아니며 투자 수익을 약속하지 않습니다. 입금 날짜와 고정 지출을 먼저 맞추는 생활 참고로만 읽습니다.`,
    5: `${ageCounselLine({ birthYear, analysisYear, role, concern })} 점성으로는 토성 ${signPhrase(saturn)}의 한계와 목성 ${signPhrase(jupiter)}의 확장을 같은 주에 키우지 마세요.`,
    6: `인간관계 참고: 달 ${signPhrase(moon)}의 쉬는 방식과 금성 ${signPhrase(venus)}의 정이 존중될 때 덜 무겁습니다. 화성 ${signPhrase(mars)}는 말투의 세기 참고입니다. 결혼·자녀·동거는 적어 주신 내용만 참고합니다.`,
    7: senior
      ? `${analysisYear}년 목성 ${jup?.jupiter || jupiter}, 토성 ${jup?.saturn || saturn}(월중순 참고). 노후는 건강 약속과 가족 일정을 한 주에 하나씩만.`
      : `${analysisYear}년 행성 이동은 월중순 참고입니다. 좋은 달을 골라 일정 하나만 옮기세요.`,
    8: [
      roleLine(role, senior),
      retro.length ? `참고: 출생 시각 기준 역행 ${retro.join("·")}. 성격 결함이 아닙니다.` : "",
      "사주와 서양 점성학을 합쳐 하나의 적중률로 계산하지는 않습니다.",
    ]
      .filter(Boolean)
      .join(" "),
    agree,
    differ,
    topics: {
      nature: `태양 ${signPhrase(sun)}${eunNeun(signPhrase(sun))} 겉으로 밀고 싶은 결, 달 ${signPhrase(moon)}${eunNeun(signPhrase(moon))} 지쳤을 때 쉬고 싶은 결입니다.${refine?.moonUncertain ? " 시각이 없어 달 별자리는 하루 안에서 갈릴 수 있습니다." : ""} ${(refine?.aspects || [])
        .slice(0, 2)
        .map((a) => `${a.a}${waGwa(a.a)} ${a.b}의 ${a.aspect}`)
        .join(" · ")}${refine?.aspects?.length ? " — 이 각도는 거리 참고이며 길흉 단정이 아닙니다. " : ""}장점은 그 리듬을 존중할 때이고, 태양만 밀어 달의 휴식을 빼먹을 때 피로가 먼저 옵니다.`,
      career: housesOk
        ? `일의 자리는 태양·수성 ${signPhrase(mercury)}·토성 ${signPhrase(saturn)}만 봅니다. 균등 10하우스는 참고이며 직종·승진을 단정하지 않습니다.`
        : `일의 자리는 태양·수성·토성만 봅니다. 상승·하우스가 없어 직종을 단정하지 않습니다. ${roleLine(role, senior)}`,
      wealth: `씀씀이는 금성 ${signPhrase(venus)}, 넓히고 싶은 마음은 목성 ${signPhrase(jupiter)} 참고입니다. 들어올 돈과 나갈 돈을 한 장에 맞춰 보세요.`,
      love: `정과 취향은 금성 ${signPhrase(venus)}, 말투의 세기는 화성 ${signPhrase(mars)} 참고입니다. 합·삼분각이 반드시 좋은 인연은 아닙니다.`,
      family: `가까운 온기는 달 ${signPhrase(moon)} 참고입니다. 적어 주신 가족 관계만 보고, 없는 일을 보태지 않습니다.`,
      health: `수면·식사 리듬을 달력에 표시하세요. 별자리로 질병을 진단하지 않습니다.`,
      laterLife: senior
        ? `${analysisYear}년 목성 ${jup?.jupiter || jupiter}, 토성 ${jup?.saturn || saturn}(월중순 위치만). 건강 약속과 가족 일정은 한 주에 하나씩.`
        : `2027–2036년은 목성·토성 위치를 생활 페이스 참고로만 봅니다.`,
      question: q
        ? `질문 「${q}」은 태양·달의 리듬과 함께 읽습니다. 별자리만으로 답을 바꾸지 않습니다.`
        : "질문은 태양·달의 리듬과 함께 읽습니다. 별자리만으로 답을 바꾸지 않습니다.",
    },
    aspectNote: "애스펙트는 허용각 안의 거리입니다. 합·삼분각=길, 사각·대립각=흉으로 단정하지 않습니다.",
    noGuarantee: "건강 진단·재물 수익·미래 사건을 확정하거나 보장하지 않습니다.",
    meta: { senior, role, housesOk, sun, moon, asc: asc || null, moonUncertain: Boolean(refine?.moonUncertain) },
  };
}
