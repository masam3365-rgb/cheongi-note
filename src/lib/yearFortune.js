import { Solar } from "lunar-javascript";
import {
  STEM_ELEMENT,
  branchRelation,
  clamp,
  gwa,
  koDiShi,
  koDiShiOf,
  koGz,
  levelFromScore,
  mainStem,
  stemRelation,
  tenGod,
} from "./ganzhi.js";
import { MONTH_BASIS_NOTE, monthMeta } from "./monthLabel.js";
import { easeSentence } from "./plainTerms.js";

const WEALTH_W = { 정재: 12, 편재: 10, 식신: 8, 정관: 4, 정인: 2, 상관: 3, 편관: -3, 편인: 0, 비견: -4, 겁재: -12 };
const CAREER_W = { 정관: 12, 편관: 8, 정인: 7, 편인: 5, 식신: 6, 상관: 4, 정재: 3, 편재: 2, 비견: -2, 겁재: -6 };
const REL_W = { 식신: 8, 상관: 6, 정재: 5, 편재: 7, 정관: 4, 편관: -2, 정인: 3, 편인: 1, 비견: 2, 겁재: -8 };

  const DISHI_EASY = {
  장생: "새 기운이 자라나는 때 — 일을 크게 벌리기보다 관계·씨앗을 여는 단계",
  목욕: "겉모습이 드러나고 마음이 들뜨기 쉬운 때 — 평판과 충동 지출을 함께 볼 단계",
  관대: "옷과 자리를 갖추며 이름을 올리는 때 — 명함·직함·서류가 돈을 돕는 단계",
  건록: "내 힘으로 일을 밀고 가기 좋은 때 — 맡은 일을 끝까지 마감하면 금액이 따라오는 단계",
  제왕: "힘이 가장 센 때 — 추진은 잘되나 과하면 지출과 고집이 커지는 단계",
  쇠: "속도를 줄여야 하는 때 — 새 판보다 정리·정산이 이득인 단계",
  병: "몸과 일정이 무거워지기 쉬운 때 — 수면과 일정을 먼저 지키는 단계",
  사: "억지로 밀면 지치는 때 — 큰 결정을 하루 미루는 단계",
  묘: "모아 두고 정리하기 좋은 때 — 자료와 약속을 묶는 단계",
  절: "끊고 비우는 때 — 반복 약속·계약을 정리하는 단계",
  태: "씨앗을 심는 때 — 시험 한 건만 여는 단계",
  양: "조용히 키우는 때 — 티 내지 않고 남는 칸을 만드는 단계",
};

const WEALTH_LINE = {
  정재: "들어올 돈을 청구·정산하기 좋은 달입니다. 고정 수입부터 챙기세요.",
  편재: "소개와 외근에서 작은 거래가 붙기 쉽습니다. 계약서를 먼저 받으세요.",
  식신: "만든 결과물이 돈이 됩니다. 시연·샘플을 보여 주세요.",
  상관: "아이디어는 빠른데 지출도 빨라집니다. 견적과 마감을 같이 적으세요.",
  정관: "공식 절차와 서류가 돈을 지켜 줍니다. 세금·보험 기한을 먼저 보세요.",
  편관: "급하게 맡은 일이 수입이 될 수 있지만, 역할 범위를 글로 남겨 두세요.",
  정인: "자격과 문서가 나중에 돈이 됩니다. 당장의 현금보다 간판을 쌓으세요.",
  편인: "남이 안 보는 자료에서 답이 납니다. 혼자 파는 기술에 시간을 쓰세요.",
  비견: "내 몫을 지키는 달입니다. 같이 하는 돈은 지분을 먼저 적으세요.",
  겁재: "빌려 주기·보증·충동 구매가 새기 쉽습니다. 당일 큰돈은 멈추세요.",
};

const CAREER_LINE = {
  정재: "실무 정산과 성과 기록이 점수가 됩니다. 숫자로 남기세요.",
  편재: "외부 미팅과 영업이 기회를 엽니다. 한 건만 끝까지 밀어 보세요.",
  식신: "손기술·콘텐츠·결과물이 인정받습니다. 초안을 빨리 보여 주세요.",
  상관: "발표와 제안이 눈에 띕니다. 말투는 한 톤 낮추고 근거를 붙이세요.",
  정관: "지원·면접·승진·계약 서류가 힘을 받기 쉽습니다. 정해진 절차와 기한을 지키세요.",
  편관: "급한 보직·압박 업무 이야기가 붙을 수 있습니다. 권한과 마감을 먼저 확인하세요.",
  정인: "공부·자격·멘토가 다음 자리를 엽니다. 자료만 모으다 끝내지 마세요.",
  편인: "특수 분야·혼자 파는 기술이 맞습니다. 계산은 한 사람에게 보여 주세요.",
  비견: "동료와 역할을 나누면 속도가 납니다. 내 영역을 한 줄로 말해 두세요.",
  겁재: "경쟁이 센 달입니다. 새 판보다 기존 자리를 지키는 쪽이 이득입니다.",
};

const REL_LINE = {
  정재: "약속과 만남 날짜가 관계의 중심입니다. 다음 일정만 같이 적으세요.",
  편재: "소개와 모임에서 사람이 붙습니다. 다음 약속을 그 자리에서 정하세요.",
  식신: "먹고 나누는 자리가 관계가 됩니다. 식사 한 끼를 먼저 잡으세요.",
  상관: "솔직한 말이 지적처럼 들릴 수 있습니다. 짧은 대화로 끊으세요.",
  정관: "예의를 지키면 윗사람과 인연이 편해집니다. 호칭과 기한을 지키세요.",
  편관: "압박이 말로 나옵니다. 중요한 이야기는 감정이 식은 뒤 하세요.",
  정인: "도와주는 사람이 붙습니다. 도움을 받을 때는 감사와 기한을 분명히 하세요.",
  편인: "혼자 있고 싶어집니다. 단톡보다 한 사람과 짧게 만나세요.",
  비견: "비슷한 처지의 동료와 마음이 맞습니다. 비교 말은 줄이세요.",
  겁재: "비교와 서운함이 커지기 쉽습니다. 편 들기 전에 사실부터 들으세요.",
};

function yearGanzhi(year) {
  const eight = Solar.fromYmd(year, 7, 1).getLunar().getEightChar();
  return { gan: eight.getYearGan(), zhi: eight.getYearZhi() };
}

/**
 * 양력 N월 대표 월주 — 중순(15일) 기준 절기 월 간지.
 * (절입은 대개 4~8일이라 15일은 해당 절기 월에 안정적으로 속함)
 * 12운성은 원국 일간 기준으로 다시 계산(임의일 일간 기준 getMonthDiShi 금지).
 */
function monthPillar(year, month, dayStem = "") {
  const eight = Solar.fromYmd(year, month, 15).getLunar().getEightChar();
  const gan = eight.getMonthGan();
  const zhi = eight.getMonthZhi();
  return {
    gan,
    zhi,
    diShi: dayStem ? koDiShiOf(dayStem, zhi) : koDiShi(eight.getMonthDiShi()),
    hide: (Array.isArray(eight.getMonthHideGan())
      ? eight.getMonthHideGan()
      : String(eight.getMonthHideGan() || "").split(",")
    )
      .filter(Boolean)
      .map((item) => koGz(item)),
    hideRaw: Array.isArray(eight.getMonthHideGan())
      ? eight.getMonthHideGan()
      : String(eight.getMonthHideGan() || "").split(",").filter(Boolean),
  };
}

function scoreAxis(chart, gan, zhi, weights) {
  const tg = tenGod(chart.dayStem, gan);
  const branchGod = tenGod(chart.dayStem, mainStem(zhi));
  let score = 60 + (weights[tg] || 0) * 0.7 + (weights[branchGod] || 0) * 0.35;
  const relDay = branchRelation(chart.dayBranch, zhi);
  const stemRel = stemRelation(chart.dayStem, gan);
  if (relDay === "충") score -= 7;
  if (relDay === "합") score += 6;
  if (relDay === "원진") score -= 4;
  if (stemRel === "합") score += 4;
  if (stemRel === "충") score -= 4;
  const element = STEM_ELEMENT[gan];
  if (chart.strength.favorable.includes(element)) score += 5;
  if (chart.strength.unfavorable.includes(element)) score -= 4;
  return clamp(Math.round(score), 14, 96);
}

/**
 * 세운·월운 공통 종합 점수(임의 점수 금지).
 * yearFortune·tenYearFortune가 같은 공식을 쓰도록 export.
 */
export function analyzeGanzhiPair(chart, gan, zhi, hideRaw = []) {
  const tg = tenGod(chart.dayStem, gan);
  const relDay = branchRelation(chart.dayBranch, zhi);
  const stemRel = stemRelation(chart.dayStem, gan);
  const element = STEM_ELEMENT[gan];
  let score = 62 + (WEALTH_W[tg] || 0) * 0.35 + (CAREER_W[tg] || 0) * 0.35 + (REL_W[tg] || 0) * 0.3;
  if (relDay === "충") score -= 8;
  if (relDay === "합") score += 7;
  if (relDay === "원진") score -= 4;
  if (stemRel === "합") score += 3;
  if (stemRel === "충") score -= 4;
  if (chart.strength.favorable.includes(element)) score += 6;
  if (chart.strength.unfavorable.includes(element)) score -= 5;
  if (hideRaw.includes(chart.dayStem)) score += 4;
  if (zhi === chart.specials.dohwa) score += 5;
  if (zhi === chart.specials.yeokma) score += 3;
  if (zhi === chart.specials.munchang) score += 4;
  const empty = String(chart.xunKong || "").includes(koGz(zhi)) || String(chart.xunKong || "").includes(zhi);
  if (empty) score -= 3;
  score = clamp(Math.round(score), 14, 96);
  return {
    tg,
    relDay,
    stemRel,
    element,
    score,
    level: levelFromScore(score),
    empty,
    wealth: scoreAxis(chart, gan, zhi, WEALTH_W),
    career: scoreAxis(chart, gan, zhi, CAREER_W),
    relation: scoreAxis(chart, gan, zhi, REL_W),
  };
}

function analyzePair(chart, gan, zhi, hideRaw = []) {
  return analyzeGanzhiPair(chart, gan, zhi, hideRaw);
}

function lastDay(year, month) {
  return new Date(year, month, 0).getDate();
}

function watchDays(year, month, chart, meta) {
  const end = lastDay(year, month);
  const samples = [3, 7, 11, 15, 19, 23, 27].filter((day) => day <= end);
  const caution = [];
  samples.forEach((day) => {
    const eight = Solar.fromYmd(year, month, day).getLunar().getEightChar();
    const zhi = eight.getDayZhi();
    const rel = branchRelation(chart.dayBranch, zhi);
    if (rel === "충") {
      caution.push({ day, tip: "일정이 겹치기 쉬운 날입니다. 계약·장거리 이동·큰 결정은 하루 여유를 두세요." });
    } else if (rel === "원진") {
      caution.push({ day, tip: "말이 엇갈리기 쉬운 날입니다. 중요한 이야기는 짧게, 만나서 하세요." });
    } else if (rel === "해") {
      caution.push({ day, tip: "합을 가로막는 기운이 있어 약속·협의는 확인을 한 번 더 하세요." });
    } else if (meta.empty && [7, 15, 23].includes(day)) {
      caution.push({ day, tip: "약속이 느슨해지기 쉬운 날입니다. 시간과 장소를 다시 확인하세요." });
    }
  });
  if (!caution.length) {
    caution.push({
      day: Math.min(7, end),
      tip: "큰 충돌 신호는 약합니다. 일정이 과하게 겹치지 않게만 잡으세요.",
    });
  }
  const check = [{ day: Math.min(15, end), tip: "청구·정리·짧은 산책으로 한 주를 점검하기 좋은 날입니다." }];
  if (end >= 28) {
    check.push({ day: 28, tip: "월말 정리 날로 쓰기 좋습니다. 청구서·일정·수면을 한 줄씩 점검하세요." });
  }
  return { caution: caution.slice(0, 3), check: check.slice(0, 2) };
}

function remedyFor(meta, qimen, diShi) {
  const door = qimen?.doors || {};
  const parts = [];
  if (meta.relDay === "충") {
    parts.push(
      "이사·큰 계약은 날짜를 한 번 더 확인하세요. 건강 점검은 생활 리듬 참고이며, 진료 일정은 의료진 판단에 따르세요.",
    );
  } else if (meta.relDay === "합") {
    parts.push("미팅과 소개를 이 달에 잡으면 사람이 붙기 쉽습니다.");
  }
  if (meta.tg === "겁재" || meta.tg === "편관") {
    parts.push("큰돈은 하루 자고 결정하고, 보증·당일 송금은 멈춤이 답입니다.");
  }
  if (meta.wealth >= 72) {
    parts.push(`받을 돈과 청구서는 ${door.생문 || "집의 밝은 쪽"} 근처에 두어 정리를 쉽게 하세요.`);
  } else {
    parts.push("지갑과 통장 앱을 주 1회 확인하고, 자동결제 목록을 한 줄 줄이세요.");
  }
  if (diShi === "병" || diShi === "쇠" || diShi === "사") {
    parts.push("수면과 가벼운 걷기를 먼저 챙기면 일의 실수가 줄어듭니다.");
  }
  if (door.사문) {
    parts.push(`현관·침대 앞(${door.사문})에는 버리는 물건을 하룻밤도 쌓아 두지 마세요.`);
  }
  return parts.slice(0, 3).join(" ");
}

function relationPhrase(rel) {
  if (rel === "충") return "일지와 월지가 충";
  if (rel === "합") return "일지와 월지가 합";
  if (rel === "원진") return "일지와 월지가 원진";
  if (rel === "해") return "일지와 월지가 해";
  if (rel === "자형") return "일지·월지 자형";
  return "";
}

function summaryLine(year, month, meta, diShi, chart) {
  const pace = DISHI_EASY[diShi] || "흐름을 살펴야 하는 때";
  const relBit = relationPhrase(meta.relDay);
  const stemBit =
    meta.stemRel === "합" ? "천간 합" : meta.stemRel === "충" ? "천간 충" : "";
  const link = [relBit, stemBit].filter(Boolean).join("·");
  const tgBit = meta.tg ? `월 십신 ${meta.tg}` : "";
  const dayKo = koGz(chart?.dayStem || "") || "일간";
  const head =
    meta.score >= 78
      ? `${month}월은 ${dayKo} 기준으로 기회가 먼저 오는 달`
      : meta.score >= 64
        ? `${month}월은 ${dayKo} 기준으로 차근히 쌓는 달`
        : meta.score >= 48
          ? `${month}월은 ${dayKo} 기준으로 지키는 달`
          : `${month}월은 ${dayKo} 기준으로 속도를 낮출 달`;
  const mid = link
    ? `(${tgBit}${tgBit && link ? " · " : ""}${link})`
    : tgBit
      ? `(${tgBit})`
      : "";
  const age = year && chart?.solar?.year ? Number(year) - Number(chart.solar.year) + 1 : 0;
  const senior = age >= 60;
  const tail =
    meta.score >= 78
      ? `${pace}에 가깝습니다. ${month}월에 ${senior ? "받을 돈·가벼운 부업의 날짜가" : "미뤄 둔 청구·면담이"} 있으면 날짜만 옮기면 됩니다.`
      : meta.score >= 64
        ? `${pace}에 가깝습니다. ${month}월 십신(${meta.tg || "—"})에 맞춰 ${senior ? "고정 수입을 지키며 작은 나눔만 이어 보세요" : "맡은 일만 마감하세요"}.`
        : meta.score >= 48
          ? `${pace}에 가깝습니다. ${month}월에는 ${senior ? "새 일거리보다 공과금·약 일정 확인" : "새 거래보다 장부 확인"}이 맞습니다.`
          : `${pace}에 가깝습니다. ${month}월의 큰 약속은 미루고 수면·서류부터 챙기세요.`;
  return `${head}${mid ? ` ${mid}` : ""}입니다. ${tail}`;
}

/** 건강·생활 관리 — 진단·예언이 아니라 페이스 참고(월별로 문장 분기) */
function healthLine(month, meta, diShi) {
  if (diShi === "병" || diShi === "쇠" || diShi === "사") {
    return `${month}월은 몸·일정이 겹치기 쉬운 호흡(${diShi})입니다. 수면·식사 리듬을 먼저 챙기고, 컨디션 점검은 일반 건강관리 차원에서 보세요.`;
  }
  if (meta.relDay === "충") {
    return `${month}월은 일정이 겹치기 쉬운 달입니다. 저녁 약속은 하루 미루고, 과한 야근·밤샘을 줄이세요.`;
  }
  if (meta.score >= 70) {
    return `${month}월은 활동량을 늘려도 되지만, ${month}월 중 쉬는 날을 먼저 달력에 표시해 두면 실수가 줄어듭니다.`;
  }
  if (meta.career >= 70 && meta.score < 64) {
    return `${month}월은 일은 돌아가도 컨디션이 따라가기 버거울 수 있습니다. 저녁 일정은 하나 줄이세요.`;
  }
  return `${month}월은 무리한 일정 추가보다 기존 리듬을 지키는 달이 안전합니다. 컨디션 변화는 운세가 아니라 일반 건강관리·필요 시 의료 상담으로 확인하세요.`;
}

function axisLine(base, meta, chart, axis) {
  const bits = [base];
  const rel = relationPhrase(meta.relDay);
  if (axis === "wealth") {
    if (meta.relDay === "충") bits.push(`${rel}이라 지출·청구 날짜를 하루 여유 두세요.`);
    else if (meta.relDay === "합") bits.push(`${rel}이라 정산·협의가 붙기 쉽습니다.`);
    if (meta.stemRel === "합") bits.push("천간 합이 있어 사람·돈이 한꺼번에 움직일 수 있으니 장부를 먼저 맞추세요.");
    if (meta.empty) bits.push("공망 기운이 있어 입금·청구 문구를 한 번 더 확인하세요.");
    const gods = (chart?.pillars || []).map((p) => p.shiShen).filter(Boolean);
    const jae = [...new Set(gods.filter((g) => g === "정재" || g === "편재"))];
    const sik = [...new Set(gods.filter((g) => g === "식신" || g === "상관"))];
    if (Number(meta._month || meta.month) % 4 === 1) {
      if (jae.length && sik.length) {
        bits.push(`원국에 ${jae.join("·")}와 ${sik.join("·")}이 함께 있어, 만든 일이 돈으로 남는 결을 이 달에 맞춰 보세요.`);
      } else if (jae.length) {
        bits.push(`원국 재성(${jae.join("·")})이 있으니 들어올 날짜를 이 달 달력에 먼저 옮기세요.`);
      } else if (sik.length) {
        bits.push(`원국 식상(${sik.join("·")})이 있으니 보여줄 결과 하나를 이 달에 마감하세요.`);
      }
    }
  } else if (axis === "career") {
    if (meta.relDay === "충") bits.push(`${rel}이라 보고·마감·역할 범위를 글로 짧게 남기세요.`);
    else if (meta.relDay === "합") bits.push(`${rel}이라 협업·소개가 붙기 쉽습니다.`);
    if (meta.tg === "식신" || meta.tg === "상관") {
      bits.push("표현·결과물(식상)이 돋보이는 달이라 초안·포트폴리오를 먼저 보여 주세요.");
    }
    if (chart?.strength?.label === "신약" && meta.score < 60) {
      bits.push("혼자 밀어붙이기보다 도움을 받는 페이스가 맞습니다.");
    }
  } else if (axis === "relation") {
    if (meta.relDay === "충") bits.push(`${rel}이라 중요한 이야기는 감정이 식은 뒤 짧게 하세요.`);
    else if (meta.relDay === "합") bits.push(`${rel}이라 식사·짧은 만남이 관계를 풀기 쉽습니다.`);
    if (meta.relDay === "원진") bits.push("원진 기운이 있어 말보다 일정부터 짧게 맞추세요.");
  }
  return bits.filter(Boolean).join(" ");
}

const MONTH_FOCUS = [
  "미수금·세금 일정만 달력에 옮기세요",
  "쓰지 않는 반복 항목 하나를 점검하세요",
  "받을 돈의 날짜만 메모에 옮기세요",
  "이번 달 나갈 항목을 한 장으로 대조하세요",
  "면담·서류는 오전에 두고 저녁은 비우세요",
  "휴가·가족 일정이 겹치지 않게 날짜를 나눠 적으세요",
  "더위·일정 과밀이 오기 전에 숨 고를 날을 먼저 넣으세요",
  "추석·가족 일정이 있으면 날짜를 나눠 적으세요",
  "하반기 정산·보험·세금 기한을 달력에 옮기세요",
  "연말 기부·큰 송금은 하루를 넘기세요",
  "난방·월 항목을 확인하고 새 큰 결정은 미루세요",
  "한 해를 닫는 장부와 다음 해 이체일만 남기세요",
];

const SENIOR_MONTH = [
  "연금·공과금 명세를 한 장으로 맞춰 보세요",
  "쓰지 않는 구독만 정리하세요",
  "경험을 나누는 일이 오면 시간과 보수만 적어 보세요",
  "걷기·병원 약속을 오전에 두세요",
  "가까운 가족과 식사 한 끼만 잡아 보세요",
  "더위 오기 전 짧은 나들이 날짜를 비워 두세요",
  "낮잠·수분·그늘을 일정에 넣으세요",
  "명절 전 생활비와 선물을 나눠 준비하세요",
  "보험·세금 안내문만 따로 보관하세요",
  "큰 송금은 하루를 넘기세요",
  "난방·옷·이불을 점검하고 새 투자 결정은 미루세요",
  "한 해를 고마운 일 하나로 닫아 보세요",
];

function practiceLine(month, meta, bestHint, chart) {
  const yearNum = Number(meta._year || 0);
  const dae = (chart?.daYun?.cycles || []).find(
    (c) => yearNum >= Number(c.startYear) && yearNum <= Number(c.endYear) && c.gz,
  );
  const daeLabel = dae?.gzKo || (dae?.gz ? koGz(dae.gz) : "");
  const age = yearNum && chart?.solar?.year ? yearNum - Number(chart.solar.year) + 1 : 0;
  const senior = age >= 60;
  const idx = Math.max(0, Math.min(11, Number(month) - 1));
  const focus = (senior ? SENIOR_MONTH[idx] : MONTH_FOCUS[idx]) || MONTH_FOCUS[0];
  const rel =
    meta.relDay === "충" ? "일지와 충이라 날짜가 뒤집히기 쉽습니다. " : meta.relDay === "합" ? "일지와 합이라 사람·돈이 한꺼번에 움직이기 쉽습니다. " : "";
  const hint = bestHint ? ` ${bestHint}` : "";
  if (senior) {
    const scoreBit =
      meta.tg === "겁재" || meta.relDay === "충"
        ? "보증·큰 지출은 하루를 넘기세요"
        : meta.score >= 70
          ? `${meta.tg || "이 달"} 결이라 나눔·부업은 작게만 이어 보세요`
          : meta.score >= 55
            ? "건강 약속과 가족 일정을 먼저 두세요"
            : "새 일은 열지 말고 리듬만 지키세요";
    return `${month}월(${meta.tg || "월운"} ${meta.score}점)에는 ${rel}${focus}. ${scoreBit}.${hint}`;
  }
  if (meta.wealth <= 50) {
    return `${month}월에는 ${rel}들어온 돈과 나갈 항목만 확인하고, 큰 송금·보증은 다음 달로 미루세요. ${focus}.`;
  }
  return `${month}월(${meta.tg || "월운"})에는 ${rel}${focus}.${daeLabel ? ` ${gwa(`대운 ${daeLabel}`)} 겹치면 속도를 한 단계 낮추세요.` : ""}${hint}`;
}

function ageForMonth(chart, year) {
  const born = Number(chart?.solar?.year);
  const y = Number(year);
  if (!Number.isFinite(born) || !Number.isFinite(y)) return 0;
  return y - born + 1;
}

function buildMonthCard(chart, year, month, qimen) {
  const pillar = monthPillar(year, month, chart.dayStem);
  const meta = analyzePair(chart, pillar.gan, pillar.zhi, pillar.hideRaw);
  meta._year = year;
  meta._month = month;
  const label = monthMeta(year, month, pillar.gan, pillar.zhi);
  const watches = watchDays(year, month, chart, meta);
  const specialHints = [];
  if (pillar.zhi === chart.specials.dohwa) specialHints.push("사람 운이 밝아지는 달입니다.");
  if (pillar.zhi === chart.specials.yeokma) specialHints.push("이동·역할 전환·출장이 붙기 쉬운 달입니다.");
  if (pillar.zhi === chart.specials.munchang) specialHints.push("글·시험·서류가 힘을 받는 달입니다.");
  if (meta.empty) specialHints.push("약속이 느슨해질 수 있어 확인이 필요합니다.");
  const yearGz = yearGanzhi(year);
  const yearRel = branchRelation(chart.dayBranch, yearGz.zhi);
  if (yearRel && yearRel !== "무") {
    specialHints.push(`세운 지지와 일지는 ${yearRel} 관계라 월운과 겹쳐 읽으세요.`);
  }
  const traditionBits = [
    pillar.diShi ? `12운성 ${pillar.diShi}` : "",
    meta.tg ? `월 십신 ${meta.tg}` : "",
    meta.relDay && meta.relDay !== "무" ? `일지 관계 ${meta.relDay}` : "",
    meta.stemRel ? `천간 ${meta.stemRel}` : "",
  ].filter(Boolean);

  const wealthBase = WEALTH_LINE[meta.tg] || "돈은 크게 벌기보다 새는 구멍을 막는 달이 맞습니다.";
  const careerBase = CAREER_LINE[meta.tg] || "일은 새 판보다 맡은 일을 끝까지 마무리하세요.";
  const relBase = REL_LINE[meta.tg] || "관계는 긴 설명보다 짧은 확인이 도움이 됩니다.";
  const health = easeSentence(healthLine(month, meta, pillar.diShi));
  return {
    ...label,
    score: meta.score,
    level: meta.level,
    diShi: pillar.diShi,
    diShiEasy: DISHI_EASY[pillar.diShi] || "",
    hide: pillar.hide,
    summary: easeSentence(summaryLine(year, month, meta, pillar.diShi, chart)),
    wealth: easeSentence(
      `${month}월 재물 ${meta.wealth}점. ${axisLine(wealthBase, meta, chart, "wealth")}`,
      { wealth: true },
    ),
    career: easeSentence(
      ageForMonth(chart, year) >= 60
        ? `${month}월 직업·일거리 ${meta.career}점 · ${meta.tg || "—"}. 승진·채용이 아니라 무리하지 않는 일거리 페이스로 읽습니다.`
        : axisLine(careerBase, meta, chart, "career"),
    ),
    relation: easeSentence(axisLine(relBase, meta, chart, "relation")),
    health,
    practice: easeSentence(practiceLine(month, meta, specialHints[0] || "", chart)),
    wealthScore: meta.wealth,
    careerScore: meta.career,
    relationScore: meta.relation,
    watchDates: watches.caution.map((item) => `${month}월 ${item.day}일 전후 — ${item.tip}`),
    checkDates: watches.check.map((item) => `${month}월 ${item.day}일 전후 — ${item.tip}`),
    traditionNote: traditionBits.length ? traditionBits.join(" · ") : "",
    remedy: easeSentence(remedyFor(meta, qimen, pillar.diShi)),
    specialHints,
    tg: meta.tg,
    relDay: meta.relDay,
    gan: pillar.gan,
    zhi: pillar.zhi,
  };
}

function yearTitle(year, now) {
  if (year === now) return `${year}년 한 해 총정리`;
  if (year === now + 1) return `${year}년 신년운세`;
  if (year > now) return `${year}년 앞날 운세`;
  return `${year}년 돌아보기`;
}

function buildGuides(year, months, profile, yearMeta) {
  const byCareer = [...months].sort((a, b) => b.careerScore - a.careerScore)[0];
  const byWealth = [...months].sort((a, b) => b.wealthScore - a.wealthScore)[0];
  const byRel = [...months].sort((a, b) => b.relationScore - a.relationScore)[0];
  // 주제별 주의월 = 같은 지수의 하위 — 종합(score)과 재물·직업 지수를 섞지 않음
  const hardOverall = [...months].sort((a, b) => a.score - b.score)[0];
  const hardCareer = [...months].sort((a, b) => a.careerScore - b.careerScore)[0];
  const hardWealth = [...months].sort((a, b) => a.wealthScore - b.wealthScore)[0];
  const hardRel = [...months].sort((a, b) => a.relationScore - b.relationScore)[0];
  const role = profile?.roleLabel || "일상·활동";
  const status = profile?.statusLabel || "관계";
  const roleKey = profile?.role || "general";
  const jobQuestion =
    roleKey === "owner"
      ? "올해 사업·확장을 고민 중이신가요?"
      : roleKey === "employee"
        ? "올해 이직·평가를 고민 중이신가요?"
        : roleKey === "seeker"
          ? "올해 취업·서류 일정을 고민 중이신가요?"
          : roleKey === "student"
            ? "올해 진학·과제·인턴을 고민 중이신가요?"
            : "올해 일·창작·개인활동의 페이스를 고민 중이신가요?";
  const jobFocus =
    roleKey === "owner"
      ? "사업·계약"
      : roleKey === "employee"
        ? "직장·평가"
        : roleKey === "seeker"
          ? "구직·서류"
          : roleKey === "student"
            ? "학업·기록"
            : "일·창작·개인활동";

  return [
    {
      id: "job",
      question: jobQuestion,
      preview: `${year}년에는 ${byCareer.month}월 전후가 움직임이 가장 부드럽습니다.`,
      answer: easeSentence(
        `${role} 기준으로 보면 ${byCareer.month}월(${byCareer.jieqiLabel})에 ${jobFocus} 기운이 가장 돕습니다. ${byCareer.career} 반대로 지수가 낮은 ${hardCareer.month}월은 속도를 낮추는 편이 안전합니다.`,
      ),
      targetMonth: byCareer.month,
      cautionMonth: hardCareer.month,
    },
    {
      id: "money",
      question: "묶인 자금이 언제 풀릴지 답답하신가요?",
      preview: `돈이 움직이기 쉬운 달은 ${byWealth.month}월입니다.`,
      answer: easeSentence(
        `${byWealth.month}월은 재물 지수가 높은 달입니다. ${byWealth.wealth} 청구·정산·회수는 이 달에 잡고, 재물 지수가 낮은 ${hardWealth.month}월에는 보증과 큰 베팅을 피하세요.`,
        { wealth: true },
      ),
      targetMonth: byWealth.month,
      cautionMonth: hardWealth.month,
    },
    {
      id: "people",
      question: "사람 문제로 마음이 무거운가요?",
      preview: `${gwa(status)} 대인 흐름은 ${byRel.month}월에 풀리기 쉽습니다.`,
      answer: easeSentence(
        `${byRel.month}월(${byRel.jieqiLabel})에 사람과 약속이 붙기 쉽습니다. ${byRel.relation} ${yearMeta.level}인 해이니, 관계는 한 번에 해결하려 하지 말고 달마다 짧게 확인하세요. 대인 지수가 낮은 ${hardRel.month}월에는 감정적인 결정을 하루 미루세요.`,
      ),
      targetMonth: byRel.month,
      cautionMonth: hardRel.month,
    },
    {
      id: "health",
      question: "몸과 일정이 자꾸 겹쳐 지치시나요?",
      preview: `${hardOverall.month}월에는 쉬는 날짜를 미리 비워 두세요.`,
      answer: easeSentence(
        `${hardOverall.month}월은 종합 지수 기준으로 한 해 중 준비와 점검이 가장 필요한 달입니다. ${hardOverall.summary} 주의일: ${hardOverall.watchDates[0]} 생활 점검일: ${hardOverall.checkDates?.[0] || "월중 청구·수면 점검"} 개운은 간단합니다. ${hardOverall.remedy} 건강 점검은 일반 관리 차원이며, 진료 일정은 운세가 아니라 의료진 판단에 따르세요.`,
      ),
      targetMonth: hardOverall.month,
      cautionMonth: hardOverall.month,
    },
  ];
}

export function listYearOptions(now = new Date().getFullYear()) {
  return Array.from({ length: 21 }, (_, index) => now - 10 + index);
}

export function buildYearFortune(chart, year, engines = {}, profile = null) {
  const now = new Date().getFullYear();
  const gz = yearGanzhi(year);
  const meta = analyzePair(chart, gz.gan, gz.zhi);
  const months = Array.from({ length: 12 }, (_, index) => buildMonthCard(chart, year, index + 1, engines.qimen));
  const best = [...months].sort((a, b) => b.score - a.score).slice(0, 3);
  const hard = [...months].sort((a, b) => a.score - b.score).slice(0, 3);
  const age = year - chart.solar.year + 1;
  const strengthEasy = chart.strength.strong
    ? "혼자 버티는 힘이 센 편이라, 올해는 방향을 정하면 끝까지 밀 수 있습니다."
    : "도움을 받을 때 실력이 잘 드러나는 체질이라, 올해는 혼자 욕심내기보다 역할을 나누는 쪽이 맞습니다.";
  const emptyEasy = meta.empty
    ? "올해는 약속이 느슨해지기 쉬운 기운이 있습니다. 중요한 날짜는 문자로 한 번 더 확인하세요."
    : "올해는 약속의 뼈대가 비교적 단단합니다. 말한 기한을 지키면 신뢰가 쌓입니다.";
  const zi = engines.ziwei?.lookup || {};
  const ziweiEasy = zi.재백궁 || zi.관록궁
    ? `별자리 흐름으로는 돈의 창고가 ${zi.재백궁 || "재물 자리"} 쪽, 일의 자리는 ${zi.관록궁 || "직장 자리"} 쪽으로 읽힙니다. 이름보다 생활의 숫자와 역할로 보시면 됩니다.`
    : "별자리 흐름은 생활의 숫자와 역할을 함께 보면 더 또렷해집니다.";
  const qimenEasy = engines.qimen?.doors
    ? `집과 책상에서 정돈하면 수월한 방향은 ${engines.qimen.doors.생문}, 일과 만남이 수월한 쪽은 ${engines.qimen.doors.개문}입니다. 잠자리 앞에는 버리는 물건을 오래 쌓아 두지 마세요.`
    : "책상과 잠자리는 밝고 비운 쪽이 마음을 편하게 합니다.";
  const yearTradition = [
    engines.ziwei?.bureau ? `자미 ${engines.ziwei.bureau}` : "",
    zi.재백궁 ? `재백궁 ${zi.재백궁}` : "",
    zi.관록궁 ? `관록궁 ${zi.관록궁}` : "",
    engines.qimen?.meta || "",
    engines.qimen?.doors?.사문 ? `사문 ${engines.qimen.doors.사문}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const diShi = koDiShiOf(chart.dayStem, gz.zhi);
  const pace = DISHI_EASY[diShi] || "";

  const summary = [
    `${year}년은 ${koGz(`${gz.gan}${gz.zhi}`)} 기운의 해이고, 세는나이 ${age}세 흐름입니다.`,
    strengthEasy,
    emptyEasy,
    pace ? `한 해의 호흡은 ${pace}에 가깝습니다.` : "",
    `열두 달 중 비교적 밝은 달은 ${best.map((item) => `${item.month}월`).join("·")}이고, 조심할 달은 ${hard.map((item) => `${item.month}월`).join("·")}입니다.`,
  ]
    .filter(Boolean)
    .join(" ");

  const yearMeta = {
    year,
    age,
    gz: `${gz.gan}${gz.zhi}`,
    gzKo: koGz(`${gz.gan}${gz.zhi}`),
    gan: gz.gan,
    zhi: gz.zhi,
    score: meta.score,
    wealth: meta.wealth,
    career: meta.career,
    tg: meta.tg,
    relDay: meta.relDay,
    level: meta.level,
    title: yearTitle(year, now),
    summary: easeSentence(summary),
    focus: [
      `재물 온도 ${Math.round(months.reduce((sum, item) => sum + item.wealthScore, 0) / 12)}점대 — 청구와 정산을 달력에 먼저 적으세요.`,
      `직장·일 온도 ${Math.round(months.reduce((sum, item) => sum + item.careerScore, 0) / 12)}점대 — ${profile?.career || "맡은 일을 문서로 남기면 점수가 됩니다."}`,
      `사람 온도 ${Math.round(months.reduce((sum, item) => sum + item.relationScore, 0) / 12)}점대 — ${profile?.love || "한 사람과의 다음 약속을 짧게 정하세요."}`,
    ],
    bestMonths: best.map((item) => ({ month: item.month, level: item.level, summary: item.summary })),
    hardMonths: hard.map((item) => ({ month: item.month, level: item.level, summary: item.summary })),
    strengthEasy,
    emptyEasy,
    ziweiEasy,
    qimenEasy,
    traditionNote: yearTradition,
    basisNote: MONTH_BASIS_NOTE,
  };

  return {
    ...yearMeta,
    months,
    guides: buildGuides(year, months, profile, yearMeta),
  };
}

/**
 * @param {{ focusYear?: number }} [options]
 * focusYear가 있으면 해당 연도를 defaultYear로 쓰고 byYear에 반드시 포함(실계산).
 * 없으면 기존과 같이 민정 현재 연도를 기본으로 둔다(무료 화면 호환).
 */
export function buildYearFortuneBook(chart, engines, profile, options = {}) {
  const baseYears = listYearOptions();
  const focusRaw = options.focusYear;
  const defaultYear =
    focusRaw != null && Number.isFinite(Number(focusRaw))
      ? Number(focusRaw)
      : new Date().getFullYear();
  const years = [...new Set([...baseYears, defaultYear])].sort((a, b) => a - b);
  return {
    years,
    defaultYear,
    analysisYear: defaultYear,
    byYear: Object.fromEntries(years.map((year) => [year, buildYearFortune(chart, year, engines, profile)])),
  };
}
