/**
 * 동양 10대 역학 — 고객 상담 문장·교차 분류.
 * 계산은 기존 엔진 결과만 사용. 새 공식·종합 점수 없음.
 * reading.js가 import하지 않음. 개선형 PDF·로컬 검증 전용.
 */

import { customerRefineParagraphs } from "./mingliRefine.js";
import { inspectJieQi } from "./jieqiPrecise.js";
import { buildZiweiRefine } from "./ziweiRefine.js";
import { buildQimenRefine } from "./qimenRefine.js";
import { buildTojeongRefine } from "./tojeongRefine.js";
import { buildNameologyRefine } from "./nameologyRefine.js";
import { buildLiurenRefine } from "./liurenRefine.js";
import { buildYijingRefine, buildLiuyaoRefine } from "./yijingLiuyaoRefine.js";
import { buildFengshuiRefine } from "./fengshuiRefine.js";

const STATUS = {
  DONE: "이 명식으로 계산",
  PART: "일부 계산 · 참고",
  DERIVED: "명식에서 이어 읽음",
  REF: "참고(정식 점 아님)",
  NONE: "이 보고서에서 다루지 않음",
};

function engineById(reading, id) {
  return (reading.engines || []).find((e) => e.id === id) || null;
}

function schoolPrep(id) {
  if (id === "bazi") return "원국 글자와 이번 달 입금·지출 날짜만 한 장에 맞춰 보세요.";
  if (id === "dangsaju") return "초·중·말·평생 별을 사주 대운 나이와 같은 숫자로 읽지 마세요.";
  if (id === "ziwei") return "명궁은 성정 참고, 질문과 맞닿은 궁만 주제로 보세요.";
  if (id === "qimen") return "방위를 옮기지 말고, 이미 쓰는 자리의 환기·정리만 보세요.";
  if (id === "tojeong") return "괘 번호는 한 해의 구조 참고이며 원문 길흉이 아닙니다.";
  if (id === "name") return "호칭·서류 글자만 같게 맞추고, 사주 용신에 이름을 맞추지 마세요.";
  if (id === "liuren") return "질문 시각이 없어 점을 새로 치지 않았습니다. 일정의 시작·끝만 메모하세요.";
  if (id === "yijing") return "시초점이 아닙니다. 지금 태도를 한 줄로만 보세요.";
  if (id === "liuyao") return "동전 점이 아닙니다. 동효를 일정 참고로만 두세요.";
  if (id === "fengshui") return "주소·평면이 없어 현장 풍수가 아닙니다. 출입·채광만 보세요.";
  return "이번 체계에서 계산된 한 줄만 일정에 옮기세요.";
}

function sixBlock({ tradition, basis, concernLink, hope, caution, prep, status, independent }) {
  return {
    tradition,
    basis,
    concernLink,
    hope,
    caution,
    prep,
    status,
    independent: Boolean(independent),
  };
}

function ziweiPalaceForTopics(topics) {
  const ids = (topics || []).map((t) => t.topicId || t.id);
  if (ids.some((id) => id === "wealth" || id === "business")) return "재백궁";
  if (ids.some((id) => id === "career" || id === "retirement")) return "관록궁";
  if (ids.some((id) => id === "marriage" || id === "compatibility")) return "부처궁";
  if (ids.some((id) => id === "health")) return "질액궁";
  if (ids.some((id) => id === "moving")) return "전택궁";
  if (ids.some((id) => id === "children")) return "자녀궁";
  return "복덕궁";
}

export function classifyEastTen() {
  return [
    {
      id: "bazi",
      name: "사주명리",
      status: STATUS.PART,
      independent: true,
      input: "양/음력, 시, 성별, 야자 선택",
      traditional: "사주팔자·십성·지장간·대운·세운",
      implemented: "절입 시각 네 기둥, 십성, 지장간 표시, 12운성, 대운 양남음녀, 세운·월운 점수",
      missing: "격 성립, 합화, 진태양시, 운영 절기명 wholeDay",
      derived: false,
      sources: "자평 통용, lunar-javascript EightChar. 문헌 페이지 전수 미확인",
    },
    {
      id: "dangsaju",
      name: "당사주",
      status: STATUS.DONE,
      independent: true,
      input: "음력 연지·월·일, 시지(없으면 시성 생략)",
      traditional: "12성 순행, 년월일시성 → 초중말·평생",
      implemented: "포국, 시미입력 시 시성 미생성, 초·중·말 별도 문장",
      missing: "학파별 역행·남녀 차별 포국(본 사이트는 남녀 동일 순행)",
      derived: false,
      sources: "한국 민간 당사주 통용. 특정 저서 복제 없음. 문헌 대교 미확인",
    },
    {
      id: "ziwei",
      name: "자미두수",
      status: STATUS.PART,
      independent: true,
      input: "음력 월·일, 시지, 년간(사화)",
      traditional: "명궁·신궁·12궁·오행국·14주성·사화·대限",
      implemented: "열네 주요 별. 보좌·대한·소한은 참고 장에만",
      missing: "문헌 명반 지면 대교, 전 잡요 목록, 천의파 안성, 유요 전표. 대한·유년 궁은 개선형만 참고",
      derived: false,
      sources: "자미 통용 안성. 삼합파/천의파 미구분. 미확인",
    },
    {
      id: "qimen",
      name: "기문둔갑",
      status: STATUS.PART,
      independent: true,
      input: "절기명·절기 경과일, 일주·시주",
      traditional: "음양둔, 국수, 구궁, 팔문, 구성, 팔신, 정시/차시",
      implemented: "절기일 국수·삼원, 지반 천간, 직부·직사, 팔문 일부, 팔신 이름",
      missing: "천반 완전체, 목성/정시 독립, 절입 시각 기준 포국(운영은 절기일)",
      derived: false,
      sources: "기문 초국 통용표. 절입 시각 학파는 미연결",
    },
    {
      id: "liuren",
      name: "육임",
      status: STATUS.REF,
      independent: false,
      input: "정식은 점시(월장+일+시). 현재는 출생 시주",
      traditional: "월장, 천지반, 사과, 삼전, 천장",
      implemented: "출생 시각 글자로 삼전만 참고. 월장은 절기 글자",
      missing: "질문 시각, 사과 완결, 천장, 신살 전표",
      derived: true,
      sources: "대육임 개요. 점시 없어 정식 점으로 표시하지 않음",
    },
    {
      id: "yijing",
      name: "주역",
      status: STATUS.DERIVED,
      independent: false,
      input: "정식 점은 시초점/산대. 현재는 출생 년지·양력 월일·시지",
      traditional: "64괘, 상하괘, 동효, 본괘·변괘",
      implemented: "매화역수식 숫자로 본괘·변효·지괘",
      missing: "시초점, 효사 원문, 점례",
      derived: true,
      sources: "매화역수 계열 파생. 주역 경문 미수록",
    },
    {
      id: "liuyao",
      name: "육효",
      status: STATUS.DERIVED,
      independent: false,
      input: "정식은 동전/산대 + 점시. 현재는 주역 파생괘",
      traditional: "납갑, 육친, 세응, 동효, 월건·일진",
      implemented: "개선형 납갑(경방 통용)·육친 십성 대응. 세응 3·6 고정. 명식 파생",
      missing: "학파별 세응, 동전점, 점시. 정식 점 표시 금지",
      derived: true,
      sources: "육효 개요만. 정식 점 아님",
    },
    {
      id: "tojeong",
      name: "토정비결",
      status: STATUS.PART,
      independent: true,
      input: "음력 생년지·월·일 (세수는 출생 년지)",
      traditional: "세수·월수·일수로 괘, 연간·월별 결",
      implemented: "한국 음력 괘번호, 음력 12개월 번호 구조(개선형)",
      missing: "144괘 전통 원문(저작권 미확인), 판본별 괘사",
      derived: false,
      sources: "토정 민간 산출 흔적. 원문 복제 없음. 월별은 미구현",
    },
    {
      id: "name",
      name: "성명학",
      status: STATUS.PART,
      independent: true,
      input: "한글 필수, 한자 선택",
      traditional: "원형이정, 수리오행, 한자 획",
      implemented: "한글 자획 격, 한자 있으면 한자 획(불완전 시 한글 혼합·확정 아님)",
      missing: "자원오행 전표, 수리 학파 통일",
      derived: false,
      sources: "한국 수리 성명 통용 81수. 한자 미입력 시 임의 한자 금지",
    },
    {
      id: "fengshui",
      name: "풍수",
      status: STATUS.DERIVED,
      independent: false,
      input: "주소·향·평면 없음. 기문 문·자미 전택궁",
      traditional: "형기·이기, 좌향, 수맥",
      implemented: "기문 팔문 방위 + 전택궁 별을 실내 동선 문장으로 번역",
      missing: "실제 주거·사업장 측량",
      derived: true,
      sources: "양택 개요. 정밀 풍수로 표시하지 않음",
    },
  ];
}

export function buildEastTenCounsel(reading) {
  const chart = reading.chart || {};
  const concern = String(reading.concernAdvice?.concern || reading.concern || "").trim();
  const topics = reading.concernAdvice?.topics || [];
  const role = reading.profile?.role;
  const year = Number(reading.analysisYear) || 2027;
  const refine = chart.dayStem ? customerRefineParagraphs(chart) : null;
  const sol = chart.solar;
  const hm = /^(\d{2}):(\d{2})$/.exec(String(chart.clock || ""));
  const jq = sol && hm ? inspectJieQi(sol.year, sol.month, sol.day, Number(hm[1]), Number(hm[2])) : null;
  const palace = ziweiPalaceForTopics(topics);
  const ziwei = engineById(reading, "ziwei");
  const ziweiRef = chart.solar ? buildZiweiRefine(chart, { analysisYear: year }) : null;
  const palaceCell = (ziweiRef?.cells || []).find((c) => c.palace === palace);
  const mingCell = (ziweiRef?.cells || []).find((c) => c.palace === "명궁");
  const mingStars = (mingCell?.stars || []).filter((s) => s.group === "주성").map((s) => s.name);
  const mainStars = (palaceCell?.stars || []).filter((s) => s.group === "주성").map((s) => s.name);
  const auxStars = (palaceCell?.stars || []).filter((s) => s.group !== "주성").map((s) => `${s.name}(${s.group})`);
  const palaceLine = ziweiRef?.withheld
    ? "출생 시각이 없어 명반을 만들지 않았습니다."
    : mainStars.length
      ? `주요 14성 ${mainStars.join("·")}`
      : "주요 14성 없음(빈 궁)";
  const auxLine = ziweiRef?.withheld ? "" : auxStars.length ? `보조·잡요 ${auxStars.join("·")}` : "보조 별 없음";
  const palaceLife = ziweiRef?.palaceLife?.[palace];
  const qimenRef = chart.solar ? buildQimenRefine(chart, { analysisYear: year }) : null;
  const tojeongRef = chart.solar ? buildTojeongRefine(chart, year) : null;
  const display = String(reading.displayName || "").replace(/^고객$/, "");
  const hanjaFull = reading.notices?.hanjaSuggested ? "" : String(reading.hanja || "").trim();
  const nameRef = buildNameologyRefine(
    {
      surname: display.slice(0, 1),
      given: display.slice(1),
      surnameHanja: hanjaFull ? hanjaFull.slice(0, 1) : "",
      givenHanja: hanjaFull ? hanjaFull.slice(1) : "",
    },
    chart,
  );
  const liurenRef = buildLiurenRefine(chart);
  const yijingRef = buildYijingRefine(chart, { concern });
  const liuyaoRef = buildLiuyaoRefine(chart);
  const fengshuiRef = buildFengshuiRefine(chart, { qimenDoors: engineById(reading, "qimen")?.doors });
  const qimen = engineById(reading, "qimen");
  const nameE = engineById(reading, "name");
  const yijing = engineById(reading, "yijing");
  const liuyao = engineById(reading, "liuyao");
  const tojeong = engineById(reading, "tojeong");
  const liuren = engineById(reading, "liuren");
  const dang = reading.dangSaju || engineById(reading, "dangsaju");

  const blocks = {
    bazi: sixBlock({
      status: STATUS.PART,
      independent: true,
      tradition: `일간 ${chart.dayMasterKo || "—"}, 명식표 글자 개수 표기는 ${chart.strength?.label || "—"}이며 확정이 아닙니다.`,
      basis: refine
        ? `글자 개수로는 ${refine.strength.legacyLabel}, 월의 기운까지 보면 ${refine.strength.refineLabel}입니다. ${jq ? `절입 기준 절기는 ${jq.exact.nameKo}입니다.` : ""}`
        : "원국 계산 요약이 짧습니다.",
      concernLink: concern
        ? `적어 주신 질문은 「${concern.slice(0, 80)}」이며, 원국·대운·${year}년 세운으로만 이어 읽습니다.`
        : "질문이 없어 원국 성향만 참고합니다.",
      hope: "도움이 되는 기운이 들어오는 달에는 한 가지 일정만 날짜로 옮기면 됩니다.",
      caution: "개수 신강과 월령 판단이 갈리면 단정하지 않습니다.",
      prep: schoolPrep("bazi"),
    }),
    dangsaju: sixBlock({
      status: STATUS.DONE,
      independent: true,
      tradition: dang?.summary || "당사주 배치를 읽습니다.",
      basis: dang?.hourUnknown
        ? `초년은 년성 ${dang?.stars?.cho?.name || "—"}(음력 띠 자리), 중년은 월성 ${dang?.stars?.jung?.name || "—"}(생월만큼 순행), 말년은 일성 ${dang?.stars?.mal?.name || "—"}(생일만큼 순행)입니다. 시성(평생)은 시각이 없어 만들지 않았습니다. 말년은 시성이 아닙니다.`
        : `초년은 년성 ${dang?.stars?.cho?.name || "—"}(음력 띠 자리)입니다. 중년은 월성 ${dang?.stars?.jung?.name || "—"}(생월만큼 순행)입니다. 말년은 일성 ${dang?.stars?.mal?.name || "—"}(생일만큼 순행)이며 시성이 아닙니다. 평생은 시성 ${dang?.stars?.total?.name || "—"}(일성에서 시진만큼 순행)입니다. 남녀 동일 순행입니다.`,
      concernLink: `초년 ${dang?.stars?.cho?.name || "—"} · 중년 ${dang?.stars?.jung?.name || "—"} · 말년 ${dang?.stars?.mal?.name || "—"}의 결을 시기별로 나눕니다. 사주 대운 나이와 같은 숫자가 아닙니다.`,
      hope: [
        (dang?.wealth || [])[0],
        (dang?.career || [])[0],
        (dang?.family || [])[0],
      ]
        .filter(Boolean)
        .join(" ") || (dang?.lifeStages?.[1]?.lines?.[0] || "중년 자리의 별을 올해 페이스 참고로 둡니다."),
      caution: "당사주와 명리 년지가 설·입춘 전후에 다를 수 있습니다. 체계가 다른 것이지 한쪽이 틀린 것이 아닙니다.",
      prep: schoolPrep("dangsaju"),
    }),
    ziwei: sixBlock({
      status: ziweiRef?.withheld ? STATUS.REF : STATUS.PART,
      independent: true,
      tradition: ziweiRef?.withheld
        ? ziweiRef.reason
        : ziwei?.summary || "자미 명궁을 읽습니다.",
      basis: ziweiRef?.withheld
        ? "출생 시각이 없으면 정오를 넣어 명반을 만들지 않습니다."
        : `열네 개의 주요 별(주성)과 그해 사화만 정식으로 봅니다. 명궁 주성 ${mingStars.join("·") || "없음"}. ${ziwei?.bureau || ziweiRef?.bureau || ""} 국수는 오행 개수가 아닙니다. 보좌·잡요는 참고이며 없는 별을 만들지 않습니다.`,
      concernLink: ziweiRef?.withheld
        ? "시각이 없어 재백·관록 궁을 확정하지 않습니다. 사주 월운을 일정 참고로 둡니다."
        : `질문과 맞닿은 궁은 ${palace}입니다. ${palaceLine}. 명궁은 성정 참고, ${palace}는 질문 주제 참고입니다. ${auxLine}. ${palaceLife?.modern || ""}`,
      hope: palaceLife?.traditionalNote
        ? `${palaceLife.traditionalNote} ${palaceLife.modern}`
        : "해당 궁의 주성을 성격·일정 참고로만 둡니다. 보조 별로 재물 사건을 확정하지 않습니다.",
      caution:
        "화성·천괴·문창 등은 보좌·잡요라 재백궁 주성(14성)과 같은 무게로 읽지 않습니다. 빈 궁은 옆 궁을 빌려 읽는 약식이며 정식 명반이 아닙니다. 전서 지면은 미대조입니다.",
      prep: schoolPrep("ziwei"),
    }),
    qimen: sixBlock({
      status: STATUS.PART,
      independent: true,
      tradition: qimenRef?.juLife?.traditionalNote || qimen?.summary || "기문 국수를 읽습니다.",
      basis: `절기 날짜로 국을 나눕니다. ${jq?.mismatch ? "절기 당일 오전에는 사주 기둥과 기문 절기 이름이 다를 수 있습니다." : "표시 절기와 절입 시각이 같습니다."} ${qimenRef?.mismatch ? "절기일과 절입시각 국수가 다릅니다." : ""}`,
      concernLink: qimenRef?.birthHourUnknown
        ? "출생 시각이 없어 팔문 방위를 확정하지 않습니다. 절기일 국수만 참고합니다."
        : "팔문 이름은 절기일 국으로 계산했으나, 주소를 보지 않아 동북·서북 등 방위를 권하거나 확정하지 않습니다. 책상·출입 동선은 채광·소음과 함께 고르세요.",
      hope: "방위를 옮기라는 뜻이 아닙니다. 이미 쓰는 자리를 환기·정리하는 정도로만 둡니다.",
      caution: "국수·직부는 재물 점수가 아닙니다. 검증되지 않은 천반·팔신을 만들지 않습니다. 주소 없는 방위 확정은 정밀 기문이 아닙니다.",
      prep: schoolPrep("qimen"),
    }),
    liuren: sixBlock({
      status: STATUS.REF,
      independent: false,
      tradition: liurenRef?.reason || liuren?.summary || "육임 삼전 참고.",
      basis: liurenRef?.needInput?.length
        ? `점을 보려면 질문하신 날짜와 시각이 필요합니다. 출생 시각만으로는 정식 육임 결과를 만들지 않습니다.`
        : "질문하신 시각이 없어 출생 시각의 글자만 참고합니다.",
      concernLink: "질문 시각이 없어 점을 새로 만들지 않았습니다.",
      hope: "일정의 시작·중간·끝만 메모하는 정도로 둡니다. 육임 과체가 아닙니다.",
      caution: "임의 점시로 정식 점을 생성하지 않습니다. 십이천장을 만들지 않습니다.",
      prep: schoolPrep("liuren"),
    }),
    yijing: sixBlock({
      status: STATUS.DERIVED,
      independent: false,
      tradition: yijingRef?.note || yijing?.summary || "매화역수 파생괘.",
      basis: yijingRef?.method || `본괘 ${yijing?.original || "—"} · 지괘 ${yijing?.changed || "—"} · 변효 ${yijing?.moving || "—"}효.`,
      concernLink: yijingRef?.modernLife?.line || "실제 점괘가 아니라 명식에서 뽑은 태도 그림입니다.",
      hope: "지금 태도와 손대면 갈리는 지점을 한 줄로 봅니다.",
      caution: "시초점을 한 것처럼 쓰지 않습니다. 괘사·효사 원문을 만들지 않습니다.",
      prep: schoolPrep("yijing"),
    }),
    liuyao: sixBlock({
      status: STATUS.REF,
      independent: false,
      tradition: liuyaoRef?.reason || liuyao?.summary || "육효 참고.",
      basis: liuyaoRef?.needInput?.length
        ? "동전으로 점을 치지 않아 정식 육효 명반은 만들지 않습니다. 납갑·세응·육신은 작괘가 있을 때만 붙입니다."
        : "세응은 3·6효 참고입니다. 납갑·육친·월건은 이 리포트에 넣지 않았습니다.",
      concernLink: "동전 점이 아니라 주역 약식 파생과 같은 괘입니다.",
      hope: "작괘가 있으면 동효 자리만 일정 참고로 둡니다.",
      caution: "정식 육효점으로 표시하지 않습니다. 임의 명반을 만들지 않습니다.",
      prep: schoolPrep("liuyao"),
    }),
    tojeong: sixBlock({
      status: STATUS.PART,
      independent: true,
      tradition: tojeongRef?.ok
        ? `${year}년 144괘 번호 ${tojeongRef.guaCode}(상 ${tojeongRef.upper}·중 ${tojeongRef.middle}·하 ${tojeongRef.lower}). 원문 미수록.`
        : tojeong?.summary || "토정 연간 괘.",
      basis: `올해 괘 번호 ${tojeongRef?.guaCode || "—"}는 나이와 그해 간지로 뽑은 번호입니다. 옛 토정비결 원문 144괘 해설은 이 리포트에 실리지 않았고, 이 번호가 원문 지면과 같은지는 대조하지 않았습니다. 번호만으로 길흉을 단정하지 않습니다. 띠로 붙인 괘 이름과도 다른 체계입니다. ${year}년 달마다의 토정 원문은 없습니다.`,
      concernLink: tojeongRef?.modernLife?.year || "월별 흐름이 필요하면 사주 월운 지수를 참고하며, 토정 월결로 바꾸지 않습니다.",
      hope: tojeongRef?.modernLife?.pace || "한 해의 결은 아래(집·몸)를 안정한 뒤 위를 여는 순서입니다.",
      caution: `${year}년 달마다의 토정 원문은 없습니다. 원문 책과 번호를 맞춰 보지 않았습니다.`,
      prep: schoolPrep("tojeong"),
    }),
    name: sixBlock({
      status: nameRef.hanjaStrokeConfirmed ? STATUS.PART : STATUS.REF,
      independent: true,
      tradition: nameRef.missingHanja || nameE?.summary || "성명 수리.",
      basis: nameRef.hangulOnly
        ? "한글 이름만 있어 소리와 자획을 참고합니다. 한자 획수·자원오행은 확정하지 않았고, 임의 한자는 만들지 않았습니다."
        : "입력하신 한자의 필획을 참고합니다. 원획·자원오행은 이 리포트에서 확정하지 않습니다.",
      concernLink: nameRef.modernLife?.line || "이름 수리는 직업·재산을 만들지 않습니다.",
      hope: "호칭·서류를 같게 맞추는 점검입니다.",
      caution: "성명 오행을 사주 용신에 맞추지 않습니다. 한자 미확정 격을 한자 성명학 확정으로 쓰지 않습니다.",
      prep: schoolPrep("name"),
    }),
    fengshui: sixBlock({
      status: STATUS.REF,
      independent: false,
      tradition: fengshuiRef?.note || engineById(reading, "fengshui")?.summary || "방위 동선 참고.",
      basis: "주소·향·평면이 없어 형세(산과 물)와 이기(좌향·나경)를 현장에서 본 정밀 풍수 분석은 제공하지 않습니다. 아래는 사주 오행과 일반적인 동선 참고입니다.",
      concernLink: "이사·사업장 질문이 있어도 현장 풍수가 아닙니다. 사주 오행 소재는 집 길흉이 아닙니다.",
      hope: (fengshuiRef?.modernLife?.lines || [])[0] || "출입·장부·침대 방향 한 줄만 손봅니다.",
      caution: fengshuiRef?.noGuarantee || "정밀 풍수 분석으로 표시하지 않습니다. 재물·건강을 보장하지 않습니다.",
      prep: schoolPrep("fengshui"),
    }),
  };

  const independent = Object.entries(blocks)
    .filter(([, b]) => b.independent)
    .map(([id]) => id);
  const derived = Object.entries(blocks)
    .filter(([, b]) => !b.independent)
    .map(([id]) => id);
  const disagree = [];
  if (jq?.mismatch) {
    disagree.push("사주 년월주(절입 시각)와 기문·육임 절기명(일자)이 절기 당일 오전에 다를 수 있음.");
  }
  if (chart.strength?.label && refine?.strength?.refineLabel && refine.strength.refineLabel !== "판단 보류") {
    const a = chart.strength.label;
    const b = refine.strength.refineLabel;
    if ((a === "신강" && b.includes("신약")) || (a === "신약" && b.includes("신강"))) {
      disagree.push("글자 개수로 본 신강·신약과, 월의 기운까지 본 읽기가 다를 수 있습니다. 하나로 억지 맞추지 않습니다.");
    }
  }
  disagree.push("당사주 음력 띠와 명리 년주는 입춘·설 전후에 글자가 다를 수 있음.");

  return {
    year,
    concern,
    role,
    palace,
    blocks,
    cross: {
      common: "여러 체계가 ‘일정·동선·준비’를 권하는 점은 같으나, 점수가 같아서가 아님.",
      disagree,
      onlyRef: derived,
      independent,
      noHitRate: true,
    },
    catalog: classifyEastTen(),
  };
}

/** 19,000원 종합 — 계산 가능 vs 참고 구분. 29,000원 6단 심층과 다름. */
export function buildEastTenTripleSections(reading) {
  const pack = buildEastTenCounsel(reading);
  const computedIds = ["bazi", "dangsaju", "ziwei", "qimen"];
  const partialIds = ["tojeong", "name"];
  const refIds = ["liuren", "yijing", "liuyao", "fengshui"];
  const names = {
    bazi: "사주명리",
    dangsaju: "당사주",
    ziwei: "자미두수",
    qimen: "기문둔갑",
    liuren: "육임",
    yijing: "주역",
    liuyao: "육효",
    tojeong: "토정비결",
    name: "성명학",
    fengshui: "풍수",
  };
  const computed = computedIds
    .map((id) => {
      const b = pack.blocks[id];
      const row = pack.catalog.find((c) => c.id === id);
      if (!b) return null;
      return {
        id,
        title: names[id],
        status: row?.status || b.status,
        result: b.tradition,
        easy: b.basis,
        life: b.prep,
        concern: b.concernLink,
      };
    })
    .filter(Boolean);
  const partial = partialIds
    .map((id) => {
      const b = pack.blocks[id];
      const row = pack.catalog.find((c) => c.id === id);
      if (!b) return null;
      return {
        id,
        title: names[id],
        status: row?.status || b.status,
        result: b.tradition,
        easy: b.basis,
      };
    })
    .filter(Boolean);
  const reference = refIds
    .map((id) => {
      const b = pack.blocks[id];
      const row = pack.catalog.find((c) => c.id === id);
      if (!b) return null;
      return {
        id,
        title: names[id],
        status: row?.status || b.status,
        note: `${b.tradition} ${b.caution || ""}`.trim(),
      };
    })
    .filter(Boolean);
  return { computed, partial, reference, common: pack.cross.common };
}

export function eastTenParagraphs(reading) {
  const pack = buildEastTenCounsel(reading);
  const lines = [];
  lines.push("아래는 같은 출생정보로 계산한 열 갈래입니다. 서로 다른 결론을 억지로 맞추지 않았습니다.");
  for (const row of pack.catalog) {
    const b = pack.blocks[row.id] || pack.blocks.name;
    lines.push(`${row.name}(${row.status}): ${b.tradition}`);
    lines.push(`근거: ${b.basis}`);
  }
  lines.push(`교차: ${pack.cross.common} ${pack.cross.disagree.join(" ")}`);
  lines.push("적중률·종합 점수는 만들지 않습니다.");
  return { pack, lines };
}
