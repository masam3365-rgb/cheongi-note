/**
 * 생애 단계(초년·중년·말년)와 10년 대운 구간을 분리합니다.
 * 대운 시작 나이·간지·순행/역행 계산은 chart 엔진 값을 그대로 씁니다.
 */

import { STEM_ELEMENT, BRANCH_ELEMENT, branchRelation, tenGod, koGz, gwa, eun, iga } from "./ganzhi.js";
import { yongsinSummary } from "./natalChartBoard.js";
import { classifyBranchMeet } from "./mingliRefine.js";

/** @typedef {{ id: string, title: string, shortTitle: string, from: number, to: number, hint: string }} LifeStage */

/** @type {LifeStage[]} */
export const LIFE_STAGES = [
  {
    id: "early",
    title: "초년",
    shortTitle: "초년",
    from: 1,
    to: 30,
    hint: "배움, 첫 자리, 생활 습관이 평생의 바닥을 만듭니다.",
  },
  {
    id: "mid",
    title: "중년",
    shortTitle: "중년",
    from: 31,
    to: 60,
    hint: "돈, 가정, 직함의 책임이 한자리에 모입니다.",
  },
  {
    id: "late",
    title: "말년",
    shortTitle: "말년",
    from: 61,
    to: 120,
    hint: "버틴 체력과 정리된 관계가 남은 시간을 결정합니다.",
  },
];

export const LIFE_STAGE_CRITERIA_TEXT =
  "생애 단계 기준(세는나이): 초년 1~30세, 중년 31~60세, 말년 61세 이후. 이 구분은 10년 대운 순번과 다릅니다.";

/** 유료 PDF 표기. 대운 시작 나이·간지·순행은 chart 값을 그대로 둔다. 무료 화면 LIFE_STAGES와 분리. */
export const PAID_LIFE_STAGES = [
  { id: "early", title: "초년", shortTitle: "초년", from: 1, to: 30, hint: "배움·체력·생활 습관이 이후의 바닥이 됩니다." },
  { id: "mid", title: "중년", shortTitle: "중년", from: 31, to: 50, hint: "수입·가정·역할의 균형을 보는 구간입니다." },
  { id: "later", title: "후반기", shortTitle: "후반기", from: 51, to: 60, hint: "벌리기보다 지키는 선택이 이득인 구간입니다." },
  { id: "late", title: "노후", shortTitle: "노후", from: 61, to: 120, hint: "정리·전수·건강 리듬이 우선입니다." },
];

export const PAID_LIFE_STAGE_CRITERIA_TEXT =
  "생애 단계 기준(세는나이): 초년 1~30세, 중년 31~50세, 후반기 51~60세, 노후 61세 이후. 이 구분은 10년 대운 순번·간지 계산과 다릅니다.";

/** 유료 PDF 전용. 만 나이와 세는나이를 섞지 않음. */
export const PAID_AGE_COUNT_TEXT =
  "세는나이는 ‘그해 − 출생연도 + 1’입니다. 만 나이는 생일 전에는 ‘그해 − 출생연도 − 1’, 생일부터는 ‘그해 − 출생연도’입니다. 이 리포트의 대운·생애 단계 나이는 세는나이이며, 만 나이와 섞어 읽지 않습니다.";

export function isPreDaYunCycle(cycle) {
  if (!cycle) return true;
  const gz = String(cycle.gz || "").trim();
  const gzKo = String(cycle.gzKo || "").trim();
  if (!gz) return true;
  return gzKo === "대운 전" || gzKo === "대운 시작 전";
}

export function displayDaYunLabel(cycle) {
  if (isPreDaYunCycle(cycle)) return "대운 시작 전";
  return String(cycle.gzKo || cycle.gz || "—");
}

/**
 * 대운 상세 제목 — 생애 단계 명칭을 대운 순번에 붙이지 않음
 * @param {object} cycle
 * @param {number} daYunOrdinal 간지가 있는 대운만 센 순번(1부터)
 */
export function daYunDetailTitle(cycle, daYunOrdinal) {
  if (isPreDaYunCycle(cycle)) return "대운 시작 전";
  const gz = displayDaYunLabel(cycle);
  return `제${daYunOrdinal}대운 · ${gz}`;
}

export function lifeStageForAge(age, stages = LIFE_STAGES) {
  const n = Number(age);
  if (!Number.isFinite(n)) return null;
  return stages.find((s) => n >= s.from && n <= s.to) || null;
}

/** 대운 나이 구간이 겹치는 생애 단계들 (유료 PDF는 4단) */
export function lifeStagesOverlappingCycle(cycle, stages = PAID_LIFE_STAGES) {
  if (!cycle || isPreDaYunCycle(cycle)) return [];
  const start = Number(cycle.startAge);
  const end = Number(cycle.endAge);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return [];
  return stages.filter((s) => end >= s.from && start <= s.to);
}

export function stageRangeLabel(stage) {
  if (!stage) return "";
  if (stage.to === 120) return `${stage.title}(${stage.from}세 이후)`;
  return `${stage.title}(${stage.from}~${stage.to}세)`;
}

export const TG_DAYUN = {
  비견: "나와 같은 결의 사람·역할이 옆에 붙기 쉽습니다. 내 몫과 날짜를 먼저 적어두세요.",
  겁재: "속도·비교가 커지기 쉽습니다. 내 일정과 이미 있는 약속만 지키는 편이 안전합니다.",
  식신: "만들어 나누는 결과물이 주제가 되기 쉽습니다. 이미 아는 일을 짧게 시험하기 좋습니다.",
  상관: "아이디어와 말이 많아지기 쉽습니다. 제안은 메모하고 지출은 같은 주에 올리지 마세요.",
  편재: "바깥 기회·한 건씩 움직이는 돈이 보이기 쉽습니다. 조건부터 적고 한 번에 한 건만 여세요.",
  정재: "날짜가 보이는 수입·정산이 주제가 되기 쉽습니다. 들어올 날짜를 먼저 맞추세요.",
  편관: "책임·부탁이 갑자기 붙을 수 있습니다. 시간과 대가를 글로 남기면 소모가 줄어듭니다.",
  정관: "원칙·절차·기한이 주제가 되기 쉽습니다. 서명과 마감을 같은 날에 두지 마세요.",
  편인: "혼자 정리한 경험·특수 주제가 힘이 됩니다. 새 일을 크게 벌리기보다 이미 가진 자료를 나누세요.",
  정인: "배움·문서·도움이 붙기 쉽습니다. 새 판을 열기보다 서류를 맞춰 두면 일거리가 오기 쉽습니다.",
};

const ZHI_DAYUN = {
  목: "시작·계획 메모가 잘 붙는 지지입니다. 실행은 한 가지로 줄이세요.",
  화: "드러내고 말하는 속도가 붙기 쉽습니다. 약속 범위를 먼저 적으세요.",
  토: "모으고 저장하는 리듬입니다. 마감·정리·한 칸 확보가 이득입니다.",
  금: "가르고 정리하는 리듬입니다. 불필요한 일을 덜어 내는 쪽이 맞습니다.",
  수: "흐름·휴식·이동이 주제입니다. 고정비와 쉬는 날을 달력에 먼저 두세요.",
};

/**
 * 대운 상세 — 간지·십성·오행·원국 관계 + 연령대별 풀이 (엔진 점수는 변경하지 않음)
 */
export function decadeAdviceForCycle(cycle, chart = null) {
  if (isPreDaYunCycle(cycle)) {
    return "대운이 본격적으로 시작되기 전입니다. 집안의 온도와 생활 리듬·학습 습관이 이 시기의 바탕이 됩니다. 무리한 독립과 큰돈 결정보다 체력과 기초를 남기세요.";
  }
  const stages = lifeStagesOverlappingCycle(cycle);
  const names = stages.map(stageRangeLabel).join("·");
  const primary = stages[Math.floor((stages.length - 1) / 2)] || stages[0] || null;
  const midAge = (Number(cycle.startAge) + Number(cycle.endAge)) / 2;
  const childish = Number.isFinite(midAge) ? midAge < 18 : Number(cycle.endAge) < 18;
  const teenOrStudy = Number.isFinite(midAge) ? midAge < 26 : primary?.id === "early";

  const ageTip = childish
    ? "이 나이대에는 사업·직업·투자 조언보다 학습 습관·체력·가정 안 리듬이 먼저입니다. 비교·과한 스케줄은 내려놓으세요."
    : teenOrStudy
      ? "공부·첫 자리·인간관계의 뼈대를 만듭니다. 기록과 멘토가 자산이며, 큰 빚·보증은 이 구간에 남기지 마세요."
      : primary?.id === "mid"
        ? "책임·수입·가정의 균형이 핵심입니다. 큰 계약은 서류와 수면을 같이 보세요."
        : primary?.id === "later"
          ? "벌리기보다 지키는 선택이 이득입니다. 역할은 줄이고 리듬을 남기세요."
        : primary?.id === "late"
          ? "정리·전수·건강이 우선입니다. 지키는 선택이 이득입니다."
          : "적극적으로 추진할 일과 신중하게 준비할 일을 나누어 보세요.";

  const stageBit = names ? `생애 단계 ${gwa(names)} 겹칩니다.` : "";
  const bits = [];
  bits.push(
    `이 10년은 ${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년, 세는나이 ${cycle.startAge}~${cycle.endAge}세)입니다. ${stageBit} ${ageTip}`.replace(/\s+/g, " ").trim(),
  );

  if (chart) {
    const raw = String(cycle.gz || "");
    const gan = raw[0];
    const zhi = raw[1];
    if (gan && chart.dayStem) {
      const tg = tenGod(chart.dayStem, gan);
      const el = STEM_ELEMENT[gan];
      const zEl = BRANCH_ELEMENT[zhi];
      const monthZhi = chart.monthBranch || chart.pillars?.find((p) => p.label === "월주")?.zhi || "";
      const relDay = branchRelation(chart.dayBranch, zhi);
      const relMonth = branchRelation(monthZhi, zhi);
      const ys = yongsinSummary(chart);
      const helpEls = String(ys.hee || "").split(/[·,/\s]+/).filter((x) => x && x !== "—");
      const giEls = String(ys.gi || "").split(/[·,/\s]+/).filter((x) => x && x !== "—");
      if (childish) {
        bits.push(`간지 ${koGz(raw) || displayDaYunLabel(cycle)}. 이 나이의 대운에는 사업·계약·단가 조언을 두지 않습니다.`);
      } else {
        if (tg && TG_DAYUN[tg]) {
          bits.push(
            `일간 ${chart.dayMasterKo || chart.dayStem} 기준으로 대운 천간은 ${tg}입니다. ${TG_DAYUN[tg]}`,
          );
        }
        if (el && zEl) {
          bits.push(
            el === zEl
              ? `천간·지지가 같은 오행(${el})이라, 이 10년 주제가 한 갈래로 오래 갑니다.`
              : `천간 오행은 ${el}, 지지 오행은 ${zEl}입니다. 겉으로 밀고 싶은 일과 속 리듬이 갈릴 수 있습니다. ${ZHI_DAYUN[zEl] || ""}`,
          );
        } else if (zEl) {
          bits.push(`대운 지지 오행은 ${zEl}입니다. ${ZHI_DAYUN[zEl] || ""}`);
        }
        if (el) {
          const side = helpEls.includes(el)
            ? "명식표에서 도움이 되는 기운 쪽에 가깝습니다"
            : giEls.includes(el)
              ? "명식표 기신과 겹치면 부족한 부분을 보완하며 꾸준히 도전해 보세요"
              : "중간 기운으로 보고, 할 일 하나와 쉴 때를 나눠 보시면 됩니다";
          bits.push(`천간 오행 ${eun(el)} ${side}.`);
        }
        const relLine = (label, rel) => {
          if (rel === "충") return `${label}와 충이라 일정·몸이 먼저 신호를 주기 쉽습니다. 큰일은 하루 여유를 두세요.`;
          if (rel === "합") return `${label}와 합이라 사람·약속이 자연스럽게 붙기 쉬운 편입니다.`;
          if (rel === "원진") return `${label}와 원진이라 감정은 남는데 말이 어긋나기 쉽습니다. 중요한 이야기는 짧게 맞추세요.`;
          if (rel === "해") return `${label}와 해라 작은 오해가 쌓이기 쉽습니다. 날짜와 금액을 글로 남기세요.`;
          if (rel === "자형") return `${label}와 같은 글자라 내 습관이 반복됩니다. 이미 하는 일만 다듬으세요.`;
          return "";
        };
        if (chart.dayBranch) {
          const d = relLine("원국 일지", relDay);
          if (d) bits.push(d);
        }
        if (monthZhi && monthZhi !== chart.dayBranch) {
          const m = relLine("원국 월지", relMonth);
          if (m) bits.push(m);
        }
        const meetMonth = monthZhi ? classifyBranchMeet(monthZhi, zhi) : { isSanheHalf: false };
        if (meetMonth.isSanheHalf && meetMonth.primary?.label) {
          bits.push(
            `대운 지지 ${koGz(zhi)}와 원국 월지 ${koGz(monthZhi)}는 ${meetMonth.primary.label}입니다. 육합·충이 아니며, 세 글자가 모인 완전한 삼합·합화도 아닙니다. 글자 둘의 반합 참고입니다.`,
          );
        } else if (monthZhi && monthZhi !== chart.dayBranch && !relMonth) {
          bits.push(`원국 월지와는 육합·충이 뚜렷하지 않습니다. 반합·삼합도 따로 성립하지 않습니다.`);
        }
        const cycles = chart.daYun?.cycles || [];
        const idx = cycles.findIndex((c) => c.startYear === cycle.startYear && (c.gz || c.gzKo) === (cycle.gz || cycle.gzKo));
        const prev = idx > 0 ? cycles[idx - 1] : null;
        if (prev && prev.gz && prev.gz !== raw) {
          const prevTg = tenGod(chart.dayStem, String(prev.gz)[0]);
          if (prevTg && tg && prevTg !== tg) {
            bits.push(
              `바로 앞 ${displayDaYunLabel(prev)}(${prevTg})와 달리, 이번 ${displayDaYunLabel(cycle)}은 ${tg}입니다. 앞 10년과 주제가 다르니 이번 구간의 역할부터 나누어 보세요.`,
            );
          }
        }
      }
    }
  }

  return bits.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/** 대운 상세 실천 — 십성별로 다르게. 역할은 배경만. */
export function daYunPracticeLine(cycle, chart, role = "") {
  if (isPreDaYunCycle(cycle)) {
    return "이 구간에는 큰 계약·빚보다 생활 리듬만 남기세요.";
  }
  const gan = String(cycle.gz || "")[0];
  const tg = chart?.dayStem && gan ? tenGod(chart.dayStem, gan) : "";
  const byTg = {
    비견: "내 몫과 지급 날짜를 한 줄로 적어두세요.",
    겁재: "보증·큰 송금은 멈추고 이미 있는 약속만 지키세요.",
    식신: "이미 아는 일을 시간과 금액만 적어 작게 시험하세요.",
    상관: "제안은 메모하고, 지출은 같은 주에 올리지 마세요.",
    편재: "한 건만 조건을 확인하고, 같은 주에 두 건을 겹치지 마세요.",
    정재: "들어오는 날짜와 고정 지출을 한 장에 맞추세요.",
    편관: "갑작스러운 부탁은 시간과 대가를 글로 남기세요.",
    정관: "서명·마감을 같은 날에 두지 마세요.",
    편인: "혼자 정리한 자료 하나를 나누는 일만 시험하세요.",
    정인: "서류·경험 정리를 먼저 하고, 새 일은 나중에 두세요.",
  };
  const core = byTg[tg] || "적극적으로 추진할 일 하나와 신중하게 준비할 일 하나를 나누세요.";
  const scene =
    role === "retiree"
      ? "은퇴 후 생활비 일정에"
      : role === "owner"
        ? "가게 정산에"
        : role === "seeker"
          ? "지원 일정에"
          : "이번 달 일정에";
  return `${core} ${scene} 옮기세요.`;
}

const YEAR_FLOW = Object.freeze({
  비견: "내 몫을 분명히 하는 해입니다.",
  겁재: "나눠 달라는 요청이 늘 수 있어 한 발 늦게 답하는 해입니다.",
  식신: "이미 아는 일을 나누기 쉬운 해입니다.",
  상관: "말과 제안이 빨라지는 해입니다.",
  편재: "큰 건이 보이되 한 번에 두 건을 잡지 않는 해입니다.",
  정재: "들어오는 날짜와 나가는 날짜를 맞추는 해입니다.",
  편관: "갑작스러운 부탁이 오기 쉬운 해입니다.",
  정관: "마감·서명·책임이 앞에 서는 해입니다.",
  편인: "혼자 정리한 자료를 나누는 해입니다.",
  정인: "서류·경험·도움을 먼저 쌓는 해입니다.",
});
const YEAR_MONEY = Object.freeze({
  비견: "생활비는 내 통장과 공동 지출을 칸으로 나누세요.",
  겁재: "생활비는 큰 송금·보증을 같은 주에 두지 마세요.",
  식신: "생활비는 작은 수입 시험과 고정비를 따로 적으세요.",
  상관: "생활비는 제안 비용과 고정 지출을 같은 달에 올리지 마세요.",
  편재: "생활비는 한 건의 조건만 확인하고 나머지는 다음 달로 미루세요.",
  정재: "생활비는 입금일과 고정 지출을 한 장에 맞추세요.",
  편관: "생활비는 부탁받은 일의 대가와 시간을 글로 남기세요.",
  정관: "생활비는 세금·보험·공과를 먼저 빼고 나머지를 쓰세요.",
  편인: "생활비는 자료·강의처럼 이미 가진 것을 나누는 수입만 시험하세요.",
  정인: "생활비는 도움·서류 정리처럼 부담이 적은 일부터 금액만 적으세요.",
});
const YEAR_WORK = Object.freeze({
  비견: "일·부업은 혼자 마감할 수 있는 몫만 받으세요.",
  겁재: "일·부업은 공동 명의·보증을 피하고 짧은 도움만 보세요.",
  식신: "일·부업은 짧은 설명이나 서류 정리처럼, 이미 아는 일을 나누는 형태가 맞습니다.",
  상관: "일·부업은 제안서를 적되 바로 계약하지 마세요.",
  편재: "일·부업은 한 건의 단가만 확인하고 규모를 키우지 마세요.",
  정재: "일·부업은 정해진 날짜에 들어오는 일을 우선하세요.",
  편관: "일·부업은 갑작스러운 부탁의 시간과 대가를 먼저 적으세요.",
  정관: "일·부업은 마감이 있는 짧은 역할을 우선하세요.",
  편인: "일·부업은 혼자 만든 자료를 나누는 일만 시험하세요.",
  정인: "일·부업은 경험 정리·서류 도움이 먼저이고, 새 가게는 조건이 맞을 때만 작게 보세요.",
});

/** 10년 세운 연도별 상담 — 원국·대운·세운 관계. 점수 나열로 끝내지 않음. */
export function yearTenCounselLine(y, chart, role = "") {
  const year = Number(y.year);
  const gz = String(y.gz || y.gzFull || "");
  const gan = gz[0];
  const zhi = gz[1];
  const dae = (chart?.daYun?.cycles || []).find(
    (c) => Number(year) >= Number(c.startYear) && Number(year) <= Number(c.endYear) && c.gz,
  );
  const yTg = gan && chart?.dayStem ? tenGod(chart.dayStem, gan) : "";
  const dTg = dae?.gz && chart?.dayStem ? tenGod(chart.dayStem, String(dae.gz)[0]) : "";
  const relDay = zhi && chart?.dayBranch ? branchRelation(chart.dayBranch, zhi) : "";
  const family =
    relDay === "충"
      ? "일지와 충이라 가족 약속은 날짜가 겹치기 쉬워 하루 여유를 두세요."
      : relDay === "합"
        ? "일지와 합이라 사람·약속이 붙기 쉬우니 이미 있는 연락만 지키세요."
        : relDay === "해" || relDay === "원진"
          ? `일지와 ${relDay}이라 작은 오해가 쌓이기 쉬워 중요한 말은 짧게 맞추세요.`
          : relDay === "형"
            ? "일지와 형이라 같은 말을 두 번 확인한 뒤 약속을 잡으세요."
            : "";
  const caution = "";
  const ageBit =
    role === "retiree"
      ? "은퇴 여부만으로 새 일을 막지 않습니다. 시간·금액·몸 조건을 먼저 적으세요."
      : "시간·금액·몸 조건을 먼저 적고 작게 시험하세요.";
  const daeBit = dae
    ? `대운 ${displayDaYunLabel(dae)}${dTg ? `(${dTg})` : ""}`
    : "대운 구간 밖";
  const zEl = zhi ? BRANCH_ELEMENT[zhi] : "";
  const zBit =
    zEl === "토"
      ? "세운 지지가 토라 고정비와 일정을 한 장에 맞추는 해가 됩니다."
      : zEl === "목"
        ? "세운 지지가 목이라 새 일을 벌이기보다 이미 적은 조건을 키우는 해가 됩니다."
        : zEl === "화"
          ? "세운 지지가 화라 말·소개가 빨라질 수 있어 금액은 글로 남기는 해가 됩니다."
          : zEl === "금"
            ? "세운 지지가 금이라 마감·서류를 앞에 두는 해가 됩니다."
            : zEl === "수"
              ? "세운 지지가 수라 휴식과 이동을 달력에 먼저 두는 해가 됩니다."
              : "";
  const turnBit =
    dae && Number(year) === Number(dae.startYear)
      ? ` 이 해부터 ${iga(displayDaYunLabel(dae))} 시작되므로, 앞 대운과 같은 페이스로 밀지 마세요.`
      : "";
  const core = `${year}년 ${koGz(gz) || gz} 세운 ${yTg || "—"} · ${daeBit}. ${YEAR_FLOW[yTg] || "적극적으로 추진할 일과 신중하게 준비할 일을 나누는 해입니다."} ${YEAR_MONEY[yTg] || "생활비는 입금과 고정 지출을 한 장에 맞추세요."}`;
  if (year >= 2033) {
    return `${core} ${zBit} ${YEAR_WORK[yTg] || "일·부업은 이미 아는 일만 작게 시험하세요."}${turnBit} ${family} ${caution}`;
  }
  return `${core}${turnBit} ${caution}`;
}

/** 대운 상세 카드용 문장 배열 */
export function decadeDetailLines(cycle, chart) {
  const midAge = (Number(cycle?.startAge) + Number(cycle?.endAge)) / 2;
  const childish = Number.isFinite(midAge) ? midAge < 18 : Number(cycle?.endAge) < 18;
  const lines = [decadeAdviceForCycle(cycle, chart)];
  if (cycle?.turnNote && !childish) lines.push(`전환 참고: ${cycle.turnNote}`);
  if (cycle?.level) {
    lines.push(
      `이 구간 온도(${cycle.level})는 절대 길흉이 아니라, ${cycle.startYear}~${cycle.endYear}년 안에서 ‘밀기·기다리기’ 비중을 나누는 참고입니다.`,
    );
  }
  if (childish) {
    lines.push(
      "실천: 숙제·수면·식사 시간만 규칙으로 두세요. 비교·과한 스케줄보다 ‘잠·밥·짧은 운동’이 이 대운의 개운에 가깝습니다.",
    );
  } else {
    lines.push(`실천: ${daYunPracticeLine(cycle, chart)}`);
  }
  return lines.filter(Boolean);
}

/**
 * 세는나이·출생연도·대운 연도 일치 검증 (엔진 값은 수정하지 않고 검사만)
 * 세는나이 기준: startYear ≈ birthYear + startAge - 1
 */
export function verifyDaYunAgeYearConsistency(cycle, birthYear, { tolerance = 1 } = {}) {
  if (!cycle || isPreDaYunCycle(cycle)) {
    return { ok: true, skipped: true };
  }
  const by = Number(birthYear);
  const startAge = Number(cycle.startAge);
  const endAge = Number(cycle.endAge);
  const startYear = Number(cycle.startYear);
  const endYear = Number(cycle.endYear);
  if (![by, startAge, endAge, startYear, endYear].every(Number.isFinite)) {
    return { ok: false, reason: "missing_fields" };
  }
  const expectedStart = by + startAge - 1;
  const expectedEnd = by + endAge - 1;
  const startOk = Math.abs(startYear - expectedStart) <= tolerance;
  const endOk = Math.abs(endYear - expectedEnd) <= tolerance;
  const ageSpan = endAge - startAge;
  const yearSpan = endYear - startYear;
  const spanOk = Math.abs(ageSpan - yearSpan) <= tolerance;
  return {
    ok: startOk && endOk && spanOk,
    expectedStart,
    expectedEnd,
    startYear,
    endYear,
    startAge,
    endAge,
    startOk,
    endOk,
    spanOk,
  };
}

/**
 * 보고서 HTML에서 잘못된 생애단계↔나이 매핑이 있는지 검사
 * 예: 중년이 7~16세로 표기, 말년이 17~26세로 표기
 */
export function findMislabeledLifeStageInHtml(html) {
  const text = String(html || "");
  const issues = [];

  // 제목/헤더에 붙은 "중년|말년|초년" 근처의 세는나이 구간
  const headingRe =
    /(?:대운\s*상세\s*[·・]\s*)?(초년|중년|후반기|노후|말년)\s*(?:\([^)]*\))?\s*[\s\S]{0,220}?세는나이\s*(\d+)\s*[~～\-–]\s*(\d+)\s*세/g;
  let m;
  while ((m = headingRe.exec(text))) {
    const label = m[1] === "말년" ? "노후" : m[1];
    const a = Number(m[2]);
    const b = Number(m[3]);
    const stage = PAID_LIFE_STAGES.find((s) => s.shortTitle === label || s.title === label);
    if (!stage) continue;
    // 구간 전체가 생애 단계와 겹치지 않으면 오류 (대운 10년이 단계 경계에 걸치는 경우는 허용)
    const overlaps = b >= stage.from && a <= stage.to;
    if (!overlaps) {
      issues.push({
        kind: "stage_age_mismatch",
        label,
        startAge: a,
        endAge: b,
        expected: `${stage.from}~${stage.to === 120 ? "이후" : stage.to}`,
      });
    }
  }

  // 대표 회귀: 중년 7~16 / 말년 17~26 패턴
  if (/중년[\s\S]{0,120}?7\s*[~～\-–]\s*16\s*세/.test(text)) {
    issues.push({ kind: "classic_mid_7_16" });
  }
  if (/말년[\s\S]{0,120}?17\s*[~～\-–]\s*26\s*세/.test(text)) {
    issues.push({ kind: "classic_late_17_26" });
  }
  if (/초년[\s\S]{0,120}?1\s*[~～\-–]\s*6\s*세/.test(text) && /대운\s*상세\s*[·・]\s*초년/.test(text)) {
    issues.push({ kind: "classic_early_1_6_as_dayun_phase" });
  }

  return issues;
}

export function phasesOfCycles(cycles, profile = {}) {
  return PAID_LIFE_STAGES.map((phase) => {
    const rows = (cycles || []).filter(
      (cycle) =>
        !isPreDaYunCycle(cycle) &&
        Number(cycle.endAge) >= phase.from &&
        Number(cycle.startAge) <= phase.to &&
        cycle.startYear,
    );
    return {
      ...phase,
      cycles: rows,
      summary: rows.length
        ? `${stageRangeLabel(phase)}에 겹치는 대운: ${rows
            .map((c) => `${displayDaYunLabel(c)} ${c.startYear}~${c.endYear}`)
            .join(", ")}. ${phase.hint}`
        : `${stageRangeLabel(phase)}에 해당하는 대운 구간이 짧거나 없습니다. ${phase.hint}`,
      roleNote:
        phase.id === "early" && profile.role === "seeker"
          ? " 이 구간의 성패는 자격과 첫 자리입니다."
          : phase.id === "mid" && profile.role === "owner"
            ? " 이 구간은 사업을 키우기보다 현금과 사람을 남기는 쪽이 맞습니다."
            : phase.id === "mid" && profile.role === "employee"
              ? " 이 구간은 직함보다 대체 불가능한 실무가 남습니다."
              : "",
    };
  });
}
