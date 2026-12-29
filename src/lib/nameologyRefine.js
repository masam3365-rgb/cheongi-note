/**
 * 성명학 개선형 — 획 기준 명시, 한글만 있으면 한글 참고만.
 * 운영 nameology.js 의 한자 추정·유니코드 나머지 획은 쓰지 않는다.
 */

import { buildNameology, hangulStroke, elementOfStroke } from "./nameology.js";
import { STEM_ELEMENT, BRANCH_ELEMENT } from "./ganzhi.js";

const CHO_ELEM = {
  ㄱ: "목",
  ㅋ: "목",
  ㄲ: "목",
  ㄴ: "화",
  ㄷ: "화",
  ㅌ: "화",
  ㄸ: "화",
  ㄹ: "화",
  ㅇ: "토",
  ㅎ: "토",
  ㅅ: "금",
  ㅈ: "금",
  ㅊ: "금",
  ㅆ: "금",
  ㅉ: "금",
  ㅁ: "수",
  ㅂ: "수",
  ㅍ: "수",
  ㅃ: "수",
};

export const NAME_STROKE_POLICY = {
  hangul: "한글 자획(초성+중성+종성 획 합). 성명 통용 참고.",
  hanja: "cnchar 획 + 인명 보정표. 강희자전·원획법 전수 대조는 미확인. 필획에 가깝고 원획과 다를 수 있음.",
  wonhoek: "미구현 — 원획법을 확정 표로 넣지 않음",
  jawon: "미구현 — 부수 자원오행 전표 없음. 임의 추정 금지",
  eumryeong: "한글 초성 오행(목ㄱㅋ, 화ㄴㄷㄹㅌ, 토ㅇㅎ, 금ㅅㅈㅊ, 수ㅁㅂㅍ)",
};

function choElement(ch) {
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return "";
  const choIdx = Math.floor(code / 588);
  const CHO = [
    "ㄱ",
    "ㄲ",
    "ㄴ",
    "ㄷ",
    "ㄸ",
    "ㄹ",
    "ㅁ",
    "ㅂ",
    "ㅃ",
    "ㅅ",
    "ㅆ",
    "ㅇ",
    "ㅈ",
    "ㅉ",
    "ㅊ",
    "ㅋ",
    "ㅌ",
    "ㅍ",
    "ㅎ",
  ];
  return CHO_ELEM[CHO[choIdx]] || "";
}

export function buildNameologyRefine(input, chart) {
  const surname = String(input.surname || "");
  const given = String(input.given || "");
  const surnameHanja = String(input.surnameHanja || "").trim();
  const givenHanja = String(input.givenHanja || "").trim();
  const hasHanja = Boolean(surnameHanja && givenHanja);

  const ops = buildNameology(surname, given, hasHanja ? surnameHanja : "", hasHanja ? givenHanja : "");
  const hangulOnly = !hasHanja;

  const eumryeong = [...surname, ...given].map((ch) => ({
    ch,
    element: choElement(ch),
    hangulStroke: hangulStroke(ch),
  }));

  const grids = ops.main?.grids || [];
  const suriElements = grids.map((g) => ({
    name: g.name,
    number: g.number,
    luck: hangulOnly ? null : g.luck,
    element: hangulOnly ? null : elementOfStroke(g.number),
    hangulStrokeRef: hangulOnly ? g.number : null,
  }));

  const chartEls = chart
    ? [...new Set((chart.pillars || []).flatMap((p) => [STEM_ELEMENT[p.gan], BRANCH_ELEMENT[p.zhi]]))]
    : [];

  return {
    id: "nameRefine",
    policy: NAME_STROKE_POLICY,
    hangulOnly,
    inventedHanja: false,
    hanjaStrokeConfirmed: !hangulOnly,
    suriOhaengConfirmed: !hangulOnly,
    jawonConfirmed: false,
    eumryeongConfirmed: eumryeong.every((x) => x.element),
    mode: hangulOnly ? "한글 자획·초성 음령 참고" : "입력 한자 획(필획·보정) + 한글 음령",
    eumryeong,
    suri81: hangulOnly ? [] : suriElements,
    wonhyeongijeong: hangulOnly
      ? {
          status: "한자 획 미확정",
          grids: [],
          hangulStrokeNote: "한글 자획 합은 참고만. 한자 원형이정 4격으로 표시하지 않음.",
        }
      : { status: "입력 한자 획 원형이정(필획·보정, 원획 아님)", grids: suriElements },
    jawon: { status: "미구현", reason: "부수 자원오행 전표를 문헌 대조하지 않아 추정하지 않음" },
    wonhoek: { status: "미구현", reason: "원획법 전표 미확인" },
    vsChart: {
      chartElements: chartEls,
      nameSuriElements: hangulOnly ? [] : [...new Set(suriElements.map((x) => x.element).filter(Boolean))],
      yongsinForced: false,
      note: "성명 수리·음령을 사주 용신에 맞추지 않음. 길흉 점수를 만들지 않음.",
    },
    needInput: hangulOnly ? ["성·이름 한자(성명학 획·자원오행 확정용)"] : [],
    modernLife: {
      label: "현대 생활 참고(81수 길흉 단정 아님)",
      line: hangulOnly
        ? "서류·명함의 한글 표기를 같고 읽기 쉽게 맞추세요. 한자가 없어 획수 격을 바꾸라는 말은 하지 않습니다."
        : "호칭·서류 한자가 같은지 먼저 보시고, 획수 격은 참고입니다. 이름을 바꾸면 재물이 는다는 말은 하지 않습니다.",
    },
    opsSummary: ops.summary,
    opsUsesHangulGrids: hangulOnly,
    missingHanja: hangulOnly ? "한자 미입력 — 한글 참고만. 한자를 추정하지 않음. 한자 획·자원오행 미확정." : "",
  };
}
