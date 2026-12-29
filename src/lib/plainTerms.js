import { mainStem, tenGod } from "./ganzhi.js";

/** 오행 한눈에 보기(용어 가이드 표) */
export const WUXING_GUIDE = {
  목: {
    hanja: "木",
    nature: "나무·새싹처럼 자라고 뻗는 힘. 시작·배움·확장을 상징합니다.",
    strength: "새로운 일을 열고, 사람과 기회를 키워 냄",
    caution: "벌리기만 하고 마무리가 약해질 수 있음",
  },
  화: {
    hanja: "火",
    nature: "불·빛처럼 드러내고 연결하는 힘. 열정·표현·인기를 상징합니다.",
    strength: "분위기·말·발표로 사람을 움직임",
    caution: "과열·감정 소모·말의 속도를 조심",
  },
  토: {
    hanja: "土",
    nature: "땅·그릇처럼 담고 버티는 힘. 신뢰·안정·중재를 상징합니다.",
    strength: "약속을 지키고 기반을 단단히 함",
    caution: "변화가 늦거나 고집스러워질 수 있음",
  },
  금: {
    hanja: "金",
    nature: "쇠·칼처럼 다듬고 마감하는 힘. 결단·원칙·정산을 상징합니다.",
    strength: "결과를 맺고 기준을 세움",
    caution: "너무 날카롭거나 계산적으로 보일 수 있음",
  },
  수: {
    hanja: "水",
    nature: "물처럼 흐르고 스며드는 힘. 지혜·유연·타이밍을 상징합니다.",
    strength: "관찰·전략·상황 적응",
    caution: "우유부단하거나 흐름에만 맡기기 쉬움",
  },
};

/** 장 주제별 오행 짧은 풀이 (본문 괄호용) */
const ELEMENT_BY_TOPIC = {
  default: {
    목: "성장과 시작의 힘",
    화: "열정과 표현의 힘",
    토: "안정과 신뢰의 힘",
    금: "결단과 정산으로 결과를 맺는 힘",
    수: "지혜와 유연함의 힘",
  },
  origin: {
    목: "나를 키우는 성장·시작의 힘",
    화: "나를 드러내는 열정·표현의 힘",
    토: "나를 받쳐 주는 안정·신뢰의 힘",
    금: "나를 다듬는 결단·원칙의 힘",
    수: "나를 흐르게 하는 지혜·유연의 힘",
  },
  wealth: {
    목: "새 수입원·판로를 키우는 힘",
    화: "사람과 기회로 돈이 움직이는 힘(소개·미팅이 견적·입금일과 연결되는 결)",
    토: "모은 돈을 지키는 힘(고정 수입·저축·장부를 먼저 잠그는 결)",
    금: "결단과 정산으로 결과를 맺는 힘",
    수: "흐름·타이밍으로 돈을 읽는 힘",
  },
  career: {
    목: "새 역할·배움을 키우는 힘",
    화: "보고·발표로 티 내는 힘",
    토: "조직 신뢰를 쌓는 힘",
    금: "성과를 마감·평가로 맺는 힘",
    수: "전략과 타이밍으로 자리를 고르는 힘",
  },
  business: {
    목: "사업 판을 키우는 힘",
    화: "홍보·영업으로 판을 밝히는 힘",
    토: "고정비·기반을 지키는 힘",
    금: "계약·정산으로 마감하는 힘",
    수: "시장 흐름을 읽는 힘",
  },
  marriage: {
    목: "관계를 키우고 돌보는 힘",
    화: "온기와 표현으로 가까운 힘",
    토: "생활·약속을 함께 지키는 힘",
    금: "기준과 선을 분명히 하는 힘",
    수: "감정을 유연하게 조율하는 힘",
  },
  compatibility: {
    목: "서로의 성장을 돕는 힘",
    화: "말과 온기로 맞추는 힘",
    토: "생활 리듬을 맞추는 힘",
    금: "역할·경계를 나누는 힘",
    수: "타이밍과 양보로 흐르는 힘",
  },
  children: {
    목: "아이를 키우고 가르치는 힘",
    화: "칭찬·표현으로 북돋는 힘",
    토: "안정된 돌봄의 힘",
    금: "규칙과 책임을 세우는 힘",
    수: "눈높이로 맞춰 주는 힘",
  },
  health: {
    목: "회복·스트레칭처럼 펴는 힘",
    화: "활력·온기를 고르게 하는 힘",
    토: "식사·안정을 지키는 힘",
    금: "정리·긴장 완화의 힘",
    수: "휴식·수분·유연함의 힘",
  },
  moving: {
    목: "새 터전을 키우는 힘",
    화: "집의 밝기·인기 동선의 힘",
    토: "집터·기반을 고르는 힘",
    금: "계약·서류로 마감하는 힘",
    수: "이동 타이밍을 보는 힘",
  },
  travel: {
    목: "여행·배움의 확장을 여는 힘",
    화: "사람과 풍경을 즐기는 힘",
    토: "일정·숙소를 안정시키는 힘",
    금: "경비·계획을 다잡는 힘",
    수: "동선과 타이밍을 흐르게 하는 힘",
  },
  year: {
    목: "한 해의 시작·확장을 여는 힘",
    화: "한 해의 표현·인연을 밝히는 힘",
    토: "한 해의 기반을 지키는 힘",
    금: "한 해의 성과를 마감하는 힘",
    수: "한 해의 흐름을 읽는 힘",
  },
  timing: {
    목: "이 달의 시작·확장 기운",
    화: "이 달의 표현·인연 기운",
    토: "이 달의 안정·정리 기운",
    금: "이 달의 결단·마감 기운",
    수: "이 달의 유연·조율 기운",
  },
};

const TEN_GOD_TOPIC_SHORT = {
  default: {
    비견: "나와 같은 동료·주체성의 힘",
    겁재: "승부욕과 돌파력",
    식신: "꾸준히 만들어내는 힘",
    상관: "재치와 언변으로 틀을 깨는 힘",
    편재: "큰 판과 기회를 굴리는 힘",
    정재: "성실하게 쌓는 재물 감각",
    편관: "책임감과 돌파력",
    정관: "원칙과 명예·질서의 힘",
    편인: "직관과 특수 통찰의 힘",
    정인: "배움과 인덕을 키우는 힘",
    일원: "나의 중심 기운",
  },
  wealth: {
    비견: "내 몫을 지키는 주체성",
    겁재: "경쟁·충동 지출에 주의할 승부욕",
    식신: "결과물로 수입을 만드는 힘",
    상관: "아이디어는 빠른데 지출도 빠른 힘",
    편재: "소개·거래로 돈이 움직이는 힘(들어오면 세금·예비를 먼저 떼는 결)",
    정재: "청구·정산으로 모으는 재물 감각",
    편관: "급한 일도 책임지고 끝내는 힘",
    정관: "세금·서류로 돈을 지키는 힘",
    편인: "남이 안 보는 자료에서 답을 찾는 힘",
    정인: "자격·문서가 나중에 돈이 되는 힘",
  },
  career: {
    비견: "동료와 역할을 나누는 힘",
    겁재: "경쟁이 센 자리의 승부욕",
    식신: "손기술·콘텐츠가 점수가 되는 힘",
    상관: "제안·발표가 눈에 띄는 힘",
    편재: "외부 미팅·영업이 열리는 힘",
    정재: "실무 정산·성과를 쌓는 감각",
    편관: "급한 보직·압박 업무를 뚫는 힘",
    정관: "지원·승진·정해진 절차의 힘",
    편인: "특수 분야·혼자 파는 기술",
    정인: "공부·자격·멘토가 자리를 여는 힘",
  },
};

/** 일간(천간+오행) 본성 — 쉬운 말 먼저 */
export const DAY_MASTER_NATURE = {
  갑목: "하늘로 뻗는 큰 나무처럼 곧게 자라는 본성",
  을목: "덩굴처럼 유연하게 기대어 자라는 본성",
  병화: "태양처럼 밝게 비추고 이끄는 본성",
  정화: "촛불처럼 따뜻하게 밝히는 본성",
  무토: "거대한 산과 대지처럼 묵직하고 믿음직스러운 본성",
  기토: "밭과 정원처럼 품고 가꾸는 본성",
  경금: "원석처럼 단단히 다듬고 가르는 본성",
  신금: "보석처럼 섬세하게 빛나는 본성",
  임수: "큰 강처럼 넓게 흐르는 본성",
  계수: "이슬·빗물처럼 스며드는 본성",
};

export const STRENGTH_EASY = {
  신강: "겉글자 개수 기준 밀 힘 쪽 표시",
  신약: "겉글자 개수 기준 채움 쪽 표시",
};

/** 구조 용어 — 쉬운 말(전문용어) */
export const STRUCT_GLOSS = {
  일간: "나의 중심 기운",
  용신: "지금 가장 필요한 기운",
  희신: "도움이 되는 기운",
  기신: "과하면 부담이 되는 기운",
  "12운성": "글자의 세기·단계",
  자미두수: "별자리로 성격을 보조해 읽는 방식",
  기문둔갑: "방위·동선으로 때를 보는 방식",
  주역: "선택의 태도를 한 줄로 짚는 방식",
  신강: STRENGTH_EASY.신강,
  신약: STRENGTH_EASY.신약,
};

const GENERAL = {
  목: "목(성장·시작·나무)",
  화: "화(열정·표현·불)",
  토: "토(안정·신뢰·땅)",
  금: "금(결단·정리·쇠)",
  수: "수(지혜·유연함·물)",
};

const MONEY = {
  목: "목(수입·판로를 여는 힘)",
  화: "화(기회·인연으로 돈이 움직이는 힘)",
  토: "토(저축·장부로 지키는 힘)",
  금: "금(계약·정산으로 마감하는 힘)",
  수: "수(현금 흐름·타이밍을 읽는 힘)",
};

/** 십신 10종 — 한자 뜻·비유·강점·주의 */
export const TEN_GOD_GLOSS = {
  비견: {
    hanja: "比肩",
    meaning: "어깨를 나란히 한다",
    short: "나와 같은 동료·주체성의 기운",
    detail:
      "나와 같은 동료처럼 어깨를 나란히 하는 기운으로, 주체성·독립심·자존심·수평적 태도를 상징합니다. 서양 점성학의 쌍둥이자리와는 다른 말입니다.",
    strength: "추진력과 뚝심",
    caution: "혼자 다 떠안아 지치거나 역할 분담이 모호하면 자존심 싸움이 나기 쉽습니다",
  },
  겁재: {
    hanja: "劫財",
    meaning: "재물을 다투며 돌파한다",
    short: "승부욕과 돌파력",
    detail: "경쟁자와 승부사의 기운으로, 목표를 향한 돌파력과 재치를 상징합니다.",
    strength: "위기 돌파와 승부욕",
    caution: "무리한 경쟁이나 충동 지출에 주의하세요",
  },
  식신: {
    hanja: "食神",
    meaning: "복을 먹여 기른다",
    short: "꾸준히 만들어내는 힘",
    detail: "복록과 표현·탐구의 기운으로, 한 우물을 깊게 파는 장인 정신과 여유를 상징합니다.",
    strength: "꾸준한 생산력과 온화한 매력",
    caution: "안주하거나 게을러지기 쉽습니다",
  },
  상관: {
    hanja: "傷官",
    meaning: "틀을 깨고 표현한다",
    short: "재치·언변·창의 기운",
    detail: "재치와 언변, 기존 틀을 깨는 창의력의 기운입니다.",
    strength: "뛰어난 순발력과 기획·표현력",
    caution: "직설적인 말투로 구설에 오르기 쉽습니다",
  },
  편재: {
    hanja: "偏財",
    meaning: "크게 흘러가는 재물",
    short: "사업·유통·큰 판의 기운",
    detail: "큰 판을 굴리는 사업가·유통·공간 감각의 기운입니다.",
    strength: "빠른 기회 포착과 대인 수완",
    caution: "들어오는 만큼 나가는 큰 지출 관리가 필요합니다",
  },
  정재: {
    hanja: "正財",
    meaning: "바르게 쌓는 재물",
    short: "성실하게 쌓는 재물 감각",
    detail: "꼼꼼하게 쌓아 올리는 안정적 재물과 성실함의 기운입니다.",
    strength: "알뜰한 자산 관리와 신뢰",
    caution: "지나친 계산이나 소심함에 주의하세요",
  },
  편관: {
    hanja: "偏官",
    meaning: "거친 책임·해결",
    short: "책임감과 돌파력",
    detail: "카리스마와 책임감, 어려운 난제를 해결하는 해결사의 기운입니다.",
    strength: "강한 결단력과 돌파력",
    caution: "과도한 스트레스와 압박감에 주의하세요",
  },
  정관: {
    hanja: "正官",
    meaning: "바른 질서·명예",
    short: "원칙·명예·신뢰 기운",
    detail: "원칙과 명예, 합리적인 질서와 신뢰의 기운입니다.",
    strength: "반듯한 조직 적응력과 사회적 신용",
    caution: "체면과 규칙에 얽매여 유연성이 부족해질 수 있습니다",
  },
  편인: {
    hanja: "偏印",
    meaning: "남다른 배움·직관",
    short: "직관·특수 통찰 기운",
    detail: "남다른 직관과 특수 분야 통찰력, 예술·기획 감각의 기운입니다.",
    strength: "독창적 아이디어와 눈치",
    caution: "생각이 너무 많아 실행이 늦어지기 쉽습니다",
  },
  정인: {
    hanja: "正印",
    meaning: "바르게 기르는 배움",
    short: "배움과 인덕을 키우는 힘",
    detail: "배움과 문서, 따뜻한 수용력과 윗사람 복의 기운입니다.",
    strength: "학습 능력과 인덕",
    caution: "의존심이나 결단 지연에 주의하세요",
  },
  일원: {
    hanja: "日主",
    meaning: "하루의 주인",
    short: "나의 중심 기운(일간)",
    detail: "사주의 중심인 나 자신(일간)을 가리킵니다.",
    strength: "자기 기준이 또렷해짐",
    caution: "기준만 세우고 실행이 없으면 공회전하기 쉽습니다",
  },
};

/** 12운성 */
export const DISHI_GLOSS = {
  장생: {
    hanja: "長生",
    meaning: "새로 태어남",
    short: "시작·희망이 붙는 호흡",
    detail: "기운이 막 피어나는 단계로, 새 일과 배움이 잘 붙습니다.",
    strength: "시작의 용기",
    caution: "끝내기 전에 또 벌리기 쉽습니다",
  },
  목욕: {
    hanja: "沐浴",
    meaning: "씻어 단장함",
    short: "매력·노출·예민한 호흡",
    detail: "씻고 단장하는 단계로, 매력과 관심은 커지지만 예민해지기 쉽습니다.",
    strength: "사람·표현의 매력",
    caution: "시선과 평가에 흔들리기 쉽습니다",
  },
  관대: {
    hanja: "冠帶",
    meaning: "관을 쓰고 띠를 두름",
    short: "단장·준비·격식의 호흡",
    detail: "차려입고 무대에 설 준비를 하는 단계입니다.",
    strength: "준비와 예의",
    caution: "겉치레에 힘을 빼앗길 수 있습니다",
  },
  건록: {
    hanja: "臨官",
    meaning: "자리에 나아가 녹을 받음",
    short: "실무·자리·녹봉의 호흡",
    detail: "실무 자리에 붙어 녹을 받는 단계로, 일과 책임이 또렷합니다.",
    strength: "실무 추진력",
    caution: "과로·과신을 조심하세요",
  },
  제왕: {
    hanja: "帝旺",
    meaning: "가장 왕성한 때",
    short: "정점·추진의 호흡",
    detail: "기운이 가장 센 정점입니다. 밀어붙이면 성과가 큽니다.",
    strength: "폭발적 추진",
    caution: "과속·독단을 조심하세요",
  },
  쇠: {
    hanja: "衰",
    meaning: "기운이 한풀 꺾임",
    short: "속도 조절의 호흡",
    detail: "정점 이후 한풀 꺾이는 단계로, 정리와 위임이 이득입니다.",
    strength: "선택과 집중",
    caution: "무리한 확장은 피하세요",
  },
  병: {
    hanja: "病",
    meaning: "앓으며 점검함",
    short: "점검·회복이 필요한 호흡",
    detail: "몸과 일을 점검해야 하는 단계입니다.",
    strength: "문제 조기 발견",
    caution: "방치하면 커집니다. 휴식·검진을 우선하세요",
  },
  사: {
    hanja: "死",
    meaning: "한 사이클이 끝남",
    short: "마무리·정리의 호흡",
    detail: "한 판이 끝나는 단계로, 마감·정리·이별이 주제입니다.",
    strength: "깔끔한 매듭",
    caution: "질질 끌면 소모만 큽니다",
  },
  묘: {
    hanja: "墓",
    meaning: "창고에 갈무리함",
    short: "저장·잠복의 호흡",
    detail: "창고에 넣어 두는 단계로, 쌓고 지키는 일이 맞습니다.",
    strength: "저축·자료 축적",
    caution: "너무 가두면 기회가 굳습니다",
  },
  절: {
    hanja: "絕",
    meaning: "끊기고 비움",
    short: "비움·전환의 호흡",
    detail: "끊고 비우는 단계로, 새 판을 위해 내려놓는 때입니다.",
    strength: "과감한 정리",
    caution: "감정적인 단절은 피하세요",
  },
  태: {
    hanja: "胎",
    meaning: "씨앗이 맺힘",
    short: "씨앗·구상의 호흡",
    detail: "아직 드러나지 않은 씨앗 단계로, 구상과 계획이 핵심입니다.",
    strength: "기획력",
    caution: "말만 많고 실행이 없을 수 있습니다",
  },
  양: {
    hanja: "養",
    meaning: "품어 기름",
    short: "양육·대기·회복의 호흡",
    detail: "품어 기르는 단계로, 대기와 회복·학습이 맞습니다.",
    strength: "인내와 준비",
    caution: "무기한 대기는 독이 됩니다. 기한을 정하세요",
  },
};

/** 신살·공망 */
export const SHENSHA_GLOSS = {
  문창: {
    hanja: "文昌",
    meaning: "글과 학문이 빛나는 별",
    short: "공부·서류·글의 복",
    detail: "공부·시험·서류·글이 붙기 쉬운 기운입니다.",
    strength: "학습·문서 성과",
    caution: "자료만 모으다 제출·발표를 미루지 마세요",
  },
  도화: {
    hanja: "桃花",
    meaning: "복숭아꽃처럼 사람을 끈다",
    short: "매력·소개·인연의 복",
    detail: "사람·매력·소개가 붙기 쉬운 기운입니다.",
    strength: "인맥과 호감",
    caution: "가벼운 만남이 오해로 번지지 않게 선을 지키세요",
  },
  역마: {
    hanja: "驛馬",
    meaning: "역참의 말처럼 달린다",
    short: "이동·출장·변화의 복",
    detail: "이동·출장·이사·이직이 붙기 쉬운 기운입니다.",
    strength: "환경 전환·확장",
    caution: "잦은 이동만으로 해결하려 하면 뿌리가 약해집니다",
  },
  공망: {
    hanja: "空亡",
    meaning: "비어 흔들리기 쉬운 자리",
    short: "약속이 느슨해지기 쉬운 자리",
    detail: "비어 있어 약속·계획이 느슨해지기 쉬운 자리입니다. 중요한 날짜는 문자로 한 번 더 확인하세요.",
    strength: "집착을 내려놓는 여유",
    caution: "확인·재약속 없이 넘기면 신뢰가 샌다",
  },
};

function glossOf(element, wealth) {
  if (wealth && MONEY[element]) return MONEY[element];
  return GENERAL[element] || element;
}

function alreadyTold(next, element, wealth) {
  if (element === "목" && next.startsWith("·어깨")) return true;
  const head = next.split(/[.]/)[0].slice(0, 48);
  if (wealth && element === "목" && head.includes("판로를 넓히는")) return true;
  if (wealth && element === "화" && head.includes("흐름을 살리는")) return true;
  if (wealth && element === "토" && head.includes("지켜 주는 그릇")) return true;
  if (element === "목" && head.includes("성장·시작")) return true;
  if (element === "화" && head.includes("열정·표현")) return true;
  if (element === "토" && head.includes("안정·신뢰")) return true;
  if (element === "금" && head.includes("결단·정리")) return true;
  if (element === "수" && head.includes("지혜·유연")) return true;
  return false;
}

/** 쉬운 말(전문용어) 형태 */
export function easyTerm(easy, term) {
  if (!term || term === "—") return easy || term || "—";
  if (!easy) return term;
  return `${easy}(${term})`;
}

/** 리포트 1회 생성 단위 — 오행 첫 등장 설명용 */
let firstWuxingSeen = new Set();
let glossedTerms = new Set();
let dayMasterSaid = false;
let strengthSaid = false;

export function resetPlainTermsState() {
  firstWuxingSeen = new Set();
  glossedTerms = new Set();
  dayMasterSaid = false;
  strengthSaid = false;
}

/** 목·화·토·금·수 첫 등장 시 쉬운 비유를 덧붙임 */
const WUXING_FIRST_HINT = {
  목: "나무·새싹처럼 자라고 뻗는 기운",
  화: "불·빛처럼 드러내고 연결하는 기운",
  토: "땅·그릇처럼 담고 버티는 기운",
  금: "쇠·칼처럼 다듬고 마감하는 기운",
  수: "물처럼 흐르고 스며드는 기운",
};

/** 신강/신약 → 일상어 우선 (리포트에서 첫 언급만 긴 설명) */
export function strengthPhrase(label) {
  const raw = String(label || "");
  if (raw.includes("신강")) {
    if (strengthSaid) return "신강";
    strengthSaid = true;
    return easyTerm(STRENGTH_EASY.신강, "신강");
  }
  if (raw.includes("신약")) {
    if (strengthSaid) return "신약";
    strengthSaid = true;
    return easyTerm(STRENGTH_EASY.신약, "신약");
  }
  return raw || "—";
}

/** 일간 갑목/무토 등 → 본성 일상어 우선 (리포트에서 첫 언급만 긴 설명) */
export function dayMasterPhrase(ko, el) {
  const key = `${ko || ""}${el || ""}`;
  if (dayMasterSaid) {
    return key ? `일간 ${key}` : "나의 중심 기운";
  }
  dayMasterSaid = true;
  const nature = DAY_MASTER_NATURE[key];
  if (nature) return easyTerm(nature, `일간 ${key}`);
  if (key) return easyTerm("나의 중심 기운", `일간 ${key}`);
  return "나의 중심 기운(일간)";
}

/** 오행 글자 → 주제별 쉬운 말(오행). 리포트에서 처음 나올 때만 짧은 비유를 덧붙입니다. */
const ELEMENT_HAN = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };

export function elementPhrase(el, topic = "default") {
  if (!el || el === "—") return "—";
  if (/[·,/\s]/.test(String(el)) && String(el).split(/[·,/\s]+/).filter(Boolean).length > 1) {
    return String(el)
      .split(/[·,/\s]+/)
      .filter((part) => part && part !== "—")
      .map((part) => elementPhrase(part, topic))
      .join("·");
  }
  const han = ELEMENT_HAN[el];
  if (!han) return el;
  if (!firstWuxingSeen.has(el)) {
    firstWuxingSeen.add(el);
    const hint = WUXING_FIRST_HINT[el] || "";
    return hint ? `${el}(${han} · ${hint})` : `${el}(${han})`;
  }
  return `${el}(${han})`;
}

/** 명식표·용신 칸 — 생활용어 치환 없이 오행 글자만 */
export function elementMarks(els) {
  return String(els || "")
    .split(/[·,/\s]+/)
    .filter((el) => el && el !== "—")
    .map((el) => (ELEMENT_HAN[el] ? `${el}(${ELEMENT_HAN[el]})` : el))
    .join("·") || "—";
}

export function favorBundlePhrase(els, topic = "default") {
  return String(els || "")
    .split(/[·,/\s]+/)
    .filter(Boolean)
    .map((el) => elementPhrase(el, topic))
    .join("·");
}

/** 도표·칩용 — 쉬운 말(용어) */
export function termChip(name) {
  if (!name || name === "—") return name || "—";
  if (STRENGTH_EASY[name]) return easyTerm(STRENGTH_EASY[name], name);
  if (STRUCT_GLOSS[name]) return easyTerm(STRUCT_GLOSS[name], name);
  const entry = TEN_GOD_GLOSS[name] || DISHI_GLOSS[name] || SHENSHA_GLOSS[name];
  if (!entry) return name;
  return easyTerm(entry.short, name);
}

/** 용어 가이드 표용 한 줄 요약 (명리 전용) */
export function termSummaryLine(name) {
  const entry = TEN_GOD_GLOSS[name] || DISHI_GLOSS[name] || SHENSHA_GLOSS[name];
  if (!entry) {
    if (STRENGTH_EASY[name]) return `${STRENGTH_EASY[name]}(${name})`;
    if (STRUCT_GLOSS[name]) return `${STRUCT_GLOSS[name]}(${name})`;
    return name;
  }
  return `${entry.short}(${name}·${entry.hanja}) · 강점 ${entry.strength} · 주의 ${entry.caution}`;
}

/**
 * 일반 서술 문장용.
 * 단독 오행·십신·12운성·신살 문자열 치환은 하지 않음
 * (할 수 있습니다 / 태도 / 사람 사이 등 오작동 방지).
 * 천간+오행(예: 갑목)만 안전하게 풀어 줍니다.
 */
export function easeSentence(text, { wealth = false } = {}) {
  if (!text || typeof text !== "string") return text;
  // 본문은 annotateMyungri가 쉬운 말(용어)로 처리. 여기서는 중복 치환만 피하고 원문 유지.
  if (wealth) {
    // wealth 전용 짧은 정리만 유지 (천간+오행, 괄호 밖)
    return String(text).replace(
      /([갑을병정무기경신임계])([목화토금수])(?!\()/g,
      (full, stem, element, offset, source) => {
        if (insideParens(source, offset)) return full;
        const next = source.slice(offset + full.length);
        if (alreadyTold(next, element, wealth)) return full;
        const gloss = glossOf(element, wealth);
        return gloss.startsWith(element) ? `${stem}${gloss}` : full;
      },
    );
  }
  return text;
}

export function easeLines(lines, options) {
  return (lines || []).map((line) => easeSentence(line, options));
}

function elementGloss(topic, element) {
  const map = ELEMENT_BY_TOPIC[topic] || ELEMENT_BY_TOPIC.default;
  return map[element] || ELEMENT_BY_TOPIC.default[element] || "";
}

function tenGodGloss(topic, name) {
  const base = TEN_GOD_TOPIC_SHORT.default || {};
  const extra = TEN_GOD_TOPIC_SHORT[topic] || {};
  return extra[name] || base[name] || TEN_GOD_GLOSS[name]?.short || "";
}

function insideParens(source, offset) {
  const before = source.slice(0, offset);
  return (before.match(/\(/g) || []).length > (before.match(/\)/g) || []).length;
}

/** 1글자 12운성 — 지지·별자리·국수와 글자가 겹침 */
const SINGLE_DISHI = new Set(["쇠", "병", "사", "묘", "절", "태", "양"]);

function nearHideStemContext(source, offset) {
  const before = source.slice(Math.max(0, offset - 28), offset);
  const after = source.slice(offset, offset + 10);
  if (/지장간|숨은\s*천간|천간/.test(before)) return true;
  if (/^\s*\([甲乙丙丁戊己庚辛壬癸]\)/.test(after)) return true;
  if (/[甲乙丙丁戊己庚辛壬癸]/.test(after.slice(0, 6))) return true;
  return false;
}

function nearBranchContext(source, offset) {
  const win = source.slice(Math.max(0, offset - 22), offset + 18);
  return /지지|월지|일지|년지|시지|간지|해묘미|인묘진|삼합|방합|卯|묘월|묘지/.test(win);
}

function nearWesternSignContext(source, offset) {
  const win = source.slice(Math.max(0, offset - 18), offset + 16);
  return /자리|별자리|점성|태양|상승|황도|달\s/.test(win);
}

function nearDishiContext(source, offset) {
  const win = source.slice(Math.max(0, offset - 28), offset + 18);
  return /12운성|운성|장생|목욕|관대|건록|제왕/.test(win);
}

function skipElementGloss(source, offset) {
  const rest = source.slice(offset + 1);
  const before = source.slice(Math.max(0, offset - 16), offset);
  if (/^\d국/.test(rest)) return true;
  if (/오행국|국수/.test(before)) return true;
  if (source[offset] === "화" && /^(성|과|록|권|기)(?![가-힣])/.test(rest)) return true;
  return false;
}

function replaceTermEasyFirst(out, term, gloss) {
  if (!term || !gloss) return out;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re =
    term.length >= 2
      ? new RegExp(`(?<![\\uac00-\\ud7a3(])${escaped}(?!\\()`, "g")
      : new RegExp(`(?<![\\uac00-\\ud7a3(])${escaped}(?![\\uac00-\\ud7a3(])`, "g");
  return out.replace(re, (match, offset, source) => {
    if (insideParens(source, offset)) return match;
    if (nearHideStemContext(source, offset)) return match;
    if (term === "신강" || term === "신약") {
      if (/^\s*후보/.test(source.slice(offset + term.length))) return match;
      const win = source.slice(Math.max(0, offset - 28), offset + term.length + 16);
      if (/여덟 글자|글자 개수|단정하지|분류됩니다/.test(win)) return match;
      if (/신강[·\/,]?\s*신약|신약[·\/,]?\s*신강/.test(source.slice(Math.max(0, offset - 4), offset + 8))) {
        return match;
      }
    }
    if (SINGLE_DISHI.has(term)) {
      if (nearBranchContext(source, offset)) return match;
      if (term === "양" && nearWesternSignContext(source, offset)) return match;
      if (!nearDishiContext(source, offset)) return match;
    }
    if (glossedTerms.has(term)) return match;
    glossedTerms.add(term);
    return easyTerm(gloss, term);
  });
}

/** 흔한 조사·오타·영문 혼입·기계적 표현만 교정 (전문 용어 뜻은 유지) */
export function polishReportKorean(text) {
  if (!text || typeof text !== "string") return text;
  return String(text)
    .replace(/사업가으로/g, "사업가로")
    .replace(/한글 자획로/g, "한글 자획으로")
    .replace(/자획로(?=[가-힣\s.,])/g, "자획으로")
    .replace(/관을 쓰고 띠를 Mand/gi, "관을 쓰고 띠를 두름")
    .replace(/띠를\s*Mand/gi, "띠를 두름")
    .replace(/으로 나눠 답합니다/g, "로 나눠 답합니다")
    .replace(/이어서\s*\d+/g, "이어서")
    .replace(/계산된 값만/g, "계산된 참고 지표만")
    .replace(/신년운세을/g, "신년운세를")
    .replace(/후보으로/g, "후보로")
    .replace(/(?<![가-힣])토을(?=[가-힣\s.,·])/g, "토를")
    .replace(/(?<![가-힣])화을(?=[가-힣\s.,·])/g, "화를")
    .replace(/([가-힣]*운세)을(?=[가-힣\s.,·])/g, "$1를")
    .replace(/개수\s*0로/g, "개수 0으로")
    .replace(/개수\s*([036])로(?=\s*동일)/g, "개수 $1으로")
    .replace(/말전\s*해이\s/g, "말전 해가 ")
    .replace(/말전\s*([가-힣]+)이\s+이어/g, (_, w) => {
      const last = w[w.length - 1];
      const code = last?.charCodeAt(0) ?? 0;
      const hasBatchim = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
      return `말전 ${w}${hasBatchim ? "이" : "가"} 이어`;
    })
    .replace(/말년\(61~이후세\)/g, "말년(61세 이후)")
    .replace(/초년\(1~30세\)와/g, "초년(1~30세)과")
    .replace(/중년\(31~60세\)와/g, "중년(31~60세)과")
    .replace(/말년\(61세 이후\)와/g, "말년(61세 이후)과")
    .replace(/생애 단계 ([^\s]+)와 겹칩니다/g, "생애 단계 $1과 겹칩니다")
    .replace(/평생 총운\s*[·・]\s*평생 총운/g, "평생 총운과 인생의 흐름")
    .replace(
      /([갑을병정무기경신임계][자축인묘진사오미신유술해])(은|는)(?=[가-힣\s.,·])/g,
      (_, gz) => {
        const last = gz[gz.length - 1];
        const code = last.charCodeAt(0);
        const hasBatchim = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
        return `${gz}${hasBatchim ? "은" : "는"}`;
      },
    )
    .replace(/천괴을/g, "천괴를")
    .replace(/인와 /g, "인과 ")
    .replace(/인와(?=[가-힣])/g, "인과")
    .replace(/진가(?=[가-힣\s.,·])/g, "진이")
    .replace(/축가(?=[가-힣\s.,·])/g, "축이")
    .replace(/양는(?=[가-힣\s.,·]|$)/g, "양은")
    .replace(/해은(?=[가-힣\s.,·]|$)/g, "해는")
    .replace(/자리은/g, "자리는")
    .replace(/궁는(?=[가-힣\s.,·]|$)/g, "궁은")
    .replace(/재백궁는/g, "재백궁은")
    .replace(/관록궁는/g, "관록궁은")
    .replace(/부처궁는/g, "부처궁은")
    .replace(/명궁는/g, "명궁은")
    .replace(/황소은/g, "황소는")
    .replace(/쌍둥이은/g, "쌍둥이는")
    .replace(/물병는(?=[가-힣\s.,·]|$)/g, "물병은")
    .replace(/사자은/g, "사자는")
    .replace(/게은(?=[가-힣\s.,·]|$)/g, "게는")
    .replace(/염소은/g, "염소는")
    .replace(/물고기은/g, "물고기는")
    .replace(/진는/g, "진은")
    .replace(/술는/g, "술은")
    .replace(/축는/g, "축은")
    .replace(/체질 온도/g, "기운의 세기")
    .replace(/결정의 체질이고/g, "판단을 고르는 바탕이고")
    .replace(/걱정이 체증이 되어/g, "걱정이 쌓여")
    .replace(/일거리가 붙을/g, "일거리가 생길")
    .replace(/일거리가 붙는/g, "일거리가 생기는")
    .replace(/용돈이 붙기/g, "용돈이 생기기")
    .replace(/같은 문장으로 읽지 마세요\.?/g, "앞 구간과 주제가 같으니, 이번 10년의 역할부터 나누어 보세요.")
    .replace(/의 본체입니다/g, "의 핵심입니다")
    .replace(/이 본체입니다/g, "이 핵심입니다")
    .replace(/부터 잠그세요/g, "부터 먼저 확인하세요")
    .replace(/같은 주에 잠그세요/g, "같은 주에 손대지 마세요")
    .replace(/문서로 잠그세요/g, "문서로 남기세요")
    .replace(/나가는 돈을 잠그/g, "나가는 돈을 먼저 줄이")
    .replace(/근거를 붙이세요/g, "근거를 한 줄 적으세요")
    .replace(/루틴에 붙이세요/g, "루틴에 적어 두세요")
    .replace(/한 줄 붙이세요/g, "한 줄 적어 두세요")
    .replace(/한 줄 덧붙이세요/g, "한 줄 적어 두세요")
    .replace(/하나에만 붙이세요/g, "하나만 지켜 보세요")
    .replace(/기록 하나를 붙이세요/g, "기록 하나를 남기세요")
    .replace(/대운·세운의 큰 온도/g, "대운·세운의 큰 흐름")
    .replace(/해별 온도는/g, "해별 흐름은")
    .replace(/연간 온도/g, "연간 흐름")
    .replace(/관계의 온도/g, "관계의 분위기")
    .replace(/인연의 온도/g, "인연의 분위기")
    .replace(/마음의 온도/g, "마음의 리듬")
    .replace(/생활의 온도/g, "생활의 리듬")
    .replace(/말투가 온도를/g, "말투가 분위기를")
    .replace(/온도를 지킵니다/g, "분위기를 지킵니다")
    .replace(/온도를 살피는/g, "분위기를 살피는")
    .replace(/카드의 온도/g, "카드의 흐름")
    .replace(/이 구간 온도\(/g, "이 구간 참고 지수(")
    .replace(/힘을 주는지의 온도로/g, "힘을 주는지의 세기로")
    .replace(/건강 약속/g, "병원·검진 일정")
    .replace(/새 투자는 열지 마세요/g, "새 투자 결정은 미루세요")
    .replace(/새 투자를 열/g, "새 투자를 결정")
    .replace(/손과 말로 결과물을 남기는/g, "설명하거나 정리하는")
    .replace(/가벼운 해/g, "부담이 덜한 해")
    .replace(/당장의 현금보다 간판/g, "당장의 현금보다 서류와 경험")
    .replace(/간판과 실력/g, "경험과 실력")
    .replace(/간판과 권리/g, "서류와 권리")
    .replace(/간판을 쌓으세요/g, "서류를 정리하세요")
    .replace(/입력하신 자리/g, "적어 주신 상황")
    .replace(/서양 교차/g, "서양 점성학 참고")
    .replace(/별자리 렌즈/g, "자미두수")
    .replace(/방위 렌즈/g, "방위 읽기")
    .replace(/선택의 렌즈/g, "선택의 태도")
    .replace(/역학 렌즈/g, "역학 읽기")
    .replace(/교차 렌즈/g, "함께 보기")
    .replace(/보는 렌즈로 보면/g, "보면")
    .replace(/동선 렌즈로 보면/g, "동선으로 보면")
    .replace(/주제의 렌즈/g, "주제의 관점")
    .replace(/이\s+보고서(?:는|를|가)/g, (m) => m.replace("이 보고서", "이 리포트"))
    .replace(/ mechan적인|기계적인 나열/g, "기계적인 나열")
    .replace(/되어\s+집니다/g, "됩니다")
    .replace(/되어집니다/g, "됩니다")
    .replace(/할수\s*있/g, "할 수 있")
    .replace(/할수있/g, "할 수 있")
    .replace(/을는/g, "을은")
    .replace(/월\)는/g, "월)은")
    .replace(/신축월는/g, "신축월은")
    .replace(/편인와/g, "편인과")
    .replace(/식신와/g, "식신과")
    .replace(/태양와/g, "태양과")
    .replace(/달와(?=[가-힣\s.,·])/g, "달과")
    .replace(/수성와/g, "수성과")
    .replace(/금성와/g, "금성과")
    .replace(/화성와/g, "화성과")
    .replace(/목성와/g, "목성과")
    .replace(/토성와/g, "토성과")
    .replace(/천왕성와/g, "천왕성과")
    .replace(/해왕성와/g, "해왕성과")
    .replace(/명왕성와/g, "명왕성과")
    .replace(/(\d{4}년 준비:\s*)\1+/g, "$1")
    .replace(/상품 판매·광고로 읽지 않습니다\.?/g, "판매를 늘리라는 뜻이 아닙니다.")
    .replace(/확장 문장은 사업 질문이 있을 때만 둡니다\.?/g, "지금 질문 범위에는 사업 확장을 넣지 않습니다.")
    .replace(/은퇴 여부는 입력·질문만 봅니다\.?/g, "은퇴는 적어 주신 상황으로만 읽습니다.")
    .replace(/은퇴 여부는 입력·질문만 보고 단정하지 않습니다\.?/g, "은퇴는 적어 주신 상황으로만 읽고, 나이만으로 단정하지 않습니다.")
    .replace(/직함은 나이로 단정하지 않습니다\.?/g, "직함·역할은 적어 주신 상황으로만 봅니다.")
    .replace(/프로그램 내부 작성 규칙이 노출된 문장\.?/g, "")
    .replace(/겁재이라/g, "겁재라")
    .replace(/됩니다\.입니다/g, "됩니다")
    .replace(/입니다\.입니다/g, "입니다")
    .replace(/(\d)를(?=[가-힣])/g, "$1을")
    .replace(/남는입니다/g, "남는 흐름입니다")
    .replace(/받는입니다/g, "받는 흐름입니다")
    .replace(/적는입니다/g, "적는 흐름입니다")
    .replace(/지키는입니다/g, "지키는 흐름입니다")
    .replace(/하는입니다/g, "하는 흐름입니다")
    .replace(/빠른입니다/g, "빠른 흐름입니다")
    .replace(/잠그는입니다/g, "잠그는 흐름입니다")
    .replace(/되는입니다/g, "되는 흐름입니다")
    .replace(/나는입니다/g, "나는 흐름입니다")
    .replace(/않됩니다/g, "않습니다")
    .replace(/되겠습니다/g, "됩니다")
    .replace(/\)\)+/g, ")")
    .replace(/화\(火\)은/g, "화(火)는")
    .replace(/토\(土\)은/g, "토(土)는")
    .replace(/금\(金\)는/g, "금(金)은")
    .replace(/목\(木\)는/g, "목(木)은")
    .replace(/수\(水\)은/g, "수(水)는")
    .replace(/화\(火\)과/g, "화(火)와")
    .replace(/토\(土\)과/g, "토(土)와")
    .replace(/금\(金\)와/g, "금(金)과")
    .replace(/목\(木\)와/g, "목(木)과")
    .replace(/수\(水\)과/g, "수(水)와")
    .replace(/화\(火\)을/g, "화(火)를")
    .replace(/토\(土\)을/g, "토(土)를")
    .replace(/금\(金\)를/g, "금(金)을")
    .replace(/목\(木\)를/g, "목(木)을")
    .replace(/수\(水\)을/g, "수(水)를")
    .replace(/천액성를/g, "천액성을")
    .replace(/삼분각는/g, "삼분각은")
    .replace(/육분각는/g, "육분각은")
    .replace(/대립각는/g, "대립각은")
    .replace(/합는(?=[가-힣\s.,·])/g, "합은")
    .replace(/풀이은/g, "풀이는")
    .replace(/환기과/g, "환기와")
    .replace(/인성로/g, "인성으로")
    .replace(/편인로/g, "편인으로")
    .replace(/정인로/g, "정인으로")
    .replace(/식신로/g, "식신으로")
    .replace(/상관로/g, "상관으로")
    .replace(/비견로/g, "비견으로")
    .replace(/정관로/g, "정관으로")
    .replace(/편관로/g, "편관으로")
    .replace(/형세 미구현/g, "형세(산·물)는 현장을 보지 않음")
    .replace(/이기 미구현/g, "이기(좌향)는 현장을 보지 않음")
    .replace(/과거 사건을 지어내지 않습니다\.?/g, "")
    .replace(/과거 사건을 사실처럼 만들지 않습니다\.?/g, "")
    .replace(/지나온 사건을 지어내지 않으며,?\s*/g, "")
    .replace(/가장 싼 개운/g, "부담이 가장 적은 조절")
    .replace(/나가는 구멍/g, "새는 지출")
    .replace(/구멍을 잠그/g, "새는 지출을 줄이")
    .replace(/잠그는 장부/g, "먼저 정리한 장부")
    .replace(/몸 리듬/g, "컨디션")
    .replace(/페이스를 낮출/g, "속도를 낮출")
    .replace(/페이스로 읽/g, "흐름으로 읽")
    .replace(/한 해 페이스/g, "한 해의 속도")
    .replace(/일의 페이스/g, "일의 속도")
    .replace(/생활 페이스/g, "생활 속도")
    .replace(/일 페이스/g, "일의 속도")
    .replace(/\s{2,}/g, " ");
}

/**
 * 제1~10부 본문용: 전문용어를 쉬운 말(용어) 형태로 바꿉니다.
 * 이미 괄호가 붙은 용어·한글 어절 중간(태도/할 수/병원 등)은 건드리지 않습니다.
 */
export function annotateMyungri(text, { topic = "default", wealth = false } = {}) {
  if (!text || typeof text !== "string") return text;
  const topicKey = wealth ? "wealth" : topic;
  let out = polishReportKorean(text);

  // 일간 갑목/무토 — 한 덩어리로 먼저
  out = out.replace(/(?<![\uac00-\ud7a3(])일간\s*([갑을병정무기경신임계][목화토금수])(?!\()/g, (_, key) =>
    dayMasterPhrase(key[0], key[1]),
  );

  // 구조 용어(긴 것 먼저) — 일간은 위에서 처리했으므로 단독만
  const structKeys = Object.keys(STRUCT_GLOSS)
    .filter((k) => k !== "일간")
    .sort((a, b) => b.length - a.length);
  for (const term of structKeys) {
    out = replaceTermEasyFirst(out, term, STRUCT_GLOSS[term]);
  }
  out = replaceTermEasyFirst(out, "일간", STRUCT_GLOSS.일간);

  const multi = [
    ...Object.keys(TEN_GOD_GLOSS).sort((a, b) => b.length - a.length),
    ...Object.keys(DISHI_GLOSS).sort((a, b) => b.length - a.length),
    ...Object.keys(SHENSHA_GLOSS).sort((a, b) => b.length - a.length),
  ];

  for (const term of multi) {
    const gloss =
      TEN_GOD_GLOSS[term] != null
        ? tenGodGloss(topicKey, term)
        : DISHI_GLOSS[term]?.short || SHENSHA_GLOSS[term]?.short || "";
    out = replaceTermEasyFirst(out, term, gloss);
  }

  // 일간 갑목/무토 등 — 본성 쉬운 말 먼저
  out = out.replace(/(?<![\uac00-\ud7a3(])([갑을병정무기경신임계][목화토금수])(?!\()/g, (full, _g, offset, source) => {
    if (typeof offset !== "number" || insideParens(source, offset)) return full;
    if (glossedTerms.has(full)) return full;
    const nature = DAY_MASTER_NATURE[full];
    const g = nature || elementGloss(topicKey, full[1]);
    if (!g) return full;
    glossedTerms.add(full);
    return easyTerm(g, full);
  });

  // "금 기운" → 쉬운 말(금) 기운 — 첫 등장은 짧은 비유 포함
  out = out.replace(/(?<![\uac00-\ud7a3(])([목화토금수])(?!\()(?=\s*기운)/g, (match, el, offset, source) => {
    if (insideParens(source, offset)) return match;
    if (skipElementGloss(source, offset)) return match;
    return elementPhrase(el, topicKey);
  });

  // "목 2 —" 단독 오행 표기. 토5국·화6국 등 자미 국수는 건드리지 않음
  out = out.replace(
    /(^|[·・、,/|\s]|—\s*)([목화토금수])(?!\()(?=\s*(?:\d|—|·|・|、|,|$))/gm,
    (full, pre, el, offset, source) => {
      if (typeof offset !== "number" || insideParens(source, offset + pre.length)) return full;
      if (skipElementGloss(source, offset + pre.length)) return full;
      return `${pre}${elementPhrase(el, topicKey)}`;
    },
  );

  // 옛 형식 용어(쉬운말) → 쉬운말(용어)로 한 번만 뒤집기
  out = out.replace(
    /(?<![\uac00-\ud7a3])(신강|신약|용신|희신|기신|편관|식신|정재|정인|겁재|비견|상관|편재|정관|편인|문창|도화|역마|공망|관대|장생|건록|제왕|자미두수|기문둔갑|주역)\(([^)]+)\)/g,
    (full, term, inner) => {
      if (inner.includes(term)) return full;
      if (STRUCT_GLOSS[term] && inner === STRUCT_GLOSS[term]) return full;
      // 괄호 안이 이미 쉬운 설명이면 앞뒤로 뒤집기
      if (inner.length >= 4) return easyTerm(inner, term);
      const gloss =
        STRUCT_GLOSS[term] ||
        tenGodGloss(topicKey, term) ||
        DISHI_GLOSS[term]?.short ||
        SHENSHA_GLOSS[term]?.short ||
        "";
      return gloss ? easyTerm(gloss, term) : full;
    },
  );

  return out;
}

/** 근거·요약 박스용 짧은 용어 안내 */
export function topicEvidenceGuide(topicId) {
  const guides = {
    origin:
      "이 장에서는 다섯 기운(목·화·토·금·수)과, 사람과 시기에 나타나는 역할·호흡을 쉬운 말로 먼저 읽습니다.",
    wealth:
      "오행을 모두 나열하기보다, 이번 분기에 도움이 되는 기운 하나에 초점을 두면 실천이 쉽습니다.",
    career:
      "직업 장에서는 자리·책임의 힘과 배움·실력을 드러내는 힘을 먼저 봅니다. 오행은 성과를 내는 방식을 보여 줍니다.",
    business:
      "사업 장에서는 판을 키우는 힘과 계약·시장 흐름을 다잡는 힘을 쉬운 말로 읽습니다.",
    marriage:
      "연애·결혼 장에서는 인연의 결(매력·소개·역할)을 쉬운 말로 풀고, 오행은 관계를 키우고 지키는 방식의 차이로 이해하면 됩니다.",
    compatibility:
      "궁합은 서로의 역할·기운이 맞을 때의 생활 리듬 힌트입니다. 점수보다 약속과 속도 맞추기가 먼저입니다.",
    children:
      "자녀 장에서는 아이를 키우는 힘과 가르침·돌봄의 힘을 쉬운 말로 읽습니다.",
    health:
      "건강 장에서는 오행의 치우침을 수면·식사·휴식 리듬의 참고로 읽고, 생활 속도 조절을 먼저 봅니다.",
    moving:
      "이사 장에서는 이동·문서의 신호와 집터·계약의 힘을 쉬운 말로 읽습니다.",
    travel:
      "여행 장에서는 이동의 복과 동선·확장을 돕는 힘을 쉬운 말로 풀어 줍니다.",
    year:
      "세운 장에서는 그해의 기운이 ‘올해 밀지, 기다릴지’를 가늠하는 참고가 됩니다.",
    timing:
      "월운 장에서는 이달의 호흡·결단·조율 타이밍을 짧게 번역합니다.",
    retirement:
      "이 장은 생활비·병원 일정·가족 리듬만 봅니다. 점수 높은 해를 대박으로 읽지 않습니다.",
    default:
      "이 장은 질문과 맞닿은 생활 리듬만 봅니다.",
  };
  return guides[topicId] || guides.default;
}

/** 명식에 실제로 등장하는 용어만 수집 (용어 가이드 페이지용) */
export function collectChartTerms(chart) {
  const gods = new Set();
  const dishi = new Set();
  const shensha = new Set();

  (chart?.pillars || []).forEach((pillar) => {
    if (pillar.shiShen && TEN_GOD_GLOSS[pillar.shiShen]) gods.add(pillar.shiShen);
    if (pillar.diShi && DISHI_GLOSS[pillar.diShi]) dishi.add(pillar.diShi);
    if (chart?.dayStem && pillar.zhi) {
      const branchGod = tenGod(chart.dayStem, mainStem(pillar.zhi));
      if (branchGod && TEN_GOD_GLOSS[branchGod]) gods.add(branchGod);
    }
  });
  if (chart?.monthGod && TEN_GOD_GLOSS[chart.monthGod]) gods.add(chart.monthGod);

  const specials = chart?.specials || {};
  if (specials.munchang) shensha.add("문창");
  if (specials.dohwa) shensha.add("도화");
  if (specials.yeokma) shensha.add("역마");
  if (chart?.xunKong) shensha.add("공망");

  return {
    gods: [...gods],
    dishi: [...dishi],
    shensha: [...shensha],
  };
}
