/**
 * 유료 보고서 문장 분기. 나이만으로 직업·은퇴·가족을 단정하지 않는다.
 * 명리 점수·원국 공식은 여기서 계산하지 않는다.
 */

export function koreanAge(reading, analysisYear) {
  const year = Number(analysisYear || reading?.analysisYear || reading?.yearFortune?.defaultYear || 2027);
  const birth = Number(reading?.chart?.solar?.year || 0);
  if (!birth || birth < 1900) return null;
  return year - birth;
}

/** 분석 기준연도 나이. 계산 점수는 바꾸지 않고 상담 문장만 나눈다. */
export function careerAgeBand(age) {
  const n = Number(age);
  if (!Number.isFinite(n)) return "adult";
  if (n < 35) return "youth";
  if (n < 50) return "mid";
  return "senior";
}

export function resolveLifeSituation(reading, analysisYear) {
  const role = String(reading?.profile?.role || "");
  const q = String(reading?.concern || reading?.profile?.concern || "");
  const status = reading?.profile?.status || "";
  const hourUnknown = Boolean(reading?.chart?.hourUnknown || reading?.notices?.hourUnknown);
  const age = koreanAge(reading, analysisYear);

  const asked = {
    jobSeek: /취업|첫 직장|지원 시기|구직|직종|지원서|이력서|면접/.test(q),
    jobChange: /이직/.test(q),
    career: /직장|직업|일 리듬|평가|경력/.test(q),
    business: /사업|가게|확장|창업|개업|현금 흐름|전환/.test(q),
    startupConfirmed: /사업|창업|개업|전환/.test(q) && /확정|시작하기로|퇴사 후|예정/.test(q),
    leaveJob: /퇴사|그만두/.test(q),
    sideJob: /부업|알바|투잡|나눔 수입/.test(q),
    retire: /은퇴|연금|부업|생활비/.test(q),
    health: /건강|병원/.test(q),
    family: /가족|배우자|자녀|결혼/.test(q),
  };
  const plan = parseStartupPlan(q);
  asked.startupMonth = plan.month;
  asked.startupYear = plan.year;

  let mode = "general";
  if (role === "owner") mode = "owner";
  else if (asked.leaveJob && asked.business && /퇴사했|퇴직했|그만둔|회사를 나왔/.test(q)) mode = "owner";
  else if (role === "seeker") mode = "seeker";
  else if (role === "student") mode = "student";
  else if (role === "retiree") mode = asked.health || asked.family ? "seniorCare" : "retiree";
  else if (role === "employee" && asked.jobChange && !asked.business) mode = "jobChange";
  else if (role === "employee" && asked.business) mode = "switching";
  else if (role === "employee") mode = "employee";
  else if (asked.jobSeek) mode = "seeker";
  else if (asked.jobChange) mode = "jobChange";
  else if (asked.business) mode = "owner";
  else if (asked.retire) mode = "retiree";

  return {
    mode,
    role: role || "general",
    asked,
    hourUnknown,
    age,
    status,
    concern: q,
  };
}

export function isRetireeMode(sit) {
  return sit?.mode === "retiree" || sit?.mode === "seniorCare";
}

export function allowsBusinessExpansionCopy(sit) {
  return sit?.mode === "owner" || sit?.mode === "switching" || Boolean(sit?.asked?.business);
}

export function isSwitching(sit) {
  return sit?.mode === "switching";
}

/** 고객이 적은 전환·창업 시기만 읽는다. 없으면 날짜를 만들지 않는다. */
export function parseStartupPlan(text) {
  const q = String(text || "");
  const yFirst = q.match(/(\d{4})\s*년\s*(\d{1,2})\s*월[^\n.]{0,48}(퇴사|사업|창업|개업|전환)/);
  if (yFirst) {
    const month = Number(yFirst[2]);
    if (month >= 1 && month <= 12) return { year: Number(yFirst[1]), month };
  }
  const afterY = q.match(/(퇴사|사업|창업|개업|전환)[^\n.]{0,36}(\d{4})\s*년\s*(\d{1,2})\s*월/);
  if (afterY) {
    const month = Number(afterY[3]);
    if (month >= 1 && month <= 12) return { year: Number(afterY[2]), month };
  }
  const mFirst = q.match(/(\d{1,2})\s*월[^\n.]{0,32}(퇴사|사업|창업|개업|전환)/);
  if (mFirst) {
    const month = Number(mFirst[1]);
    if (month >= 1 && month <= 12) return { year: null, month };
  }
  const afterM = q.match(/(퇴사|사업|창업|개업|전환)[^\n.]{0,24}(\d{1,2})\s*월/);
  if (afterM) {
    const month = Number(afterM[2]);
    if (month >= 1 && month <= 12) return { year: null, month };
  }
  return { year: null, month: null };
}

/**
 * 월별 상담 단계. 적어 주신 전환 월이 있을 때만 달력으로 나눈다.
 * workplace | prep | switch | after | operate | open
 */
export function businessPhaseForMonth(sit, month, year) {
  const m = Number(month);
  const y = Number(year);
  const startM = Number(sit?.asked?.startupMonth);
  const startY = sit?.asked?.startupYear != null ? Number(sit.asked.startupYear) : null;
  const switching = sit?.mode === "switching";
  if (!switching) return sit?.mode === "owner" ? "operate" : null;
  if (!(startM >= 1 && startM <= 12)) return "open";
  if (Number.isFinite(startY) && Number.isFinite(y)) {
    if (y < startY) return "workplace";
    if (y > startY) return "after";
  }
  if (m < startM) return startM - m >= 2 ? "workplace" : "prep";
  if (m === startM) return "switch";
  return "after";
}

export function isAfterStartupYear(sit, year) {
  const startY = sit?.asked?.startupYear != null ? Number(sit.asked.startupYear) : null;
  if (!Number.isFinite(startY) || sit?.mode !== "switching") return false;
  return Number(year) > startY;
}

/** 가벼운 부업 질문은 점포 확장·채용 문장과 구분한다. */
export function allowsSideJobCopy(sit) {
  return Boolean(sit?.asked?.sideJob) && sit?.mode !== "owner" && !sit?.asked?.business;
}

export function allowsExamCopy(sit) {
  return sit?.mode === "student" || sit?.mode === "seeker";
}

export function allowsHireInterviewCopy(sit) {
  return sit?.mode === "seeker" || sit?.mode === "jobChange" || sit?.mode === "employee" || sit?.mode === "switching";
}

export function situationLabel(sit) {
  switch (sit?.mode) {
    case "seeker":
      return "취업 준비";
    case "student":
      return "학업";
    case "employee":
      return "직장 생활";
    case "jobChange":
      return "이직 준비";
    case "switching":
      return "직장에서 사업 준비";
    case "owner":
      return "사업 운영";
    case "retiree":
      return "은퇴 후 생활";
    case "seniorCare":
      return "생활 안정·가족·건강";
    default:
      return "일상";
  }
}

/** 십성 연도·대운 문장을 고객 상황에 맞게 다시 쓴다. 점수는 바꾸지 않는다. */
export function overlayCareerYearText(text, sit) {
  const raw = String(text || "");
  if (!raw) return raw;
  if (isRetireeMode(sit)) {
    return raw
      .replace(/힘을 써도 되는 10년입니다\. 미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요\./g, "생활 리듬을 지키면서 작은 수입이나 새 일을 작게 시험해 볼 수 있는 10년입니다.")
      .replace(/자격, 문서, 공부를 쌓는 10년입니다\. 당장의 현금보다 간판과 실력이 나중에 돈이 됩니다\./g, "이미 가진 경험과 서류를 정리해 두면, 가벼운 일거리가 생길 때 바로 쓸 수 있습니다.")
      .replace(/승진, 채용, 자격처럼 이름이 붙는 기회가 열립니다\. 기한과 평판을 지키면 자리가 남습니다\./g, "이름보다 지급 날짜와 조건을 지키면 생활비가 흔들리지 않습니다.")
      .replace(/사업과 외출, 움직이는 돈이 늘어납니다\. 판을 키울 때는 한 번에 한 계약만 여세요\./g, "움직이는 돈은 한 건씩만 시험하세요. 판을 키우기보다 입금이 보이는 일만 남깁니다.")
      .replace(/손기술, 콘텐츠, 먹고 만드는 일에서 인정과 수입이 같이 옵니다\./g, "손과 말로 나누는 작은 일에서 용돈이 붙기 쉽습니다. 초기 비용이 큰 일은 피하세요.")
      .replace(/아이디어는 빠른데 말과 지출이 먼저 나갑니다\. 단가와 마감을 미리 적으세요\./g, "아이디어는 메모만 하고, 지출은 같은 주에 올리지 마세요.")
      .replace(/압박과 책임, 갑작스러운 보직 이야기가 나올 수 있습니다\. 권한의 범위를 글로 남기면 소모가 줄어듭니다\./g, "갑작스러운 부탁은 시간과 대가를 글로 남기면 소모가 줄어듭니다.")
      .replace(/혼자 파는 기술과 특수 분야가 맞습니다\./g, "혼자 해 온 경험·자료를 나누는 쪽이 맞습니다.")
      .replace(/자격과 문서가 나중에 돈이 됩니다\. 당장의 현금보다 간판을 쌓으세요\./g, "이미 가진 서류와 경험을 정리해 두면, 작은 일거리가 생길 때 바로 쓸 수 있습니다.")
      .replace(/자격·문서가 나중에 힘이 되는 쪽으로 읽습니다\./g, "이미 가진 서류가 나중에 힘이 되는 쪽으로 읽습니다.")
      .replace(/배움과 자격이 나중 수입이 됩니다\. 당장의 큰돈보다 준비를 쌓으세요\./g, "이미 가진 경험과 서류를 정리하면, 작은 일거리가 생길 때 바로 쓸 수 있습니다.")
      .replace(/당장의 현금보다 간판을 쌓으세요/g, "당장의 큰돈보다 약속과 서류를 먼저 정리하세요")
      .replace(/미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요/g, "생활비와 가벼운 일거리를 한 줄씩 시험하세요")
      .replace(/이사·이직/g, "이사·큰 이동")
      .replace(/지원·면접·승진·계약 서류가 힘을 받기 쉽습니다\. 정해진 절차와 기한을 지키세요\./g, "서류·기한·생활 약속을 지키는 쪽이 힘이 됩니다. 새 직함보다 하루 리듬을 먼저 맞추세요.")
      .replace(/면접·승진/g, "서류·약속")
      .replace(/지원·면접/g, "생활 일정")
      .replace(/이직/g, "가벼운 일거리")
      .replace(/간판/g, "경험")
      .replace(/승진/g, "역할 정리")
      .replace(/면접/g, "약속");
  }
  if (sit?.mode === "switching") {
    return raw
      .replace(/개업·채용·광고는 미루세요/g, "직장 생활을 지키며 사업 준비를 한 가지씩 이어 가세요")
      .replace(/열지 않고 준비할 달/g, "직장과 준비를 함께하며 도전할 달")
      .replace(/개업·채용보다 준비만 하세요/g, "직장에서 쌓은 경험을 정리한 뒤, 준비한 개업을 한 걸음씩 이어 가세요")
      .replace(/새 지원보다 지금 맡은 일을 마무리하세요/g, "맡은 직장 일을 지키면서 사업 준비 금액 하나만 맞춰 보세요")
      .replace(/점포를 키우기보다/g, "지금 직장을 지키며 준비를 키우기보다");
  }
  if (sit?.mode === "owner") {
    return raw
      .replace(/힘을 써도 되는 10년입니다\. 미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요\./g, "가게의 역할과 정산을 다듬을 수 있는 10년입니다. 입금이 보이는 일을 남기며, 준비한 만큼 한 걸음씩 키워 가시면 됩니다.")
      .replace(/자격, 문서, 공부를 쌓는 10년입니다\. 당장의 현금보다 간판과 실력이 나중에 돈이 됩니다\./g, "허가·계약·정산 서류가 가게를 지키는 10년입니다. 당장의 매출보다 장부가 나중에 돈이 됩니다.")
      .replace(/지원·면접·승진·계약 서류가 힘을 받기 쉽습니다\. 정해진 절차와 기한을 지키세요\./g, "계약·정산·기한 서류가 힘을 받기 쉽습니다. 정해진 절차를 지키세요.")
      .replace(/지원·면접··계약 서류가 힘을 받기 쉽습니다\. 정해진 절차와 기한을 지키세요\./g, "계약·정산·기한 서류가 힘을 받기 쉽습니다. 정해진 절차를 지키세요.")
      .replace(/지원·면접·계약 서류가 힘을 받기 쉽습니다\. 정해진 절차와 기한을 지키세요\./g, "계약·정산·기한 서류가 힘을 받기 쉽습니다. 정해진 절차를 지키세요.")
      .replace(/새 지원보다 지금 맡은 일을 마무리하세요/g, "고정비와 이미 받은 일을 정리한 뒤, 준비한 거래처 한 곳과 맞춰 보세요")
      .replace(/보고나 지원 일정 중 하나만 잡으세요/g, "거래처 일정과 계약 중 하나만 잡으세요")
      .replace(/이직 결정보다 역할 범위를 정리하세요/g, "확장 결정보다 고정비와 역할을 정리하세요")
      .replace(/새 자리보다 맡은 일을 지키는 쪽이 이득입니다/g, "지금 거래와 고정비를 맞춘 뒤, 준비한 확장을 한 가지씩 보시면 됩니다")
      .replace(/개업·채용·광고는 미루세요/g, "고정비와 손님 반응을 맞춘 뒤, 준비한 개업·홍보는 한 가지씩 이어 가세요")
      .replace(/열지 않고 준비할 달/g, "기회를 준비하며 도전할 달")
      .replace(/개업·채용보다 준비만 하세요/g, "초기 투자와 고정비를 맞춘 뒤, 준비한 개업을 한 걸음씩 이어 가세요")
      .replace(/사업 시험과 맡은 일 정리/g, "사업 시험과 계약·정산 정리")
      .replace(/면접·승진/g, "계약·정산")
      .replace(/부업/g, "초기 매출")
      .replace(/승진/g, "거래 확대")
      .replace(/월급, 성과급, 승진에 묶인 돈이 중심입니다\. 부업은 회사 규정을 확인한 뒤에만 여세요\./g, "매출·입금일·고정비가 중심입니다. 손익분기점 숫자를 먼저 적으세요.")
      .replace(/급한 보직·압박 업무 이야기가 붙을 수 있습니다\. 권한과 마감을 먼저 확인하세요\./g, "급한 주문·단가가 붙을 수 있습니다. 역할과 대금을 글로 남기세요.")
      .replace(/동료와 역할을 나누면 속도가 납니다\. 내 영역을 한 줄로 말해 두세요\./g, "역할을 나누면 속도가 납니다. 내 할 일을 한 줄로 말해 두세요.")
      .replace(/친구, 동료, 가족/g, "만날 사람, 함께 일하는 사람, 가족")
      .replace(/보직/g, "주문")
      .replace(/성과 평가/g, "매출 점검")
      .replace(/업무 성과/g, "매출")
      .replace(/직장에서는/g, "사업에서는")
      .replace(/급여·성과급/g, "매출·입금")
      .replace(/월급/g, "매출")
      .replace(/성과급/g, "추가 수입")
      .replace(/입사지원/g, "거래 제안")
      .replace(/지원서/g, "제안서");
  }
  if (sit?.mode === "jobChange") {
    return raw
      .replace(/힘을 써도 되는 10년입니다\. 미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요\./g, "옮길 조건과 지금 일의 마감을 나누어 볼 수 있는 10년입니다. 한 곳의 조건만 끝까지 보시면 방향이 분명해집니다.")
      .replace(/지원·면접·승진·계약 서류가 힘을 받기 쉽습니다\. 정해진 절차와 기한을 지키세요\./g, "이직 서류·면담·근로 조건 확인이 힘을 받기 쉽습니다. 기한을 지키세요.")
      .replace(/보증·충동 지출/g, "한꺼번에 맡는 새 일")
      .replace(/충동 지출/g, "급한 결정");
  }
  if (sit?.mode === "seeker") {
    return raw
      .replace(/힘을 써도 되는 10년입니다\. 미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요\./g, "지원 서류와 면접 일정을 하나씩 열 수 있는 10년입니다. 관심 공고에 맞춰 적극 지원하시면 만남의 문이 열립니다.")
      .replace(/지원·면접·승진·계약 서류가 힘을 받기 쉽습니다\. 정해진 절차와 기한을 지키세요\./g, "지원 서류와 면접 일정이 힘을 받기 쉽습니다. 정해진 절차와 기한을 지키세요.")
      .replace(/월급, 받을 돈, 생활비가 이 10년의 중심입니다\. 들어오는 돈을 바로 적으면 새지 않습니다\./g, "지원 서류와 면접 준비가 이 10년의 중심입니다. 한 곳의 조건만 끝까지 맞춰 보세요.")
      .replace(/승진, 채용, 자격처럼 이름이 붙는 기회가 열립니다\. 기한과 평판을 지키면 자리가 남습니다\./g, "채용 공고와 자격 서류가 힘을 받기 쉽습니다. 기한을 지키면 기회가 남습니다.")
      .replace(/압박과 책임, 갑작스러운 보직 이야기가 나올 수 있습니다\. 권한의 범위를 글로 남기면 소모가 줄어듭니다\./g, "면접 일정이 몰릴 수 있습니다. 날짜가 겹치지 않게 두세요.")
      .replace(/날짜가 보이는 수입·정산이 주제가 되기 쉽습니다\. 생활비 뼈대를 먼저 맞추세요\./g, "서류 마감과 면접 날짜가 주제가 되기 쉽습니다. 지원 한 곳의 조건을 먼저 맞추세요.")
      .replace(/인수인계/g, "제출 서류")
      .replace(/보직/g, "면접")
      .replace(/퇴직/g, "지원 준비")
      .replace(/보증·당일 큰 송금[^。\n]{0,40}/g, "지원 조건을 글로 남기세요.")
      .replace(/큰 송금/g, "면접 일정")
      .replace(/당일 송금/g, "당일 지원")
      .replace(/송금/g, "제출")
      .replace(/보증/g, "조건 확인")
      .replace(/생활비/g, "지원 준비");
  }
  if (sit?.mode === "employee") {
    return raw
      .replace(
        /힘을 써도 되는 10년입니다\. 미뤄 둔 자격, 이직, 살림의 판을 하나씩 여세요\./g,
        "맡은 일의 마감과 역할 정리를 하나씩 열 수 있는 10년입니다. 이직은 적어 주신 질문이 있을 때만 연결합니다.",
      )
      .replace(/보증·충동 지출/g, "한꺼번에 맡는 새 일")
      .replace(/충동 지출/g, "급한 결정")
      .replace(/빚, 보증, 과로/g, "빚과 과로")
      .replace(/보증,/g, "")
      .replace(/큰 송금/g, "큰 결정")
      .replace(/점수로 송금·계약을/g, "점수로 합격을")
      .replace(/송금/g, "서명");
  }
  return raw;
}

export function hourUnknownLimits(sit) {
  if (!sit?.hourUnknown) return [];
  return [
    "출생 시각이 없어 시주는 미상입니다. 정오 글자를 실제 시주처럼 읽지 않습니다.",
    "시주에 기대는 자녀운·말년운 세부는 확정하지 않고, 제한 사항으로만 안내합니다.",
    "서양 점성학 상승궁·중천·하우스는 미확정입니다.",
  ];
}
