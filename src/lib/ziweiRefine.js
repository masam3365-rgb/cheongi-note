/**
 * 자미두수 개선형(삼합파·전서 안성 구결).
 * 운영 src/lib/ziwei.js 는 import하지 않으며, reading.js도 이 파일을 쓰지 않는다.
 *
 * 학파: 삼합파(紫微斗數全書 계통 안성). 천의파·비성파 독자 안성은 넣지 않음.
 * 14주성·명신궁·오행국은 운영과 같은 식(대조 검증용으로 재계산).
 */

import { BRANCHES, STEMS, mod } from "./ganzhi.js";
import { buildZiwei } from "./ziwei.js";

const BUREAU_TABLE = [
  [2, 6, 5, 3, 4],
  [6, 5, 3, 4, 2],
  [5, 3, 4, 2, 6],
  [3, 4, 2, 6, 5],
  [4, 2, 6, 5, 3],
  [6, 5, 3, 4, 2],
];
const BUREAU_NAME = { 2: "수2국", 3: "목3국", 4: "금4국", 5: "토5국", 6: "화6국" };
const PALACES = [
  "명궁",
  "형제궁",
  "부처궁",
  "자녀궁",
  "재백궁",
  "질액궁",
  "천이궁",
  "노복궁",
  "관록궁",
  "전택궁",
  "복덕궁",
  "부모궁",
];

const SIHUA = {
  甲: [["염정", "화록"], ["파군", "화권"], ["무곡", "화과"], ["태양", "화기"]],
  乙: [["천기", "화록"], ["천량", "화권"], ["자미", "화과"], ["태음", "화기"]],
  丙: [["천동", "화록"], ["천기", "화권"], ["문창", "화과"], ["염정", "화기"]],
  丁: [["태음", "화록"], ["천동", "화권"], ["천기", "화과"], ["거문", "화기"]],
  戊: [["탐랑", "화록"], ["태음", "화권"], ["우필", "화과"], ["천기", "화기"]],
  己: [["무곡", "화록"], ["탐랑", "화권"], ["천량", "화과"], ["문곡", "화기"]],
  庚: [["태양", "화록"], ["무곡", "화권"], ["태음", "화과"], ["천동", "화기"]],
  辛: [["거문", "화록"], ["태양", "화권"], ["문곡", "화과"], ["문창", "화기"]],
  壬: [["천량", "화록"], ["자미", "화권"], ["좌보", "화과"], ["무곡", "화기"]],
  癸: [["파군", "화록"], ["거문", "화권"], ["태음", "화과"], ["탐랑", "화기"]],
};

const LU_CUN = {
  甲: "寅",
  乙: "卯",
  丙: "巳",
  丁: "午",
  戊: "巳",
  己: "午",
  庚: "申",
  辛: "酉",
  壬: "亥",
  癸: "子",
};

const KUI_YUE = {
  甲: ["丑", "未"],
  戊: ["丑", "未"],
  庚: ["丑", "未"],
  乙: ["子", "申"],
  己: ["子", "申"],
  丙: ["亥", "酉"],
  丁: ["亥", "酉"],
  壬: ["卯", "巳"],
  癸: ["卯", "巳"],
  辛: ["午", "寅"],
};

const TIAN_MA = {
  寅: "申",
  午: "申",
  戌: "申",
  申: "寅",
  子: "寅",
  辰: "寅",
  巳: "亥",
  酉: "亥",
  丑: "亥",
  亥: "巳",
  卯: "巳",
  未: "巳",
};

/** 중천 화성·영성 기궁. 선천·후천은 학파차 → 미구현 */
const HUO_LING_MID = {
  寅: ["丑", "卯"],
  午: ["丑", "卯"],
  戌: ["丑", "卯"],
  申: ["寅", "戌"],
  子: ["寅", "戌"],
  辰: ["寅", "戌"],
  巳: ["卯", "戌"],
  酉: ["卯", "戌"],
  丑: ["卯", "戌"],
  亥: ["酉", "戌"],
  卯: ["酉", "戌"],
  未: ["酉", "戌"],
};

const STEM_YANG = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };

const SOURCES = {
  school: "삼합파",
  classics: "紫微斗數全書 안성 구결(문창·문곡·좌보·우필·천마·녹존·괴월)",
  urls: [
    "https://ziwei.ist/ko/learn/classics/anshen-ming-li",
    "https://ziwei.ist/ko/learn/horoscope-cycles",
    "https://soulmun.kr/jamidusu/unhan/daehan",
  ],
  page: "웹 현대어역. 원서 지면 번호는 미확인",
  unverified: ["화성·영성 선천/후천", "소한", "유년 명궁", "잡요 전표(천허·음살 등)"],
};

function stemGroup(stem) {
  return { 甲: 0, 己: 0, 乙: 1, 庚: 1, 丙: 2, 辛: 2, 丁: 3, 壬: 3, 戊: 4, 癸: 4 }[stem];
}

function ziweiIndex(day, bureau) {
  let borrow = 0;
  while ((day + borrow) % bureau !== 0) borrow += 1;
  const quotient = (day + borrow) / bureau;
  if (borrow % 2 === 0) return mod(2 + quotient - 1, 12);
  return mod(2 - (quotient - 1), 12);
}

function starsOf(index, offsets) {
  return offsets.map(([delta, name]) => ({ branch: mod(index + delta, 12), name, group: "주성" }));
}

function bi(name) {
  return BRANCHES.indexOf(name);
}

/** 자시=0을 출발로 steps칸 (inclusive: 출발이 자시) */
function fromHour(startIdx, hourIndex, reverse) {
  return reverse ? mod(startIdx - hourIndex, 12) : mod(startIdx + hourIndex, 12);
}

function fromMonth(startIdx, lunarMonth, reverse) {
  const steps = Number(lunarMonth) - 1;
  return reverse ? mod(startIdx - steps, 12) : mod(startIdx + steps, 12);
}

function tigerStem(yearGan) {
  return { 甲: "丙", 己: "丙", 乙: "戊", 庚: "戊", 丙: "庚", 辛: "庚", 丁: "壬", 壬: "壬", 戊: "甲", 癸: "甲" }[yearGan];
}

function palaceGan(yearGan, branchIndex) {
  const start = STEMS.indexOf(tigerStem(yearGan));
  const yin = 2;
  const offset = mod(branchIndex - yin, 12);
  return STEMS[(start + offset) % 10];
}

function koreanAge(analysisYear, lunarYear) {
  return Number(analysisYear) - Number(lunarYear) + 1;
}

const STAR_LIFE = {
  자미: "중심을 잡고 사람을 모으는 결",
  천기: "기획·배움으로 길을 짜는 결",
  태양: "밖으로 드러나고 이름을 맡는 결",
  무곡: "숫자와 실행으로 재물을 다루는 결",
  천동: "배우고 나누며 숨 고르는 결",
  염정: "예리한 매력과 시비가 함께 붙는 결",
  천부: "모아 두고 지키는 결",
  태음: "살림·부동산·마음 창고의 결",
  탐랑: "재능과 사교가 앞서는 결",
  거문: "말과 문서가 일을 여는 결",
  천상: "체면과 형식을 챙기는 결",
  천량: "어른·명분으로 정리하는 결",
  칠살: "밀어붙이는 경쟁의 결",
  파군: "허물고 다시 짓는 결",
};

const PALACE_LIFE = {
  재백궁: "살림은 들어오는 날과 나가는 날을 나누는 쪽으로 읽습니다.",
  관록궁: "일의 자리는 보고·역할·마감을 문장으로 남기는 쪽으로 읽습니다.",
  부처궁: "배우자·동반자는 일정과 말투를 짧게 맞추는 쪽으로 읽습니다.",
  질액궁: "컨디션은 수면·식사·숨 고를 시간을 먼저 두는 쪽으로 읽습니다. 질병을 단정하지 않습니다.",
  복덕궁: "마음의 여유는 한 주에 쉴 칸을 비워 두는 쪽으로 읽습니다.",
  전택궁: "집·동선은 현장 확인과 서명 날을 나누는 쪽으로 읽습니다.",
};

export function buildZiweiRefine(chart, options = {}) {
  const hourUnknown = Boolean(chart.hourUnknown);
  if (hourUnknown) {
    return {
      id: "ziweiRefine",
      school: SOURCES.school,
      sources: SOURCES,
      withheld: true,
      hourUnknown: true,
      reason: "출생 시각이 없어 명궁·신궁이 정해지지 않습니다. 임의 명반을 만들지 않습니다.",
      cells: [],
      lookup: {},
      topicPalaces: {},
      palaceLife: {},
      daXian: null,
      skipped: ["명궁·신궁·14주성·대한 — 시지 미상"],
      compareOps: {
        mainStarsMatch: false,
        note: "운영 ziwei.js는 정오 시지로 명반을 만듦. 개선형은 보류.",
      },
    };
  }
  const hourIndex = BRANCHES.indexOf(chart.pillars[3].zhi);
  const lunarMonth = Number(chart.lunarMonth);
  const lunarDay = Number(chart.lunarDay);
  const yearGan = chart.pillars[0].gan;
  const yearZhi = chart.pillars[0].zhi;
  const lunarYearGan = String(chart.lunarYearGanZhi || "").slice(0, 1) || yearGan;
  const lunarYearZhi = chart.lunarYearBranch || String(chart.lunarYearGanZhi || "").slice(-1) || yearZhi;

  const ming = mod(2 + lunarMonth - 1 - hourIndex, 12);
  const shen = mod(2 + lunarMonth - 1 + hourIndex, 12);
  const bureau = BUREAU_TABLE[Math.floor(ming / 2)][stemGroup(yearGan)];
  const ziwei = ziweiIndex(lunarDay, bureau);
  const tianfu = mod(4 - ziwei, 12);

  const mains = [
    ...starsOf(ziwei, [
      [0, "자미"],
      [-1, "천기"],
      [-3, "태양"],
      [-4, "무곡"],
      [-5, "천동"],
      [-8, "염정"],
    ]),
    ...starsOf(tianfu, [
      [0, "천부"],
      [1, "태음"],
      [2, "탐랑"],
      [3, "거문"],
      [4, "천상"],
      [5, "천량"],
      [6, "칠살"],
      [10, "파군"],
    ]),
  ];

  const aux = [];
  const skipped = [];

  aux.push({ branch: fromMonth(bi("辰"), lunarMonth, false), name: "좌보", group: "보좌" });
  aux.push({ branch: fromMonth(bi("戌"), lunarMonth, true), name: "우필", group: "보좌" });

  if (hourUnknown) {
    skipped.push("문창·문곡·지공·지겁·화성·영성 — 출생시 미입력, 시계 별을 확정하지 않음");
  } else {
    aux.push({ branch: fromHour(bi("戌"), hourIndex, true), name: "문창", group: "보좌" });
    aux.push({ branch: fromHour(bi("辰"), hourIndex, false), name: "문곡", group: "보좌" });
    aux.push({ branch: fromHour(bi("亥"), hourIndex, true), name: "지공", group: "잡요" });
    aux.push({ branch: fromHour(bi("亥"), hourIndex, false), name: "지겁", group: "잡요" });
    const hl = HUO_LING_MID[lunarYearZhi];
    if (hl) {
      aux.push({
        branch: fromHour(bi(hl[0]), hourIndex, false),
        name: "화성",
        group: "잡요",
        note: "중천파",
      });
      aux.push({
        branch: fromHour(bi(hl[1]), hourIndex, false),
        name: "영성",
        group: "잡요",
        note: "중천파",
      });
    }
  }

  const kui = KUI_YUE[lunarYearGan];
  if (kui) {
    aux.push({ branch: bi(kui[0]), name: "천괴", group: "보좌" });
    aux.push({ branch: bi(kui[1]), name: "천월", group: "보좌" });
  }
  aux.push({ branch: bi(TIAN_MA[lunarYearZhi]), name: "천마", group: "잡요" });
  const lu = LU_CUN[lunarYearGan];
  aux.push({ branch: bi(lu), name: "녹존", group: "잡요" });
  aux.push({ branch: mod(bi(lu) + 1, 12), name: "경양", group: "잡요" });
  aux.push({ branch: mod(bi(lu) - 1, 12), name: "타라", group: "잡요" });
  aux.push({ branch: fromMonth(bi("酉"), lunarMonth, false), name: "천형", group: "잡요" });
  aux.push({ branch: fromMonth(bi("丑"), lunarMonth, false), name: "천요", group: "잡요" });

  const natalHua = Object.fromEntries(SIHUA[yearGan].map(([star, tag]) => [star, tag]));
  const allStars = [...mains, ...aux];

  const cells = BRANCHES.map((branch, index) => ({
    branch,
    branchKo: ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"][index],
    palace: PALACES[mod(ming - index, 12)],
    ming: index === ming,
    shen: index === shen,
    gan: palaceGan(lunarYearGan, index),
    stars: allStars
      .filter((s) => s.branch === index)
      .map((s) => ({
        name: s.name,
        group: s.group,
        hua: natalHua[s.name] || "",
        note: s.note || "",
      })),
  }));

  const yangYear = Boolean(STEM_YANG[lunarYearGan]);
  const male = chart.gender === "male";
  const forward = (yangYear && male) || (!yangYear && !male);
  const startAge = bureau;
  const analysisYear = Number(options.analysisYear) || new Date().getFullYear();
  const age = koreanAge(analysisYear, chart.lunarYear);
  const daXian = PALACES.map((_, i) => {
    const palaceIndexOnRing = forward ? mod(ming - i, 12) : mod(ming + i, 12);
    // 명궁에서 순행 = 지지 순(자→축). 궁 이름 배열은 명궁에서 형제 쪽이 +1 지지 역방향.
    // ziwei.ist: 순행은 명궁→부모궁. PALACES 마지막이 부모궁, 명 지지는 ming.
    // 지지 순행: ming, ming+1, ... 그 궁 이름 PALACES[mod(ming - branch, 12)] wait
    // palace at branch b: PALACES[mod(ming-b,12)]
    // 부모궁 is PALACES[11] at branch where mod(ming-b,12)=11 => b = mod(ming-11,12)=mod(ming+1,12)
    // 형제궁 PALACES[1] at b = mod(ming-1,12)
    // 순행 명→부모 = branch ming, ming+1, ...
    const branch = forward ? mod(ming + i, 12) : mod(ming - i, 12);
    const from = startAge + i * 10;
    const to = from + 9;
    return {
      step: i,
      ageFrom: from,
      ageTo: to,
      branch: BRANCHES[branch],
      palace: PALACES[mod(ming - branch, 12)],
      gan: palaceGan(lunarYearGan, branch),
      current: age >= from && age <= to,
    };
  });
  const currentDa = daXian.find((d) => d.current) || null;
  const daHua = currentDa ? Object.fromEntries(SIHUA[currentDa.gan].map(([s, t]) => [s, t])) : null;

  const xiaoStartGroup = {
    寅: "辰",
    午: "辰",
    戌: "辰",
    申: "戌",
    子: "戌",
    辰: "戌",
    巳: "未",
    酉: "未",
    丑: "未",
    亥: "丑",
    卯: "丑",
    未: "丑",
  };
  const xiaoStart = bi(xiaoStartGroup[lunarYearZhi]);
  const xiaoDir = male ? 1 : -1;
  const xiaoBranch = mod(xiaoStart + xiaoDir * (age - 1), 12);
  const xiaoXian = {
    rule: "년지 삼합 기궁, 남순여역, 세는나이. 전서 지면 미확인(웹 통용)",
    startBranch: BRANCHES[xiaoStart],
    branch: BRANCHES[xiaoBranch],
    palace: PALACES[mod(ming - xiaoBranch, 12)],
  };
  const yearZhiNow = BRANCHES[(analysisYear - 4) % 12];
  const liuBranch = bi(yearZhiNow);
  const liuNian = {
    rule: "유년 명궁 = 그해 지지 궁. 유요 전표 미구현",
    year: analysisYear,
    yearZhi: yearZhiNow,
    palace: PALACES[mod(ming - liuBranch, 12)],
    branch: yearZhiNow,
  };

  const ops = buildZiwei(chart);
  const opsMains = (ops.cells || []).map((c) => ({
    palace: c.palace,
    stars: (c.stars || []).map((s) => s.name).sort().join(","),
  }));
  const refineMains = cells.map((c) => ({
    palace: c.palace,
    stars: c.stars
      .filter((s) => s.group === "주성")
      .map((s) => s.name)
      .sort()
      .join(","),
  }));
  const mainMatch = JSON.stringify(opsMains) === JSON.stringify(refineMains);

  const at = (palace) => cells.find((c) => c.palace === palace);
  const starText = (palace) => {
    const stars = at(palace)?.stars || [];
    if (!stars.length) return "빈 궁(유성 없음)";
    return stars.map((s) => `${s.name}${s.hua ? s.hua : ""}`).join("·");
  };

  return {
    id: "ziweiRefine",
    school: SOURCES.school,
    sources: SOURCES,
    abbreviated: false,
    hourUnknown,
    skipped,
    bureau: BUREAU_NAME[bureau],
    bureauNum: bureau,
    mingBranch: BRANCHES[ming],
    shenBranch: BRANCHES[shen],
    ziweiBranch: BRANCHES[ziwei],
    tianfuBranch: BRANCHES[tianfu],
    daXian: {
      forward,
      rule: "양남음녀 순행 · 음남양녀 역행 · 음력 년간 음양",
      startAge,
      age,
      analysisYear,
      current: currentDa,
      daHua,
      cycles: daXian,
    },
    xiaoXian,
    liuNian,
    cells,
    lookup: Object.fromEntries(PALACES.map((p) => [p, starText(p)])),
    compareOps: {
      mainStarsMatch: mainMatch,
      opsBureau: ops.bureau,
      refineBureau: BUREAU_NAME[bureau],
      auxCount: aux.length,
      natalSihua: natalHua,
      currentDaPalace: currentDa?.palace || null,
      currentDaHua: daHua,
      liuNianPalace: liuNian.palace,
    },
    topicPalaces: {
      wealth: starText("재백궁"),
      career: starText("관록궁"),
      marriage: starText("부처궁"),
      fortune: starText("복덕궁"),
      health: starText("질액궁"),
      house: starText("전택궁"),
    },
    palaceLife: Object.fromEntries(
      ["재백궁", "관록궁", "부처궁", "질액궁"].map((p) => {
        const stars = (at(p)?.stars || []).filter((s) => s.group === "주성");
        const trad = stars.map((s) => STAR_LIFE[s.name]).filter(Boolean).join(" ");
        return [
          p,
          {
            stars: stars.map((s) => s.name),
            traditionalNote: trad || "이 궁에 14주성이 없습니다. 빈 궁을 사건으로 읽지 않습니다.",
            modern: PALACE_LIFE[p],
            source: "생활 문장. 전서 원문 인용 아님",
          },
        ];
      }),
    ),
  };
}
