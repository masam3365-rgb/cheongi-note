/**
 * 동서양 8단 종합 상담. reading.js 미연결. 없는 사실·확정 예언·종합 점수 금지.
 */

import { buildWesternRefine } from "./westernRefine.js";
import { buildZiweiRefine } from "./ziweiRefine.js";
import { buildTojeongRefine } from "./tojeongRefine.js";

const TOPIC_HINT = [
  ["wealth", /생활비|재물|금전|돈|수입|지출|저축/],
  ["business", /사업|부업|가게|창업|매출/],
  ["career", /직장|이직|승진|취업|직업/],
  ["marriage", /결혼|배우자|연애|궁합/],
  ["children", /자녀|아이|양육/],
  ["family", /가족|부모|형제/],
  ["health", /건강|수면|병원|체력/],
  ["retirement", /노후|은퇴|퇴직/],
  ["moving", /이사|이동|집/],
  ["relation", /인간관계|친구|동료/],
  ["newyear", /신년|2027|올해/],
  ["decade", /10년|장기|인생 흐름/],
];

export function inferCounselTopic(concern) {
  const q = String(concern || "");
  for (const [id, re] of TOPIC_HINT) {
    if (re.test(q)) return id;
  }
  return "general";
}

function topicPractice(topic, role, senior) {
  if (topic === "wealth" || topic === "retirement") {
    return senior
      ? "고정 수입과 컨디션을 먼저 맞추고, 부업은 그다음입니다."
      : "수입·지출 한 줄을 같은 메모에 적고, 큰 송금은 하루 미루세요.";
  }
  if (topic === "business") return "품목을 늘리기보다 장부·재고 한 칸만 이번 달에 손보세요.";
  if (topic === "career") return "평가·이직 서명과 큰 지출을 같은 날에 몰지 마세요.";
  if (topic === "marriage" || topic === "relation") return "감정적인 장문은 하루 미루고, 약속은 문자로 한 번 더 확인하세요.";
  if (topic === "children" || topic === "family") return "가족 약속은 한 주에 하나만 잡고, 입력 없는 사건은 단정하지 않습니다.";
  if (topic === "health") return "수면·식사 칸을 달력에 표시하세요. 사주로 질병을 진단하지 않습니다.";
  if (topic === "moving") return "현장 확인 날과 계약 날을 나누세요. 주소 없이 정밀 풍수로 쓰지 않습니다.";
  if (topic === "newyear" || topic === "decade") return "높은 달·해에 일정 하나만 옮기고, 점수는 수익률이 아닙니다.";
  if (role === "retiree") return "생활비와 쉴 시간을 먼저 맞추세요.";
  return "이번 주 지킬 규칙 하나만 적어두세요.";
}

/**
 * @returns {{1:string,2:string,3:string,4:string,5:string,6:string,7:string,8:string,meta:object}}
 */
export function buildIntegratedCounsel(reading, options = {}) {
  const chart = reading.chart || {};
  const year = Number(options.analysisYear || reading.analysisYear || 2027);
  const concern = String(reading.concern || reading.concernAdvice?.concern || "").trim();
  const topic = options.topicId || inferCounselTopic(concern);
  const role = reading.profile?.role || options.role || "";
  const birthYear = chart.solar?.year;
  const senior = Number(year) - Number(birthYear || 0) >= 50;
  const q = concern || "질문이 짧아 원국과 기준연도만 참고합니다.";
  const pillars = (chart.pillars || []).map((p) => p.gzKo).join(" · ");
  const yf = reading.yearFortune?.byYear?.[year];
  const west = buildWesternRefine(chart, {
    birthPlaceId: reading.birthPlaceId || chart.birthPlaceId || options.birthPlaceId || "",
  });
  const ziwei = buildZiweiRefine(chart, { analysisYear: year });
  const tojeong = buildTojeongRefine(chart, year, { useKoreaLunar: true });

  const palaceKey =
    topic === "wealth" || topic === "business"
      ? "wealth"
      : topic === "career" || topic === "retirement"
        ? "career"
        : topic === "marriage"
          ? "marriage"
          : "fortune";
  const palace = ziwei?.withheld
    ? "시각 미입력으로 명반 보류"
    : ziwei?.topicPalaces?.[palaceKey] || ziwei?.topicPalaces?.wealth || "—";

  return {
    1: `질문 「${q}」에 대해, 적어 주신 생년월일${chart.hourUnknown ? "(시각 미입력)" : "시"}·성별로 답합니다. 입력에 없는 직업·가족·건강·재산은 추정하지 않으며, 수익·질병·수명·합격을 확정하지 않습니다.`,
    2: `일간 ${chart.dayMasterKo || "—"}입니다. 명식표의 ${chart.strength?.label || "—"}은 체질 참고이며, 성공을 보장하지 않습니다.`,
    3: yf
      ? `${year}년 세운 종합 ${yf.score ?? "—"}점은 참고용입니다. 현재 대운 리듬과 겹쳐 ‘언제 밀지·언제 쉴지’만 봅니다.`
      : `${year}년 세운 숫자가 짧아 대운 표만 참고합니다.`,
    4: `사주명리 근거는 네 기둥과 십성·오행 개수입니다. ${year}년 월운은 양력 달력 기준이며 음력 월과 섞지 않습니다.`,
    5: `동양 보완: 자미는 질문과 맞닿은 궁 ${palace}을 약식으로 봅니다. 토정은 ${tojeong?.guaCode ?? "—"}번 괘 번호만 있고 옛 글 원문은 없습니다. 육임·주역은 점을 친 시각이 없어 정식 점이 아닙니다.`,
    6: west.ok
      ? `서양 보완: 태양 ${west.sun?.sign}자리, 달 ${west.moon?.sign}자리${west.formalHouses ? `, 상승 ${west.angles?.asc?.sign}` : ", 상승·하우스는 시각 또는 좌표 없어 미확정"}. 사주와 같은 점수가 아닙니다.`
      : "서양 보완: 시각 변환이 되지 않아 별자리를 확정하지 않습니다.",
    7: senior
      ? `${year}년에는 고정 지출이 몰리는 주를 피하고, 병원·가족 약속은 한 주에 하나씩만 잡으세요.`
      : `${year}년 월운 점수가 비슷한 달부터 일을 나누세요. 점수가 높다고 서두르지 않습니다.`,
    8: topicPractice(topic, role, senior),
    meta: { topic, senior, role, q, westHouses: Boolean(west.formalHouses), gua: tojeong?.guaCode },
  };
}

export function counselFingerprint(c) {
  return [c[1], c[5], c[8]].join("|");
}
