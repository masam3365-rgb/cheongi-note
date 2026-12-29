/**
 * 연령대 생활 조언. 계산 공식 없음. 나이만으로 직업·혼인·자녀·은퇴를 단정하지 않음.
 */

export function koreanAgeInYear(birthYear, analysisYear = 2027) {
  return Number(analysisYear) - Number(birthYear || analysisYear);
}

export function ageDecadeBand(birthYear, analysisYear = 2027) {
  const age = koreanAgeInYear(birthYear, analysisYear);
  if (age >= 80) return "80s";
  if (age >= 70) return "70s";
  if (age >= 60) return "60s";
  if (age >= 50) return "50s";
  if (age >= 40) return "40s";
  if (age >= 30) return "30s";
  if (age >= 20) return "20s";
  return "young";
}

export function ageCounselLine({ birthYear, analysisYear = 2027, role, concern, status } = {}) {
  const age = koreanAgeInYear(birthYear, analysisYear);
  const band = ageDecadeBand(birthYear, analysisYear);
  const q = String(concern || "");
  const married = status === "married";
  const asked = {
    study: /학업|공부|시험/.test(q),
    job: /취업|직장|직업|이직|진로/.test(q),
    money: /생활비|재물|수입|연금|부업/.test(q),
    family: /가족|배우자|자녀|결혼/.test(q),
    health: /건강|병원/.test(q),
  };
  const noGuess = "나이만으로 직업·혼인·자녀·은퇴를 단정하지 않습니다.";
  const byBand = {
    young: "배움과 생활 리듬을 먼저 맞추세요.",
    "20s": asked.job || asked.study
      ? "학업·지원·독립 일정은 한 달에 하나만 옮기세요. 연애는 입력하신 관계만 봅니다."
      : "진로·독립은 적어 주신 질문 범위만 봅니다.",
    "30s": asked.money || asked.job
      ? "직업 페이스와 생활비 통장을 한 줄로 맞추세요. 혼인·가정은 입력과 질문만 씁니다."
      : "재산·가정은 입력하신 내용만 보고, 없는 혼인을 만들지 않습니다.",
    "40s":
      role === "owner" || asked.money
        ? "가게 운영과 가정 약속을 같은 주에 몰지 마세요. 자녀 여부는 입력값만 씁니다."
        : "일의 속도와 가족 약속을 같은 주에 몰지 마세요. 자녀 여부는 입력값만 씁니다.",
    "50s": "전환·노후 준비는 적어 주신 질문만 봅니다. 자녀 독립을 추정하지 않습니다.",
    "60s":
      role === "retiree" || asked.money
        ? "생활비와 고정 이체 날짜, 건강 약속을 먼저 맞추고, 가벼운 부업은 그다음입니다."
        : "은퇴는 적어 주신 상황으로만 읽고, 나이만으로 단정하지 않습니다.",
    "70s": "생활 안정·건강 약속·가족 연락을 한 주에 하나씩만 두세요.",
    "80s": "일상 이동·가족 연락·마음의 안온을 우선하세요. 새 일은 몸 리듬을 지킨 뒤에만 작게 시험합니다.",
  };
  const extra = married && asked.family ? " 배우자와는 일정·말투를 한 메모에 맞추면 됩니다." : "";
  return `${byBand[band] || byBand.young}${extra} ${noGuess}`.trim();
}
