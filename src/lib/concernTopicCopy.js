/**
 * 질문 주제별 해석 문장.
 * 월운·세운의 십신·12운성·합충·점수 순위만 사용하고, 다른 주제의 월운 문장은 붙이지 않는다.
 * 점수 숫자·산출 과정은 고객 문장에 넣지 않는다.
 */

import { hasBatchim, tenGod } from "./ganzhi.js";
import { DAY_MASTER_NATURE, favorBundlePhrase } from "./plainTerms.js";
import { dayMasterLabel } from "./healthElementReading.js";
import { strengthLayerCopy } from "./mingliRefine.js";
import { careerAgeBand, resolveLifeSituation } from "./lifeSituation.js";
import { periodEncourage, polishCustomerCopy, scoreCounsel, withHonorific } from "./counselTone.js";

const ELEMENT_TOPIC = {
  health: "health",
  wealth: "wealth",
  business: "business",
  career: "career",
  stay: "career",
  study: "career",
  jobChange: "career",
  hiring: "career",
  promotion: "career",
  leave: "career",
  workplace: "career",
  retirement: "year",
  moving: "moving",
  children: "children",
  family: "marriage",
  marriage: "marriage",
  love: "marriage",
  compatibility: "compatibility",
  travel: "travel",
  nameology: "origin",
  general: "year",
};

const BAN = {
  health: /직장|이직|승진|면접|취업|퇴사|연봉|대출|상환|청구|장부|계약|서류|보증|매출|입금|미수|정산|투자|빚|성공|영업|회수/,
  stay: /대출|상환|청구|장부|보증|매출|입금|미수/,
  retirement: /면접|이직|승진|취업|퇴사|채용|광고|재고|모의고사|대출|상환|청구|장부|계약|서류|보증|매출/,
  children: /대출|상환|청구|장부|면접|승진|이직|취업|퇴사|매출|보증|서류/,
  family: /대출|상환|청구|장부|면접|승진|이직|취업|매출|보증|서류|자동결제|고정비/,
  marriage: /대출|상환|청구|장부|면접|승진|이직|취업|매출|보증|서류|자동결제|고정비|고정 지출|구독/,
  love: /대출|상환|청구|장부|면접|승진|이직|취업|매출|보증|서류|자동결제|고정비|고정 지출|구독/,
  compatibility: /대출|상환|청구|장부|면접|승진|이직|매출|서류|자동결제|고정비/,
  moving: /대출|상환|청구|장부|면접|승진|이직|질병|수명|수술/,
  study: /대출|상환|청구|장부|보증|매출|입금|퇴사|연봉/,
  travel: /대출|상환|청구|장부|면접|승진|매출/,
  wealth: /질병|수명|수술|발병/,
  business: /질병|수명|수술|발병|수면 리듬|건강운|월급|성과급|승진|입사지원|지원서|면접|연봉|합격|채용 공고|보직|성과 평가|업무 성과|상사/,
  career: /대출|상환|청구|장부|질병|수명|수술|생활비|부업|자동결제|고정비/,
  jobChange: /취업|합격|승진|채용|구직|대출|상환|청구|장부|질병|수명|수술/,
  hiring: /이직|승진|합격|대출|상환|청구|장부|질병|수명|수술|인수인계|퇴직|기존 직장|보직|연봉|송금|보증|생활비|입금|정산|투자|미수/,
  promotion: /이직|취업|합격|구직|채용|대출|상환|청구|장부|질병|수명|수술/,
  leave: /이직|취업|승진|합격|구직|채용|대출|상환|청구|장부|질병|수명|수술/,
  workplace: /이직|취업|승진|합격|구직|채용|대출|상환|청구|장부|질병|수명|수술/,
  seeker: /승진|맡은 일|사표|지금 자리|출근|연봉|송금|보증|생활비/,
  left: /승진|맡은 일|지금 자리|사표|출근|연봉|합격/,
  general: /대출|상환|청구|장부|보증|매출/,
};

const GOD = {
  health: {
    식신: "먹고 살피는 기운이라, 끼니를 거르지 않으면 하루가 덜 흔들립니다.",
    상관: "생각이 빨라 잠이 얕아질 수 있으니, 저녁에는 화면과 카페인을 줄이세요.",
    정재: "규칙을 지키기 쉬운 달입니다. 식사와 취침 시각을 같게 맞춰 보세요.",
    편재: "바깥 일정이 늘기 쉬우니, 움직인 날일수록 물을 챙기고 밤을 비우세요.",
    정관: "해야 할 일이 또렷한 달입니다. 할 일을 하나 줄여 잠잘 시간을 먼저 두세요.",
    편관: "압박이 올라오기 쉬운 달입니다. 숨이 가쁘면 일정을 하나 빼고 쉬세요.",
    정인: "돌보고 배우는 기운입니다. 정보를 많이 보기보다 일찍 잠드는 편이 맞습니다.",
    편인: "예민해지기 쉬운 달입니다. 혼자 쉬는 시간을 짧게라도 확보하세요.",
    비견: "내 페이스를 지키기 좋은 달입니다. 남에게 맞추느라 잠을 줄이지 마세요.",
    겁재: "기운이 새기 쉬운 달입니다. 과식보다 평소 식사량을 지키세요.",
  },
  wealth: {
    식신: "만든 결과가 수입으로 이어지기 쉬운 달입니다. 보여줄 결과 하나를 고르세요.",
    상관: "생각은 빠른데 쓰는 돈도 빠르니, 지출 전에 한 줄 적으세요.",
    정재: "성실히 모으는 기운입니다. 들어올 돈과 나갈 돈을 같은 메모에 적기 좋습니다.",
    편재: "소개와 바깥 기회에서 돈이 움직이기 쉬우니, 작은 거래부터 확인하세요.",
    정관: "공식 기한이 돈을 지켜 줍니다. 세금·보험 날짜를 먼저 보세요.",
    편관: "급한 일이 수입이 될 수 있으니, 금액과 역할을 글로 남기세요.",
    정인: "이미 가진 경험과 서류를 정리하면 작은 수입이 붙기 쉽습니다. 당장의 큰돈보다 준비를 쌓으세요.",
    편인: "혼자 살피는 쪽에서 답이 나옵니다. 서두르지 말고 한 가지 숫자만 확인하세요.",
    비견: "내 몫을 지키는 달입니다. 같이 쓰는 돈은 누구 몫인지 먼저 적으세요.",
    겁재: "빌려 주거나 충동으로 나가기 쉽습니다. 큰돈은 하루 묵히세요.",
  },
  business: {
    식신: "손님에게 보여줄 결과물을 만들기 좋은 달입니다. 크게 열기 전에 샘플 하나만 준비하세요.",
    상관: "아이디어는 빠른데 비용도 빨리 나갑니다. 고정비를 먼저 적으세요.",
    정재: "반복 수입이 가능한 구조를 숫자로 그려 보기 좋은 달입니다. 새 품목보다 팔릴 경로를 먼저 보세요.",
    편재: "거래처 소개가 붙기 쉽습니다. 한 곳만 끝까지 만나 보세요.",
    정관: "허가·계약·기한을 챙기면 자금이 덜 흔들립니다.",
    편관: "급한 주문이 들어올 수 있습니다. 맡을 범위와 납기를 먼저 적으세요.",
    정인: "배우며 준비하는 달입니다. 손익분기점 숫자를 맞춘 뒤, 준비한 확장을 한 가지씩 보시면 됩니다.",
    편인: "남이 안 보는 틈을 살피기 좋습니다. 유행보다 손익 숫자를 맞춘 뒤, 준비한 한 가지부터 열어 보세요.",
    비견: "내 몫과 나눌 일을 짧게 정해 두세요.",
    겁재: "보증이나 급하게 돈을 보태기 쉬운 달입니다. 같이 열기 전에 역할을 적으세요.",
  },
  career: {
    식신: "맡은 일의 결과물이 드러나기 쉬운 달입니다. 초안을 하나만 보여 주세요.",
    상관: "제안이 눈에 띄는 달입니다. 말투는 낮추고 근거를 붙이세요.",
    정재: "실적을 숫자로 남기기 좋은 달입니다. 한 줄 성과만 정리하세요.",
    편재: "바깥 미팅이 기회를 엽니다. 한 건만 끝까지 밀어 보세요.",
    정관: "정해진 절차와 기한이 힘을 받습니다. 보고 일정을 먼저 지키세요.",
    편관: "급한 업무가 붙기 쉽습니다. 권한과 마감을 먼저 확인하세요.",
    정인: "배우며 자리를 다지는 달입니다. 자료만 모으다 끝내지 마세요.",
    편인: "혼자 파는 기술이 맞는 달입니다. 한 사람에게만 먼저 보여 주세요.",
    비견: "동료와 역할을 나누면 속도가 납니다. 내 영역을 한 줄로 말해 두세요.",
    겁재: "경쟁이 센 달입니다. 새 자리보다 맡은 일을 지키는 쪽이 이득입니다.",
  },
  jobChange: {
    식신: "해 온 일을 짧게 정리해 두기 좋은 달입니다. 옮길 조건 하나만 적어 보세요.",
    상관: "하고 싶은 말이 많아집니다. 바로 결정하기보다 옮길 이유를 짧게 적어 보세요.",
    정재: "지금 일의 마감을 지키면서 다음 조건을 비교하기 좋은 달입니다.",
    편재: "바깥 이야기가 들어올 수 있습니다. 한 곳의 조건만 끝까지 확인하세요.",
    정관: "절차와 기한을 맞추기 좋은 달입니다. 인수인계 목록을 먼저 적어 두세요.",
    편관: "급한 일정이 겹칠 수 있습니다. 옮길 날짜와 지금 마감을 같은 주에 몰지 마세요.",
    정인: "자료를 모으며 준비하기 좋은 달입니다. 모은 조건 중 하나만 비교하세요.",
    편인: "혼자 조건을 따져 보기 좋은 달입니다. 소문만 듣고 결정하지 마세요.",
    비견: "주변과 역할을 나누기 좋은 달입니다. 내가 넘길 일과 가져갈 일을 적어 보세요.",
    겁재: "비교가 커지기 쉬운 달입니다. 남의 이동 소식보다 내 조건만 보세요.",
  },
  hiring: {
    식신: "이력서에 적을 경험·실습·학업을 한 장으로 정리하기 좋은 달입니다.",
    상관: "말이 앞서기 쉽습니다. 지원서 문장과 자기소개만 짧게 다듬으세요.",
    정재: "채용공고의 조건과 내 경력을 숫자로 비교하기 좋은 달입니다.",
    편재: "소개가 들어올 수 있습니다. 면접 일정을 잡고 이야기를 들어 보세요.",
    정관: "서류 제출 기한을 지키기 좋은 달입니다. 자격·증명 서류 하나만 먼저 챙기세요.",
    편관: "면접 일정이 몰릴 수 있습니다. 같은 날에 겹치지 않게 두세요.",
    정인: "필요한 자격과 빠진 서류를 채우기 좋은 달입니다.",
    편인: "혼자 공고를 비교하기 좋은 달입니다. 조건이 맞는 곳에는 자신 있게 지원해 보세요.",
    비견: "같이 취업을 준비하는 사람과 역할을 나누기 좋은 달입니다.",
    겁재: "이력서와 면접 준비를 다듬은 뒤, 관심 공고에 적극 지원해 보세요.",
  },
  promotion: {
    식신: "해 온 일의 결과가 보이기 쉬운 달입니다. 성과 한 줄을 남겨 두세요.",
    상관: "제안이 눈에 띕니다. 말보다 근거가 되는 기록 하나를 붙이세요.",
    정재: "맡은 범위를 숫자로 정리하기 좋은 달입니다.",
    편재: "바깥 일정 속에서도 본업의 마감을 먼저 지키세요.",
    정관: "평가 절차와 기한을 맞추기 좋은 달입니다. 보고 날짜를 먼저 확인하세요.",
    편관: "급한 일이 붙을 수 있습니다. 맡을 범위와 마감을 먼저 적으세요.",
    정인: "부족한 부분을 배우며 채우기 좋은 달입니다.",
    편인: "혼자 기록을 다시 보기 좋은 달입니다. 남의 평가만 기다리지 마세요.",
    비견: "동료와 역할을 나누기 좋은 달입니다. 내 몫을 한 줄로 말해 두세요.",
    겁재: "비교가 커지기 쉬운 달입니다. 다른 사람보다 내가 맡은 일만 정리하세요.",
  },
  leave: {
    식신: "남은 일을 짧게 정리해 두기 좋은 달입니다.",
    상관: "마음이 급해질 수 있습니다. 그만둘 날짜보다 넘길 일 목록을 먼저 적으세요.",
    정재: "마지막 급여와 정산 날짜를 확인하기 좋은 달입니다.",
    편재: "바깥 일정이 생겨도, 넘길 일의 마감을 먼저 지키세요.",
    정관: "퇴사 절차와 서류 기한을 맞추기 좋은 달입니다.",
    편관: "급한 요청이 겹칠 수 있습니다. 맡을 일과 넘길 일을 나누세요.",
    정인: "필요한 서류를 챙겨 두기 좋은 달입니다.",
    편인: "혼자 남은 일정을 점검하기 좋은 달입니다.",
    비견: "동료에게 넘길 일을 나누기 좋은 달입니다.",
    겁재: "말이 새기 쉬운 달입니다. 결정은 가까운 사람과만 짧게 나누세요.",
  },
  workplace: {
    식신: "이번 주 업무 성과가 드러나기 쉬운 달입니다. 상사에게 보여줄 결과 하나만 남기세요.",
    상관: "직장 안에서 하고 싶은 말이 많아집니다. 동료와의 오해는 오늘 마감할 업무부터 적으면 줄어듭니다.",
    정재: "업무 평가에 쓸 기록을 남기기 좋은 달입니다. 맡은 일의 성과를 한 줄로 정리하세요.",
    편재: "바깥 미팅이 늘어도 직장 생활의 안정은 본업 마감에서 나옵니다.",
    정관: "상사와 절차가 힘을 받는 달입니다. 보고 기한과 평가 일정을 먼저 지키세요.",
    편관: "급한 지시가 붙기 쉽습니다. 권한과 마감을 확인하고 동료와 나눌 일을 정하세요.",
    정인: "직장에서 필요한 기술을 배우며 자리를 다지기 좋은 달입니다.",
    편인: "혼자 맡은 범위를 다시 보기 좋은 달입니다. 평가 전에 내 업무 경계를 적어 두세요.",
    비견: "동료와 역할을 나누면 직장 생활이 덜 벅찹니다. 내 몫을 한 줄로 말해 두세요.",
    겁재: "비교와 경쟁이 커지기 쉽습니다. 새 일보다 맡은 성과와 인간관계부터 지키세요.",
  },
  stay: {
    식신: "지금 맡은 일의 결과만 차분히 보여 주면 자리가 덜 흔들립니다.",
    상관: "하고 싶은 말이 많으니, 사직보다 맡은 일의 마감부터 적으세요.",
    정재: "꾸준히 맡은 일을 기록하기 좋은 달입니다. 성과 한 줄을 남겨 두세요.",
    편재: "바깥 일정이 늘어도, 본업의 마감을 먼저 지키면 남기가 편합니다.",
    정관: "조직의 절차를 지키는 달입니다. 평가 전에 맡은 범위를 확인해 두세요.",
    편관: "압박 업무가 붙기 쉽습니다. 그만두기보다 업무 하나를 줄일 수 있는지 보세요.",
    정인: "배우며 자리를 지키는 달입니다. 새 지원보다 지금 일의 숙련을 쌓으세요.",
    편인: "혼자 처리하는 일이 많은 달입니다. 도움을 받을 일을 하나 적으세요.",
    비견: "동료와 양을 나누면 계속 다니기가 덜 벅찹니다.",
    겁재: "비교가 커지기 쉬운 달입니다. 사표보다 내 일의 경계를 다시 적으세요.",
  },
  retirement: {
    식신: "먹고 만드는 여유를 두기 좋은 달입니다. 하루 한 끼와 취미 시간을 지키세요.",
    상관: "생각이 많아지니, 새 일보다 산책과 낮잠의 길이를 먼저 정하세요.",
    정재: "생활비를 규칙적으로 보기 좋은 달입니다. 한 달 치만 적으세요.",
    편재: "사람 만나는 자리가 늘기 쉽습니다. 약속은 일주일에 하나만 잡으세요.",
    정관: "하루 순서를 정해 두면 마음이 편합니다. 아침 일과 하나만 고정하세요.",
    편관: "의무가 무겁게 느껴질 수 있습니다. 부탁은 하나 거절해도 됩니다.",
    정인: "돌봄과 배움이 있는 달입니다. 정보를 많이 보기보다 일찍 쉬세요.",
    편인: "혼자 있고 싶은 달입니다. 단톡보다 조용한 시간을 확보하세요.",
    비견: "비슷한 처지의 사람과 걷기 좋은 달입니다. 비교 말은 줄이세요.",
    겁재: "충동 지출이나 부탁이 늘기 쉽습니다. 큰 약속은 하루 미루세요.",
  },
  children: {
    식신: "같이 먹고 노는 시간이 관계를 살립니다. 끼니 하나를 같이 잡으세요.",
    상관: "잔소리가 되기 쉬운 달입니다. 조언은 한 가지로 줄이세요.",
    정재: "생활 규칙을 같이 지키기 좋은 달입니다. 약속은 하나만 정하세요.",
    편재: "밖에서 겪은 이야기를 듣기 좋은 달입니다. 먼저 물어보세요.",
    정관: "규칙을 말하기 쉬운 달입니다. 훈계 전에 오늘 일을 먼저 들으세요.",
    편관: "다그침이 나오기 쉽습니다. 화난 말은 하루 미루세요.",
    정인: "돌보는 마음이 커지는 달입니다. 대신 해 주기보다 옆에 있어 주세요.",
    편인: "자녀도 혼자만의 시간이 필요합니다. 참견을 하나 줄이세요.",
    비견: "친구처럼 나란히 있기 좋은 달입니다. 비교하지 마세요.",
    겁재: "서운함이 커지기 쉽습니다. 편을 들기 전에 사실을 들으세요.",
  },
  family: {
    식신: "함께 먹는 자리가 부부 사이를 부드럽게 합니다. 짧은 식사를 먼저 잡으세요.",
    상관: "솔직한 말이 탓으로 들릴 수 있습니다. 한 가지 말만 하고 멈추세요.",
    정재: "생활 약속을 맞추기 좋은 달입니다. 이번 주 일정 하나만 같이 적으세요.",
    편재: "바깥 모임이 늘기 쉽습니다. 둘만의 시간을 먼저 남겨 두세요.",
    정관: "역할을 분명히 하면 갈등이 줄어듭니다. 누가 할 일인지 한 줄로 적으세요.",
    편관: "압박이 말로 나오기 쉽습니다. 중요한 이야기는 감정이 식은 뒤에 하세요.",
    정인: "돌보는 말이 힘이 됩니다. 지적 전에 감사를 한 마디 하세요.",
    편인: "혼자 있고 싶은 날이 있습니다. 그 시간을 허락해 주세요.",
    비견: "같은 편이라는 느낌이 필요한 달입니다. 비교 말은 줄이세요.",
    겁재: "서운함이 쌓이기 쉽습니다. 사실부터 짧게 확인하세요.",
  },
  marriage: {
    식신: "함께 먹는 자리가 혼담과 생활을 부드럽게 합니다.",
    상관: "말이 빠르면 오해가 됩니다. 한 가지 질문만 하고 들으세요.",
    정재: "생활 약속을 지키기 좋은 달입니다. 다음 만남의 날짜를 적으세요.",
    편재: "소개와 모임에서 인연이 움직이기 쉽습니다. 다음 약속을 그 자리에서 정하세요.",
    정관: "예의를 지키면 이야기가 편해집니다. 시간과 호칭을 맞추세요.",
    편관: "압박이 말로 나옵니다. 중요한 이야기는 하루 미루세요.",
    정인: "도와주는 사람이 붙기 쉽습니다. 감사와 다음 일정을 분명히 하세요.",
    편인: "혼자 생각하고 싶은 달입니다. 답을 재촉하지 마세요.",
    비견: "비슷한 속도로 걷기 좋은 달입니다. 비교하지 마세요.",
    겁재: "서운함이 커지기 쉽습니다. 사실부터 들으세요.",
  },
  love: {
    식신: "같이 먹고 걷는 시간이 마음을 보여 주기 좋습니다.",
    상관: "속마음이 지적처럼 들릴 수 있습니다. 짧게 말하고 들으세요.",
    정재: "다음 약속의 날짜를 정하기 좋은 달입니다.",
    편재: "새로운 만남이 붙기 쉽습니다. 한 사람에게 집중해 보세요.",
    정관: "예의와 시간을 지키면 호감이 오래갑니다.",
    편관: "조급함이 말로 나옵니다. 확인 질문은 하루 미루세요.",
    정인: "서로를 돌보는 말이 힘이 됩니다.",
    편인: "연락이 줄어도 바로 단정하지 말고, 짧은 안부를 하나 남기세요.",
    비견: "친구처럼 편한 대화가 맞는 달입니다.",
    겁재: "비교와 질투가 커지기 쉬우니, 사실부터 확인하세요.",
  },
  moving: {
    식신: "짐 목록을 차근히 만들기 좋은 달입니다.",
    상관: "서두르면 빼먹는 짐이 생깁니다. 목록을 한 번 더 보세요.",
    정재: "지금 집의 불편과 다음 집의 조건을 적어 두기 좋습니다.",
    편재: "바깥으로 집을 보러 다니기 쉬운 달입니다. 하루에 한 곳만 보세요.",
    정관: "일정과 절차를 정리하기 좋은 달입니다. 보는 날과 정하는 날을 나누세요.",
    편관: "급히 옮기라는 말이 있을 수 있습니다. 하루 묵히고 결정하세요.",
    정인: "정보를 모으는 달입니다. 바로 짐 싸기보다 조건을 비교하세요.",
    편인: "혼자 조용히 정리하기 좋은 달입니다. 버릴 것과 가져갈 것을 나누세요.",
    비견: "가족과 역할을 나누면 이사가 덜 벅찹니다.",
    겁재: "충동으로 집을 정하기 쉽습니다. 당일 결정은 미루세요.",
  },
  study: {
    식신: "한 단원을 끝까지 소화하기 좋은 달입니다.",
    상관: "문제 풀이는 빠른데 실수도 많습니다. 오답을 같은 날 다시 보세요.",
    정재: "매일 같은 분량을 지키기 좋은 달입니다.",
    편재: "학원·스터디처럼 바깥 공부가 도움이 됩니다. 한 곳만 끝까지 가세요.",
    정관: "기한과 접수 절차를 챙기면 흔들리지 않습니다. 범위는 줄이세요.",
    편관: "압박 모의고사가 있는 달입니다. 틀린 문제만 다시 보세요.",
    정인: "개념을 이해하며 쌓기 좋은 달입니다. 진도만 쫓지 마세요.",
    편인: "혼자 파고드는 공부가 맞습니다. 한 과목만 깊게 보세요.",
    비견: "같이 공부하면 속도가 납니다. 범위는 미리 나누세요.",
    겁재: "남과 비교하며 진도를 늘리기 쉽습니다. 오늘 분량만 지키세요.",
  },
  travel: {
    식신: "먹고 걷는 짧은 일정에 힘이 실립니다.",
    상관: "일정을 많이 넣으면 지칩니다. 한 곳만 보세요.",
    정재: "경비와 동선을 정리하기 좋은 달입니다.",
    편재: "떠나기 쉬운 달입니다. 목적 하나만 정하세요.",
    정관: "예약 기한을 지키면 편합니다.",
    편관: "일정이 빡빡해지기 쉽습니다. 이동 날을 하루 비우세요.",
    정인: "자료를 보고 고르기 좋은 달입니다. 바로 떠나기보다 계획을 다듬으세요.",
    편인: "사람 많은 곳보다 조용한 곳이 맞습니다.",
    비견: "동행과 역할을 나누면 편합니다.",
    겁재: "즉흥 지출이 늘기 쉬우니 경비 상한을 적으세요.",
  },
  general: {
    식신: "한 가지를 끝까지 하기 좋은 달입니다.",
    상관: "벌리기보다 이미 시작한 것을 정리하세요.",
    정재: "규칙을 지키기 좋은 달입니다.",
    편재: "바깥 일정이 늘기 쉬우니 우선순위 하나만 정하세요.",
    정관: "기한을 지키면 마음이 편합니다.",
    편관: "급한 일이 겹치기 쉬우니 하나를 빼세요.",
    정인: "배우며 정리하기 좋은 달입니다.",
    편인: "혼자 생각하는 시간이 필요합니다.",
    비견: "도움을 나누면 덜 지칩니다.",
    겁재: "충동으로 결정하기 쉬우니 하루 미루세요.",
  },
};

GOD.compatibility = GOD.family;
GOD.nameology = GOD.general;

const REL = {
  합: "내 자리와 이 달이 맞물려, 정한 것을 지키기 쉽습니다.",
  충: "내 자리와 이 달이 부딪혀 일정이 겹치기 쉬우니, 하나를 빼는 편이 맞습니다.",
  원진: "서운함이 남기 쉬우니, 중요한 말은 짧게 하세요.",
  해: "거슬림이 있을 수 있으니, 밤 약속은 줄이세요.",
  파: "흐름이 흩어지기 쉬우니, 이미 정한 것만 지키세요.",
  형: "긴장이 올라오기 쉬우니, 한 템포 늦추세요.",
};

const REL_VOICE = {
  해: {
    wealth: "말과 금액이 어긋나기 쉬우니, 돈 약속은 글로 남기세요.",
    retirement: "마음이 불편하면 저녁 모임은 하나만 남기세요.",
    health: "거슬림이 있으면 밤 일정을 줄이고 수면을 지키세요.",
    career: "거슬림이 있으면 저녁 업무 약속을 하루 미루세요.",
  },
};

const PRACTICE = {
  health: {
    open: [
      "이 달에는 취침 시각을 고정해 보세요.",
      "이 달에는 가벼운 걷기를 숨이 차지 않는 속도로 정해 보세요.",
      "이 달에는 저녁 식사를 과하지 않게 맞춰 보세요.",
    ],
    slow: [
      "이 달에는 새 운동보다 쉬는 날을 달력에 먼저 표시하세요.",
      "이 달에는 밤샘과 과한 일정을 하루 미루세요.",
      "이 달에는 수면 길이를 먼저 지키고 일정을 하나 빼세요.",
    ],
    mid: [
      "이 달에는 지금 지키는 식사 시각만 확인하세요.",
      "이 달에는 저녁 화면 시간을 조금 줄여 보세요.",
      "이 달에는 목과 어깨를 짧게 풀어 주는 시간을 두세요.",
    ],
  },
  wealth: {
    open: [
      "이 달에는 들어올 돈의 날짜를 확인하고, 같은 주에 청구할 일을 하나만 적으세요.",
      "이 달에는 미뤄 둔 정산이 있으면 날짜를 잡으세요.",
      "이 달에는 구독·자동이체 중 안 쓰는 항목 하나만 끄세요.",
    ],
    slow: [
      "이 달에는 새 빚보다 이미 갚는 금액을 확인하세요.",
      "이 달에는 보증과 큰 송금을 하루 미루세요.",
      "이 달에는 충동 구매 전에 하루 묵혀 보세요.",
    ],
    mid: [
      "이 달에는 이번 달 생활비 한도만 다시 보세요.",
      "이 달에는 통장에서 나간 돈 하나만 확인하세요.",
      "이 달에는 새 투자 결정보다 이번 달 생활비부터 적으세요.",
    ],
  },
  business: {
    open: [
      "이 달에는 거래처 한 곳과 고정비를 같이 적어 보세요.",
      "이 달에는 고객 한 명·매출 한 건이 손익분기점에 얼마나 남는지 숫자로 보세요.",
      "이 달에는 팔 수 있는 것 하나만 끝까지 준비하세요. 손님이 반응하는 지점을 보면 다음 한 걸음이 분명해집니다.",
    ],
    slow: [
      "이 달에는 고정비와 이미 받은 일을 정리한 뒤, 준비한 거래처 한 곳과 맞춰 보세요.",
      "이 달에는 나가는 돈을 한 줄 점검하고, 준비한 매출 목표는 현실 숫자와 맞춰 보세요.",
      "이 달에는 손익분기점 숫자를 맞춘 뒤, 동업·광고는 한 가지만 준비해 보세요.",
    ],
    mid: [
      "이 달에는 거래처·고객·고정비를 한 장에 맞춰 보세요.",
      "이 달에는 들어온 매출과 나갈 돈을 같은 주에 몰지 마세요.",
      "이 달에는 확장보다 지금 팔리는 것을 유지하세요. 고정비를 맞추면 운영이 한결 안정됩니다.",
    ],
  },
  stay: {
    open: [
      "이 달에는 맡은 일과 성과를 한 줄로 남겨 두면 남기가 덜 흔들립니다.",
      "이 달에는 계속 다닐 조건을 하나만 적어 보세요.",
      "이 달에는 본업의 마감을 먼저 지키세요.",
    ],
    slow: [
      "이 달에는 사표를 쓰기보다 부담되는 업무 하나를 줄여 보세요.",
      "이 달에는 새 지원보다 지금 자리의 범위를 정리하세요.",
      "이 달에는 그만둘지 결정하지 말고, 이번 주 할 일만 적으세요.",
    ],
    mid: [
      "이 달에는 맡은 일의 경계만 다시 확인하세요.",
      "이 달에는 동료와 나눌 일 하나를 정하세요.",
      "이 달에는 평가 전에 해 온 일을 한 줄로 정리하세요.",
    ],
  },
  jobChangeAway: {
    open: [
      "이 달에는 옮기고 싶은 조건 하나만 적어 보세요.",
      "이 달에는 관심 있는 곳 한 곳의 조건만 비교해 보세요.",
      "이 달에는 해 온 일을 짧게 정리해 두세요.",
    ],
    slow: [
      "이 달에는 바로 옮기겠다고 정하기보다 원하는 조건 한 줄만 다시 보세요.",
      "이 달에는 여러 곳을 동시에 알아보지 마세요.",
      "이 달에는 큰 결정을 하루 미루세요.",
    ],
    mid: [
      "이 달에는 옮기고 싶은 이유를 한 줄로 적어 보세요.",
      "이 달에는 주변 소식보다 내가 원하는 조건만 확인하세요.",
      "이 달에는 다음 준비 중 하나만 진행하세요.",
    ],
  },
  jobChange: {
    open: [
      "이 달에는 옮길 조건 하나와 지금 일의 인수인계 목록을 적어 보세요.",
      "이 달에는 관심 있는 곳 한 곳의 조건만 비교해 보세요.",
      "이 달에는 지금 마감을 지키면서 옮길 시기를 달력에만 표시해 보세요.",
    ],
    slow: [
      "이 달에는 바로 옮기겠다고 정하기보다 지금 맡은 일을 마무리하세요.",
      "이 달에는 여러 곳을 동시에 알아보기보다 조건 한 줄만 다시 보세요.",
      "이 달에는 큰 결정을 하루 미루고, 넘길 일만 적어 두세요.",
    ],
    mid: [
      "이 달에는 지금 하는 일과 옮기고 싶은 이유를 각각 한 줄로 적어 보세요.",
      "이 달에는 주변 소식보다 내가 원하는 조건만 확인하세요.",
      "이 달에는 이번 주 마감과 다음 준비 중 하나만 진행하세요.",
    ],
  },
  hiring: {
    open: [
      "이 달에는 관심 공고의 이력서와 자기소개서를 맞춰 다듬고 지원해 보세요.",
      "이 달에는 경력·자격·포트폴리오를 한 장으로 정리해 두세요.",
      "이 달에는 면접 약속을 잡고 자신 있게 준비해 보세요.",
    ],
    slow: [
      "이 달에는 이력서와 빠진 자격을 보완한 뒤, 관심 공고에 꾸준히 지원해 보세요.",
      "이 달에는 면접 일정을 정리하고 준비에 집중해 보세요.",
      "이 달에는 면접에서 막힌 질문을 보완하고 다음 지원에도 도전해 보세요.",
    ],
    mid: [
      "이 달에는 채용공고 조건과 내 경력을 한 줄로 맞춰 보세요.",
      "이 달에는 소개와 지원을 함께 준비하며 적극 도전해 보세요.",
      "이 달에는 자격 준비와 서류 목록을 확인하고 지원을 이어 가세요.",
    ],
  },
  promotion: {
    open: [
      "이 달에는 맡은 일의 성과를 한 줄로 남겨 두세요.",
      "이 달에는 보고할 내용 하나만 짧게 정리하세요.",
      "이 달에는 다음 역할을 맡을 준비가 된 일 하나를 보여 주세요.",
    ],
    slow: [
      "이 달에는 결과를 서두르기보다 맡은 일의 기록을 다시 보세요.",
      "이 달에는 새 일을 벌리기보다 지금 마감을 지키세요.",
      "이 달에는 비교보다 내가 한 일만 정리하세요.",
    ],
    mid: [
      "이 달에는 이번 주 성과 하나만 메모해 두세요.",
      "이 달에는 맡은 범위가 어디까지인지 다시 확인하세요.",
      "이 달에는 동료와 나눌 일 하나를 정하세요.",
    ],
  },
  leave: {
    open: [
      "이 달에는 넘길 일과 챙길 서류를 목록으로 적어 보세요.",
      "이 달에는 마지막 정산 날짜를 달력에 표시해 보세요.",
      "이 달에는 그만둔 뒤 첫 주에 할 일 하나만 정해 보세요.",
    ],
    slow: [
      "이 달에는 바로 결정하기보다 넘길 일부터 정리하세요.",
      "이 달에는 큰 지출과 큰 결정을 하루 미루세요.",
      "이 달에는 새 일정보다 숨 고를 시간을 먼저 비우세요.",
    ],
    mid: [
      "이 달에는 남은 일정과 생활비만 점검하세요.",
      "이 달에는 동료에게 넘길 일 하나를 적어 두세요.",
      "이 달에는 하루 순서만 다시 맞춰 보세요.",
    ],
  },
  workplace: {
    open: [
      "이 달에는 이번 주 업무 성과 하나를 상사에게 보여 주세요.",
      "이 달에는 맡은 일의 범위와 평가 포인트를 한 줄로 정리해 보세요.",
      "이 달에는 동료와 나눌 일 하나를 정해 직장 내 호흡을 맞춰 보세요.",
    ],
    slow: [
      "이 달에는 새 일을 받기보다 맡은 성과부터 마무리하세요.",
      "이 달에는 부담되는 업무 하나를 줄여 직장 생활의 안정을 지키세요.",
      "이 달에는 일정을 하나 빼고, 상사·동료와의 짧은 확인만 남기세요.",
    ],
    mid: [
      "이 달에는 이번 주 마감과 평가에 쓸 기록 하나만 남기세요.",
      "이 달에는 동료와 역할을 한 줄로 나눠 보세요.",
      "이 달에는 맡은 일의 경계를 다시 확인하세요.",
    ],
  },
  career: {
    open: [
      "이 달에는 보고나 지원 일정 중 하나만 잡으세요.",
      "이 달에는 성과를 한 줄로 보여 주기 좋습니다.",
      "이 달에는 맡은 일의 다음 단계를 하나만 정하세요.",
    ],
    slow: [
      "이 달에는 새 지원보다 지금 맡은 일을 마무리하세요.",
      "이 달에는 이직 결정보다 역할 범위를 정리하세요.",
      "이 달에는 면접을 몰아넣지 말고 준비만 다듬으세요.",
    ],
    mid: [
      "이 달에는 할 일 하나만 확정하세요.",
      "이 달에는 성과 기록을 짧게 남기세요.",
      "이 달에는 역할을 한 줄로 말해 두세요.",
    ],
  },
  seeker: {
    open: [
      "이 달에는 관심 공고의 서류를 다듬고 지원하기 좋습니다.",
      "이 달에는 경력 정리를 한 장으로 끝내 두기 좋습니다.",
      "이 달에는 사람 만나는 약속을 잡고 면접에 도전해 보세요.",
    ],
    slow: [
      "이 달에는 서류를 보완한 뒤 관심 공고에 꾸준히 지원해 보세요.",
      "이 달에는 면접 일정을 정리하고 준비에 집중해 보세요.",
      "이 달에는 거절 뒤에도 다음 지원에 도전해 보세요.",
    ],
    mid: [
      "이 달에는 공고 조건과 내 경력을 한 줄로 맞춰 보세요.",
      "이 달에는 소개와 지원을 함께 준비하며 적극 도전해 보세요.",
      "이 달에는 준비 목록을 확인하고 지원을 이어 가세요.",
    ],
  },
  left: {
    open: [
      "이 달에는 하루 일과 하나와 다음 준비 하나만 적기 좋습니다.",
      "이 달에는 이미 가진 자료를 한 곳으로 모으기 좋습니다.",
      "이 달에는 사람을 한 명만 만나 이야기를 듣기 좋습니다.",
    ],
    slow: [
      "이 달에는 새 일정 대신 숨 고를 시간을 먼저 비우세요.",
      "이 달에는 다음 준비를 늘리기보다 이미 적은 목록만 보세요.",
      "이 달에는 큰 결정과 큰 지출을 하루 미루세요.",
    ],
    mid: [
      "이 달에는 하루 순서와 생활비만 점검하세요.",
      "이 달에는 다음 준비 중 하나만 고르세요.",
      "이 달에는 회사 일이 아니라 오늘 할 일만 적으세요.",
    ],
  },
  retirement: {
    open: [
      "이 달에는 산책과 사람 만나는 시간을 균형 있게 두기 좋습니다.",
      "이 달에는 하루 일과 중 숨 고를 시간을 먼저 비워 두세요.",
      "이 달에는 취미나 가벼운 배움 하나를 이어 가세요.",
    ],
    slow: [
      "이 달에는 새 일을 벌리기보다 쉬는 날을 먼저 지키세요.",
      "이 달에는 부탁과 큰 지출을 하루 미루세요.",
      "이 달에는 일정을 줄이고 잠을 먼저 챙기세요.",
    ],
    mid: [
      "이 달에는 생활비와 하루 순서만 점검하세요.",
      "이 달에는 만나는 약속을 하나로 줄여 보세요.",
      "이 달에는 아침 일과 하나만 같은 시각에 하세요.",
    ],
  },
  children: {
    open: [
      "이 달에는 자녀 말을 10분 먼저 듣고, 조언은 한 가지로 줄이세요.",
      "이 달에는 같이 먹을 끼니를 먼저 잡으세요.",
      "이 달에는 자녀가 좋아하는 일 하나를 같이 해 보세요.",
    ],
    slow: [
      "이 달에는 잔소리와 성적 이야기를 미루고, 같이 있는 시간만 지키세요.",
      "이 달에는 다그치지 말고 사실을 먼저 들으세요.",
      "이 달에는 훈계를 줄이고 안부를 먼저 물으세요.",
    ],
    mid: [
      "이 달에는 오늘 있었던 일만 물어보세요.",
      "이 달에는 약속 하나를 같이 지켜 보세요.",
      "이 달에는 비교하지 말고 그 아이만 보세요.",
    ],
  },
  family: {
    open: [
      "이 달에는 배우자와 짧은 식사나 산책을 먼저 잡으세요.",
      "이 달에는 둘만의 시간을 30분만 남겨 두세요.",
      "이 달에는 고마운 일 한 가지를 먼저 말해 보세요.",
    ],
    slow: [
      "이 달에는 화난 이야기를 하루 미루고, 일정만 맞추세요.",
      "이 달에는 탓하는 말을 줄이고 사실을 짧게 확인하세요.",
      "이 달에는 집안 행사를 하루에 몰지 마세요.",
    ],
    mid: [
      "이 달에는 이번 주 일정 하나만 같이 적으세요.",
      "이 달에는 역할을 한 줄로 다시 나누세요.",
      "이 달에는 짧은 안부부터 주고받으세요.",
    ],
  },
  marriage: {
    open: [
      "이 달에는 다음 만남이나 혼담 일정을 구체적으로 정하기 좋습니다.",
      "이 달에는 생활 리듬이 맞는 이야기부터 하세요.",
      "이 달에는 예의를 지키며 한 사람과 시간을 맞추세요.",
    ],
    slow: [
      "이 달에는 관계를 몰아붙이지 말고, 대화는 짧게 하세요.",
      "이 달에는 중요한 결정을 하루 미루세요.",
      "이 달에는 소개를 많이 받기보다 한 사람만 보세요.",
    ],
    mid: [
      "이 달에는 다음 약속의 시간만 확인하세요.",
      "이 달에는 서운한 말 전에 안부를 먼저 물으세요.",
      "이 달에는 생활 습관 하나만 맞춰 보세요.",
    ],
  },
  love: {
    open: [
      "이 달에는 한 사람과 다음 약속의 날짜를 정하기 좋습니다.",
      "이 달에는 같이 걷거나 식사하는 시간을 먼저 잡으세요.",
      "이 달에는 마음을 길게 설명하기보다 다음 만남을 정하세요.",
    ],
    slow: [
      "이 달에는 확인 질문을 몰아넣지 말고 하루 미루세요.",
      "이 달에는 연락이 적어도 바로 단정하지 마세요.",
      "이 달에는 감정을 길게 말하기보다 짧게 안부를 남기세요.",
    ],
    mid: [
      "이 달에는 안부 하나만 먼저 전하세요.",
      "이 달에는 만남 시간을 분명하게 적으세요.",
      "이 달에는 비교하지 말고 그 사람만 보세요.",
    ],
  },
  moving: {
    open: [
      "이 달에는 집을 보러 가거나 짐 목록을 정리하기 좋습니다.",
      "이 달에는 지금 집의 불편과 다음 집의 조건 하나씩만 적으세요.",
      "이 달에는 보는 날과 정하는 날을 나누기 좋습니다.",
    ],
    slow: [
      "이 달에는 바로 옮기기보다 지금 집을 정돈하는 편이 맞습니다.",
      "이 달에는 당일 결정을 미루고 조건을 다시 보세요.",
      "이 달에는 짐을 늘리기보다 버릴 것부터 고르세요.",
    ],
    mid: [
      "이 달에는 집 일정만 달력에 적어 보세요.",
      "이 달에는 필요한 방과 조용한 시간만 점검하세요.",
      "이 달에는 가족과 역할을 한 줄로 나누세요.",
    ],
  },
  study: {
    open: [
      "이 달에는 기출과 오답 중 하나만 끝까지 보세요.",
      "이 달에는 한 단원을 완결하기 좋습니다.",
      "이 달에는 볼 범위를 줄이고 틀린 문제를 다시 보세요.",
    ],
    slow: [
      "이 달에는 새 신청보다 틀린 문제를 다시 보는 편이 맞습니다.",
      "이 달에는 진도를 늘리지 말고 오늘 분량만 지키세요.",
      "이 달에는 모의고사 점수에 일희일비하지 말고 오답만 정리하세요.",
    ],
    mid: [
      "이 달에는 매일 같은 분량만 확인하세요.",
      "이 달에는 한 과목만 깊게 보세요.",
      "이 달에는 접수 기한과 공부 범위를 같이 적으세요.",
    ],
  },
  travel: {
    open: ["이 달에는 목적 하나인 짧은 일정을 잡기 좋습니다.", "이 달에는 떠나는 날을 구체적으로 적으세요.", "이 달에는 동선을 단순하게 짜기 좋습니다."],
    slow: ["이 달에는 장거리보다 가까운 휴식을 고르세요.", "이 달에는 일정을 빼는 편이 맞습니다.", "이 달에는 예약보다 수면부터 지키세요."],
    mid: ["이 달에는 경비와 날짜만 점검하세요.", "이 달에는 갈 곳 하나만 고르세요.", "이 달에는 동행과 역할을 나누세요."],
  },
  general: {
    open: ["이 달에는 미뤄 둔 일 하나만 끝까지 하세요.", "이 달에는 정한 규칙을 지키기 좋습니다.", "이 달에는 우선순위 하나만 실행하세요."],
    slow: ["이 달에는 새 일정보다 숨 고를 시간을 먼저 비우세요.", "이 달에는 큰 결정을 하루 미루세요.", "이 달에는 이미 시작한 것만 마무리하세요."],
    mid: ["이 달에는 할 일 하나만 확인하세요.", "이 달에는 속도를 유지하며 점검하세요.", "이 달에는 벌리지 말고 정리하세요."],
  },
};

PRACTICE.compatibility = PRACTICE.family;
PRACTICE.nameology = PRACTICE.general;

const PACE = {
  health: {
    open: "생활 리듬을 지키기 쉬운 해입니다. 수면과 식사 시각을 고정해 두면 다음 해가 덜 흔들립니다.",
    mid: "큰 변화보다 지금 리듬을 점검하는 해입니다. 운동은 갑자기 늘리기보다 걷기를 유지하세요.",
    slow: "속도를 낮출 해입니다. 새 일정보다 쉬는 날을 먼저 비우세요.",
  },
  wealth: {
    open: "돈의 들어오고 나감을 정리하기 쉬운 해입니다. 남는 돈을 먼저 보세요.",
    mid: "크게 불리기보다 나가는 돈을 한 줄씩 줄이는 해입니다.",
    slow: "새 빚과 큰 지출을 미루고, 이미 나가는 돈부터 보는 해입니다.",
  },
  business: {
    open: "손님과 고정비를 작게 시험해 보기 쉬운 해입니다. 반응이 오면 한 걸음씩 키워 가시면 됩니다.",
    mid: "지금 팔리는 것과 들어온 돈을 점검한 뒤, 준비한 확장을 한 가지씩 보시면 됩니다.",
    slow: "초기 투자와 고정비를 먼저 맞추고, 준비한 도전은 한 가지씩 이어 가시면 됩니다.",
  },
  stay: {
    open: "맡은 일을 정리하며 지금 자리에 남기 쉬운 해입니다. 성과를 남기면 자리가 한결 안정됩니다.",
    mid: "남아 있되, 업무 범위를 줄여 볼지 살피는 해입니다.",
    slow: "사표를 쓰기보다 부담되는 일을 하나 줄이며 페이스를 지키는 해입니다.",
  },
  jobChange: {
    open: "옮길 조건을 비교하고 지금 일을 정리하기 쉬운 해입니다. 한 곳의 조건만 끝까지 보시면 방향이 분명해집니다.",
    mid: "바로 옮기기보다 지금 마감과 다음 조건을 나누어 보는 해입니다.",
    slow: "결정을 서두르기보다 넘길 일과 원하는 조건을 적어 두는 해입니다.",
  },
  hiring: {
    open: "이력서와 면접을 정리하기 쉬운 해입니다. 관심 공고에 맞춰 준비하고 적극 지원하시면 만남의 문이 열립니다.",
    mid: "서류와 자격을 다듬은 뒤, 관심 공고에 적극 지원하는 해입니다.",
    slow: "이력서와 면접에서 부족한 점을 보완하는 해입니다. 보완한 한 장이 다음 기회를 만듭니다.",
  },
  promotion: {
    open: "맡은 일의 성과가 보이기 쉬운 해입니다. 기록을 남기면 평가의 근거가 됩니다.",
    mid: "새 일을 벌리기보다 맡은 범위와 기록을 정리하는 해입니다.",
    slow: "결과를 서두르기보다 지금 마감과 기록을 지키는 해입니다.",
  },
  leave: {
    open: "넘길 일과 이후 하루 순서를 나누기 쉬운 해입니다. 정리를 마치면 다음 생활이 편해집니다.",
    mid: "바로 결정하기보다 남은 일정과 서류를 정리하는 해입니다.",
    slow: "결정을 서두르기보다 숨 고를 시간과 넘길 일을 먼저 두는 해입니다.",
  },
  workplace: {
    open: "업무 성과와 직장 내 호흡을 정리하기 쉬운 해입니다. 상사·동료와의 확인이 자리를 지켜 줍니다.",
    mid: "새 일을 벌리기보다 맡은 일의 경계와 평가 포인트를 보는 해입니다.",
    slow: "일정을 줄이고 맡은 성과와 인간관계부터 마무리하는 해입니다.",
  },
  career: {
    open: "역할과 성과가 보이기 쉬운 해입니다. 한 가지를 분명히 보여 주시면 다음 선택이 쉬워집니다.",
    mid: "새 자리보다 지금 맡은 일을 정리하는 해입니다.",
    slow: "지원을 몰아넣기보다 준비와 마무리를 먼저 하는 해입니다.",
  },
  seeker: {
    open: "서류와 면접을 정리하기 쉬운 해입니다. 관심 공고에 맞춰 준비하고 적극 지원하시면 다음 만남이 열립니다.",
    mid: "서류를 다듬은 뒤 관심 공고에 적극 지원하는 해입니다.",
    slow: "준비 목록에서 부족한 점을 보완하는 해입니다. 보완은 다음 기회의 힘입니다.",
  },
  left: {
    open: "하루 생활과 다음 준비를 나누기 쉬운 해입니다. 작은 루틴이 다음 자리를 받쳐 줍니다.",
    mid: "지금 회사 일정보다 하루 순서를 점검하는 해입니다.",
    slow: "새 일정보다 숨 고를 시간과 이미 시작한 정리를 먼저 하는 해입니다.",
  },
  retirement: {
    open: "하루 일과와 휴식, 사람을 만나는 시간을 나누기 쉬운 해입니다. 수명을 정하는 말은 아닙니다.",
    mid: "새로운 일보다 지금 생활 순서를 지키는 해입니다.",
    slow: "일정을 줄이고 쉬는 날을 먼저 두는 해입니다.",
  },
  children: {
    open: "자녀 말을 듣고 같이 있기 쉬운 해입니다. 성적보다 함께하는 시간이 관계를 지켜 줍니다.",
    mid: "잔소리를 줄이고 생활 약속 하나를 지키는 해입니다.",
    slow: "다그침이 나오기 쉬우니, 훈계보다 안부를 먼저 묻는 해입니다.",
  },
  family: {
    open: "부부가 짧은 대화와 함께하는 끼니를 지키기 쉬운 해입니다.",
    mid: "큰 결정보다 이번 주 일정을 같이 적는 해입니다.",
    slow: "화난 이야기를 미루고, 사실만 짧게 확인하는 해입니다.",
  },
  marriage: {
    open: "만남과 생활 약속을 정하기 쉬운 해입니다. 다음 날짜를 정하시면 관계가 한 걸음 나아갑니다.",
    mid: "한 사람과 속도를 맞추며 살펴보는 해입니다.",
    slow: "관계를 몰아붙이기보다 대화를 짧게 하는 해입니다.",
  },
  love: {
    open: "한 사람과 다음 약속을 정하기 쉬운 해입니다. 짧은 만남이 마음을 이어 줍니다.",
    mid: "연락과 만남의 온도를 살피는 해입니다.",
    slow: "확인을 재촉하기보다 짧게 안부를 남기는 해입니다.",
  },
  moving: {
    open: "집을 보고 일정을 나누기 쉬운 해입니다. 조건을 적어 보시면 옮길지 머물지가 분명해집니다.",
    mid: "짐과 조건을 정리하며 살펴보는 해입니다.",
    slow: "바로 옮기기보다 지금 거처를 정돈하는 해입니다.",
  },
  study: {
    open: "범위를 줄여 끝까지 보기 쉬운 해입니다. 오답을 보완하시면 다음 시험이 한결 가벼워집니다.",
    mid: "진도를 늘리기보다 오답을 다시 보는 해입니다.",
    slow: "새 신청보다 지금 푸는 문제를 다듬는 해입니다.",
  },
  travel: {
    open: "목적 하나인 짧은 여행을 잡기 쉬운 해입니다.",
    mid: "일정을 단순하게 고르는 해입니다.",
    slow: "장거리보다 가까운 휴식을 고르는 해입니다.",
  },
  general: {
    open: "정한 일 하나를 끝까지 하기 쉬운 해입니다.",
    mid: "벌리기보다 점검하는 해입니다.",
    slow: "속도를 낮추고 숨 고를 시간을 먼저 두는 해입니다.",
  },
};

PACE.compatibility = PACE.family;
PACE.nameology = PACE.general;

const TAIL = {
  health: "병명·치료 결과는 의료진 판단을 따르세요. 수면·식사·휴식을 지키는 일이 오늘 할 수 있는 준비입니다.",
  wealth: "들어오고 나가는 돈을 맞춰 보시면 다음 선택이 분명해집니다.",
  business: "자금·거래처·고정비를 맞추시면 사업의 다음 한 걸음이 열립니다.",
  stay: "맡은 성과를 남기시면 지금 자리를 지키는 힘이 됩니다.",
  jobChange: "원하는 조건과 지금 마감을 나누어 보시면 옮길 시기가 또렷해집니다.",
  hiring: "채용공고·이력서·면접을 한 곳에 맞추시면 다음 만남의 문이 열립니다.",
  promotion: "맡은 일의 기록을 남기시면 평가의 근거가 됩니다.",
  leave: "넘길 일과 하루 순서를 정리하시면 다음 생활이 편해집니다.",
  workplace: "성과와 직장 내 인간관계를 함께 챙기시면 직장 생활이 안정됩니다.",
  career: "질문하신 일 하나를 분명히 하시면 다음 선택이 쉬워집니다.",
  seeker: "서류와 면접 준비 하나를 마치시면 다음 기회가 다가옵니다.",
  left: "하루 루틴을 지키시면 다음 준비를 받쳐 줍니다.",
  retirement: "은퇴 시점이나 수명은 의료·제도의 영역입니다. 하루 일과와 휴식을 지키시면 생활이 편안해집니다.",
  children: "성적보다 함께 듣는 시간이 관계를 지켜 줍니다.",
  family: "짧은 대화와 함께하는 끼니가 부부 사이를 부드럽게 합니다.",
  marriage: "다음 만남의 날짜를 정하시면 관계가 한 걸음 나아갑니다.",
  love: "한 사람과의 짧은 약속이 마음을 이어 줍니다.",
  compatibility: "두 사람의 일정과 역할을 나누시면 생활 온도가 올라갑니다.",
  moving: "집을 보는 날과 정하는 날을 나누시면 선택이 분명해집니다.",
  study: "오답을 보완하시면 다음 시험이 한결 가벼워집니다.",
  travel: "목적 하나인 짧은 일정이 몸과 마음을 쉬게 합니다.",
  general: "오늘 할 수 있는 일 하나가 다음 흐름을 엽니다.",
  nameology: "이름은 생활의 호칭 참고입니다. 오늘 쓰시는 마음가짐이 더 가깝습니다.",
};

const CAREER_INTENTS = ["jobChange", "hiring", "promotion", "leave", "workplace", "career"];

function easeCareerShiLabel(text, voice) {
  if (!CAREER_INTENTS.includes(voice) && voice !== "seeker") return String(text || "");
  return String(text || "")
    .replace(/평판과 충동 지출을 함께 볼 단계/g, "평판과 말이 앞서기 쉬운 단계")
    .replace(/서류가 돈을 돕는 단계/g, "서류가 자리를 돕는 단계")
    .replace(/금액이 따라오는 단계/g, "결과가 따라오는 단계")
    .replace(/지출과 고집이 커지는 단계/g, "일정과 고집이 커지는 단계")
    .replace(/정리·정산이 이득인 단계/g, "정리·마감이 이득인 단계")
    .replace(/반복 약속·계약을 정리하는 단계/g, "쓰지 않을 약속을 정리하는 단계")
    .replace(/충동 지출/g, "급한 결정");
}

function voiceOf(topic) {
  if (!topic) return "general";
  if (topic.creativeTrack) return "creative";
  if (topic.studyTrack) return "study";
  if (topic.loveTrack) return "love";
  if (topic.careerIntent === "business") return "business";
  if (topic.careerIntent && CAREER_INTENTS.includes(topic.careerIntent)) return topic.careerIntent;
  if (topic.stayTrack && topic.topicId === "career") return "stay";
  return topic.topicId || "general";
}

export function detectCareerIntents(concern) {
  const text = String(concern || "");
  const found = [];
  const businessAsk = /사업|창업|개업/.test(text);
  if (businessAsk) found.push({ id: "business", title: "사업운" });
  if (/이직/.test(text)) found.push({ id: "jobChange", title: "이직운" });
  if (/취업|구직|입사|채용|지원서|이력서|면접|직장을 찾|첫 직장/.test(text) && !/이직/.test(text)) {
    found.push({ id: "hiring", title: "취업운" });
  }
  if (/승진/.test(text)) found.push({ id: "promotion", title: "승진운" });
  if (/퇴직운|퇴직을|퇴직이|퇴사운|사직|그만두고|그만둘/.test(text)) {
    found.push({ id: "leave", title: "퇴직운" });
  }
  const workSpecific = found.some((row) => ["hiring", "jobChange", "leave", "workplace", "promotion"].includes(row.id));
  if (
    /직장운/.test(text) ||
    (!workSpecific && !businessAsk && /직장|업무|회사/.test(text) && !/취업|구직|지원서|면접|직장을 찾/.test(text))
  ) {
    found.push({ id: "workplace", title: "직장운" });
  }
  if (/성공운/.test(text) && !found.some((row) => ["hiring", "jobChange", "leave", "workplace"].includes(row.id))) {
    found.push({ id: "career", title: "성공운" });
  }
  return found;
}

/** 표지·장 제목용. 상품 ID는 바꾸지 않고 질문만 반영한다. */
export function careerQuestionTitle(concern, ctx = {}) {
  const intents = detectCareerIntents(concern);
  if (intents.length === 1) return intents[0].title;
  if (intents.length > 1) return intents.map((row) => row.title).join("·");
  return fallbackCareerIntent({ ...ctx, concern }).title;
}

function fallbackCareerIntent(ctx) {
  const stage = lifeStage(ctx);
  if (stage === "seeker") return { id: "hiring", title: "취업운" };
  if (stage === "left") return { id: "leave", title: "퇴직운" };
  if (stage === "owner") return { id: "workplace", title: "직장운" };
  if (stage === "retiree") return { id: "leave", title: "퇴직운" };
  return { id: "workplace", title: "직장운" };
}

/** 심층 분석에서만 직업 질문을 이직·취업·승진·퇴직·직장으로 나눈다. 계산값은 바꾸지 않는다. */
export function expandConcernTopics(concern, topics, ctx = {}) {
  const intents = detectCareerIntents(concern);
  const source = [...(topics || [])];
  const hasBusinessTopic = source.some((topic) => topic.topicId === "business");
  const workIntents = hasBusinessTopic ? intents.filter((row) => row.id !== "business") : intents;
  if (
    workIntents.length &&
    !source.some((topic) => topic.topicId === "career" && !topic.creativeTrack && !topic.studyTrack)
  ) {
    source.push({ topicId: "career", title: "직장·이직·승진운", score: 1 });
  }
  const out = [];
  for (const topic of source) {
    if (topic.topicId !== "career" || topic.creativeTrack || topic.studyTrack || topic.stayTrack) {
      out.push(topic);
      continue;
    }
    if (hasBusinessTopic && workIntents.length === 0) continue;
    const rows = workIntents.length ? workIntents : [fallbackCareerIntent({ ...ctx, concern })];
    for (const intent of rows) {
      if (hasBusinessTopic && intent.id === "business") continue;
      out.push({ ...topic, careerIntent: intent.id, title: intent.title });
    }
  }
  return out;
}

/** 재직·퇴직·구직·자영업·은퇴. 역할과 고객이 적은 문장만 보고, 계산값은 바꾸지 않는다. */
export function lifeStage(ctx) {
  const role = String(ctx?.role || "");
  const concern = String(ctx?.concern || "");
  if (role === "retiree" || /은퇴|노후/.test(concern)) return "retiree";
  const alreadyLeft = /퇴직했|퇴사했|사직했|그만뒀|그만둔|그만두었|회사를 나왔|나온 지/.test(concern);
  const looking = /구직|취업|지원|이력서|면접/.test(concern);
  if (alreadyLeft && looking) return "seeker";
  if (alreadyLeft) return "left";
  if (role === "seeker") return "seeker";
  if (role === "owner") return "owner";
  if (role === "employee") return "employee";
  if (role === "student") return "student";
  return "general";
}

function audienceVoice(topic, ctx) {
  const voice = voiceOf(topic);
  const stage = ctx ? lifeStage(ctx) : "";
  if (stage === "retiree" && (voice === "business" || voice === "career" || voice === "stay" || CAREER_INTENTS.includes(voice))) {
    return "retirement";
  }
  if (ctx?.startupConfirmed && (voice === "career" || voice === "stay" || voice === "workplace" || voice === "promotion")) {
    return "business";
  }
  if (stage === "seeker" && (voice === "career" || voice === "stay")) return "hiring";
  if (CAREER_INTENTS.includes(voice)) return voice;
  if (!ctx || (voice !== "career" && voice !== "stay")) return voice;
  if (stage === "left") return "left";
  if (stage === "seeker") return "hiring";
  if (stage === "owner" && voice === "career") return "business";
  return voice;
}

function violates(voice, text) {
  const re = BAN[voice] || BAN.general;
  return re.test(String(text || ""));
}

function clean(voice, text, fallback) {
  const s = polishCustomerCopy(String(text || "").replace(/\s+/g, " ").trim());
  if (s && !violates(voice, s)) return s;
  const fb = polishCustomerCopy(String(fallback || "").replace(/\s+/g, " ").trim());
  if (fb && !violates(voice, fb)) return fb;
  return "";
}

function topicYearScore(topic, ctx) {
  const months = ctx?.months || [];
  const vals = months.map((m) => monthValue(m, topic)).filter((n) => Number.isFinite(n) && n > 0);
  if (vals.length) return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  return null;
}

function fieldOf(topic) {
  const id = topic?.topicId;
  const voice = voiceOf(topic);
  if (voice === "study" || voice === "retirement" || voice === "health" || voice === "moving") return "score";
  if (id === "wealth" || id === "business" || topic?.careerIntent === "business" || voice === "business") {
    return "wealthScore";
  }
  if (id === "career" || CAREER_INTENTS.includes(voiceOf(topic))) return "careerScore";
  if (["marriage", "compatibility", "family", "children"].includes(id) || voice === "love") return "relationScore";
  return "score";
}

function monthValue(m, topic) {
  const field = fieldOf(topic);
  const n = Number(m?.[field] ?? m?.score);
  return Number.isFinite(n) ? n : 0;
}

function yearValue(row, topic) {
  const id = topic?.topicId;
  const voice = voiceOf(topic);
  if (id === "wealth" || id === "business" || topic?.careerIntent === "business" || voice === "business") {
    return row?.wealth?.score ?? row?.score;
  }
  if (voice === "stay" || CAREER_INTENTS.includes(voice) || (id === "career" && voice !== "study")) {
    return row?.career?.score ?? row?.score;
  }
  if (["marriage", "compatibility", "family", "children"].includes(id) || voice === "love") {
    return row?.love?.score ?? row?.score;
  }
  return row?.score;
}

function band(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return "mid";
  if (n >= 64) return "open";
  if (n >= 52) return "mid";
  return "slow";
}

function parseNote(note) {
  const s = String(note || "");
  return {
    god: (s.match(/월 십신\s*(\S+)/) || [])[1] || "",
    rel: (s.match(/일지 관계\s*(\S+)/) || [])[1] || "",
  };
}

const DISHI_WORK = {
  병: "몸과 일정이 무거워지기 쉬운 때 — 마감을 하나 줄이는 단계",
  묘: "모아 두고 정리하기 좋은 때 — 업무 자료를 묶는 단계",
  절: "끊고 비우는 때 — 쓰지 않을 업무 약속을 정리하는 단계",
};
const DISHI_BOND = {
  병: "몸과 일정이 무거워지기 쉬운 때 — 만남을 하나 줄이는 단계",
  묘: "모아 두고 정리하기 좋은 때 — 약속을 묶는 단계",
  절: "끊고 비우는 때 — 쓰지 않을 만남을 정리하는 단계",
};

function breathFor(voice, m) {
  if (!m?.diShi) return "";
  if (voice === "health") {
    if (m.diShi === "관대") return "바깥 활동이 늘기 쉬운 때";
    if (m.diShi === "건록") return "가볍게 움직이기 좋은 때";
  }
  if (["children", "family", "marriage", "love", "compatibility", "retirement"].includes(voice)) {
    if (m.diShi === "건록") return "하루를 함께 지키기 좋은 때";
    if (m.diShi === "관대") return "자리를 맞추기 좋은 때";
    if (DISHI_BOND[m.diShi]) return String(DISHI_BOND[m.diShi]).split(" — ")[0];
  }
  if (voice === "moving" && m.diShi === "건록") return "집을 보러 움직이기 좋은 때";
  if (
    ["career", "stay", "jobChange", "hiring", "promotion", "leave", "workplace", "seeker", "left"].includes(
      voice,
    )
  ) {
    if (DISHI_WORK[m.diShi]) return String(DISHI_WORK[m.diShi]).split(" — ")[0];
  }
  return m.diShi;
}

export function namedMonthsClause(label) {
  const names = [...String(label || "").matchAll(/(\d{1,2})월/g)].map((m) => `${Number(m[1])}월`);
  const uniq = [...new Set(names)];
  return uniq.length ? `${uniq.join("·")}에는` : "해당 달에는";
}

function bindMonthPhrase(text, month) {
  const n = Number(month);
  if (!Number.isFinite(n) || n < 1 || n > 12) return text;
  return String(text || "")
    .replace(/이 달에는/g, `${n}월에는`)
    .replace(/이 달에/g, `${n}월에`);
}

function scoreVersusShiNote(kind, m, voice) {
  const shi = `${m?.diShi || ""} ${m?.diShiEasy || ""}`;
  const rest = /쇠|병|사|묘|절|태|양/;
  const strong = /제왕|건록|장생|관대/;
  if (kind === "open" && rest.test(shi)) {
    return voice === "business"
      ? "월운 점수는 같은 해 안에서 상대적으로 높은 달이지만, 12운성은 숨 고르는 단계입니다. 점수는 비교 순위이고 12운성은 그달의 숨결이라 둘이 다를 수 있습니다. 자금과 거래처 준비를 먼저 맞추고, 준비한 한 곳부터 열어 보세요."
      : "월운 점수는 같은 해 안에서 상대적으로 높은 달이지만, 12운성은 숨 고르는 단계입니다. 점수는 비교 순위이고 12운성은 그달의 숨결이라 둘이 다를 수 있습니다. 새 결정보다 이미 준비한 일만 이어 가세요.";
  }
  if (kind === "slow" && strong.test(shi)) {
    return voice === "business"
      ? "12운성은 움직임이 느껴져도 같은 해 월운 점수는 낮은 편입니다. 속도가 난다고 한 번에 키우기보다, 고정비와 들어온 일을 맞춘 뒤 준비한 도전을 한 가지씩 이어 가세요."
      : "12운성은 움직임이 느껴져도 같은 해 월운 점수는 낮은 편입니다. 속도가 난다고 크게 벌리지 말고, 준비한 일부터 이어 가세요.";
  }
  return "";
}

function practiceOf(voice, kind, month, ctx = null) {
  const key = voice === "jobChange" && ctx && !employedNow(ctx) ? "jobChangeAway" : voice;
  const table = PRACTICE[key] || PRACTICE.general;
  const list = table[kind] || table.mid;
  return bindMonthPhrase(list[Math.abs(Number(month) || 0) % list.length], month);
}

function hintClause(voice, hints) {
  const joined = (hints || []).join(" ");
  if (/이동/.test(joined)) {
    if (voice === "moving") return "이동이 붙기 쉬운 달이라 집을 보러 나가 보기 쉽습니다.";
    if (voice === "health") return "바깥 일정이 늘 수 있으니, 돌아온 뒤 쉬는 시간을 먼저 비우세요.";
    if (voice === "stay") return "바깥 일정이 붙기 쉬우니, 맡은 일의 마감만 먼저 적으세요.";
    if (voice === "career") return "역할이 바뀌는 이야기가 붙기 쉬운 달입니다. 범위를 글로 남기세요.";
    if (voice === "travel") return "떠나기 쉬운 달입니다. 목적 하나만 정하세요.";
    if (voice === "business") return "바깥 손님을 만나기 쉬운 달입니다. 한 팀만 보세요.";
  }
  if (/글|시험/.test(joined) && voice === "study") return "글과 공부가 힘을 받는 달입니다.";
  if (/사람 운/.test(joined) && ["family", "marriage", "love", "children", "compatibility"].includes(voice)) {
    return "사람을 만나기 밝은 달입니다.";
  }
  if (/느슨/.test(joined)) {
    if (voice === "health") return "일정이 흐트러지기 쉬우니 취침 시각만 지키세요.";
    if (voice === "wealth") return "돈 약속이 흐트러지기 쉬우니 날짜를 다시 확인하세요.";
    if (voice === "moving") return "집 보는 약속이 흐트러지기 쉬우니 시간을 다시 확인하세요.";
    if (voice === "study") return "공부 시간이 흐트러지기 쉬우니 오늘 분량만 지키세요.";
  }
  return "";
}

const MONTH_SAFE = {
  career: "맡은 일의 마감 하나만 지키세요.",
  stay: "맡은 일의 경계만 다시 확인하세요.",
  jobChange: "옮길 조건 한 줄만 적어 보세요.",
  hiring: "지원할 곳 하나의 서류만 다듬으세요.",
  promotion: "해 온 일 한 줄을 남겨 두세요.",
  leave: "넘길 일 목록만 먼저 적으세요.",
  workplace: "맡은 범위와 마감만 적으세요.",
  seeker: "공고 조건과 경력을 한 줄로 맞춰 보세요.",
  left: "다음 준비 목록을 하나만 줄이세요.",
  marriage: "다음 만남이나 연락 하나만 유지하세요.",
  love: "안부 하나만 먼저 전하세요.",
  family: "짧은 연락 하나만 먼저 하세요.",
  children: "아이와의 약속 하나만 지키세요.",
  compatibility: "상대와 맞출 일정 하나만 적으세요.",
  wealth: "들어온 돈과 나갈 돈 날짜만 맞춰 보세요.",
  business: "거래처와 고정비 하나만 점검하세요.",
  retirement: "하루 순서와 쉴 시간만 먼저 두세요.",
  health: "취침 시각 하나만 지키세요.",
  general: "할 일 하나와 미룰 일 하나를 나누세요.",
};

function monthSentence(topic, m, kind, ctx) {
  const voice = audienceVoice(topic, ctx);
  const { god, rel } = parseNote(m?.traditionNote);
  const breathText = breathFor(voice, m);
  const breath = breathText && !ctx?._skipBreath ? `12운성 ${m.diShi || breathText}.` : "";
  const godLine = god && (GOD[voice] || GOD.general)[god] ? (GOD[voice] || GOD.general)[god] : "";
  const relLine =
    rel && rel !== "무" && !ctx?._skipRel
      ? REL_VOICE[rel]?.[voice] || REL[rel] || ""
      : "";
  const hint = hintClause(voice, m?.specialHints);
  const practice = practiceOf(voice, kind === "mid" ? "mid" : kind, m?.month, ctx);
  const scoreNote = scoreVersusShiNote(kind, m, voice);
  const kept = [breath, godLine, relLine, hint, scoreNote, practice]
    .map((part) => clean(voice, part, ""))
    .filter(Boolean);
  const fallback = MONTH_SAFE[voice] || MONTH_SAFE.general;
  const joined = kept.join(" ") || fallback;
  const encourage = ctx?._skipEncourage
    ? ""
    : periodEncourage(monthValue(m, topic), {
        voice,
        slot: "month",
        month: Number(m?.month) || 0,
        ageBand: ctx?.ageBand,
      });
  return polishCustomerCopy(`${joined} ${encourage}`.trim(), { slot: "month" });
}

function rankedMonths(months, topic) {
  return [...(months || [])].sort((a, b) => {
    const dv = monthValue(b, topic) - monthValue(a, topic);
    if (dv !== 0) return dv;
    return Number(a.month) - Number(b.month);
  });
}

function pickEnds(months, topic) {
  const ranked = rankedMonths(months, topic);
  const best = ranked.slice(0, 3);
  const hard = [...ranked]
    .reverse()
    .filter((m) => !best.some((b) => Number(b.month) === Number(m.month)))
    .slice(0, 3);
  return { best, hard };
}

function monthNames(list) {
  return [...(list || [])]
    .sort((a, b) => Number(a.month) - Number(b.month))
    .map((m) => `${m.month}월`)
    .join("·") || "계산된 달";
}

function byMonth(list) {
  return [...(list || [])].sort((a, b) => Number(a.month) - Number(b.month));
}

function employedNow(ctx) {
  const stage = lifeStage(ctx);
  return stage === "employee" || stage === "owner" || stage === "general" || stage === "student";
}

function leadFor(topic, concern, year, best, hard, voice = voiceOf(topic), ctx = null) {
  const open = monthNames(best);
  const slow = monthNames(hard);
  const text = String(concern || "");
  const yearScore = topicYearScore(topic, ctx) ?? monthValue(best?.[0], topic);
  const counsel = scoreCounsel(yearScore, {
    voice,
    slot: "answer",
    seed: year,
  }).line;
  const ageBand = ctx?.ageBand || careerAgeBand(ctx?.age);
  const ageLine =
    voice === "hiring" || voice === "seeker"
      ? ageBand === "youth"
        ? " 청년기에는 첫 직장에 맞춰 이력서·자격·면접을 차근히 쌓으시면 됩니다."
        : ageBand === "senior"
          ? " 재취업이라면 쌓아 온 경력을 짧게 정리하고, 시간과 체력이 되는 자리부터 살펴보세요."
          : ageBand === "mid"
            ? " 경력이 쌓인 시기에는 이직·재취업 조건을 한 표로 맞춰 보시면 방향이 분명해집니다."
            : ""
      : voice === "workplace" && ageBand === "mid"
        ? " 중년의 직장 생활은 성과와 후배와의 역할을 나누는 쪽이 힘이 됩니다."
        : voice === "workplace" && ageBand === "senior"
          ? " 오랜 직장 경험이 있다면 맡은 일을 안정되게 넘기고 평가 기록을 남기시면 됩니다."
          : "";
  if (voice === "health") {
    return `${year}년 건강은 수면·식사·휴식을 지키는 이야기로 읽습니다. ${counsel} 리듬을 지키기 쉬운 달은 ${open}이고, 페이스를 낮출 달은 ${slow}입니다. 증상이 있으면 의료진과 상담하세요.`;
  }
  if (voice === "wealth") {
    return `${year}년 재물은 들어올 돈과 나갈 돈을 맞춰 보시는 이야기입니다. ${counsel} 정리하기 쉬운 달은 ${open}이고, 새 지출을 미루는 편이 나은 달은 ${slow}입니다.`;
  }
  if (voice === "business") {
    const peak = best?.[0];
    const employed = ctx?.role === "employee";
    const start = Number(ctx?.startupMonth);
    const monthOf = (n) => (ctx?.months || []).find((m) => Number(m.month) === Number(n));
    const startRow = start >= 1 && start <= 12 ? monthOf(start) : null;
    const startScore = startRow ? monthValue(startRow, topic) : null;
    const yearW = Number(ctx?.yearWealthScore);
    if (start >= 1 && start <= 12) {
      const scoreBit =
        Number.isFinite(yearW) && Number.isFinite(startScore)
          ? ` ${year}년 전체 사업 참고 지수는 ${yearW}점이며, ${start}월은 ${startScore}점으로 상대적으로 준비와 점검이 더 필요한 시기입니다.`
          : Number.isFinite(yearW)
            ? ` ${year}년 전체 사업 참고 지수는 ${yearW}점입니다.`
            : "";
      const prepMonths = (ctx?.months || [])
        .filter((m) => Number(m.month) < start)
        .map((m) => `${m.month}월`)
        .join("·");
      const prepBit = prepMonths
        ? ` ${prepMonths}에 사업자금과 거래처, 예상 매출 및 초기 운영비를 충분히 검토하고 준비된 범위에서 도전해 보세요.`
        : " 준비된 범위에서 도전해 보세요.";
      const peakScore = peak != null ? Number(peak.wealthScore ?? peak.score) : NaN;
      const peakBit =
        peak && Number(peak.month) !== start && Number.isFinite(peakScore)
          ? ` ${peak.month}월은 사업 참고 지수가 ${peakScore}점으로 올해 상대적으로 좋은 흐름입니다.${
              Number(peak.month) > start
                ? ` ${start}월에 사업을 시작하신다면 ${peak.month}월에는 고객 확보와 영업 활동에 적극적으로 노력해 보시는 것이 좋겠습니다.`
                : ""
            }`
          : "";
      return `${year}년 ${start}월 사업전환을 계획하고 계시군요.${scoreBit} 그렇다고 사업을 포기하거나 무조건 미루라는 의미는 아닙니다.${prepBit}${peakBit}`;
    }
    if (employed && /전환|창업|개업/.test(text)) {
      const peakBit = peak ? ` 특히 ${peak.month}월은 상대적으로 사업 참고 지수가 높은 달입니다.` : "";
      return `${year}년은 현재 직장생활과 앞으로의 사업 계획을 구분해 읽습니다. 전환 시기는 적어 주신 내용만 따릅니다. 준비 단계에서는 직장과 사업 준비를 함께 보시고, 전환 이후에도 실제로 시작했는지와 관계없이 준비·시험 운영으로 이어 보시면 됩니다.${peakBit} ${counsel}`;
    }
    const peakBit = peak ? ` 특히 ${peak.month}월은 상대적으로 사업 참고 지수가 높은 달입니다.` : "";
    const hardM = hard?.[0];
    const prepBit = hardM
      ? ` ${hardM.month}월에는 사업자금과 거래처, 예상 매출을 충분히 점검하고 준비가 갖춰졌다면 자신감을 가지고 도전해 보세요.`
      : "";
    const exitBit = /퇴사|그만두/.test(text)
      ? " 적어 주신 퇴사 계획을 기준으로 손익분기점과 첫 거래를 먼저 적으세요."
      : "";
    return `${year}년은 새로운 사업을 준비하고 도전해 볼 만한 흐름으로 해석됩니다.${peakBit}${prepBit} ${counsel}${exitBit}`;
  }
  if (voice === "stay") {
    return `${year}년은 지금 자리에서 성과를 남기며 안정을 지키는 해로 읽습니다. ${counsel} 맡은 일을 정리하며 남기 쉬운 달은 ${open}이고, 부담이 커 범위를 줄여 볼 달은 ${slow}입니다.`;
  }
  if (voice === "jobChange") {
    const here = ctx ? employedNow(ctx) : !/퇴사했|퇴직했|그만둔|회사를 나왔|구직|취업준비/.test(text);
    return here
      ? `${year}년 이직은 지금 일의 인수인계와 옮길 조건을 비교하는 질문입니다. ${counsel} 비교하기 쉬운 달은 ${open}이고, 마무리를 할 달은 ${slow}입니다. 한 곳의 조건만 끝까지 보시면 방향이 분명해집니다.`
      : `${year}년 이직은 다음 자리로 옮기는 준비로 읽습니다. 지금 다니는 곳이 없다면 맡은 일이나 평가는 전제로 두지 않습니다. ${counsel} 적극적으로 추진하기 좋은 달은 ${open}이고, 결정을 미룰 달은 ${slow}입니다.`;
  }
  if (voice === "promotion" && ctx && !employedNow(ctx)) {
    return `${year}년 승진을 물으셨지만, 지금은 재직 중의 평가로 읽지 않습니다. 다음 역할의 책임 범위를 준비하시면 됩니다. ${counsel} 적극적으로 추진하기 좋은 달은 ${open}이고, 서두르지 않을 달은 ${slow}입니다.`;
  }
  if (voice === "leave" && ctx && !employedNow(ctx)) {
    return `${year}년 퇴직을 물으셨고, 지금은 이미 일을 놓은 상황으로 읽습니다. 회사 안의 일정보다 하루 순서와 남은 정리를 보시면 됩니다. ${counsel} 정리를 마치기 좋은 달은 ${open}이고, 준비와 점검이 필요한 달은 ${slow}입니다.`;
  }
  if (voice === "workplace" && ctx && !employedNow(ctx)) {
    return `${year}년 직장을 물으셨지만, 지금은 다니는 곳이 없는 상황입니다. 출근과 평가를 전제로 두지 않고, 하루 일과와 다음 준비를 나누어 보시면 됩니다. ${counsel} 추진하기 좋은 달은 ${open}이고, 준비와 점검이 필요한 달은 ${slow}입니다.`;
  }
  if (voice === "hiring") {
    return `${year}년 취업은 채용정보·이력서·경력·면접·자격 준비를 중심으로 봅니다. ${counsel}${ageLine} 서류를 다듬고 면접을 잡기 쉬운 달은 ${open}이고, 서류와 면접을 보완할 달은 ${slow}입니다. 관심 공고에 맞춰 적극 지원하시면 다음 만남이 열립니다.`;
  }
  if (voice === "promotion") {
    return `${year}년 승진은 맡은 일의 기록과 보고 시점을 보는 질문입니다. ${counsel} 성과를 정리하기 쉬운 달은 ${open}이고, 결과를 서두르지 않을 달은 ${slow}입니다. 기록을 남기시면 평가의 근거가 됩니다.`;
  }
  if (voice === "leave") {
    return `${year}년 퇴직은 넘길 일과 이후 하루 순서를 나누는 질문입니다. ${counsel} 정리를 마치기 좋은 달은 ${open}이고, 결정을 미룰 달은 ${slow}입니다.`;
  }
  if (voice === "workplace") {
    return `${year}년 직장은 업무 성과, 직장 내 인간관계, 상사와 동료, 업무 평가, 직장 생활의 안정을 중심으로 봅니다. ${counsel}${ageLine} 일이 정리되기 쉬운 달은 ${open}이고, 준비와 점검이 필요한 달은 ${slow}입니다. 오늘 마감 하나와 동료와 나눌 일 하나만 정하시면 자리가 단단해집니다.`;
  }
  if (voice === "career") {
    return `${year}년 일은 질문하신 방향 하나를 분명히 하는 이야기입니다. ${counsel} 추진하기 좋은 달은 ${open}이고, 준비와 점검이 필요한 달은 ${slow}입니다.`;
  }
  if (voice === "seeker") {
    return `${year}년은 서류와 면접 준비의 속도를 보는 해입니다. ${counsel}${ageLine} 적극적으로 추진하기 좋은 달은 ${open}이고, 서류와 면접을 보완할 달은 ${slow}입니다.`;
  }
  if (voice === "left") {
    return `${year}년은 회사 안의 일과 평가를 전제로 읽지 않습니다. 하루 생활과 다음 준비의 속도를 나누시면 됩니다. ${counsel} 숨 고르며 점검하기 좋은 달은 ${open}이고, 숨 고를 시간을 둘 달은 ${slow}입니다.`;
  }
  if (voice === "retirement") {
    return `노후는 은퇴 날짜나 수명을 정하는 이야기가 아닙니다. 하루 일과와 휴식을 지키시면 생활이 편안해집니다. 리듬을 지키기 쉬운 달은 ${open}이고, 일정을 줄일 달은 ${slow}입니다.`;
  }
  if (voice === "children") {
    return /관계|사이/.test(text)
      ? `자녀와의 관계는 성적보다 같이 듣고 함께 있는 시간으로 읽습니다. 함께 있기 쉬운 달은 ${open}이고, 잔소리보다 거리를 두는 편이 나은 달은 ${slow}입니다.`
      : `자녀 이야기는 함께 준비하는 페이스로 읽습니다. 함께 준비하기 쉬운 달은 ${open}이고, 다그침을 줄일 달은 ${slow}입니다.`;
  }
  if (voice === "family") {
    return /부부/.test(text)
      ? `부부 관계는 짧은 대화와 함께하는 끼니로 온도를 올리는 이야기입니다. 붙기 쉬운 달은 ${open}이고, 중요한 이야기는 하루 미루는 편이 나은 달은 ${slow}입니다.`
      : `가족 관계는 잘잘못을 가르기보다 일정을 맞추는 이야기입니다. 같이 맞추기 쉬운 달은 ${open}이고, 말을 줄일 달은 ${slow}입니다.`;
  }
  if (voice === "moving") {
    return `${year}년 이사는 집을 보고 일정을 나누는 질문입니다. ${counsel} 보기 쉬운 달은 ${open}이고, 지금 거처를 정돈하는 편이 나은 달은 ${slow}입니다.`;
  }
  if (voice === "love") {
    return `애정은 한 사람과 다음 약속을 정하는 이야기입니다. ${counsel} 약속을 정하기 쉬운 달은 ${open}이고, 확인을 미루는 편이 나은 달은 ${slow}입니다.`;
  }
  if (voice === "marriage") {
    return `결혼은 만남과 생활 약속을 정하는 이야기입니다. ${counsel} 정하기 쉬운 달은 ${open}이고, 결정을 미룰 달은 ${slow}입니다.`;
  }
  if (voice === "study") {
    return `${year}년 시험은 범위를 줄여 오답을 보완하는 이야기입니다. ${counsel} 보기 쉬운 달은 ${open}이고, 오답을 다시 볼 달은 ${slow}입니다.`;
  }
  const pace = (PACE[voice] || PACE.general).mid;
  return `${year}년 「${topic.title}」은 ${pace} ${counsel} 숨이 트이기 쉬운 달은 ${open}이고, 속도를 낮출 달은 ${slow}입니다.`;
}

function timingLine(topic, best, hard, voice = voiceOf(topic), ctx = null) {
  const open = monthNames(best);
  const slow = monthNames(hard);
  if (voice === "health") {
    return `상반기와 하반기를 가르기 전에, 리듬을 고정하기 쉬운 달(${open})과 숨 고를 시간을 먼저 비울 달(${slow})을 나눠 두세요.`;
  }
  if (voice === "jobChange") {
    return ctx && !employedNow(ctx)
      ? `준비를 나누기 쉬운 달(${open})과, 결정을 미룰 달(${slow})을 나누세요.`
      : `조건을 비교하기 쉬운 달(${open})과, 결정을 미루고 지금 일을 마무리할 달(${slow})을 나누세요.`;
  }
  if (voice === "hiring") {
    return `서류를 다듬기 쉬운 달(${open})과, 서류와 면접을 보완할 달(${slow})을 나누세요.`;
  }
  if (voice === "promotion") {
    return `성과를 정리하기 쉬운 달(${open})과, 결과를 서두르지 않을 달(${slow})을 나누세요.`;
  }
  if (voice === "leave") {
    return `넘길 일을 정리하기 쉬운 달(${open})과, 결정을 미루고 숨 고를 시간을 둘 달(${slow})을 나누세요.`;
  }
  if (voice === "workplace") {
    return `맡은 일이 정리되기 쉬운 달(${open})과, 새 일을 줄이고 마감만 지킬 달(${slow})을 나누세요.`;
  }
  if (voice === "stay") {
    return `남아 있기 쉬운 달(${open})에는 맡은 일을 정리하고, 부담이 큰 달(${slow})에는 업무 하나를 줄여 보세요.`;
  }
  if (voice === "business") {
    return `작게 시험해 보기 쉬운 달(${open})과, 준비와 점검을 더할 달(${slow})을 나누세요.`;
  }
  if (voice === "moving") {
    return `집을 보기 쉬운 달(${open})과, 지금 집을 정돈할 달(${slow})을 나누세요.`;
  }
  return `추진하기 좋은 달(${open})과 준비와 점검이 필요한 달(${slow})을 나눠, 같은 주에 모든 결정을 몰지 마세요.`;
}

export function filledMonthLine(text, fallback) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (!s || s.length < 8 || /^[—\-–·.\s]+$/.test(s)) return String(fallback || "").trim();
  return s;
}

export function conclusionLines(topic, ctx) {
  const months = ctx.months || [];
  const { best, hard } = pickEnds(months, topic);
  const voice = audienceVoice(topic, ctx);
  const open = monthNames(best);
  const slow = monthNames(hard);
  const master = dayMasterLabel(ctx.chart);
  const nature = DAY_MASTER_NATURE[`${ctx.chart?.dayMasterKo || ""}${ctx.chart?.dayElement || ""}`];
  const monthGod = ctx.chart?.monthGod ? ` 태어난 달의 역할은 ${ctx.chart.monthGod}입니다.` : "";
  const basis = master
    ? `역학 근거: 일간은 ${master}입니다.${nature ? ` ${nature}` : ""}${monthGod}${ctx.cycleLabel ? ` ${ctx.year}년은 ${ctx.cycleLabel} 안입니다.` : ""} 기회·주의 달은 계산된 월운 순위와 그달 십성·12운성으로만 골랐습니다.`
    : `역학 근거: ${ctx.year}년 월운·세운의 십성과 12운성으로만 읽습니다.`;
  const openLabel = easeCareerShiLabel(best[0]?.diShiEasy || best[0]?.diShi || "", voice);
  const slowLabel = easeCareerShiLabel(hard[0]?.diShiEasy || hard[0]?.diShi || "", voice);
  const openShi = String(best[0]?.diShi || "");
  const slowShi = String(hard[0]?.diShi || "");
  const restFlow = /쇠|병|사|묘|절|태|양/;
  const strongFlow = /제왕|건록|장생|관대/;
  const openEasy = openLabel && best.length === 1 ? ` ${best[0].month}월은 ‘${openLabel}’ 흐름입니다.` : " 각 달의 12운성·십성은 월별 상담에서 따로 읽습니다.";
  const slowEasy = slowLabel && hard.length === 1 ? ` ${hard[0].month}월은 ‘${slowLabel}’ 흐름입니다.` : "";
  const yearFlow =
    clean(voice, leadFor(topic, ctx.concern, ctx.year, best, hard, voice, ctx), "") ||
    `연간 흐름: ${ctx.year}년 「${topic.title}」은 추진하기 좋은 달과 준비와 점검이 필요한 달을 나눠 보시면 됩니다.`;
  let oppPractice = practiceOf(voice, "open", best[0]?.month, ctx);
  let slowPractice = practiceOf(voice, "slow", hard[0]?.month, ctx);
  if (restFlow.test(openShi) || restFlow.test(openLabel)) {
    oppPractice =
      voice === "business"
        ? "월운 점수는 같은 해 비교에서 높은 달이지만, 12운성은 숨 고르는 단계입니다. 점수는 순위이고 12운성은 그달의 숨결이라 다를 수 있습니다. 자금과 거래처 준비를 먼저 맞추고, 준비한 한 곳부터 열어 보세요."
        : "월운 점수는 같은 해 비교에서 높은 달이지만, 12운성은 숨 고르는 단계입니다. 점수는 순위이고 12운성은 그달의 숨결이라 다를 수 있습니다. 새 결정보다 이미 준비한 일만 이어 가세요.";
  }
  if (strongFlow.test(slowShi) || strongFlow.test(slowLabel)) {
    slowPractice =
      voice === "business"
        ? "12운성은 움직임이 느껴져도 같은 해 월운 점수는 낮은 편입니다. 고정비와 들어온 일을 맞춘 뒤, 준비한 도전을 한 가지씩 이어 가세요."
        : "12운성은 움직임이 느껴져도 같은 해 월운 점수는 낮은 편입니다. 새 일을 한 번에 키우기보다 준비한 일부터 이어 가세요.";
  }
  const opp = clean(
    voice,
    `기회 시기: ${open} —${openEasy} ${oppPractice}`,
    `기회 시기: ${open}에는 준비한 일 하나를 이어 가세요.`,
  );
  const caution = clean(
    voice,
    `주의 시기: ${slow} —${slowEasy} ${slowPractice}`,
    `주의 시기: ${slow}에는 새 결정보다 준비한 일부터 이어 가세요.`,
  );
  const PREP = {
    hiring: "현실 준비: 이번 주는 지원서 한 장과 면접에서 말할 경험 세 가지만 다듬으세요. 자격 서류가 있으면 빠진 칸만 확인합니다.",
    seeker: "현실 준비: 이번 주는 공고 한 곳의 조건과 서류를 맞춰 보세요.",
    jobChange: "현실 준비: 이번 주는 옮기고 싶은 조건 하나와, 적어 주신 현재 상황에서 정리할 일 하나만 적으세요.",
    promotion: "현실 준비: 이번 주는 해 온 일 한 줄을 기록으로 남기세요.",
    workplace: "현실 준비: 이번 주는 맡은 일 하나와 미룰 일 하나를 나누세요.",
    career: "현실 준비: 이번 주는 맡은 일의 마감 하나만 지키세요.",
    stay: "현실 준비: 이번 주는 계속 다닐 조건 하나만 적으세요.",
    leave: "현실 준비: 이번 주는 넘길 일 목록만 적으세요.",
    left: "현실 준비: 이번 주는 하루 순서와 다음 준비 하나만 적으세요.",
    marriage: "현실 준비: 이번 주는 다음 만남 날짜와 대화 주제 하나만 정하세요.",
    love: "현실 준비: 이번 주는 안부 하나와 다음 약속만 남기세요.",
    family: "현실 준비: 이번 주는 짧은 연락 하나만 먼저 하세요.",
    wealth: "현실 준비: 이번 주는 들어올 날짜와 나갈 날짜를 한 장에 맞추세요.",
    business:
      ctx?.role === "employee"
        ? "현실 준비: 이번 주는 직장 마감 하나와 사업자금·거래처 숫자 하나를 나눠 적으세요."
        : "현실 준비: 이번 주는 고정비와 손익분기점 숫자 하나를 적고, 거래처·고객 한 곳만 확인하세요. 숫자가 보이면 다음 운영이 안정됩니다.",
    health: "현실 준비: 이번 주는 취침 시각 하나만 지키세요. 증상이 있으면 의료진과 상담하세요.",
    retirement: "현실 준비: 이번 주는 하루 순서와 쉴 시간만 먼저 두세요.",
  };
  return [basis, yearFlow, opp, caution, PREP[voice] || PREP.career].filter(Boolean);
}

function explainAnchor(topic, m, ctx) {
  if (!m) return "";
  const voice = audienceVoice(topic, ctx);
  const { god, rel } = parseNote(m.traditionNote);
  const bits = [];
  const breathText = breathFor(voice, m);
  if (breathText) bits.push(`12운성 흐름은 ‘${breathText}’`);
  if (god) bits.push(`역할 기운(십신)은 ${god}`);
  if (!bits.length && !(rel && REL[rel])) return "";
  const gloss = god && (GOD[voice] || GOD.general)[god] ? (GOD[voice] || GOD.general)[god] : "";
  const head = bits.length ? `${m.month}월은 ${bits.join(", ")}입니다.` : `${m.month}월입니다.`;
  const relLine = rel && rel !== "무" && REL[rel] ? REL[rel] : "";
  return clean(voice, `${head} ${relLine} ${gloss}`.trim(), head);
}

export function basisLines(topics, ctx) {
  const list = topics?.length ? topics : [{ topicId: "general", title: "한 해 흐름" }];
  const lines = [];
  const master = dayMasterLabel(ctx.chart);
  const nature = DAY_MASTER_NATURE[`${ctx.chart?.dayMasterKo || ""}${ctx.chart?.dayElement || ""}`];
  if (master) {
    lines.push(
      nature
        ? `일간은 ${master}입니다. 쉽게 말하면 ${nature}입니다.`
        : `일간은 ${master}입니다.`,
    );
  }
  if (ctx.chart) {
    lines.push(strengthLayerCopy(ctx.chart));
  }
  if (ctx.cycleLabel) {
    lines.push(`대운은 약 10년 단위의 큰 흐름입니다. ${ctx.year}년은 ${ctx.cycleLabel} 안에 있습니다.`);
  }
  let sharedMonthHead = "";
  for (const topic of list) {
    const voice = voiceOf(topic);
    const elTopic = ELEMENT_TOPIC[voice] || "year";
    if (ctx.ysHee && ctx.ysHee !== "—") {
      const phrase = favorBundlePhrase(ctx.ysHee, elTopic);
      const line = `「${topic.title}」에서 들이면 숨이 트이기 쉬운 기운은 ${phrase} 쪽입니다.`;
      const kept = clean(voice, line, "");
      if (kept) lines.push(kept);
    }
    const { best } = pickEnds(ctx.months, topic);
    const anchor = explainAnchor(topic, best[0], ctx);
    if (!anchor) continue;
    const monthHead = (anchor.match(/^(\d{1,2}월은 .+?입니다\.)/) || [])[1] || "";
    if (monthHead && monthHead === sharedMonthHead) {
      const rest = anchor.slice(monthHead.length).trim();
      if (rest) lines.push(`「${topic.title}」에서는 ${rest}`);
      continue;
    }
    lines.push(list.length > 1 ? `「${topic.title}」 · ${anchor}` : anchor);
    if (monthHead) sharedMonthHead = monthHead;
  }
  if (list.some((t) => voiceOf(t) === "health")) {
    lines.push(
      "위 내용은 생활 리듬을 읽는 역학적 참고입니다. 질병·특정 장기·발병 시기·수명·사고·수술·치료 결과를 사주로 확정하지 않습니다. 일반 건강관리(수면·식사·휴식·가벼운 움직임)와는 구분해서 보세요.",
    );
  }
  const seen = new Set();
  return lines.filter((line) => {
    if (!line || seen.has(line)) return false;
    seen.add(line);
    return true;
  });
}

export function situationLines(topics, ctx) {
  const list = topics?.length ? topics : [{ topicId: "general", title: "한 해 흐름" }];
  const voices = list.map((topic) => audienceVoice(topic, ctx));
  const stage = lifeStage(ctx);
  const lines = [];
  const concern = String(ctx?.concern || "").replace(/\s+/g, " ").trim();
  if (concern && concern.length <= 180) {
    lines.push(`적어 주신 고민은 “${concern}”입니다. 아래는 이 고민과 계산된 달의 속도를 함께 본 상담이며, 추진하기 좋은 달에는 도전하고 준비와 점검이 필요한 달에는 보완하시면 됩니다.`);
  } else if (concern) {
    lines.push("적어 주신 고민을 기준으로, 계산된 달의 속도를 생활 준비로 옮기시면 됩니다. 오늘 할 수 있는 일 하나가 다음 흐름을 엽니다.");
  }
  const askedCareer = voices.some((voice) => CAREER_INTENTS.includes(voice));
  if (!askedCareer && stage === "left") {
    lines.push("직장을 놓고 다음을 보시는 중이라면, 회사 안의 일과 평가를 전제로 읽지 않으셔도 됩니다. 하루 생활과 다음 준비의 속도만 보시면 됩니다.");
  } else if (stage === "retiree") {
    lines.push("은퇴 이후라면 출근과 평가가 아니라, 하루 순서와 사람, 쉬는 시간을 기준으로 읽으시면 됩니다.");
  } else if (stage === "seeker") {
    lines.push("서류와 면접 준비의 속도로 읽으시면 됩니다. 관심 공고에 맞춰 준비하고 적극 지원하시면 만남의 문이 열립니다.");
  } else if (stage === "owner") {
    lines.push("가게와 손님, 고정비를 기준으로 읽으시면 됩니다. 숫자를 맞추시면 운영이 한결 안정됩니다.");
  } else if (voices.includes("health") && voices.length === 1) {
    lines.push("지금은 수면, 식사, 가벼운 움직임, 스트레스를 덜어 쉬는 시간을 어떻게 지킬지 보는 자리입니다.");
  } else if (voices.includes("health") && voices.includes("family")) {
    lines.push("지금은 부부 사이의 대화와, 두 사람의 생활 리듬·휴식을 함께 묻는 자리입니다.");
  } else if (voices.includes("stay")) {
    lines.push("지금은 새 직장으로 옮길지보다, 지금 다니는 일을 계속할 수 있는 페이스를 보는 자리입니다.");
  } else if (voices.includes("business") && /전환/.test(ctx.concern || "")) {
    const start = Number(ctx?.startupMonth);
    lines.push(
      start >= 1 && start <= 12
        ? `적어 주신 질문은 사업전환입니다. 현재 직장과 ${start}월 이후의 사업 계획을 구분해 읽습니다. 점수가 낮아도 포기하거나 무조건 미루라는 뜻은 아닙니다.`
        : "적어 주신 질문은 사업전환입니다. 전환 날짜를 적어 주시지 않아 임의로 만들지 않습니다. 현재 직장과 앞으로의 사업 계획을 구분해 읽습니다.",
    );
  } else if (voices.includes("business") && /시작|창업|해도 될|새/.test(ctx.concern || "")) {
    lines.push("지금은 가게를 크게 열어도 되는지가 아니라, 작게 시험해 볼 준비가 되었는지를 보는 자리입니다.");
  } else if (voices.includes("wealth")) {
    lines.push("지금은 돈이 한꺼번에 늘어날지보다, 들어오고 나가는 돈을 어떻게 맞출지를 보는 자리입니다.");
  } else if (voices.includes("retirement")) {
    lines.push("지금은 노후의 하루 일과, 휴식, 사람과의 거리, 생활비 속도를 보는 자리입니다.");
  } else if (voices.includes("children")) {
    lines.push("지금은 자녀의 합격보다, 자녀와 어떻게 듣고 함께 있을지를 보는 자리입니다.");
  } else if (voices.includes("moving")) {
    lines.push("지금은 당장 짐을 쌀지보다, 집을 볼 달과 지금 거처를 정돈할 달을 나누는 자리입니다.");
  } else if (voices.includes("family")) {
    lines.push("지금은 가족의 잘잘못보다, 대화와 함께하는 시간을 어떻게 나눌지를 보는 자리입니다.");
  } else {
    lines.push(`지금은 「${list.map((t) => t.title).join(" · ")}」에 한정해, 계산된 흐름만 생활 일정으로 옮기는 자리입니다.`);
  }
  if (voices.includes("jobChange")) {
    lines.push(
      stage === "employee" || stage === "owner"
        ? "적어 주신 질문은 이직입니다. 지금은 다니고 계신 상황이므로, 옮길 준비와 지금 일의 인수인계를 나누어 봅니다. 한 곳의 조건만 끝까지 보시면 방향이 분명해집니다."
        : "적어 주신 질문은 이직입니다. 지금 다니는 곳이 없다면 맡은 일이나 평가는 전제로 두지 않고, 다음 자리로 옮길 준비만 봅니다.",
    );
  }
  if (voices.includes("hiring")) {
    lines.push("적어 주신 질문은 취업입니다. 채용정보·이력서·경력·면접·자격 준비를 중심으로 읽고, 관심 공고에 맞춰 적극 지원해 보시면 다음 만남이 열립니다.");
  }
  if (voices.includes("promotion")) {
    lines.push(
      stage === "employee"
        ? "적어 주신 질문은 승진입니다. 지금은 재직 중이므로, 맡은 일의 기록과 보고 시점을 남기시면 평가의 근거가 됩니다."
        : "적어 주신 질문은 승진입니다. 지금은 재직 평가로 읽지 않고, 다음 역할의 책임 범위만 참고로 봅니다.",
    );
  }
  if (voices.includes("leave")) {
    lines.push("적어 주신 질문은 퇴직입니다. 넘길 일과 이후 하루 순서를 나누어 보시면 다음 생활이 편해집니다.");
  }
  if (voices.includes("workplace")) {
    lines.push("적어 주신 질문은 직장입니다. 업무 성과, 상사와 동료, 평가와 직장 생활의 안정을 중심으로 봅니다.");
  }
  if (stage === "employee" && voices.includes("stay")) {
    lines.push("입력하신 상황은 재직입니다. 그만두는 결정보다 맡은 일의 범위를 먼저 봅니다.");
  }
  if (ctx.status === "married" && (voices.includes("family") || voices.includes("marriage"))) {
    lines.push("입력된 상황은 기혼입니다. 배우자와의 일정과 대화를 먼저 봅니다.");
  }
  return lines.slice(0, askedCareer ? 6 : 4);
}

function halfPair(topic, months, ctx) {
  const voice = audienceVoice(topic, ctx);
  const first = (months || []).filter((m) => Number(m.month) <= 6);
  const second = (months || []).filter((m) => Number(m.month) >= 7);
  const phrase = (list, label) => {
    if (!list.length) return "";
    const ranked = rankedMonths(list, topic);
    const open = ranked[0];
    const slow = ranked[ranked.length - 1];
    const openScore = monthValue(open, topic);
    const slowScore = monthValue(slow, topic);
    const openKind = band(openScore) === "slow" ? "mid" : "open";
    const head =
      Number(open.month) === Number(slow.month)
        ? `${label}에는 ${open.month}월(참고 ${openScore}점)을 중심으로 보세요.`
        : `${label}에는 ${open.month}월(참고 ${openScore}점)이 기회를 활용하기 좋고, ${slow.month}월(참고 ${slowScore}점)은 부족한 부분을 보완하며 꾸준히 도전해 보세요.`;
    return clean(voice, head, head);
  };
  return [phrase(first, "상반기(1~6월)"), phrase(second, "하반기(7~12월)")].filter(Boolean);
}

export const MIDDLE_MONTH_NOTE =
  "점수가 높은 달과 속도를 낮출 달만 활동할 수 있는 것은 아닙니다. 그 사이에 있는 달에도 이미 정한 일과 일상은 평소처럼 이어가시면 됩니다. 점수가 낮아도 준비를 멈추지 마시고, 오늘 할 수 있는 일 하나를 이어 가시면 다음 기회가 열립니다.";

function mixedScoreAxisNote(topics) {
  const axes = new Set((topics || []).map((topic) => fieldOf(topic)));
  if (axes.size < 2) return "";
  if (axes.has("wealthScore") && axes.has("careerScore")) {
    return "같은 달의 점수가 주제마다 다를 수 있습니다. 사업·창업·개업운은 재물·현금 흐름 참고 지수이고, 취업·직장 관련 주제는 직업운 참고 지수입니다. 계산 공식을 바꾸지 않으며, 합격률·성공률·수익률이 아닙니다.";
  }
  return "주제마다 참고 지수가 다릅니다. 계산 공식을 바꾸지 않으며, 같은 달의 숫자가 달라도 모순이 아닙니다.";
}

export function paceChoiceLines(topics, ctx) {
  const list = topics?.length ? topics : [{ topicId: "general", title: "한 해 흐름" }];
  const lines = [];
  const axisNote = mixedScoreAxisNote(list);
  if (axisNote) lines.push(axisNote);
  for (const topic of list) {
    const months = ctx?.months || [];
    const { best, hard } = pickEnds(months, topic);
    if (!best.length) continue;
    const voice = audienceVoice(topic, ctx);
    const bestSet = new Set(best.map((m) => Number(m.month)));
    const hardSet = new Set(hard.map((m) => Number(m.month)));
    const mid = months.filter((m) => !bestSet.has(Number(m.month)) && !hardSet.has(Number(m.month)));
    const prefix = list.length > 1 ? `【${topic.title}】 ` : "";
    const open = byMonth(best).map((m) => `${m.month}월(${monthValue(m, topic)}점)`).join("·");
    const slow = byMonth(hard).map((m) => `${m.month}월(${monthValue(m, topic)}점)`).join("·");
    const midNames = mid.map((m) => `${m.month}월`).join("·");
    const nowHint =
      voice === "jobChange"
        ? "옮길 조건을 비교하기 쉬운 달입니다. 한 곳만 끝까지 보시면 방향이 분명해집니다."
        : voice === "hiring"
          ? "이력서와 면접을 준비하기 쉬운 달입니다. 관심 공고에 맞춰 적극 지원하시면 만남의 문이 열립니다."
          : voice === "workplace"
            ? "업무 성과와 직장 내 호흡을 정리하기 쉬운 달입니다. 상사·동료와 확인하시면 자리가 안정됩니다."
          : voice === "promotion"
            ? "맡은 일의 기록을 정리하기 쉬운 달입니다. 남겨 두시면 평가의 근거가 됩니다."
            : voice === "wealth"
              ? "들어오고 나가는 돈을 맞춰 보기 쉬운 달입니다. 남는 액수를 보시면 다음 선택이 분명해집니다."
              : voice === "retirement"
                ? "하루 일과와 휴식을 지키기 쉬운 달입니다. 은퇴 날짜는 제도와 몸의 영역이니 의료·생활을 먼저 보세요."
                : "준비된 일 하나를 진행하기 쉬운 달입니다. 작은 실천이 다음 흐름을 엽니다.";
    const nowLine = clean(
      voice,
      `${prefix}지금 추진을 검토해 볼 달은 ${open}입니다. ${nowHint}`,
      `${prefix}지금 추진을 검토해 볼 달은 ${open}입니다. 자신감을 가지고 한 가지만 진행해 보세요.`,
    );
    const waitLine = clean(
      voice,
      `${prefix}준비와 점검을 더할 달은 ${slow}입니다. 이미 정한 일을 지키며, 다음 도전 하나만 준비하세요.`,
      `${prefix}준비와 점검을 더할 달은 ${slow}입니다. 이미 시작한 점검을 이어 가세요.`,
    );
    const midLine = midNames
      ? `${prefix}${midNames}은 그 사이의 달입니다. 활동을 멈추라는 뜻이 아니라, 이미 정한 일과 일상을 평소처럼 이어가면 되는 달입니다.`
      : "";
    [nowLine, waitLine, midLine].filter(Boolean).forEach((line) => lines.push(line));
  }
  return lines;
}

export function halfLines(topics, ctx) {
  const list = topics?.length ? topics : [{ topicId: "general", title: "한 해 흐름" }];
  const lines = [];
  for (const topic of list) {
    const prefix = list.length > 1 ? `【${topic.title}】 ` : "";
    halfPair(topic, ctx.months, ctx).forEach((line) => lines.push(`${prefix}${line}`));
  }
  return lines;
}

function noteFor(voice, which, names, ctx = null) {
  if (voice === "jobChange" && ctx && !employedNow(ctx)) {
    return which === "best"
      ? `옮길 조건을 비교하기 쉬운 달: ${names}. 한 곳의 조건만 이 달에 적어 보세요.`
      : `결정을 미룰 달: ${names}. 바로 옮기겠다고 정하지 말고 원하는 조건만 다시 보세요.`;
  }
  if (voice === "business" && ctx?.startupConfirmed) {
    return which === "best"
      ? `작게 시험해 보기 쉬운 달: ${names}. 손님 반응과 고정비를 이 달에 보세요.`
      : `기회를 준비하며 도전할 달: ${names}. 규모와 나가는 돈을 맞춘 뒤, 준비한 개업은 한 걸음씩 이어 가세요.`;
  }
  const map = {
    health: {
      best: `리듬을 지키기 쉬운 달: ${names}. 수면·식사·가벼운 걷기를 이 달에 고정해 보세요.`,
      hard: `페이스를 낮출 달: ${names}. 새 일정보다 숨 고를 시간을 먼저 비우세요.`,
    },
    wealth: {
      best: `돈을 정리하기 쉬운 달: ${names}. 들어올 돈과 나갈 돈을 이 달에 맞춰 보세요.`,
      hard: `지출을 늦출 달: ${names}. 새 빚과 큰 송금은 미루세요.`,
    },
    business: {
      best: `작게 시험해 보기 쉬운 달: ${names}. 손님 반응과 고정비를 이 달에 보세요.`,
      hard: `기회를 준비하며 도전할 달: ${names}. 고정비와 손님 반응을 맞춘 뒤, 준비한 개업·홍보는 한 가지씩 이어 가세요.`,
    },
    stay: {
      best: `남기 쉬운 달: ${names}. 맡은 일과 성과를 이 달에 정리해 보세요.`,
      hard: `범위를 줄여 볼 달: ${names}. 사표보다 부담되는 일 하나를 빼세요.`,
    },
    jobChange: {
      best: `옮길 조건을 비교하기 쉬운 달: ${names}. 한 곳의 조건과 지금 일의 인수인계만 이 달에 적어 보세요.`,
      hard: `결정을 미룰 달: ${names}. 바로 옮기겠다고 정하지 말고 지금 마감만 지키세요.`,
    },
    hiring: {
      best: `이력서와 면접을 다듬기 쉬운 달: ${names}. 관심 공고에 맞춰 적극 지원하세요.`,
      hard: `서류를 보완할 달: ${names}. 이력서 한 건과 면접에서 막힌 질문 하나만 보완하세요. 보완이 다음 기회를 엽니다.`,
    },
    promotion: {
      best: `성과를 정리하기 쉬운 달: ${names}. 맡은 일 한 줄과 보고할 내용 하나만 남기세요.`,
      hard: `결과를 서두르지 않을 달: ${names}. 새 일을 벌리기보다 지금 마감을 지키세요.`,
    },
    leave: {
      best: `넘길 일을 정리하기 쉬운 달: ${names}. 서류와 정산 날짜를 이 달에 확인하세요.`,
      hard: `결정을 미룰 달: ${names}. 새 일정보다 숨 고를 시간을 먼저 두세요.`,
    },
    workplace: {
      best: `맡은 일이 정리되기 쉬운 달: ${names}. 이번 주 성과 하나를 상사에게 보여 주세요.`,
      hard: `속도를 낮출 달: ${names}. 새 일을 받기보다 맡은 성과와 동료와의 확인부터 마무리하세요.`,
    },
    career: {
      best: `추진하기 좋은 달: ${names}. 질문하신 일 하나만 이 달에 잡으세요.`,
      hard: `속도를 낮출 달: ${names}. 큰 결정은 미루세요.`,
    },
    seeker: {
      best: `서류를 다듬기 쉬운 달: ${names}. 관심 공고에 맞춰 이 달에 적극 지원해 보세요.`,
      hard: `서류를 보완할 달: ${names}. 서류 한 건을 다시 보세요. 다듬은 한 장이 다음 면접을 받쳐 줍니다.`,
    },
    left: {
      best: `하루 준비를 나누기 쉬운 달: ${names}. 다음 준비 하나만 이 달에 적으세요.`,
      hard: `속도를 낮출 달: ${names}. 회사 일정이 아니라 숨 고를 시간을 먼저 두세요.`,
    },
    retirement: {
      best: `일과와 휴식을 나누기 쉬운 달: ${names}.`,
      hard: `일정을 줄일 달: ${names}. 새 일보다 쉬는 날을 먼저 지키세요.`,
    },
    children: {
      best: `자녀와 함께 있기 쉬운 달: ${names}. 듣기부터 하세요.`,
      hard: `잔소리를 줄일 달: ${names}. 성적 이야기보다 안부를 먼저 물으세요.`,
    },
    family: {
      best: `부부 대화를 나누기 쉬운 달: ${names}. 짧은 식사나 산책을 잡으세요.`,
      hard: `말을 미룰 달: ${names}. 화난 이야기는 하루 뒤에 하세요.`,
    },
    marriage: {
      best: `만남을 정하기 쉬운 달: ${names}.`,
      hard: `결정을 미룰 달: ${names}. 관계를 몰아붙이지 마세요.`,
    },
    love: {
      best: `약속을 정하기 쉬운 달: ${names}.`,
      hard: `확인을 미룰 달: ${names}. 연락이 적어도 바로 단정하지 마세요.`,
    },
    moving: {
      best: `집을 보기 쉬운 달: ${names}. 보는 날과 정하는 날을 나누세요.`,
      hard: `지금 집을 정돈할 달: ${names}. 바로 옮기지 마세요.`,
    },
    study: {
      best: `공부 범위를 끝내기 쉬운 달: ${names}.`,
      hard: `오답을 다시 볼 달: ${names}. 새 신청은 미루세요.`,
    },
  };
  const row = map[voice] || {
    best: `추진하기 좋은 달: ${names}. 질문하신 일 하나만 이 달에 옮기세요.`,
    hard: `속도를 낮출 달: ${names}. 큰 결정은 미루세요.`,
  };
  return String(row[which] || "")
    .replace(/이 달에는/g, namedMonthsClause(names))
    .replace(/이 달에/g, namedMonthsClause(names).replace(/에는$/, "에"));
}

export function monthPack(topics, ctx) {
  const list = topics?.length ? topics : [{ topicId: "general", title: "한 해 흐름" }];
  const primary = list[0];
  const months = ctx.months || [];
  const { best, hard } = pickEnds(months, primary);
  const bestSet = new Set(best.map((m) => Number(m.month)));
  const hardSet = new Set(hard.map((m) => Number(m.month)));
  const titles = list.map((t) => t.title).join(" · ");
  const axisNote = mixedScoreAxisNote(list);
  const intro = `${ctx.year}년 1월부터 12월까지는 「${titles}」만 풀어 둡니다. 달은 이 질문의 흐름으로 골랐으니, 추진하기 좋은 달에는 준비하고 준비와 점검이 필요한 달에는 보완하시면 됩니다.${axisNote ? ` ${axisNote}` : ""}`;
  const lines = months.map((m) => {
    const kind = bestSet.has(Number(m.month)) ? "open" : hardSet.has(Number(m.month)) ? "slow" : "mid";
    const phase = startupPhasePrefix(Number(m.month), ctx);
    const parts = list.map((topic, ti) => {
      const sentence =
        monthSentence(topic, m, kind, { ...ctx, _skipBreath: ti > 0, _skipRel: ti > 0, _skipEncourage: ti > 0 }) ||
        MONTH_SAFE[audienceVoice(topic, ctx)] ||
        MONTH_SAFE.general;
      return list.length > 1 ? `${topic.title}: ${sentence}` : sentence;
    });
    return `${m.month}월 — ${phase}${parts.join(" ")}`;
  });
  const axisLabel =
    list.length > 1 ? list.map((t) => t.title).join("·") : primary.title || "질문";
  const bestNote = list
    .map((topic) => {
      const ends = pickEnds(months, topic);
      const v = audienceVoice(topic, ctx);
      const text = noteFor(v, "best", monthNames(ends.best), ctx);
      const kept = clean(v, text, "");
      return kept && list.length > 1 ? `${topic.title}: ${kept}` : kept;
    })
    .filter(Boolean)
    .join(" ");
  const hardNote = list
    .map((topic) => {
      const ends = pickEnds(months, topic);
      const v = audienceVoice(topic, ctx);
      const text = noteFor(v, "hard", monthNames(ends.hard), ctx);
      const kept = clean(v, text, "");
      return kept && list.length > 1 ? `${topic.title}: ${kept}` : kept;
    })
    .filter(Boolean)
    .join(" ");
  return {
    intro,
    monthLines: lines,
    best,
    hard,
    axisLabel,
    bestNote,
    hardNote,
    note: `위 달은 질문하신 주제로만 골랐습니다. 점수가 높은 달에는 준비하고, 속도를 낮출 달에는 부족한 부분을 보완하시면 됩니다. 그 사이에 있는 달에도 이미 정한 일과 일상은 평소처럼 이어가시면 됩니다. 점수가 낮아도 활동을 멈추지 마세요.`,
  };
}

/** 질문(생활비·수입·부업 등)과 잇는 연도 풀이. 10년 세운 장 문장을 복사하지 않음. */
function yearQuestionLine(topic, row, chart, ctx, tone, score) {
  const year = row?.year;
  const gz = row?.gzLabel || row?.gzKo || "";
  const gan = row?.gan || String(row?.gz || row?.gzFull || "")[0] || "";
  const god = chart?.dayStem && gan ? tenGod(chart.dayStem, gan) : "";
  const q = String(ctx?.concern || "");
  const moneyQ = /생활비|수입|부업|재물|돈|노후|은퇴/.test(q) || ctx?.role === "retiree" || topic?.topicId === "wealth";
  const wealthScore = row?.wealth?.score ?? score;
  const basis = {
    식신: "이미 아는 재주가 표현으로 나가는 해로 읽습니다.",
    상관: "생각이 빨라 말과 지출이 앞서는 해로 읽습니다.",
    정재: "들어오는 것과 나가는 것을 짝 맞추기 쉬운 해로 읽습니다.",
    편재: "한 건의 기회가 눈에 띄기 쉬운 해로 읽습니다.",
    정인: "도움·문서·정리가 붙는 해로 읽습니다.",
    편인: "혼자 가진 경험을 가려 쓰는 해로 읽습니다.",
    비견: "내 몫과 남의 몫이 겹치기 쉬운 해로 읽습니다.",
    겁재: "큰 송금·보증이 한 주에 몰리기 쉬운 해로 읽습니다.",
    정관: "세금·보험·공과처럼 날짜가 있는 약속이 먼저인 해로 읽습니다.",
    편관: "갑작스러운 부탁이 들어오기 쉬운 해로 읽습니다.",
  };
  const living = {
    식신: "생활비는 이미 들어오는 이체를 먼저 확인하고, 새 고정 지출은 열지 마세요.",
    상관: "생활비 이체 날짜를 달력에 옮기고, 충동 지출은 하루 미루세요.",
    정재: "안정 수입은 입금일과 공과 날을 한 장에 맞추는 데서 시작합니다.",
    편재: "생활비를 한 건의 기회에 묶지 말고, 고정 이체를 먼저 빼 두세요.",
    정인: "생활비는 도움·정리처럼 날짜가 보이는 소액부터 적으세요.",
    편인: "생활비는 혼자 감당하는 범위만 남기고, 공동 지출은 역할을 적으세요.",
    비견: "생활비 통장과 공동 명의 돈을 섞지 마세요.",
    겁재: "생활비는 이미 들어오는 돈부터 보고, 큰 송금은 같은 주에 두지 마세요.",
    정관: "세금·보험을 빼고 남은 금액만 생활비로 보세요.",
    편관: "갑작스러운 일의 대가를 생활비에 넣지 말고 따로 적으세요.",
  };
  const side = {
    식신: "부업은 짧은 설명·정리처럼 이미 아는 일만 시간과 금액을 적어 시험하세요.",
    상관: "새 활동은 제안만 메모하고, 초기 비용이 드는 일은 미루세요.",
    정재: "부업보다 이체 확인이 먼저입니다. 새 일은 주당 시간 한도를 정한 뒤입니다.",
    편재: "부업은 한 건만 조건을 보고, 두 번째 기회는 같은 달에 열지 마세요.",
    정인: "부업은 서류·안내처럼 부담이 적은 형태만 작게 보세요.",
    편인: "새 활동은 가진 경험을 나누는 한 가지로 한정하세요.",
    비견: "공동 명의 부업은 피하고, 내 시간과 내 금액만 적으세요.",
    겁재: "새 일은 보증·선입금이 없는 것만 보세요.",
    정관: "부업 계약은 세금·보험 날짜와 겹치지 않게 두세요.",
    편관: "갑작스러운 일거리는 시간과 대가를 글로 남긴 뒤에만 받으세요.",
  };
  const voiceNow = audienceVoice(topic, ctx);
  if (voiceNow === "hiring" || voiceNow === "seeker" || CAREER_INTENTS.includes(voiceNow)) {
    basis.겁재 = voiceNow === "hiring" || voiceNow === "seeker"
      ? "지원이 한 주에 몰리기 쉬운 해로 읽습니다."
      : "한 주에 일이 몰리기 쉬운 해로 읽습니다.";
  }
  const watchByVoice = {
    hiring: {
      기회: "서류 한 곳만 다듬고, 지원을 한꺼번에 늘리지 마세요.",
      신중: "이력서와 면접에서 막힌 부분 한 건만 다시 보세요.",
      보통: "면접·제출 날짜가 겹치지 않게 두세요.",
    },
    seeker: {
      기회: "공고 한 곳의 서류만 맞춰 보세요.",
      신중: "한 곳의 서류를 다듬고 부족한 점을 보완하세요.",
      보통: "만남 날짜가 겹치지 않게 두세요.",
    },
    jobChange: {
      기회: "옮길 조건 하나만 끝까지 비교하세요.",
      신중: "결정과 지금 마감을 같은 주에 몰지 마세요.",
      보통: "인수인계 목록과 다음 조건을 나눠 적으세요.",
    },
    workplace: {
      기회: "맡은 일의 결과 한 줄만 남기세요.",
      신중: "새 일보다 이번 주 마감만 지키세요.",
      보통: "역할 범위를 한 줄로 말해 두세요.",
    },
  };
  const watch = watchByVoice[voiceNow] || {
    기회: "참고 흐름이 열려도 한 가지만 진행하세요.",
    신중: "속도를 낮추고, 준비한 일부터 이어 가세요.",
    보통: "새 일과 큰 결정을 같은 주에 겹치지 마세요.",
  };
  const scoreBit = score != null ? `참고 ${score}점` : "";
  const wealthBit = moneyQ && wealthScore != null ? `재물 ${wealthScore}점` : "";
  const head = `${year}년 ${gz} · 십성 ${god || "—"} · ${tone} · ${[scoreBit, wealthBit].filter(Boolean).join(" · ")}`;
  if (!moneyQ) {
    const godLife = (GOD[audienceVoice(topic, ctx)] || GOD.general)[god] || "";
    const gloss = String(godLife).replace(/달입니다/g, "해입니다");
    return polishCustomerCopy(
      `${head} — ${basis[god] || "그해의 역할만 질문과 이어 읽습니다."} ${gloss || "질문하신 일의 속도와 쉼만 나누어 보세요."} ${watch[tone] || ""} ${periodEncourage(score, { voice: voiceNow, slot: "year", year, ageBand: ctx?.ageBand })}`,
    );
  }
  return polishCustomerCopy(
    `${head} — ${basis[god] || "그해의 역할만 질문과 이어 읽습니다."} ${living[god] || "생활비는 입금과 고정 지출을 한 장에 맞추세요."} ${side[god] || "부업은 이미 아는 일만 작게 보세요."} ${watch[tone] || ""} ${periodEncourage(score, { voice: voiceNow, slot: "year", year, ageBand: ctx?.ageBand })}`,
  );
}

function yearSentence(topic, row, chart, ctx, seen = null) {
  const voice = audienceVoice(topic, ctx);
  const god = chart?.dayStem && row?.gan ? tenGod(chart.dayStem, row.gan) : "";
  const rawGloss = god && (GOD[voice] || GOD.general)[god] ? (GOD[voice] || GOD.general)[god] : "";
  const gloss = String(rawGloss).replace(/달입니다/g, "해입니다");
  const score = yearValue(row, topic);
  const pace = (PACE[voice] || PACE.general)[band(score)];
  const gz = row?.gzLabel || "";
  const head = `${row.year}년 ${gz}`.trim();
  const scoreBit = score != null ? `참고 ${score}점` : "";
  const titled = scoreBit ? `${head} (${scoreBit})` : head;
  const glossKey = `${voice}|${god}`;
  let extra = gloss;
  if (seen) {
    if (extra && seen.has(glossKey)) extra = "";
    else if (extra) seen.add(glossKey);
    if (seen.has(pace)) {
      extra = extra || `세운 ${god || "—"}이라 ${row.year}년만의 글자로 읽습니다.`;
    } else {
      seen.add(pace);
    }
  }
  const counsel = periodEncourage(score, { voice, slot: "year", year: Number(row.year) || 0, ageBand: ctx?.ageBand });
  return clean(voice, `${titled} — ${counsel} ${pace} ${extra}`.trim(), `${titled} — ${counsel} ${pace}`);
}

export function outlookPack(topics, windowYears, ctx, horizon) {
  const list = topics?.length ? topics : [{ topicId: "general", title: "한 해 흐름" }];
  const primary = list[0];
  const voice = audienceVoice(primary, ctx);
  const start = ctx.year;
  const end = start + horizon - 1;
  const ranked = [...(windowYears || [])]
    .map((y) => ({ y, s: yearValue(y, primary) }))
    .filter((x) => x.s != null)
    .sort((a, b) => b.s - a.s);
  const best = ranked[0];
  const hard = ranked[ranked.length - 1];
  let summary = `${start}년부터 ${end}년까지는 「${list.map((t) => t.title).join(" · ")}」만 비교했습니다.`;
  if (best) summary += ` 추진하기 좋은 해는 ${best.y.year}년입니다.`;
  if (hard && hard.y.year !== best?.y.year) summary += ` 준비와 점검이 필요한 해는 ${hard.y.year}년입니다.`;
  summary += ` ${TAIL[voice] || TAIL.general}`;
  summary = clean(voice, summary, `${start}년부터 ${end}년까지 같은 질문으로만 비교했습니다. ${TAIL[voice] || TAIL.general}`);

  const byYear = new Map((windowYears || []).map((y) => [Number(y.year), y]));
  const chrono = [];
  for (let y = start; y <= end; y += 1) {
    chrono.push(byYear.get(y) || { year: y, gzLabel: "", gzKo: "" });
  }
  const toneOf = (s) => {
    const b = band(s);
    if (b === "open") return "기회";
    if (b === "slow") return "신중";
    return "보통";
  };
  const yearFlow = chrono.map((y) => {
    const s = yearValue(y, primary);
    const tone = toneOf(s);
    return yearQuestionLine(primary, y, ctx.chart, ctx, tone, s);
  });
  const oppSet = new Set(chrono.filter((y) => toneOf(yearValue(y, primary)) === "기회").map((y) => y.year));
  const cautSet = new Set(chrono.filter((y) => toneOf(yearValue(y, primary)) === "신중").map((y) => y.year));
  const opportunities = ranked
    .filter((x) => oppSet.has(x.y.year))
    .sort((a, b) => Number(a.y.year) - Number(b.y.year))
    .map(
      (x) =>
        `${x.y.year}년 ${x.y.gzLabel || x.y.gzKo || ""} · 참고 ${x.s}점 — 기회. ${periodEncourage(x.s, { voice, slot: "year", year: x.y.year, ageBand: ctx?.ageBand })}`,
    );
  const cautions = ranked
    .filter((x) => cautSet.has(x.y.year))
    .sort((a, b) => Number(a.y.year) - Number(b.y.year))
    .map(
      (x) =>
        `${x.y.year}년 ${x.y.gzLabel || x.y.gzKo || ""} · 참고 ${x.s}점 — 신중. ${periodEncourage(x.s, { voice, slot: "year", year: x.y.year, ageBand: ctx?.ageBand })}`,
    );

  const actions = [];
  const push = (line) => {
    const kept = clean(voice, line, "");
    if (kept && !actions.includes(kept)) actions.push(kept);
  };
  if (voice === "health") {
    push("이번 주는 취침 시각 하나만 알람으로 정해 두세요.");
    push("평일 식사 시간 중 거르는 끼니가 있으면, 그 끼니만 먼저 지키세요.");
    push("걷기는 숨이 차지 않는 속도로 하고, 운동량을 갑자기 늘리지 마세요.");
    push("스트레스가 크면 일정을 하나 빼세요. 증상이 이어지면 의료진과 상담하세요.");
  } else if (voice === "wealth") {
    if (ctx?.role === "retiree") {
      push("이번 주에는 이미 들어오는 이체 날짜와, 가벼운 일거리에 쓸 수 있는 시간만 한 줄로 적으세요.");
      push("초기 비용이 드는 일보다, 이미 아는 일을 한 번만 시험하세요. 새 대출은 같은 주에 결정하지 마세요.");
    } else {
      push("이번 주에는 들어온 돈과 나갈 돈을 날짜별로 적어, 남는 액수만 먼저 보세요.");
      push("갚는 날짜가 있으면 달력에 옮기고, 새 대출은 같은 주에 결정하지 마세요.");
    }
  } else if (voice === "business") {
    push("바로 문을 열기 전에, 한 달 고정비와 예상 손님을 같은 메모에 적어 보세요.");
    push("크게 시작하기 전에 작은 시험이나 하루 체험부터 잡아 보세요. 손님 반응을 보면 다음 한 걸음이 분명해집니다.");
  } else if (voice === "stay") {
    push("이번 주, 맡은 일과 빼도 되는 일 하나씩만 적어 보세요.");
    push("바로 그만두기보다, 부담이 큰 업무의 범위를 줄일 수 있는지 확인해 보세요.");
  } else if (voice === "jobChange") {
    if (employedNow(ctx)) {
      push("이번 주에는 옮기고 싶은 조건 하나와, 지금 일에서 넘길 일 하나만 적어 보세요.");
    } else {
      push("이번 주에는 옮기고 싶은 조건 하나와, 해 온 일 하나만 적어 보세요.");
    }
    push("여러 곳을 동시에 알아보기보다 한 곳의 조건만 비교하세요. 끝까지 보시면 옮길지 남을지가 분명해집니다.");
  } else if (voice === "hiring") {
    push("이번 주에는 지원할 곳 하나의 이력서와 자기소개서를 채용공고에 맞춰 다시 보세요. 한 장을 다듬으면 면접의 문이 열립니다.");
    push("만남이 있으면 날짜 하나만 달력에 적고, 같은 날에 몰지 마세요.");
  } else if (voice === "promotion") {
    push("이번 주 안에 맡은 일의 성과 하나를 한 줄로 남기세요.");
    push("보고할 내용이 있으면 하나만 정리하세요. 기록이 평가의 근거가 됩니다.");
  } else if (voice === "leave") {
    push("이번 주에는 넘길 일 하나와 챙길 서류 하나만 적어 보세요.");
    push("그만둔 뒤의 하루 순서를 하나만 정해 보세요. 작은 루틴이 다음 생활을 받쳐 줍니다.");
  } else if (voice === "workplace") {
    push("이번 주 업무 성과 하나와 상사·동료와 확인할 일을 한 줄로 적어 보세요.");
    push("새 일을 받기 전에, 맡은 성과와 직장 내 호흡부터 마무리하세요.");
  } else if (voice === "career") {
    push("이번 주 안에 질문하신 일 하나만 한 줄로 남기세요.");
    push("결정은 한 번에 하나만 달력에 올리세요.");
  } else if (voice === "seeker") {
    push("이번 주에는 지원 한 곳의 이력서만 다시 보세요. 다듬은 한 장이 다음 면접을 받쳐 줍니다.");
    push("면접이 있으면 날짜 하나만 달력에 적고, 같은 날에 몰지 마세요.");
  } else if (voice === "left") {
    push("이번 주에는 회사 일이 아니라, 하루 할 일 하나와 쉬는 시간만 적으세요.");
    push("다음 준비는 하나만 고르세요. 작은 루틴을 지키시면 다음 자리가 열립니다.");
  } else if (voice === "retirement") {
    push("하루 일과에서 꼭 할 일 하나와 쉬어 갈 시간을 먼저 나누세요.");
    push("사람 만나는 약속은 일주일에 하나만 구체적으로 잡으세요.");
    push("생활비는 한 달 치만 적어 보고, 큰 지출은 하루 미루세요.");
  } else if (voice === "children") {
    push("이번 주 자녀와 10분은 조언 없이 듣기만 해 보세요.");
    push("잔소리 대신, 같이 먹을 끼니 시간을 먼저 정하세요.");
  } else if (voice === "family" || voice === "compatibility") {
    push("배우자와 이번 주 짧은 식사나 산책 시간을 먼저 정하세요.");
    push("화난 이야기는 그 자리에서 끝내지 말고, 하루 뒤에 짧게 하세요.");
  } else if (voice === "marriage" || voice === "love") {
    push("한 사람과 다음 약속의 날짜를 구체적으로 정해 보세요.");
    push("감정을 확인하는 긴 대화는 컨디션이 나은 날로 미루세요.");
  } else if (voice === "moving") {
    push("지금 집에서 불편한 점 하나와, 옮겨 가고 싶은 조건 하나만 적어 보세요.");
    push("집을 보러 가는 날과 짐을 정하는 날은 나누세요. 조건을 적어 보시면 선택이 분명해집니다.");
  } else if (voice === "study") {
    push("이번 주 볼 범위는 한 단원만 정하고, 틀린 문제는 같은 날 다시 보세요.");
    push("신청보다 지금 푸는 문제의 완성도를 먼저 보세요. 오답을 보완하시면 다음 시험이 가벼워집니다.");
  } else {
    push("이번 주 지킬 규칙 하나만 정해 보세요.");
    push("큰 결정은 하루 미루고, 이미 시작한 일만 마무리하세요.");
  }
  if (list.length > 1) {
    const second = list[1];
    const secondVoice = audienceVoice(second, ctx);
    if (secondVoice === "health") {
      push("건강이 함께 궁금하다면, 대화나 일정보다 수면과 식사 시각을 먼저 맞추세요. 증상은 의료진과 상담하세요.");
    } else if (secondVoice === "family") {
      push("가족 이야기도 함께 물으셨으니, 한 주에는 대화, 다른 주에는 휴식처럼 힘을 나누세요.");
    } else if (secondVoice === "career" || secondVoice === "stay") {
      push("일의 안정도 함께 물으셨으니, 사업 시험과 맡은 일 정리를 같은 주에 몰지 마세요.");
    } else if (secondVoice === "jobChange") {
      push(
        employedNow(ctx)
          ? "이직도 함께 물으셨으니, 옮길 조건 하나와 지금 일에서 넘길 일 하나만 따로 적어 보세요."
          : "이직도 함께 물으셨으니, 옮길 조건 하나와 해 온 일 하나만 따로 적어 보세요.",
      );
    } else if (secondVoice === "hiring") {
      push("취업도 함께 물으셨으니, 지원할 곳 하나의 이력서만 따로 다시 보세요. 한 장을 다듬으면 면접이 열립니다.");
    } else if (secondVoice === "promotion") {
      push("승진도 함께 물으셨으니, 맡은 일의 성과 하나를 한 줄로 따로 남겨 두세요. 기록이 평가의 근거가 됩니다.");
    } else if (secondVoice === "wealth") {
      push("재물도 함께 물으셨으니, 들어온 돈과 고정 지출을 같은 메모에 적어 보세요.");
    } else if (secondVoice === "retirement") {
      push("노후도 함께 물으셨으니, 하루 일과와 쉬어 갈 시간을 먼저 나누어 보세요.");
    }
  }

  const name = ctx.name || "고객";
  const topicLabel = list.map((t) => t.title).join(" · ");
  const openYear = best?.y?.year;
  const yeonhwa = yeonhwaLines(name, voice, list, start, end, openYear, topicLabel, ctx.concern);

  return {
    rangeLabel: `${start}~${end}년`,
    summary,
    yearFlow,
    opportunities,
    cautions,
    actions: actions.slice(0, 6),
    yeonhwa,
  };
}

function yeonhwaLines(name, voice, topics, start, end, openYear, topicLabel, concern = "") {
  const commonTail =
    voice === "health"
      ? "증상이 있으면 운세 대신 의료진을 만나 주세요. 오늘은 취침 시각 하나만 정해 두셔도 충분합니다."
      : "마음이 급할수록 오늘 할 수 있는 작은 일 하나만 고르세요. 그 한 걸음이 모여 하루가 편해집니다.";
  const lines = [
    `${withHonorific(name)}, 「${topicLabel}」${hasBatchim(topicLabel) ? "을" : "를"} 물어보신 것은 조급함이 아니라 생활을 더 단단히 하고 싶다는 신호로 읽습니다.`,
    `${start}년부터 ${end}년까지의 흐름은 언제 준비하고 언제 쉬면 좋은지를 알려 드립니다. 추진하기 좋은 해에는 도전하고, 준비와 점검이 필요한 해에는 부족한 부분을 보완하시면 됩니다.`,
    openYear
      ? `부담이 덜한 해(${openYear}년)에는 질문하신 일 하나만 지키세요. 숨 고를 해가 있으면 새 일정보다 쉬는 날을 먼저 비우세요.`
      : "부담이 덜한 해와 숨 고를 해를 나누어, 한 번에 모든 것을 결정하지 않으셔도 됩니다.",
    commonTail,
  ];
  const hasHealth = topics.some((t) => voiceOf(t) === "health");
  const hasFamily = topics.some((t) => voiceOf(t) === "family");
  if (hasHealth && hasFamily) {
    lines[0] = `${withHonorific(name)}, 부부 관계와 건강을 함께 물으신 것은 두 사람의 하루를 더 부드럽게 만들고 싶다는 마음입니다.`;
    lines[3] =
      "대화가 급할수록 한 끼를 같이 하고, 몸 신호가 있으면 의료진과 상담하세요. 오늘은 같이 쉴 시간 하나만 정해 두셔도 됩니다.";
  } else if (topics.length > 1) {
    lines[0] = `${withHonorific(name)}, 「${topicLabel}」${hasBatchim(topicLabel) ? "을" : "를"} 함께 물어보신 것은 조급함이 아니라 생활을 더 단단히 하고 싶다는 신호로 읽습니다.`;
  } else if (voice === "health") {
    lines[0] = `${withHonorific(name)}, 건강이 궁금하다는 것은 몸을 함부로 두지 않겠다는 마음입니다. 병명은 의료진과 상담하시고, 잠과 식사와 쉼을 지키시는 자리가 오늘입니다.`;
  } else if (voice === "stay") {
    lines[0] = `${withHonorific(name)}, 직장을 계속 다닐 수 있을지를 물으신 것은 자리를 함부로 버리지 않겠다는 책임감으로 읽습니다.`;
  } else if (voice === "business") {
    lines[0] = /전환/.test(String(concern || ""))
      ? `${withHonorific(name)}, 사업전환을 물으신 것은 지금까지 직장에서 쌓아 온 경험을 새 일에 잇고 싶다는 마음으로 읽습니다.`
      : `${withHonorific(name)}, 새 일을 시작해도 될지 물으신 것은 욕심보다 책임을 먼저 보겠다는 마음으로 읽습니다.`;
  } else if (voice === "left") {
    lines[0] = `${withHonorific(name)}, 직장을 놓은 뒤의 하루를 물으신 것은 다음을 함부로 서두르지 않겠다는 마음입니다. 회사 안의 평가를 전제로 읽지 않으셔도 됩니다.`;
  } else if (voice === "seeker") {
    lines[0] = `${withHonorific(name)}, 다음 자리를 준비하시는 마음은 이력서와 면접 준비의 속도로 읽습니다. 한 곳을 다듬으시면 만남의 문이 열립니다.`;
  } else if (voice === "retirement") {
    lines[0] = `${withHonorific(name)}, 노후를 물으신 것은 남은 시간을 함부로 쓰지 않겠다는 다정한 준비입니다.`;
  } else if (voice === "children") {
    lines[0] = `${withHonorific(name)}, 자녀와의 관계를 물으신 것은 그 아이를 더 잘 듣고 싶다는 마음입니다.`;
  } else if (voice === "moving") {
    lines[0] = `${withHonorific(name)}, 이사를 물으신 것은 머무는 자리를 더 편안하게 고르고 싶다는 마음입니다.`;
  } else if (voice === "wealth") {
    lines[0] = `${withHonorific(name)}, 재물을 물으신 것은 돈을 함부로 흘리지 않고 생활을 지키고 싶다는 마음입니다.`;
  }
  return lines
    .map((line) => {
      const voices = topics.map((t) => voiceOf(t));
      const blocked = voices.some((v) => violates(v, line));
      if (!blocked) return line;
      return clean(voice, line, "");
    })
    .filter(Boolean);
}

function startupPhasePrefix(month, ctx) {
  const start = Number(ctx?.startupMonth);
  if (!start || start < 1 || start > 12) return "";
  if (ctx?.role !== "owner" && ctx?.role !== "employee" && !/사업|창업|개업|전환/.test(String(ctx?.concern || ""))) {
    return "";
  }
  if (ctx?.role === "employee") {
    if (month < start) return month <= start - 2 ? "직장 유지·준비: " : "전환 직전 점검: ";
    if (month === start) return "사업 전환: ";
    if (month === start + 1) return "전환 직후 운영: ";
    return "사업 운영: ";
  }
  if (month < start) return "창업 준비: ";
  if (month === start) return "사업 전환: ";
  if (month <= 6) return "초기 운영: ";
  return "안정화: ";
}

export function buildVoiceContext(reading, year, yearPack, cycleLabel, concern) {
  const chart = reading?.chart || {};
  const sit = resolveLifeSituation(reading, year);
  const fav = chart.strength?.favorable || [];
  const avoid = chart.strength?.unfavorable || [];
  return {
    year,
    concern: concern || "",
    months: [...(yearPack?.months || [])].sort((a, b) => Number(a.month) - Number(b.month)),
    chart,
    name: reading?.displayName || "고객",
    role: reading?.profile?.role || "",
    status: reading?.profile?.status || "",
    cycleLabel: cycleLabel || "",
    ysHee: fav.slice(0, 2).join("·") || "—",
    ysGi: avoid.slice(0, 2).join("·") || "—",
    startupMonth: sit?.asked?.startupMonth || null,
    startupYear: sit?.asked?.startupYear || null,
    startupConfirmed: Boolean(sit?.asked?.startupConfirmed),
    age: sit?.age ?? null,
    ageBand: careerAgeBand(sit?.age),
    yearWealthScore: (reading?.tenYear?.years || []).find((row) => Number(row.year) === Number(year))?.wealth
      ?.score,
    yearScore: (reading?.tenYear?.years || []).find((row) => Number(row.year) === Number(year))?.score,
  };
}

export { voiceOf, violates };
