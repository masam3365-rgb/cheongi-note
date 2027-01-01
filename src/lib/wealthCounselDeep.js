/**
 * 유료 금전운 상담 본문 — 검증된 chart·yearFortune 숫자만 사용.
 * 원국·대운 공식을 바꾸지 않는다. LLM 호출 없음.
 */

import { branchRelation, groupKey, koGz, mainStem, tenGod } from "./ganzhi.js";
import { analyzeNatalLuckMeet, describeDayMonthMeet, natalLuckCustomerLines } from "./mingliRefine.js";
import { jieqiLuckAtMidMonth } from "./jieqiPrecise.js";
import { displayDaYunLabel, isPreDaYunCycle } from "./lifeStages.js";
import { MONTH_BASIS_NOTE } from "./monthLabel.js";
import { yongsinSummary } from "./natalChartBoard.js";

function hasBatchim(word) {
  const ch = String(word || "").replace(/[^가-힣]/g, "").slice(-1);
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return /\d$/.test(String(word));
  return (code - 0xac00) % 28 !== 0;
}

function josa(word, pair) {
  const w = String(word ?? "");
  const [a, b] = pair.length === 2 ? [pair[0], pair[1]] : pair.split("/");
  const batchim = /\d$/.test(w) ? !/[2459]$/.test(w) : hasBatchim(w);
  return `${w}${batchim ? a : b}`;
}

const GOD_FIRST = {
  정재: "정재(날짜가 있는 수입, 급여처럼 꾸준히 쌓는 돈)",
  편재: "편재(기회·한 건 거래처럼 움직이는 돈)",
  식신: "식신(만든 결과물이 수입으로 이어지는 힘)",
  상관: "상관(아이디어는 빠른데 지출도 빨라지기 쉬운 힘)",
  정관: "정관(서류·규정·공식 기한이 돈을 지키는 힘)",
  편관: "편관(급한 일감과 책임이 돈과 맞닿는 힘)",
  정인: "정인(자격·문서·신뢰가 나중에 자산이 되는 힘)",
  편인: "편인(남이 잘 안 보는 기술·자료에서 실속이 나는 힘)",
  비견: "비견(내 몫을 지키려다 나누는 돈이 늘 수 있는 힘)",
  겁재: "겁재(보증·당일 송금처럼 돈이 새기 쉬운 힘)",
};

function godName(seen, tg) {
  if (!tg) return "이 달의 기운";
  if (seen.has(tg)) return tg;
  seen.add(tg);
  return GOD_FIRST[tg] || tg;
}

const MONTH_THEME = {
  정재: "날짜 있는 수입을 맞추는 달",
  편재: "소개와 거래가 붙되 계약을 먼저 받는 달",
  식신: "만든 결과물이 금액으로 남는 달",
  상관: "아이디어는 빠르고 지출도 빠른 달",
  정관: "서류와 기한이 돈을 지키는 달",
  편관: "급한 일감은 범위를 적은 뒤에만 받는 달",
  정인: "자격과 문서가 나중에 돈이 되는 달",
  편인: "혼자 다듬는 일에서 실속이 나는 달",
  비견: "내 몫과 공동의 돈을 나누어 적는 달",
  겁재: "보증과 당일 송금을 멈추는 달",
};

const JIEQI_SCENE = {
  1: "소한·대한 절기에 가깝고, 입춘 전이면 명리의 해는 아직 전년도입니다.",
  2: "입춘을 품습니다. 달력의 2월과 절기 인월을 함께 보아야 합니다.",
  3: "경칩·춘분 무렵이라 사람과 소개가 붙기 쉬운 절기입니다.",
  4: "청명·곡우입니다. 씨 뿌린 일의 첫 싹, 곧 약속이 지켜지는지를 봅니다.",
  5: "입하·소만입니다. 일의 속도가 붙고 성과 기록이 돈과 맞닿기 쉽습니다.",
  6: "망종·하지입니다. 한해의 한가운데라 중간 정산이 중요합니다.",
  7: "소서·대서입니다. 더위에 판단이 빨라지니 큰 조건은 서늘할 때 다시 읽습니다.",
  8: "입추·처서입니다. 거둘 것과 버릴 것을 가르는 절기입니다.",
  9: "백로·추분입니다. 조건이 갈리는 때라 약속의 문구를 다시 봅니다.",
  10: "한로·상강입니다. 이미 들어온 돈의 자리를 정하는 절기입니다.",
  11: "입동·소설입니다. 문을 닫고 본업을 지키는 절기입니다.",
  12: "대설·동지입니다. 한 해를 닫고 다음 해 한 줄만 남기는 절기입니다.",
};

const MONTH_JOB = {
  1: "직장에서는 전년도 성과와 연말정산처럼 이미 일한 값을 이 달에 숫자로 맞추는 편이 좋습니다.",
  2: "직장에서는 인사·목표 이야기가 나오기 쉽습니다. 보직 이야기와 급여 조건을 같은 날 서명하지 마세요.",
  3: "직장에서는 1분기 실적을 문서로 남기기 좋습니다. 성과급 기준이 글로 있는지부터 확인하세요.",
  4: "직장에서는 중간 점검이 특근·성과 수당과 연결되기 쉽습니다. 명세서 항목을 한 줄씩 대조하세요.",
  5: "직장에서는 상반기 평가가 보이기 쉽습니다. 면담 자료는 완료한 일 목록으로 준비하세요.",
  6: "직장에서는 상반기 마감입니다. 미뤄 둔 청구와 출장 정산을 이 달 안에 올리는 것이 일한 값이 돈으로 남는 길에 가깝습니다.",
  7: "직장에서는 휴가와 인수인계가 돈을 흔들 수 있습니다. 대리 결재와 법인카드 한도를 미리 적어 두세요.",
  8: "직장에서는 하반기 목표가 다시 붙기 쉽습니다. 보직이 바뀌면 급여 항목이 어떻게 달라지는지 표로 받으세요.",
  9: "직장에서는 추석 전후 상여 이야기가 나오기 쉽습니다. 지급일과 세전·세후를 구분해 적으세요.",
  10: "직장에서는 내년 예산·인원 이야기가 열립니다. 내 역할이 예산에 남아 있는지 확인하는 달이 재물과 맞닿습니다.",
  11: "직장에서는 연말 평가와 성과급 산정 구간입니다. 증빙이 되는 일만 올리세요.",
  12: "직장에서는 연말정산·계약 갱신 안내가 겹치기 쉽습니다. 서명 기한만 달력에 옮기세요.",
};

const MONTH_BIZ = {
  1: "사업·부업은 새 상품보다, 이미 올려 둔 가격·배송·환불 문구가 서로 맞는지 보는 달입니다.",
  2: "사업·부업은 입춘 이후 판매 경로 하나만 시험하세요. 광고비를 키우기 전에 문의가 입금으로 이어지는지 한 줄만 적습니다.",
  3: "사업·부업은 소개가 붙기 쉬운 절기입니다. 구두 약속은 견적 번호가 생기기 전에는 매출로 세지 마세요.",
  4: "사업·부업은 매달 나가는 구독·수수료가 보이는 달입니다. 쓰지 않는 한 줄을 끊는 일이 확장보다 앞섭니다.",
  5: "사업·부업은 본업 평가와 시간이 겹치기 쉽습니다. 퇴근 후 작업 요일을 정해 두고, 그 밖에는 주문을 받지 마세요.",
  6: "사업·부업은 상반기 거래처 정산입니다. 미입금 한 건의 독촉일을 정하는 달이 새 거래보다 실속입니다.",
  7: "사업·부업은 여름 공백이 생기기 쉽습니다. 할인으로 메우기보다 휴무와 납기를 공지하세요.",
  8: "사업·부업은 한 상품의 원가·수수료·세금을 다시 본 뒤에만 가격을 바꾸는 달입니다.",
  9: "사업·부업은 명절 배송·정산이 꼬이기 쉽습니다. 마감일을 앞당기고, 당일 입금 요구는 받지 마세요.",
  10: "사업·부업은 성수기 유혹이 큽니다. 재고를 한꺼번에 늘리기보다 선주문 수량만 받으세요.",
  11: "사업·부업은 연말 증빙을 묶는 달입니다. 본업 급여와 사업 통장을 섞지 마세요.",
  12: "사업·부업은 내년에 이어갈 일 하나와 그만둘 일 하나만 남깁니다. 새 플랫폼은 다음 입춘 이후로 미루는 편이 절기와 맞습니다.",
};

function cycleForYear(cycles, year) {
  const list = cycles || [];
  return (
    list.find((c) => year >= Number(c.startYear) && year <= Number(c.endYear) && c.gz) ||
    list.find((c) => !isPreDaYunCycle(c) && c.gz) ||
    null
  );
}

function koreanAge(solarYear, analysisYear) {
  const born = Number(solarYear);
  const y = Number(analysisYear);
  if (!Number.isFinite(born) || !Number.isFinite(y)) return null;
  return y - born + 1;
}

function roleVoice(role, concern) {
  const q = String(concern || "");
  const jobAndBiz = /직장/.test(q) && /사업|부업/.test(q);
  if (jobAndBiz || (role === "employee" && /사업|부업|온라인/.test(q))) {
    return {
      key: "dual",
      label: "직장과 함께하는 사업·부업",
      extra: "본업 규정과 사업 통장을 나눈 뒤, 한 가지 상품만 시험하는 일",
    };
  }
  if (role === "owner" && /자영|가게|매장|단골/.test(q)) {
    return { key: "shop", label: "자영업", extra: "그날 남은 현금과 임대·재료비를 먼저 맞추는 일" };
  }
  if (role === "owner") {
    return { key: "owner", label: "사업", extra: "받는 돈과 고정비를 먼저 맞추는 일" };
  }
  if (/부업|투잡|사이드/.test(q) && role === "employee") {
    return { key: "employee", label: "직장과 부업 준비", extra: "본업 규정 확인 후 부업은 한 건만 시험하는 일" };
  }
  if (role === "retiree") {
    return { key: "retiree", label: "은퇴 후 생활", extra: "불필요한 지출을 줄이고 경험으로 도울 일만 여는 일" };
  }
  if (role === "seeker") {
    return { key: "seeker", label: "취업 준비", extra: "합격 전 큰 투자보다 준비 비용을 나누는 일" };
  }
  if (role === "student") {
    return { key: "student", label: "학업", extra: "필요한 비용을 칸으로 나누는 일" };
  }
  if (role === "employee") {
    return { key: "employee", label: "직장", extra: "급여·성과급처럼 날짜 있는 수입을 지키는 일" };
  }
  return { key: "general", label: "생활", extra: "큰돈을 하루 자고 결정하는 일" };
}

function wantsSideJob(concern, role) {
  return /부업|투잡|겸업|사이드|온라인\s*사업/.test(String(concern || "")) || role === "owner";
}

function uniqueGods(chart) {
  return [...new Set((chart?.pillars || []).map((p) => p.shiShen).filter((g) => g && g !== "일원"))];
}

function wealthGods(chart) {
  return uniqueGods(chart).filter((g) => g === "정재" || g === "편재");
}

function bizStyleFor(chart, concern, seen) {
  const q = String(concern || "");
  const dayGod = dayBranchShiShen(chart);
  const online = /온라인/.test(q);
  if (dayGod?.tg === "식신") {
    return online
      ? `원국의 ${godName(seen, "식신")} 결에 맞춰, 내가 만든 한 가지를 작은 규모로 파는 쪽`
      : `원국의 ${godName(seen, "식신")} 결에 맞춰, 이미 익힌 일을 작은 결과물로 남기는 쪽`;
  }
  if (uniqueGods(chart).includes("상관")) {
    return `${godName(seen, "상관")}결이라 제안은 빠르되, 광고비와 외주를 같은 주에 올리지 않는 쪽`;
  }
  if (/은퇴|생활비|부업/.test(q) || !q) {
    return "지금까지 익힌 일을 범위만 좁혀, 생활비를 흔들지 않는 쪽으로 시험하는 쪽";
  }
  return "이미 익힌 일을 범위만 좁혀 시험하는 쪽";
}

function dayBranchShiShen(chart) {
  const main = mainStem(chart.dayBranch);
  if (!main) return null;
  return {
    branchKo: koGz(chart.dayBranch),
    mainKo: koGz(main),
    tg: tenGod(chart.dayStem, main),
  };
}

function haiMaoWeiLines(chart, yearZhi) {
  const zhis = (chart?.pillars || []).map((p) => p.zhi).filter(Boolean);
  const hasHai = zhis.includes("亥");
  const hasMao = zhis.includes("卯");
  const natalWei = zhis.includes("未");
  const yearWei = yearZhi === "未";
  const lines = [];
  if (hasHai && hasMao && (yearWei || natalWei)) {
    lines.push(
      yearWei
        ? "사주 네 기둥에 해와 묘가 있고, 올해 지지가 미라 전통에서 말하는 해묘미 삼합의 글자가 한 해에 모입니다. 사람·결과물이 모이기 쉬운 해로 참고할 수 있습니다."
        : "사주 네 기둥에 해·묘·미 글자가 갖춰져 있습니다.",
    );
    lines.push(
      "다만 월별 재물 점수는 글자 두 사이의 충·합만 반영합니다. 삼합이 모였다고 점수가 오르지는 않으니, 해석의 결로만 보시면 됩니다.",
    );
  } else if (yearWei && (hasHai || hasMao)) {
    lines.push(
      "올해 지지 미는 원국 네 기둥이 아닙니다. 해묘미 글자가 한 해에 겹쳐 보여도 원국 삼합·합화로 보지 않으며, 월별 점수에도 넣지 않습니다.",
    );
  } else if (groupKey(chart.dayBranch) === "해묘미") {
    lines.push("일지가 해묘미 무리에 속합니다. 올해 미와의 글자 모임은 세운 참고이며, 원국 합충·점수에는 넣지 않았습니다.");
  }
  return lines;
}

function wealthLuckPairLines(cycle, yearPack, yearTg, daYunTg, seen) {
  const dae = cycle?.gzKo || "";
  const se = yearPack?.gzKo || "";
  const lines = [];
  if (daYunTg === "정재" && yearTg === "편재") {
    lines.push(
      `지금 대운 ${josa(dae, "은/는")} ${godName(seen, "정재")}입니다. 직장 급여처럼 날짜가 있는 수입을 지키는 10년입니다.`,
    );
    lines.push(
      `${yearPack?.year || ""}년 세운 ${josa(se, "은/는")} ${godName(seen, "편재")}입니다. 같은 재물이라도 음양이 달라, 한 건의 거래나 부업처럼 움직이는 돈으로 읽습니다.`,
    );
    lines.push(
      "한 해의 그림은 본업의 꾸준한 수입을 지키면서, 움직이는 수입은 시험만 해 보는 해입니다. 큰돈이 생긴다는 뜻이 아닙니다.",
    );
  } else if (daYunTg && yearTg) {
    lines.push(
      `대운 ${dae}의 천간은 ${godName(seen, daYunTg)}, 세운 ${se}의 천간은 ${godName(seen, yearTg)}입니다. 10년의 바탕 위에 올해의 태도가 겹칩니다.`,
    );
  }
  return lines;
}

function scoreTone(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return "참고 값을 확인할 수 없는";
  if (n >= 74) return "같은 해 안에서 비교적 수월한";
  if (n >= 62) return "차근히 쌓는";
  if (n >= 50) return "지키며 속도를 조절하는";
  return "새 일보다 나가는 돈을 줄이는";
}

function coverTitle(ctx) {
  const { yearWealth, yearOverall, voice, age, yearLevel } = ctx;
  if (voice.key === "retiree" || (age && age >= 50 && /신중|흉/.test(String(yearLevel || "")))) {
    return "인생 후반기, 안정과 새로운 도전을 함께 준비하는 시기";
  }
  if (age && age >= 50) {
    return "지금까지 쌓아온 경험을 새로운 기회로 연결하는 시기";
  }
  if (Number(yearWealth) + 4 < Number(yearOverall)) {
    return "직업의 변화보다 앞으로의 돈 흐름을 먼저 정리할 때";
  }
  if (Number(yearWealth) < 55) {
    return "들어오는 돈보다 새는 지출을 먼저 줄이는 해";
  }
  return "수입의 길을 살피되 약속과 날짜를 먼저 다지는 해";
}

function halfSummary(months, field) {
  const first = months.filter((m) => Number(m.month) <= 6);
  const second = months.filter((m) => Number(m.month) >= 7);
  const avg = (list) => {
    if (!list.length) return null;
    return Math.round(list.reduce((s, m) => s + Number(m[field] ?? m.score ?? 0), 0) / list.length);
  };
  return { first: avg(first), second: avg(second) };
}

export function rankedMonths(months, field) {
  return [...months].sort((a, b) => {
    const dw = Number(b[field] ?? b.score) - Number(a[field] ?? a.score);
    if (dw !== 0) return dw;
    const ds = Number(b.score) - Number(a.score);
    if (ds !== 0) return ds;
    return Number(a.month) - Number(b.month);
  });
}

function monthTitle(m) {
  return `${m.month}월 · ${MONTH_THEME[m.tg] || "돈의 속도를 살피는 달"}`;
}

function relationLine(rel, tg, seen, meet) {
  const g = godName(seen, tg);
  const kind = meet?.kind || "";
  if (kind === "방합") {
    return `${meet.copy} 방합 이웃을 육합 점수처럼 읽지 않습니다. 재물은 ${g} 태도가 더 크게 좌우합니다.`;
  }
  if (kind === "반합" || kind === "왕지결반합") {
    return `${meet.copy} 월운 점수에 반합·합화 가점은 넣지 않았습니다.`;
  }
  if (rel === "충" || kind === "충") {
    return `일지와 이 달의 지지가 충이라, 오고 가는 돈이 빠르고 조건이 뒤집히기 쉽습니다. ${g} 기운이어도 들어오고 나가는 날을 겹치지 않게 하세요.`;
  }
  if (rel === "합" || kind === "육합") {
    return `일지와 이 달의 지지는 육합입니다. 한 사람과의 약속이 붙기 쉽지만, 합은 반드시 이익이 아니고 합화도 아닙니다.`;
  }
  if (rel === "원진" || kind === "원진") {
    return "일지와 이 달이 원진이라 말과 금액이 어긋나기 쉽습니다. 숫자는 짧게 소리 내어 확인하세요.";
  }
  if (rel === "해" || kind === "해") {
    return "육해가 있으면 합을 가로막는 기운으로 읽습니다. 이미 된 약속의 예외를 이 달에 늘리지 마세요.";
  }
  if (rel === "자형" || kind === "자형") {
    return "스스로 몰아붙이기 쉬운 달입니다. 시간이 곧 수입이라고 단정하지 마세요.";
  }
  const gShort = String(g).replace(/\(.*$/, "");
  return `일지와 이 달 사이에 육합·충·원진은 없습니다. 재물은 ${josa(gShort, "과/와")} 절기의 태도가 더 크게 좌우합니다.`;
}

const RETIREE_MONTH_FEAT = {
  1: "연초에는 작년 미수금·세금 일정을 메모 맨 위에 옮기는 달이 맞습니다.",
  2: "입춘 전후라 달력 2월과 절기 인월이 어긋날 수 있습니다. 큰 결정은 입춘 이후 날짜로 미루세요.",
  3: "소개·만남이 붙기 쉬운 절기입니다. 시간과 수고가 적힌 뒤에만 응하세요.",
  4: "쓰지 않는 구독·수수료 한 줄을 끊는 달이 실속입니다.",
  5: "병원 약속과 도울 일의 요일을 나누어 적는 달이 맞습니다.",
  6: "상반기 정산과 미입금 확인일을 같은 주에 겹치지 않게 두세요.",
  7: "더위·휴가철에는 급행 할인·당일 송금을 열지 마세요.",
  8: "한 가지 고정비·이체 금액만 다시 본 뒤에 숫자를 바꾸세요.",
  9: "명절 전 마지막 송금·선물 한도를 글로 정해 두세요.",
  10: "예측으로 선결제·선구매를 늘리지 마세요.",
  11: "연금·이자 명세와 부업 입출금을 한 통장에 섞지 마세요.",
  12: "내년에 이어갈 일 하나와 그만둘 일 하나를 같은 메모에 적으세요.",
};

function applyMonth(voice, m, sideJob, age) {
  const n = Number(m.month);
  const job = MONTH_JOB[n] || "";
  const biz = MONTH_BIZ[n] || "";
  if (voice.key === "dual" || (voice.key === "employee" && sideJob)) return `${job} ${biz}`;
  if (voice.key === "owner" || voice.key === "shop") return biz || job;
  if (voice.key === "retiree") {
    const w = Number(m.wealthScore);
    const gz = m.gzKo || `${n}월`;
    return `${n}월(${gz}) 재물 ${w}점. ${RETIREE_MONTH_FEAT[n] || "한 가지 입금일만 고르세요."}`;
  }
  if (voice.key === "employee") return job;
  if (age && age >= 50) return `${job} 이미 맡은 일의 입금일을 새 일감보다 우선하세요.`;
  return job || biz;
}

function expectMonth(m, voice, seen) {
  const n = Number(m.month);
  const w = Number(m.wealthScore);
  const gz = m.gzKo || `${n}월`;
  const g = godName(seen, m.tg);
  if (voice.key === "dual" || voice.key === "employee") {
    if (w >= 70) {
      return `${n}월(${gz})에는 ${g} 결로, 급여일·완료 보고·부업 견적 가운데 날짜가 찍힌 한 가지가 움직이기 쉽습니다. 금액의 크기는 예단하지 않습니다.`;
    }
    if (w < 55) {
      return `${n}월(${gz})의 실속은 신규 매출이 아니라, 이미 약속된 급여와 이 달 납기의 이행입니다.`;
    }
    return `${n}월(${gz})에는 본업과 부업 중 한 축만 밀어, 둘 다 어중간해지지 않게 하세요.`;
  }
  if (voice.key === "retiree") {
    const tg = m.tg || "";
    const meet = m.meet || {};
    const rel = meet.kind || m.relDay || "";
    const relBit =
      rel === "충"
        ? "일지 충이라 조건이 뒤집히기 쉽습니다."
        : rel === "육합" || rel === "합"
          ? "일지 육합이라 한 사람과의 약속이 붙기 쉽습니다. 이익·합화로 단정하지 않습니다."
          : rel === "원진"
            ? "원진이라 말과 금액이 어긋나기 쉽습니다."
            : rel === "해"
              ? "육해가 있으면 이미 된 약속의 예외를 늘리지 마세요."
              : rel === "반합" || rel === "왕지결반합"
                ? "삼합 반합이라 모임만 참고하고, 화국·합화로 보지 않습니다."
                : rel === "방합"
                  ? "방합 이웃이지 육합이 아닙니다."
                  : "";
    if (tg === "정재") return `${n}월(${gz})은 ${g} 결로, 날짜 있는 기존 수입이 끊기지 않는지가 기대입니다. ${relBit}`;
    if (tg === "편재") return `${n}월(${gz})은 ${g} 결로, 한 건의 나눔·부업만 시험해 볼 수 있습니다. 금액을 예단하지 않습니다. ${relBit}`;
    if (tg === "겁재" || tg === "비견") return `${n}월(${gz})은 ${g} 결로, 내 몫을 지키는 달이 실속입니다. ${relBit}`;
    if (tg === "식신" || tg === "상관") return `${n}월(${gz})은 ${g} 결로, 만든 결과물이 소액으로 이어질 수 있습니다. ${relBit}`;
    if (tg === "정관") return `${n}월(${gz})은 ${g} 결로, 서류·갱신 기한이 생활비를 지키는 달입니다. ${relBit}`;
    if (tg === "편관") return `${n}월(${gz})은 ${g} 결로, 급한 부탁은 범위가 적힌 뒤에만 응하는 달이 실속입니다. ${relBit}`;
    if (tg === "정인") return `${n}월(${gz})은 ${g} 결로, 점검·배움을 수입 확대보다 앞에 두는 달이 맞습니다. ${relBit}`;
    if (tg === "편인") return `${n}월(${gz})은 ${g} 결로, 혼자 다듬는 일에서 소액이 남을 수 있습니다. ${relBit}`;
    if (w >= 70) return `${n}월(${gz})은 ${g} 결로, ${RETIREE_MONTH_FEAT[n] || "가벼운 나눔은 한 건만 옮겨 보세요."} ${relBit}`;
    if (w < 55) return `${n}월(${gz})은 ${g} 결로, 새 부업을 열기보다 이미 있는 이체를 맞추는 달입니다. ${relBit}`;
    return `${n}월(${gz})은 ${g} 결로, ${RETIREE_MONTH_FEAT[n] || "이 달의 십성에 맞춰 한 가지 일만 마감하세요."} ${relBit}`;
  }
  if (w >= 70) return `${n}월(${gz})은 정산과 입금 일정이 붙기 쉬운 달로 읽습니다.`;
  if (w < 55) return `${n}월(${gz})은 새 판보다 이미 있는 대가의 자리가 주제입니다.`;
  return `${n}월(${gz})은 ${g} 결로, 한 건의 조건을 끝까지 맞추는 달이 맞습니다.`;
}

function cautionMonth(m) {
  const n = Number(m.month);
  const gz = m.gzKo || `${n}월`;
  if (m.relDay === "충" || m.tg === "겁재") {
    const why = [m.relDay === "충" ? "일지 충" : "", m.tg === "겁재" ? "겁재" : ""].filter(Boolean).join("·");
    return `${n}월(${gz})은 ${josa(why, "이라/라")} 조건이 뒤집히거나 돈이 나가기 쉽습니다. 계약 변경·보증·당일 이체는 하루를 넘기세요.`;
  }
  if (m.relDay === "원진") {
    return `${n}월(${gz})에는 단가 오해가 생기기 쉽습니다. 숫자는 따로 적어 상대와 소리 내어 확인하세요.`;
  }
  if (n === 2) {
    return "입춘 전후라 달력 2월과 절기 인월이 어긋날 수 있습니다. 큰 결정은 입춘 이후 날짜로 미루는 편이 명리 달력과 맞습니다.";
  }
  if (Number(m.wealthScore) < 55) {
    return `${n}월(${gz})은 같은 해 안에서 재물 지수가 낮은 편입니다. 새 지출을 키우지 마세요.`;
  }
  const byMonth = {
    1: "연초 연회비·구독을 한꺼번에 넣지 마세요.",
    2: "입춘 전후 큰 조건은 입춘 이후 날짜로 미루세요.",
    3: "소개가 와도 금액이 적히기 전에는 시간을 비워 두지 마세요.",
    4: "쓰지 않는 수수료를 끊기 전에 새 상품을 열지 마세요.",
    5: "병원·이체와 도울 일을 같은 날에 겹치지 않게 하세요.",
    6: "상반기 정산과 미입금 확인을 같은 주에 몰지 마세요.",
    7: "더위·휴가철에는 당일 큰 송금을 열지 마세요.",
    8: "가격·수고비를 다시 보기 전에 숫자를 바꾸지 마세요.",
    9: "명절 선물·송금 한도를 넘기지 마세요.",
    10: "예측으로 선결제·선구매를 늘리지 마세요.",
    11: "연금 명세와 부업 입출금을 한 통장에 섞지 마세요.",
    12: "내년에 이어갈 일과 그만둘 일을 같은 날에 결정하지 마세요.",
  };
  return `${n}월(${gz}) 지수가 높아도 수익률이 아닙니다. ${byMonth[n] || "이미 한 약속의 마감만 지키세요."}`;
}

function practiceMonth(m, voice) {
  const n = Number(m.month);
  const table = {
    1: "전년도에 받지 못한 돈과 세금 일정 한 줄을 올해 메모 맨 위에 옮기세요.",
    2: voice.key === "retiree"
      ? "입춘 이후 날짜로, 시험할 나눔·부업 한 가지의 시간과 금액만 적으세요."
      : "입춘 이후 날짜로, 시험할 상품 하나와 판매 경로 하나만 적으세요.",
    3: voice.key === "retiree"
      ? "소개가 오면 시간과 수고가 적힌 뒤에만 일정을 잡으세요."
      : "소개가 오면 조건이 적힌 뒤에만 일정을 잡으세요.",
    4: "구독·수수료 가운데 실제 쓰지 않는 한 줄을 해지하세요.",
    5: voice.key === "retiree"
      ? "병원·이체 약속과 도울 일의 시간을 요일로 나누어 적으세요."
      : "본업 평가 자료와 부업 작업 시간을 요일로 나누어 적으세요.",
    6: voice.key === "retiree"
      ? "미입금 한 건의 확인일과 상반기 생활비 정산을 같은 주에 겹치지 않게 두세요."
      : "미입금 한 건의 독촉일과 본업 상반기 정산을 같은 주에 겹치지 않게 두세요.",
    7: voice.key === "retiree"
      ? "더위·휴가철에는 당일 큰 송금과 급한 약속을 열지 마세요."
      : "휴가 중 결제·고객 응대 공지를 미리 올리고, 급행 할인을 열지 마세요.",
    8: voice.key === "retiree"
      ? "한 가지 나눔의 수고와 교통비만 다시 계산한 뒤에 응하세요."
      : "한 품목의 원가·수수료·세금을 다시 계산한 뒤에만 가격을 바꾸세요.",
    9: voice.key === "retiree"
      ? "명절 전 선물·송금 한도를 미리 한 줄로 정해 두세요."
      : "명절 전 마지막 발송일과 입금일을 글로 보내세요.",
    10: voice.key === "retiree"
      ? "예측으로 선결제·선구매를 늘리지 마세요."
      : "선주문 수량만 받고, 예측으로 재고를 늘리지 마세요.",
    11: voice.key === "retiree"
      ? "연금·이체 명세와 부업 입출금을 섞지 말고, 증빙 폴더만 만드세요."
      : "본업 명세서와 사업 입출금을 섞지 말고, 증빙 폴더만 만드세요.",
    12: "다음 해에 이어갈 일 하나와 그만둘 일 하나를 같은 메모에 적으세요.",
  };
  const extra =
    voice.key === "dual" && n === 1
      ? " 직장 규정에 부업 신고가 필요하면 그 여부를 먼저 확인하세요."
      : "";
  return `${table[n] || "이 달의 십성에 맞춰 마감할 일 하나만 고르세요."}${extra}`;
}

function ageSituationLine(age, voice, concern) {
  const q = String(concern || "");
  const role = voice?.key || "";
  if (role === "retiree" || /은퇴/.test(q)) {
    if (age >= 70) return "70대 이후에는 안정적인 생활·건강 약속·가족·여가가 먼저입니다. 새 사업을 나이만으로 단정하지 않습니다.";
    return "적어 주신 은퇴·생활비 상황에 맞춰, 연금·이체·가벼운 부업·건강 약속을 우선합니다.";
  }
  if (age >= 70) return "나이 기준으로는 안정·건강·가족·여가 쪽을 참고하되, 적어 주신 역할이 있으면 그 역할을 따릅니다.";
  if (age >= 60) return "60대 참고는 연금·생활비·부업·건강·가족입니다. 은퇴는 적어 주신 상황으로만 읽고, 나이만으로 단정하지 않습니다.";
  if (age >= 50) return "50대 참고는 자산 정리·직업 변화·노후 준비입니다. 실제 퇴직은 입력하신 내용이 있을 때만 말합니다.";
  if (age >= 40) return "40대 참고는 직장·사업·가족 역할의 균형입니다. 사업 여부는 입력하신 역할이 있을 때만 말합니다.";
  if (age >= 30) return "30대 참고는 직업·경제 기반입니다. 결혼은 입력하신 관계 상태가 있을 때만 말합니다.";
  if (age >= 20) return "20대 참고는 학업·취업·사회생활입니다. 직업을 단정하지 않습니다.";
  return "";
}

function monthParagraphs(m, chart, voice, sideJob, age, year, seen) {
  const dayKo = koGz(chart.dayStem);
  const tg = m.tg || "";
  const jieqi = m.jieqiLabel || m.gzKo || "절기 월";
  const scene = JIEQI_SCENE[Number(m.month)] || "";
  const wealth = Number(m.wealthScore);
  const overall = Number(m.score);
  const theme = MONTH_THEME[tg] || "돈의 속도를 살피는 달";
  const jieqiPlain = String(jieqi).replace(/\([^)]*\)/g, "").trim();
  const jLuck = jieqiLuckAtMidMonth(year, Number(m.month), 15);
  const monthZhi = jLuck.monthZhi || m.zhi;
  const yearZhi = jLuck.yearZhi;
  const rangeNote = `${jLuck.customerNote} 풀이에 쓰는 월주 ${josa(jieqiPlain, "은/는")} 같은 날의 절기 월입니다.`;
  const meet = describeDayMonthMeet(chart.dayBranch, monthZhi);
  const packed = { ...m, meet, zhi: monthZhi, yearZhi };
  const natalZhis = (chart.pillars || []).map((p) => p.zhi);
  const layered = analyzeNatalLuckMeet(natalZhis, {
    daZhi: m.daZhi || "",
    yearZhi,
    monthZhi,
  });
  const luckLines = natalLuckCustomerLines(layered, {
    monthLabel: `${year}년 ${m.month}월`,
    yearLabel: `절입 세운 ${jLuck.yearGz}`,
    skipNatal: true,
    chart,
    month: Number(m.month),
    includeYearLayer: Boolean(jLuck.beforeLichun),
  }).slice(0, 7);
  return [
    `${year}년 ${m.month}월. ${rangeNote} ${scene} ${m.month}월의 흐름은 ${theme}입니다.`,
    `나의 중심 기운은 ${dayKo}이고, 이 달 천간은 ${godName(seen, tg)}입니다. ${relationLine(m.relDay, tg, seen, meet)} 재물 지수 ${wealth}점, 종합 ${overall}점입니다. 이 점수는 일지와 월지 육합·충·원진만 반영하며, 방합·삼합은 가점하지 않았습니다.`,
    ...luckLines,
    applyMonth(voice, packed, sideJob, age),
    `기대해 볼 수 있는 부분: ${expectMonth(packed, voice, seen)}`,
    `주의할 부분: ${cautionMonth(packed)} 준비: ${practiceMonth(packed, voice)}`,
  ];
}

function keepWealthLines(chart, gods, wealthHit, seen) {
  const lines = [];
  const strong = chart?.strength?.label === "신강";
  if (wealthHit.includes("정재") && !wealthHit.includes("편재")) {
    lines.push(
      `${godName(seen, "정재")}가 원국에 보이면, 들어오는 속도보다 날짜 있는 수입이 끊기지 않게 하는 쪽이 장점입니다.`,
    );
  } else if (wealthHit.includes("편재") && !wealthHit.includes("정재")) {
    lines.push(
      `${godName(seen, "편재")}가 두드러지면 한 건이 커 보여도, 수수료·세금을 떼기 전에는 남은 돈으로 세지 않는 습관이 유지력입니다.`,
    );
  } else if (wealthHit.includes("정재") && wealthHit.includes("편재")) {
    lines.push("날짜 있는 수입과 기회성 수입이 섞입니다. 두 돈을 한 주머니에 넣지 않는 데서 유지력이 갈립니다.");
  } else {
    lines.push("네 기둥의 드러난 천간에 정재·편재가 뚜렷하지 않습니다. 월급처럼 날짜 있는 돈과 기회성 수입을 나눠 보시면 됩니다.");
  }
  if ((gods.includes("식신") || gods.includes("상관")) && wealthHit.length) {
    lines.push("만든 결과물이 재물을 낳는 길로 읽을 수 있습니다. 다만 아이디어 비용이 먼저 나가기 쉽습니다.");
  }
  if (strong) {
    lines.push(
      "신강, 곧 나를 받치는 글자가 더 많으면 밀어붙일 때보다 나가지 않게 잠글 때 재산이 남습니다.",
    );
  } else {
    lines.push("신약이면 수입 창구를 늘리기 전에, 받을 돈의 리듬이 끊기지 않게 하는 것이 유지에 가깝습니다.");
  }
  return lines;
}

function seniorLines(age, voice, concern) {
  if (!age || age < 50) return [];
  const lines = [];
  lines.push(
    `${age}세에는 한 번에 키우기보다, 지금까지 쌓인 일·신용·관계를 숫자로 정리하는 쪽에 무게가 있습니다.`,
  );
  if (voice.key === "retiree") {
    lines.push("은퇴 이후에는 생활비와 고정 지출 목록을 먼저 정리하고, 새로운 수익은 경험으로 도울 수 있는 범위만 시험하세요.");
  } else if (voice.key === "dual") {
    lines.push(
      "직장의 안정은 급여 구조와 정년·계약에서 확인하세요. 온라인 사업은 본업을 대체한다는 전제로 읽지 않습니다.",
    );
  } else if (voice.key === "shop") {
    lines.push("가게의 안정은 그날 남은 현금과 임대·재료비에서 갈립니다.");
  } else if (voice.key === "owner") {
    lines.push("사업의 안정은 확장 속도보다 입금일과 고정비에서 갈립니다.");
  } else if (voice.key === "employee") {
    lines.push("현재 직업의 안정은 급여 구조와 계약 조건에서 확인하고, 사주 점수는 일정 조절의 참고로만 두세요.");
  }
  if (/노후|연금|생활비|재산/.test(String(concern || ""))) {
    lines.push("노후·생활비는 기존 수입이 끊기지 않는 순서를 먼저 두고, 시험 사업은 그다음입니다.");
  }
  return lines;
}

function decadeYearCopy(row, cycle, voice, monthAvg, seen) {
  const dae = cycle?.gzKo || "해당 대운";
  const daeTg = cycle?.gan ? tenGod(row._dayStem, cycle.gan) : "";
  const yearTg = tenGod(row._dayStem, row.gan);
  const w = Number(row.wealth?.score);
  const tone =
    w >= 74 ? "비교적 수월한" : w >= 62 ? "차근히 쌓는" : w >= 50 ? "지키며 조절하는" : "새는 지출을 줄이는";
    const avgBit = monthAvg != null ? ` 같은 해 열두 달 재물 평균은 ${monthAvg}점입니다.` : "";
  let hope = "";
  let caution = "";
  let prep = "";
  if (daeTg === "정재" && yearTg === "편재") {
    hope = "본업의 날짜 있는 수입을 지키면서, 한 건의 부업·거래를 시험해 볼 수 있는 해입니다.";
    caution = "움직이는 돈이 커 보여도 입금 전에는 수입으로 세지 마세요.";
    prep = "본업 통장과 시험 통장을 나누고, 상품은 하나로 유지하세요.";
  } else if (yearTg === "겁재" || yearTg === "비견") {
    hope = "내 몫을 지키는 해가 실속입니다.";
    caution = "보증·공동 투자·당일 큰 이체를 이 해에 새로 열지 마세요.";
    prep = "고정 지출 목록을 한 장으로 줄이세요.";
  } else if (yearTg === "식신" || yearTg === "상관") {
    hope = "만든 결과물이 금액으로 이어질 수 있는 해입니다.";
    caution = "아이디어 비용과 광고가 먼저 나가기 쉽습니다.";
    prep = "완성된 한 가지만 보여 주고, 여러 판을 동시에 열지 마세요.";
  } else if (yearTg === "정재" || yearTg === "편재") {
    hope = "받을 돈의 날짜를 모으기 좋은 해입니다.";
    caution = "기회성 수입과 급여를 한 주머니에 넣지 마세요.";
    prep = "청구·정산 날짜를 올해 메모 맨 위에 먼저 옮기세요.";
  } else {
    hope = `${godName(seen, yearTg)} 결로 한 해의 돈 태도가 정해집니다.`;
    caution = "점수가 높아도 수익률이 아닙니다.";
    prep = "올해 십성에 맞춰 마감할 약속 하나만 남기세요.";
  }
  if (voice.key === "retiree") {
    const y = Number(row.year);
    const retireeHope = {
      정재: `${y}년에는 날짜 있는 기존 수입이 끊기지 않는지가 기대입니다.`,
      편재: `${y}년에는 한 건의 나눔·부업만 시간과 금액을 적어 시험해 볼 수 있습니다.`,
      겁재: `${y}년에는 내 몫을 지키는 해가 실속입니다.`,
      비견: `${y}년에는 공동 부담을 늘리지 않는 해가 실속입니다.`,
      식신: `${y}년에는 경험을 나눈 결과가 소액으로 이어질 수 있습니다.`,
      상관: `${y}년에는 말을 줄이고 결과물 하나만 보여 주는 해가 맞습니다.`,
      정관: `${y}년에는 서류·계약 기한을 지키는 해가 맞습니다.`,
      편관: `${y}년에는 압박이 커 보여도 새 보증을 맡지 않는 해가 맞습니다.`,
      정인: `${y}년에는 배움·점검을 수입 확대보다 앞에 두는 해가 맞습니다.`,
      편인: `${y}년에는 정보를 모으되 여러 판을 동시에 열지 마세요.`,
    };
    const retireePrep = {
      정재: "고정 수입 날짜와 병원 일정을 같은 주에 겹치지 않게 하세요.",
      편재: "시험할 일 하나의 시간과 금액만 한 줄로 적으세요.",
      겁재: "보증·공동 부담 서류를 새로 열지 마세요.",
      비견: "나눠 쓸 비용을 먼저 숫자로 나눠 적으세요.",
      식신: "완성된 한 가지만 보여 주세요.",
      상관: "알림·연락에 쓰는 비용을 먼저 한도로 적으세요.",
      정관: "계약·갱신 날짜를 따로 표시해 두세요.",
      편관: "급히 서명할 문서는 하루를 넘기세요.",
      정인: "점검 일정만 한 건 옮기세요.",
      편인: "관련 자료를 한 폴더로만 모으세요.",
    };
    hope = retireeHope[yearTg] || `${y}년에는 ${godName(seen, yearTg)} 결로 한 해의 돈 태도가 정해집니다.`;
    prep = retireePrep[yearTg] || "올해 십성에 맞춰 지킬 이체 날짜 하나만 남기세요.";
  }
  return [
    `${row.year}년(${row.gzKo})은 대운 ${dae} 안의 ${tone} 해입니다. 연간 재물 지수 ${w}점, 종합 ${row.score}점.${avgBit}`,
    `${row.year}년 기대해 볼 부분: ${hope} ${row.year}년 주의: ${caution} ${row.year}년 준비: ${prep}`,
  ];
}

function buildDecade(reading, startYear, chart, voice) {
  const rows = reading.tenYear?.years || [];
  const seen = new Set();
  return rows.map((row) => {
    const months = reading.yearFortune?.byYear?.[row.year]?.months;
    const monthAvg = months?.length
      ? Math.round(months.reduce((s, m) => s + Number(m.wealthScore || 0), 0) / months.length)
      : null;
    const cycle = cycleForYear(chart.daYun?.cycles, row.year);
    const packed = { ...row, _dayStem: chart.dayStem };
    return {
      year: row.year,
      gzKo: row.gzKo,
      wealthScore: row.wealth?.score,
      overall: row.score,
      monthAvg,
      daYun: cycle?.gzKo || "",
      paragraphs: decadeYearCopy(packed, cycle, voice, monthAvg, seen),
    };
  });
}

export function buildWealthCounselDeep(reading, analysisYear) {
  const concern = String(reading?.concernAdvice?.concern || reading?.concern || "").trim();
  if (!concern) return null;
  const year = Number(analysisYear) || Number(reading?.analysisYear) || 2027;
  const chart = reading?.chart;
  if (!chart?.dayStem) return null;
  const yearPack = reading.yearFortune?.byYear?.[year];
  const months = [...(yearPack?.months || [])].sort((a, b) => Number(a.month) - Number(b.month));
  if (months.length !== 12) return null;

  const voice = roleVoice(reading.profile?.role, concern);
  const age = koreanAge(chart.solar?.year, year);
  const sideJob = wantsSideJob(concern, reading.profile?.role) || voice.key === "dual";
  const gods = uniqueGods(chart);
  const wealthHit = wealthGods(chart);
  const cycle = cycleForYear(chart.daYun?.cycles, year);
  const yearWealthScore = Number(yearPack.wealth ?? yearPack.score);
  const yearOverall = Number(yearPack.score);
  const halves = halfSummary(months, "wealthScore");
  const ranked = rankedMonths(months, "wealthScore");
  const best = ranked.slice(0, 3);
  const hard = [...ranked].reverse().filter((m) => !best.some((b) => Number(b.month) === Number(m.month))).slice(0, 3);
  const dayKo = chart.dayMasterKo;
  const dayEl = chart.dayElement;
  const pillarsLine = (chart.pillars || []).map((p) => `${p.label} ${p.gzKo}(${p.shiShen || "—"})`).join(" · ");
  const yearGz = yearPack.gzKo || "";
  const seen = new Set();
  const dayZhiGod = dayBranchShiShen(chart);
  const yearTg = tenGod(chart.dayStem, yearPack.gan) || yearPack.tg || "";
  const daYunGan = cycle?.gan || (cycle?.gz ? String(cycle.gz).charAt(0) : "");
  const daYunTg = daYunGan ? tenGod(chart.dayStem, daYunGan) : "";
  const zhiRel = yearPack.zhi ? branchRelation(chart.dayBranch, yearPack.zhi) : "";
  const name = reading.displayName || "고객";
  const openMonth = best[0] ? `${best[0].month}월` : "재물 지수가 높은 달";
  const slowMonth = hard[0] ? `${hard[0].month}월` : "지수가 낮은 달";
  const bizStyle = bizStyleFor(chart, concern, seen);
  const jobLabel = voice.label || reading.profile?.roleLabel || "생활";

  const askBiz = /사업|부업|수입|온라인/.test(concern);
  const section1 = [
    `${name} 님, ${year}년 금전·재물운을 먼저 답하겠습니다. 한 해 재물 지수는 ${yearWealthScore}점으로, ${scoreTone(yearWealthScore)} 해입니다. 종합 분위기(${yearOverall}점)와 돈의 속도가 조금 다를 수 있어, ${voice.key === "retiree" ? "생활비 이체와 부업 일정을 같은 날에 몰지 않는" : "큰 수입 결정과 큰 지출 서명을 같은 날에 묶지 않는"} 편이 좋습니다.`,
    askBiz || voice.key === "dual" || voice.key === "owner" || voice.key === "shop"
      ? `새로운 수입이 열릴 가능성은 ${openMonth} 전후처럼 재물 지수가 높은 달에 있습니다. 원국과 맞는 방식은 ${bizStyle}입니다. ${slowMonth}에는 새 경로를 열기보다 ${voice.key === "retiree" ? "고정 수입" : "이미 들어오는 돈"}을 지키는 달이 맞습니다. 얼마가 들어올지는 사주가 정하지 않습니다. 받을 돈의 날짜가 생기는지로 읽습니다.`
      : `같은 해 안에서 비교적 수월한 달은 ${best.map((m) => `${m.month}월`).join("·")}이고, 속도를 낮출 달은 ${hard.map((m) => `${m.month}월`).join("·")}입니다.`,
    `준비하기 좋은 달은 ${best.map((m) => `${m.month}월`).join("·")}, 주의할 달은 ${hard.map((m) => `${m.month}월`).join("·")}입니다. 적어 주신 상황은 ${jobLabel}입니다.`,
  ];

  const section2 = [
    `타고난 재물 성향의 중심은 일간, 곧 나의 중심 기운 ${dayKo}(${dayEl})입니다. ${
      chart.strength?.label === "신강"
        ? "받쳐 주는 글자가 많아, 밀어붙일 때보다 새는 지출을 줄일 때 재산이 남기 쉬운 결입니다."
        : "채움이 필요한 결이라, 창구를 늘리기 전에 받을 돈이 끊기지 않게 하는 쪽이 체감이 큽니다."
    }`,
    dayZhiGod
      ? `일지 ${josa(dayZhiGod.branchKo, "은/는")} 지지의 본기 ${josa(dayZhiGod.mainKo, "이/가")} ${dayKo}에게 ${godName(seen, dayZhiGod.tg)}입니다.${
          dayZhiGod.tg === "식신"
            ? " 물이 나무를 기르듯, 만들어 낸 결과물이 수입으로 이어지는 길이 원국에 있습니다. 큰 판보다 내가 만든 한 가지를 작은 규모로 이어 가는 결에 가깝습니다."
            : ""
        }`
      : "",
    ageSituationLine(age, voice, concern),
    ...keepWealthLines(chart, gods, wealthHit, seen),
  ].filter(Boolean);

  const ys = yongsinSummary(chart);
  const section3 = [
    `사주 원국은 ${pillarsLine}입니다.`,
    `월주 십성 ${josa(chart.monthGod || "—", "은/는")} 사회에서 돈이 움직이는 태도, 곧 보고·계약·청구의 결입니다.`,
    `도움이 되는 오행(희신)은 ${ys.hee}이고, 기신은 ${ys.gi}입니다. 일간의 강약에서 가른 방향입니다.${ys.note ? ` ${ys.note}` : ""}`,
    ...haiMaoWeiLines(chart, yearPack.zhi),
  ];

  const flowWord = chart.daYun?.forward ? "앞으로 이어지는" : "거슬러 정리하는";
  const daYunLine = cycle
    ? `${year}년이 속하는 대운은 ${displayDaYunLabel(cycle)}(${cycle.startYear}~${cycle.endYear}년)입니다. ${flowWord} 10년 흐름 안에 올해가 놓여 있습니다.`
    : `${year}년의 대운 구간 표기가 짧아, 세운과 월운을 중심으로 읽습니다.`;
  const yunStackLines = [
    `원국·대운·세운·월운은 층을 나눠 봅니다. 원국 지지는 ${(chart.pillars || []).map((p) => koGz(p.zhi)).join("·")}만입니다.`,
    daYunLine,
    `${year}년 세운은 ${yearGz}입니다. 세운 글자를 원국 합충에 넣지 않습니다. 일지와 세운 지지는 ${
      yearPack.zhi ? describeDayMonthMeet(chart.dayBranch, yearPack.zhi).copy : "세운 지지가 짧습니다."
    }`,
    "월운의 추가 합충은 아래 12개월 재물운에서 그달만 적습니다. 원국 합충을 여기서 반복하지 않습니다.",
  ];
  const seMeet = yearPack.zhi ? describeDayMonthMeet(chart.dayBranch, yearPack.zhi) : null;
  const section4 = [
    ...yunStackLines,
    ...wealthLuckPairLines(cycle, { ...yearPack, year }, yearTg, daYunTg, seen),
    `${year}년 세운은 입춘 이후를 그해로 읽고, 달력 1월은 아직 그 전 절기에 가까울 수 있습니다.`,
    seMeet
      ? `세운 층만 보면 ${seMeet.copy}`
      : `세운 지지와 일지의 충·육합이 약하면, 올해 재물은 ${josa(godName(seen, yearTg), "과/와")} 달별 지수가 더 크게 좌우합니다.`,
  ].filter(Boolean);

  const section5 = [
    `지금 적어 주신 상황은 ${voice.label}입니다. ${
      voice.key === "retiree"
        ? `생활비는 ${openMonth}처럼 흐름이 열리는 달에 이체 날짜를 맞추는 일로 읽습니다.`
        : `직장에서 받는 돈은 ${openMonth} 전후처럼 흐름이 열리는 달에 성과·수당 기록을 맞추는 일로 읽습니다.`
    } ${voice.key === "retiree" ? "안정은 연금·고정 수입의 날짜에서 확인하시면 됩니다." : "자리의 안정 자체는 계약과 정년 조건에서 확인하시면 됩니다."}`,
    voice.key === "retiree"
      ? `가벼운 부업은 ${openMonth}에 시간과 금액만 한 줄로 적어 시험하고, ${slowMonth}에는 새 일을 열지 말고 입금일과 쉴 날을 지키세요. 판매를 늘리라는 뜻이 아니라, 감당할 수 있는 규모인지 보는 참고입니다.`
      : sideJob || voice.key === "dual" || voice.key === "owner" || voice.key === "shop"
        ? `새 수입의 문은 ${bizStyle}으로 여는 편이 원국과 맞습니다. ${openMonth}에는 상품 하나·판매 경로 하나를 시험하고, 문의가 입금으로 이어지는지 보시면 됩니다. ${slowMonth}에는 광고를 키우기보다 이미 들어오는 돈을 지키세요.`
        : `${voice.extra}가 올해의 현실적인 기대입니다.`,
    ...seniorLines(age, voice, concern).slice(age && age >= 50 ? 0 : 1),
  ].filter(Boolean);

  const section6 = [
    `주의할 달은 ${hard.map((m) => `${m.month}월(${m.gzKo || m.jieqiLabel}, 재물 ${m.wealthScore}점)`).join(" · ")}입니다.`,
    hard[0]?.relDay === "충" || hard.some((m) => m.tg === "겁재")
      ? "충이나 겁재가 겹치면 지출·보증·당일 결정이 커지기 쉬운 달로 봅니다. 수익이 줄어든다는 뜻이 아니라, 새는 지출을 줄이라는 신호입니다."
      : "같은 해 안에서 재물 지수가 낮은 달이라, 새 계약보다 기존 약속을 마무리하는 쪽이 맞습니다.",
    "의료·법률·투자처럼 원금이 크게 움직이는 결정은 명리 점수와 별개로 해당 전문가의 판단을 따르세요.",
  ];

  const halfLine =
    halves.first != null && halves.second != null
      ? halves.first >= halves.second + 3
        ? `${year}년 상반기 재물 지수 평균 ${halves.first}점이 하반기 ${halves.second}점보다 높습니다. 상반기에 정산·청구를 두고, 하반기에는 나가는 돈을 점검하고 부족한 부분을 보완하며 꾸준히 도전해 보세요.`
        : halves.second >= halves.first + 3
          ? `${year}년 하반기 재물 지수 평균 ${halves.second}점이 상반기 ${halves.first}점보다 높습니다. 상반기에는 새 지출을 줄이고, 하반기에 받을 돈의 날짜 하나를 열면 됩니다.`
          : `${year}년 상반기 평균 ${halves.first}점, 하반기 ${halves.second}점으로 큰 차이가 없습니다. 달마다 입금일과 나가는 돈을 맞춰 보세요.`
      : "상·하반기 평균을 낼 월별 값이 부족합니다.";

  const section7 = [
    halfLine,
    `준비는 ${best[0] ? `${best[0].month}월에 ${voice.key === "retiree" ? "생활비 정산 또는 가벼운 부업 날짜" : "정산 또는 부업 한 가지"} 중 하나만 옮기고, ${hard[0] ? `${hard[0].month}월에는 ${voice.key === "retiree" ? "새 지출·보증을 열지 않는 것" : "광고·재고·보증을 열지 않는 것"}` : "지수가 낮은 달에는 새 판을 열지 않는 것"}` : "재물 지수가 높은 달에 받을 돈의 날짜를 모으는 것"}입니다.`,
    `양력 1~12월 제목은 달력 월 전체이고, 풀이에 쓰는 월주는 그달 15일의 절기 월입니다. ${MONTH_BASIS_NOTE}`,
  ];

  const section8 = [
    `${year}년 금전운은 재물 지수 ${yearWealthScore}점의 ${scoreTone(yearWealthScore)} 흐름입니다. 직장 수입은 날짜 있는 급여를 지키는 축, 사업·부업은 ${best.map((m) => `${m.month}월`).join("·")}에 범위를 제한해 시험하는 축으로 읽습니다.`,
    `새로운 수입의 가능 여부는 된다·안 된다가 아니라, 나의 중심 기운 ${dayKo}·대운 ${cycle?.gzKo || "—"}·세운 ${yearGz}·월별 지수가 겹치는 달에 받을 돈의 날짜가 생기는지입니다. 성공과 매출 규모는 사주가 정하지 않습니다.`,
    voice.key === "retiree"
      ? "은퇴 이후의 생활비는 기존 이체·연금이 끊기지 않는 순서를 먼저 두고, 가벼운 부업은 시간과 금액을 한 줄로 적어 본 뒤에만 시험합니다. 사업 확장으로 읽지 않습니다."
      : age && age >= 50
        ? "중장년 이후의 재산과 노후는 본업이 끊기지 않는 구조를 먼저 두고, 새 수입은 여유 있는 시간에만 이어 가는 해석이 맞습니다."
        : "본업과 부업의 통장을 나누고, 지수가 낮은 달에는 본업만 지키시면 됩니다.",
  ];

  const monthSeen = new Set(seen);
  const monthCards = months.map((m) => {
    const meet = describeDayMonthMeet(chart.dayBranch, m.zhi);
    const packed = {
      ...m,
      tg: m.tg || "",
      relDay: m.relDay || "",
      meet,
      zhi: m.zhi,
      yearZhi: jieqiLuckAtMidMonth(year, Number(m.month), 15).yearZhi,
      daZhi: cycle?.gz ? String(cycle.gz)[1] : "",
    };
    return {
      month: m.month,
      title: monthTitle(packed),
      gzKo: m.gzKo,
      jieqiLabel: m.jieqiLabel,
      solarRange: m.solarRange,
      wealthScore: m.wealthScore,
      score: m.score,
      level: m.level,
      tg: packed.tg,
      traditionNote: m.traditionNote,
      meetKind: meet.kind,
      paragraphs: monthParagraphs(packed, chart, voice, sideJob, age, year, monthSeen),
    };
  });

  const decade = buildDecade(reading, year, chart, voice);
  const monthAvgYear = Math.round(months.reduce((s, m) => s + Number(m.wealthScore || 0), 0) / 12);

  return {
    coverTitle: coverTitle({
      yearWealth: yearWealthScore,
      yearOverall,
      voice,
      age,
      wealthHit,
      yearLevel: yearPack.level,
    }),
    jieqiNote: `양력 월 제목은 그달 1일부터 말일까지입니다. 세운과 월주는 그달 15일 절입 기준으로 같이 읽습니다. 입춘 전에는 달력 연 이름과 세운 글자가 다를 수 있습니다.`,
    scoreLegend: "그래프와 본문의 점수는 전통 명리로 계산한 참고 지수입니다. 사건 확률이나 수익률이 아닙니다.",
    sections: [
      { id: "core", title: "① 고객 질문에 대한 핵심 결론", paragraphs: section1 },
      { id: "nature", title: "② 고객의 타고난 재물 성향", paragraphs: section2 },
      { id: "basis", title: "③ 사주 원국과 십성에 따른 명리학적 근거", paragraphs: section3 },
      { id: "luck", title: `④ 현재 대운과 ${year}년 세운의 관계`, paragraphs: section4 },
      { id: "hope", title: "⑤ 고객의 현재 상황에서 기대해 볼 수 있는 부분", paragraphs: section5 },
      { id: "caution", title: "⑥ 주의해야 할 부분과 그 이유", paragraphs: section6 },
      { id: "months", title: "⑦ 월별 흐름과 구체적인 준비 방법", paragraphs: section7 },
      { id: "close", title: "⑧ 고객에게 전달하는 최종 종합 조언", paragraphs: section8 },
    ],
    months: monthCards,
    decade,
    decadeNote: `${year}년 연간 재물 지수 ${yearWealthScore}점과 같은 해 월별 평균 ${monthAvgYear}점은 계산 단위가 다릅니다. 연간 값은 세운 천간·지지를, 월 평균은 절기 월 열둘을 각각 계산합니다.`,
    best,
    hard,
    halves,
    yearWealthScore,
    yearOverall,
  };
}

function extractRel(m) {
  if (m?.relDay && m.relDay !== "무") return m.relDay;
  const t = String(m.traditionNote || "");
  const hit = t.match(/일지 관계\s*(충|합|원진|해|자형)/);
  return hit ? hit[1] : "";
}

export function isWealthConcern(reading) {
  const concern = String(reading?.concernAdvice?.concern || reading?.concern || "");
  const topics = reading?.concernAdvice?.topics || [];
  if (topics.some((t) => t.topicId === "wealth")) return true;
  if (/금전|재물|돈|수입|생활비/.test(concern)) return true;
  if (/재산/.test(concern) && /관리|유지|노후|생활|금전|돈/.test(concern)) return true;
  return false;
}
