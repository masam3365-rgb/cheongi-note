/** 건강운 생활 설명 — 기존 전문 해석 뒤에만 붙임. 질병·수명 예측 없음 */
import { hiddenElementNoteOnce } from "./mingliRefine.js";

const LIFE_BY_STEM = {
  갑: "내 중심 기운이 곧은 나무에 가깝습니다. 일을 벌리기 쉬우니, 잠드는 시각을 지키면 컨디션이 한결 고르기 쉽습니다.",
  을: "내 중심 기운이 유연한 줄기에 가깝습니다. 여러 일정에 맞추다 보면 지치기 쉬우니, 식사 시간을 고정해 두면 도움이 됩니다.",
  병: "내 중심 기운이 밝은 불에 가깝습니다. 열정이 빨리 오르니, 저녁에는 자극을 줄이고 쉬는 시간을 두는 편이 몸에 맞습니다.",
  정: "내 중심 기운이 은은한 등불에 가깝습니다. 꾸준함이 강점이니, 짧은 산책처럼 가벼운 움직임만 이어 가도 리듬이 살아납니다.",
  무: "내 중심 기운이 산처럼 든든한 편입니다. 버티는 힘이 있으니, 걱정이 쌓일수록 따뜻한 식사와 휴식을 먼저 챙기면 좋습니다.",
  기: "내 중심 기운이 밭을 가꾸는 결에 가깝습니다. 생활의 디테일에 민감하니, 식사·수분·취침만 규칙적으로 맞춰도 편안해지기 쉽습니다.",
  경: "내 중심 기운이 잘라 정리하는 결에 가깝습니다. 기준이 분명하니, 과한 일정을 하나씩 줄이는 것만으로도 부담이 덜합니다.",
  신: "내 중심 기운이 다듬어진 결에 가깝습니다. 완성도를 챙기다 보면 긴장이 남으니, 스트레칭처럼 짧게 몸을 푸는 시간이 도움이 됩니다.",
  임: "내 중심 기운이 큰 물결에 가깝습니다. 생각이 많으면 잠이 얕아질 수 있으니, 취침 전 화면 시간을 줄이는 편이 도움이 됩니다.",
  계: "내 중심 기운이 가는 물줄기에 가깝습니다. 세밀히 살피다 보면 예민해지기 쉬우니, 낮잠보다 밤잠의 길이를 먼저 지켜 보세요.",
};

/** 용신 → 생활관리 초점 (의학적 진단 아님) */
const LIFE_BY_YONG = {
  목: "지금은 움직임·환기를 조금 더 챙기면 좋습니다. 짧은 산책이나 기지개처럼 몸을 펴 주는 시간이 리듬을 살립니다.",
  화: "지금은 온기와 가벼운 대화를 곁들이되, 밤늦게까지 달구지 말고 쉬는 시간을 따로 두세요.",
  토: "지금은 규칙적인 식사와 안정을 우선해 보세요. 끼니 시각을 지키면 하루 컨디션이 한결 편해지기 쉽습니다.",
  금: "지금은 정리·마감이 도움이 됩니다. 할 일을 줄이고 잠자리 전 정돈을 하면 긴장이 풀리기 쉽습니다.",
  수: "지금은 수분·휴식·타이밍을 챙기면 좋습니다. 물을 준비하고, 급한 일은 하루를 미뤄 보면 부담이 덜합니다.",
};

/** 과하면 부담이 되기 쉬운 쪽 → 생활 페이스 조절 (질환 연결 금지) */
const PACE_BY_UNFAV = {
  목: "상대적으로 부담이 되기 쉬운 흐름에서는, 새 일정을 더 넣기보다 숨 고를 시간을 먼저 남겨 두는 편이 안전합니다.",
  화: "상대적으로 부담이 되기 쉬운 흐름에서는, 늦은 밤 자극(과한 카페·화면)을 줄이고 수면 시간을 지키는 편이 도움이 됩니다.",
  토: "상대적으로 부담이 되기 쉬운 흐름에서는, 과식·불규칙한 끼니보다 따뜻한 식사 리듬을 우선해 보세요.",
  금: "상대적으로 부담이 되기 쉬운 흐름에서는, 완벽을 조금 내려놓고 일정을 하나 줄이는 것만으로도 숨이 트입니다.",
  수: "상대적으로 부담이 되기 쉬운 흐름에서는, 생각이 많을수록 취침 전 조용한 시간을 짧게라도 만들어 보세요.",
};

const ACTION_BY_YONG = {
  목: "지금 실천할 일 한 가지: 오늘 10분만 바깥이나 창가에서 가볍게 걸어 보세요.",
  화: "지금 실천할 일 한 가지: 오늘 밤에는 취침 30분 전 화면을 끄고 쉬어 보세요.",
  토: "지금 실천할 일 한 가지: 내일 세 끼 중 한 끼만이라도 같은 시각에 챙겨 보세요.",
  금: "지금 실천할 일 한 가지: 이번 주 일정에서 ‘안 해도 되는 일’ 하나만 지워 보세요.",
  수: "지금 실천할 일 한 가지: 오늘 물 한 잔을 책상이나 가방에 미리 챙겨 두세요.",
};

function describeCount(count) {
  if (!count || typeof count !== "object") return "";
  const entries = ["목", "화", "토", "금", "수"].map((el) => [el, Number(count[el]) || 0]);
  const sorted = [...entries].sort((a, b) => b[1] - a[1]);
  const [topEl, topN] = sorted[0];
  const [lowEl, lowN] = sorted[sorted.length - 1];
  const zero = entries.filter(([, n]) => n === 0).map(([el]) => el);
  const zeroBit = zero.length
    ? ` 겉 글자에서 ${zero.join("·")}는 0개이나, 지장간까지 본 뒤에만 ‘없다’고 말하지 않습니다.`
    : "";
  if (topEl === lowEl) {
    return `오행 분포를 보면 ${topEl} 쪽이 상대적으로 눈에 띕니다. 생활 리듬을 맞출 때의 참고일 뿐, 몸의 상태를 진단하는 말은 아닙니다.${zeroBit}`;
  }
  return `오행 분포를 보면 ${topEl} 쪽(${topN})이 상대적으로 많고, ${lowEl} 쪽(${lowN})은 적은 편입니다. 많고 적음은 생활 속도 조절의 힌트일 뿐, 특정 증상·병명과 바로 이어지지 않습니다.${zeroBit}`;
}

export function buildHealthLifePlain(chart, guide) {
  const lines = [];
  const stem = chart?.dayMasterKo;
  const label = chart?.strength?.label;
  const yong = chart?.strength?.favorable?.[0];
  const unfav = chart?.strength?.unfavorable?.[0];
  const habit = guide?.table?.habit;

  if (stem && LIFE_BY_STEM[stem]) lines.push(LIFE_BY_STEM[stem]);
  else {
    lines.push(
      "내 중심 기운 정보가 충분하지 않아 일반적인 참고로만 말씀드립니다. 수면과 식사 시각을 지키는 것부터 시작해 보시면 됩니다.",
    );
  }

  if (label === "신강" || label === "신약") {
    lines.push(
      label === "신강"
        ? "글자 개수로 보면 나를 받치는 기운이 더 많습니다. 밀어붙이기보다 쉬는 날을 달력에 적어 두면 컨디션이 오래갑니다."
        : "글자 개수로 보면 채움이 필요한 편입니다. 무리한 일정 전에 식사·수면부터 채우면 몸이 한결 편해지기 쉽습니다.",
    );
  }

  const countLine = describeCount(chart?.count);
  if (countLine) lines.push(countLine);
  const fireNote = chart ? hiddenElementNoteOnce(chart) : null;
  if (fireNote?.copy) lines.push(fireNote.copy);

  // 생활관리 2~3문장: 수면·휴식·식사·가벼운 운동·스트레스 중 관련 있는 것
  const tips = [];
  if (yong && LIFE_BY_YONG[yong]) {
    const repeatsCount = countLine && yong && countLine.includes(`${yong} 쪽`);
    if (!repeatsCount) tips.push(LIFE_BY_YONG[yong]);
  }
  if (unfav && PACE_BY_UNFAV[unfav]) tips.push(PACE_BY_UNFAV[unfav]);
  if (habit) tips.push(String(habit));
  if (!tips.length) {
    tips.push(
      "스트레스가 클 때는 일정을 하나 줄이는 것이 가장 빠른 회복입니다. 검진과 치료 시기는 의료진 판단을 따릅니다.",
    );
  }
  lines.push(...tips.slice(0, 3));

  if (yong && ACTION_BY_YONG[yong]) lines.push(ACTION_BY_YONG[yong]);
  else lines.push("지금 실천할 일 한 가지: 오늘 취침 시각만 미리 정해 알람을 맞춰 두세요.");

  lines.push(
    "이 안내는 일반적인 생활관리 참고용이며, 사주만으로 질병·장기 이상·발병 시기·수명을 진단하거나 예측하지 않습니다. 몸이나 마음에 증상이 있으면 의료 전문가와 상담하시기 바랍니다.",
  );

  return {
    title: "생활 속 건강운 풀이",
    lines: lines.filter(Boolean),
  };
}
