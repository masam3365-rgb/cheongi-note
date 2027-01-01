/**
 * 유료 PDF 주제별 상담 본문 — 실제 reading/chart/engines 데이터만 사용.
 * 6단: 원인 분석 · 타고난 성향 · 현재 상황 · 향후 흐름 · 주의할 점 · 생활 속 실천
 */
import { eul, eun, koGz, STEM_ELEMENT, tenGod } from "./ganzhi.js";
import { strengthLayerCopy } from "./mingliRefine.js";
import {
  allowsBusinessExpansionCopy,
  isAfterStartupYear,
  isRetireeMode,
  overlayCareerYearText,
  resolveLifeSituation,
} from "./lifeSituation.js";
import { TG_DAYUN } from "./lifeStages.js";
import { confirmedPillars } from "./natalChartBoard.js";
import {
  dayMasterPhrase,
  elementPhrase,
  favorBundlePhrase,
  strengthPhrase,
  topicEvidenceGuide,
} from "./plainTerms.js";

function uniq(lines) {
  const seen = new Set();
  return (lines || []).filter((line) => {
    const raw = String(line || "");
    const key = raw.replace(/\s+/g, "").slice(0, 48);
    if (!key || seen.has(key)) return false;
    if (/입금일과 미수금|입금일·미수금/.test(raw) && seen.has("입금일-미수금")) return false;
    if (/입금일과 미수금|입금일·미수금/.test(raw)) seen.add("입금일-미수금");
    seen.add(key);
    return true;
  });
}

/** 습관·색 등 공통 실천 팁은 리포트당 1회만 */
let sharedPracticeTipsEmitted = false;
/** 성격 요약·공통 주의는 리포트당 1회만 — 주제 간 동일 문장 반복 방지 */
let sharedCharacterEmitted = false;
let natalSketchEmitted = false;
let sharedLineKeys = new Set();
let westernBlurbEmitted = false;
let retireeWorkTold = false;

export function resetTopicCounselDedupe() {
  sharedPracticeTipsEmitted = false;
  sharedCharacterEmitted = false;
  natalSketchEmitted = false;
  sharedLineKeys = new Set();
  westernBlurbEmitted = false;
  retireeWorkTold = false;
}

/** 본원 장에서 성격을 이미 풀었을 때 주제 장 반복 방지 */
export function markSharedCharacterTold() {
  sharedCharacterEmitted = true;
}

function lineKey(text) {
  return String(text || "")
    .replace(/\s+/g, "")
    .replace(/[·.,，。、!！?？:：;；"'“”‘’()（）[\]【】]/g, "")
    .slice(0, 52);
}

/** 이미 쓴 긴 공통 문장은 건너뜀(주제 고유·짧은 라벨은 유지) */
function takeSharedFresh(line) {
  const raw = String(line || "").trim();
  if (!raw) return "";
  const key = lineKey(raw);
  if (key.length < 24) return raw;
  if (sharedLineKeys.has(key)) return "";
  sharedLineKeys.add(key);
  return raw;
}

function uniqFresh(lines) {
  return uniq((lines || []).map(takeSharedFresh).filter(Boolean));
}

function yongsin(chart) {
  const fav = [...new Set((chart.strength?.favorable || []).filter(Boolean))];
  const unfav = [...new Set((chart.strength?.unfavorable || []).filter(Boolean))];
  return {
    yong: fav[0] || "—",
    hee: fav.slice(0, 2).join("·") || "—",
    gi: unfav.slice(0, 2).join("·") || "—",
  };
}

function engineBy(reading, pattern) {
  return (reading.engines || []).find((e) => pattern.test(String(e.name || e.id || "")));
}

function pillarSketch(chart) {
  return confirmedPillars(chart)
    .map((p) => `${p.label} ${p.gzKo || p.gz || ""}`)
    .join(" · ");
}

/**
 * 주제와 맞닿은 역학 포인트만 — 전체 엔진 요약은 본원 ‘열 갈래 역학’에 1회만 둔다.
 */
function pickEngineLines(reading, topicId) {
  const lines = [];
  const ziwei = engineBy(reading, /자미|紫微|ziwei/i);
  const qimen = engineBy(reading, /기문|奇門|qimen/i);
  const fengshui = engineBy(reading, /풍수|風水|fengshui/i);
  const name = engineBy(reading, /성명|姓名|name/i);

  if (ziwei?.lookup) {
    const palaceName =
      topicId === "wealth"
        ? "재백궁"
        : topicId === "career" || topicId === "business"
          ? "관록궁"
          : topicId === "marriage" || topicId === "compatibility"
            ? "부처궁"
            : topicId === "children"
              ? "자녀궁"
              : topicId === "health"
                ? "질액궁"
                : topicId === "moving"
                  ? "전택궁"
                  : topicId === "travel"
                    ? "복덕궁"
                    : "";
    const palace = palaceName ? ziwei.lookup[palaceName] || (topicId === "travel" ? ziwei.lookup.명궁 : "") : "";
    if (palace) {
      if (/비어|없어/.test(String(palace))) {
        lines.push(`이 주제와 맞닿은 자미 ${palaceName || "궁"}은 주요 14성이 없어 주변 별로 유연하게 읽습니다.`);
      } else {
        lines.push(`이 주제와 맞닿은 자미 ${eun(palaceName)} ${palace}입니다.`);
      }
    }
  }
  if ((topicId === "moving" || topicId === "travel" || topicId === "business") && qimen?.doors) {
    lines.push("방위는 주소와 현장을 보기 전에는 확정하지 않습니다. 출입·채광·소음만 먼저 보세요.");
  } else if (topicId === "wealth" && fengshui?.summary) {
    const tip = String((fengshui.points || [])[0] || fengshui.summary || "");
    if (!/(동북|서남|서북|동남|생문|사문|개문).{0,24}(쪽|방향|벽|두지|두고)/.test(tip)) {
      lines.push(`재물·배치 참고: ${tip.slice(0, 80)}`);
    }
  } else if ((topicId === "marriage" || topicId === "compatibility") && name?.summary) {
    lines.push(`성명 수리 참고: ${name.summary}`);
  }
  return uniq(lines).slice(0, 3);
}

/** 문장 경계로 짧게 — 글자 수 절단으로 ‘세’ 같은 잔여 음절이 남지 않게 */
function clipAtSentence(text, max = 160) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (s.length <= max) return s;
  const head = s.slice(0, max);
  const m = head.match(/^[\s\S]*?[다요까]\./);
  if (m && m[0].length >= 24) return m[0];
  return s;
}

/** 주제 전용 서양 문장만 — 태양·달·상승 전문은 본원 서양 장에 1회 */
function westernLines(western, topicId, item) {
  // 서양 교차는 핵심 1줄 — 연속 반복 방지
  const fromItem = (item.western?.paragraphs || []).filter(Boolean);
  const bits = [];
  const place = western?.place?.label || western?.place?.name || "";
  const rising = western?.rising?.name || "—";
  const sun = western?.sun?.name || "—";
  const moon = western?.moon?.name || "—";
  if (topicId === "newyear") {
    if (place) {
      bits.push(`상승·하우스는 출생지 ${place} 기준 근사 계산입니다.`);
    }
    bits.push(
      `겉인상은 상승 ${rising}, 목표 감각은 태양 ${sun}, 속마음은 달 ${moon}에 가깝습니다. 세 가지를 한 해 페이스 참고로만 보세요.`,
    );
  } else {
    if (topicId === "wealth") {
      const venus = (western?.planets || []).find((pl) => pl.id === "venus");
      const h2 = (western?.houses || []).find((h) => Number(h.house) === 2);
      const h8 = (western?.houses || []).find((h) => Number(h.house) === 8);
      if (venus?.name && venus.name !== "미확정") {
        bits.push(
          `금성은 ${venus.name}자리입니다. 씀씀이가 빨라지기 쉬우니, 생활비는 날짜를 먼저 적는 쪽이 맞습니다.`,
        );
      }
      if (h2?.sign && h2.sign !== "미확정") {
        bits.push(
          `2하우스(내 재산) 문은 ${h2.sign}자리입니다. 지키는 돈·집 살림이 가치의 중심으로 읽힙니다.`,
        );
      }
      if (h8?.sign && h8.sign !== "미확정") {
        bits.push(
          `8하우스(같이 쓰는 돈) 문은 ${h8.sign}자리입니다. 공유 지출은 역할과 기한을 문서로 남기세요.`,
        );
      }
      if (!bits.length) {
        bits.push(...fromItem.map((line) => clipAtSentence(line, 180)));
      }
    } else {
      bits.push(...fromItem.map((line) => clipAtSentence(line, 180)));
    }
    if (!bits.length && !westernBlurbEmitted && western?.summary && (topicId === "wealth" || topicId === "career" || topicId === "marriage")) {
      bits.push(`서양 점성학 참고: ${clipAtSentence(western.summary, 140)}`);
    }
  }
  const unique = uniq(bits).filter((line) => {
    if (/이 주제의 관점|태양 · 달|태양·달/.test(line) && westernBlurbEmitted) return false;
    return true;
  });
  const out = unique.slice(0, westernBlurbEmitted ? 1 : 1);
  if (out.length) westernBlurbEmitted = true;
  return out;
}

function causeLines(item, chart, reading) {
  const ys = yongsin(chart);
  const topic = item.id || "default";
  const sit = resolveLifeSituation(reading);
  const senior = isRetireeMode(sit);
  const lines = [];
  lines.push(topicEvidenceGuide(topic));
  if (!natalSketchEmitted) {
    lines.push(`네 기둥은 ${pillarSketch(chart)}입니다.`);
    natalSketchEmitted = true;
  }
  if (topic === "origin" || topic === "newyear") {
    lines.push(
      `오행 비중은 ${
        Object.entries(chart.count || {})
          .map(([k, v]) => `${elementPhrase(k, topic)} ${v}`)
          .join(", ") || "—"
      }입니다.`,
    );
  }

  if (topic === "wealth") {
    lines.push(
      `재물과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.wealth || "—", "wealth")}입니다. 우선 도움이 되는 쪽은 ${elementPhrase(ys.yong, "wealth")}, 과하면 부담인 쪽은 ${favorBundlePhrase(ys.gi, "wealth")}입니다.`,
    );
    lines.push(
      `표현·결과물(식상) 기운 ${elementPhrase(chart.strength?.roles?.child || "—", "wealth")}이 재물을 만드는 통로가 되는지, 자리·책임(관) 기운 ${elementPhrase(chart.strength?.roles?.officer || "—", "wealth")}이 수입의 규칙을 만드는지 함께 봅니다.`,
    );
  } else if (topic === "career") {
    lines.push(
      senior
        ? retireeWorkTold
          ? `자리·책임과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.officer || "—", "career")}입니다.`
          : `자리·책임과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.officer || "—", "career")}입니다. 은퇴 뒤에는 무리하지 않는 일거리·부업의 페이스로 읽습니다.`
        : `직장·평가와 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.officer || "—", "career")}이고, 사회에서 자주 보이는 태도(월주)는 ${chart.monthGod || "—"}에 가깝습니다.`,
    );
    lines.push(
      senior
        ? `기존 경력을 나누는 일과 생활비를 맞추는 일을 같은 날에 몰지 마세요.`
        : `나를 키우는 기운 ${elementPhrase(chart.strength?.roles?.mine || "—", "career")}과 배움·돌봄 ${elementPhrase(chart.strength?.roles?.parent || "—", "career")}의 균형이 이직·평가의 페이스를 가릅니다.`,
    );
  } else if (topic === "business") {
    if (allowsBusinessExpansionCopy(sit)) {
      lines.push(
        `창업·확장과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.officer || "—", "business")}·재성 ${elementPhrase(chart.strength?.roles?.wealth || "—", "business")}이고, 바깥에서 보이는 태도(월주)는 ${chart.monthGod || "—"}입니다.`,
      );
      lines.push(
        `식상(표현·상품) ${elementPhrase(chart.strength?.roles?.child || "—", "business")}이 매출 통로가 되는지, 동업·계약은 관·재의 규칙이 잡힌 뒤에 여는 편이 안전합니다.`,
      );
    } else {
      lines.push("수입이 들어오는 날과 나가는 날을 나누어 보면 사업 확장 없이도 리듬이 잡힙니다.");
      lines.push("재물 장에서 고정비와 입금 날짜를 이어서 보시면 됩니다.");
    }
  } else if (topic === "marriage" || topic === "compatibility") {
    lines.push(
      `배우자·생활의 자리(일지)는 ${chart.pillars?.[2]?.zhiKo || "—"}이고, 12운성은 ${chart.pillars?.[2]?.diShi || "—"}입니다.`,
    );
    lines.push("매력·소개의 복과 서류·약속의 복을 같은 달력에 두면, ‘사람’과 ‘준비’가 엇갈리는 실수를 줄일 수 있습니다.");
  } else if (topic === "children") {
    if (sit.hourUnknown) {
      lines.push("출생 시각이 없어 시주에 기대는 자녀운 세부는 확정하지 않습니다. 자녀 여부는 입력값만 봅니다.");
    } else if (isRetireeMode(sit) && sit.asked.family) {
      lines.push(
        `자녀·표현과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.child || "—", "children")} 쪽입니다. 적어 주신 가족 질문 범위에서 연락·역할 나누기로 읽습니다.`,
      );
    } else {
      lines.push(
        `자녀·표현과 맞닿는 기운은 ${elementPhrase(chart.strength?.roles?.child || "—", "children")} 쪽입니다. 자녀 수·나이는 입력하지 않으셨다면 단정하지 않습니다.`,
      );
    }
  } else if (topic === "health") {
    lines.push(
      `${strengthLayerCopy(chart)} 과하면 부담인 기운 ${favorBundlePhrase(ys.gi, "health")}이 셀 때는 수면·식사·숨 고를 시간을 먼저 둡니다.`,
    );
    lines.push("이 장은 생활 리듬 참고이며, 사주로 질병이나 신체 상태를 진단·단정하지 않습니다.");
  } else if (topic === "moving" || topic === "travel") {
    lines.push(
      `이동·출장의 복과 느슨한 자리(공망 ${chart.xunKong || "—"}, 역마 ${koGz(chart.specials?.yeokma || "") || "—"})가 이사·여행 타이밍의 길잡이입니다.`,
    );
    lines.push(`도움이 되는 기운 ${favorBundlePhrase(ys.hee, topic)} 방위·동선을 우선하면 일정 피로가 덜합니다.`);
  } else {
    lines.push(
      `${dayMasterPhrase(chart.dayMasterKo, chart.dayElement)}. 명식표 용신 후보는 ${elementPhrase(ys.yong)}, 도움은 ${favorBundlePhrase(ys.hee)}, 과하면 부담은 ${favorBundlePhrase(ys.gi)}입니다. 확정이 아닙니다.`,
    );
  }
  (item.eastern?.paragraphs || []).slice(0, 4).forEach((line) => lines.push(line));
  return uniq(lines);
}

function innateLines(item, reading) {
  const chart = reading.chart;
  const character = reading.dashboard?.character?.personality;
  const topic = item.id || "default";
  const ys = yongsin(chart);
  const lines = [];
  // 원국·신강 설명은 리포트당 1회만 — 이후 주제는 생활 문장으로
  if (!sharedCharacterEmitted) {
    lines.push(
      `${eul(item.title)} 볼 때 기본 본성은 ${dayMasterPhrase(chart.dayMasterKo, chart.dayElement)}입니다. ${strengthLayerCopy(chart)}`,
    );
    lines.push(
      `사회 태도(월주)는 ${chart.monthGod || "—"}입니다.`,
    );
  } else if (topic === "wealth") {
    lines.push(
      `살림은 들어오는 날과 나가는 날을 나누어 보는 결입니다. 도움 기운 ${favorBundlePhrase(ys.hee, "wealth")}은 저축·정산 규칙에 먼저 붙입니다.`,
    );
  } else if (topic === "career") {
    const sit = resolveLifeSituation(reading);
    if (sit.mode === "seeker") {
      lines.push(`일의 결은 월주(${chart.monthGod || "—"})에 가깝습니다. 지원은 한 달에 한 곳씩, 적성에 맞는 역할부터 고르세요.`);
    } else if (sit.mode === "jobChange") {
      lines.push(`일의 결은 월주(${chart.monthGod || "—"})에 가깝습니다. 이직은 경력 활용과 근무 조건을 한 장에 맞추세요.`);
    } else if (isRetireeMode(sit)) {
      if (!retireeWorkTold) {
        retireeWorkTold = true;
        lines.push(`일의 결은 월주(${chart.monthGod || "—"})에 가깝습니다. 새 직함보다 생활비와 가벼운 부업 페이스입니다.`);
      }
    } else {
      lines.push(
        `일의 결은 월주(${chart.monthGod || "—"})에 가깝습니다. 혼자 밀어붙이기보다 보고·협업 순서를 정하면 평가가 흔들리지 않습니다.`,
      );
    }
  } else if (topic === "business") {
    const sit = resolveLifeSituation(reading);
    lines.push(
      allowsBusinessExpansionCopy(sit)
        ? `사업은 채용·광고·동업을 한 번에 하나만 여는 결입니다. 계약은 기분 좋은 날보다 숫자와 역할이 맞은 날에 닫습니다.`
        : `맡은 일의 숫자와 고정비를 먼저 잠그는 결입니다. 가게를 키우는 일보다 이번 주 입금·지출이 본체입니다.`,
    );
  } else if (topic === "marriage" || topic === "compatibility") {
    lines.push(
      `배우자·가정은 말싸움보다 일정·수면·돈 이야기를 짧게 맞출 때 덜 무겁습니다. 적어 주신 혼인 상태만 참고합니다.`,
    );
  } else if (topic === "children") {
    lines.push(
      `자녀·표현은 양육자 본인의 수면이 먼저일 때 훈계가 짧아집니다. 자녀 여부는 입력하신 내용만 봅니다.`,
    );
  } else if (topic === "health") {
    lines.push(
      `컨디션은 과하면 부담인 기운이 셀 때 일정을 하나 줄이는 편이 안전합니다. 병명·치료는 사주로 단정하지 않습니다.`,
    );
  } else if (topic === "retirement") {
    lines.push(
      retireeWorkTold
        ? "노후 장은 하루 리듬과 병원 일정만 이어서 봅니다. 생활비·부업은 재물·직업 장을 따릅니다."
        : `노후는 은퇴 여부를 나이만으로 정하지 않습니다. 적어 주신 생활비·부업 질문 범위만 봅니다.`,
    );
    retireeWorkTold = true;
  } else if (topic === "moving") {
    lines.push(`이사·부동산은 현장 확인과 서명 날을 나누는 결입니다. 주소가 없으면 방위만 참고합니다.`);
  } else if (topic === "travel") {
    lines.push(`여행은 목적이 하나인 짧은 일정이 맞습니다. 점수 낮은 달에는 장거리보다 근교 휴식을 고릅니다.`);
  } else {
    lines.push(
      `${eun(item.title)} 이 주제의 근거로만 읽고, 다른 주제 문장을 그대로 가져오지 않습니다.`,
    );
  }
  if (topic === "wealth") {
    lines.push(
      `청구·회수 날짜를 한곳에 모아 두면, 도움 기운을 저축 규칙에 붙이기 쉽습니다.`,
    );
  } else if (topic === "career") {
    const sit = resolveLifeSituation(reading);
    if (isRetireeMode(sit)) {
      if (!retireeWorkTold) {
        retireeWorkTold = true;
        lines.push("은퇴 이후에는 면접·승진보다 생활 리듬과 가벼운 일거리가 점수입니다.");
      }
    } else if (sit.mode === "jobChange") {
      lines.push(`이직 준비는 월주(${chart.monthGod || "—"})에 맞는 경력 증빙이 조건을 안정시킵니다.`);
    } else if (sit.mode === "seeker") {
      lines.push(`취업 준비는 월주(${chart.monthGod || "—"})에 맞는 서류 순서가 점수를 안정시킵니다.`);
    } else {
      lines.push(
        `직장·평가는 월주(${chart.monthGod || "—"})에 맞는 보고 순서가 점수를 안정시킵니다.`,
      );
    }
  } else if (topic === "business") {
    const sit = resolveLifeSituation(reading);
    lines.push(
      allowsBusinessExpansionCopy(sit)
        ? `확장 해에도 장부와 역할이 먼저입니다. 감정 좋은 날의 서명은 하루 미루세요.`
        : `지금 질문 범위에는 사업 확장을 넣지 않습니다. 장부와 역할을 지키는 쪽만 봅니다.`,
    );
  }
  // 성격 요약은 리포트당 1회만 — 이후 주제에서는 주제 고유 문장만 유지
  if (!sharedCharacterEmitted) {
    sharedCharacterEmitted = true;
    if (character?.summary) lines.push(character.summary);
    if (character?.deep) lines.push(character.deep);
    if (character?.balance) lines.push(character.balance);
  }
  // 상대 없음 안내(summary)는 주제 핵심에 1회만 — 신년 총운 전문은 성향 단에 반복하지 않음
  if (!item.waitingPartner && item.id !== "newyear") {
    if (item.summary) lines.push(item.summary);
    else if (item.preview) lines.push(item.preview);
  }
  return uniq(lines);
}

function rolePhrase(profile) {
  const role = profile?.role;
  if (role === "owner") return "사업·자영업";
  if (role === "seeker") return "구직·취업 준비";
  if (role === "student") return "학업";
  if (role === "retiree") return "은퇴 후 생활";
  if (role === "employee") return "직장";
  return "일상·창작·개인활동";
}

function currentLines(item, reading) {
  const analysisYear =
    Number(reading.yearFortune?.defaultYear) ||
    Number(reading.analysisYear) ||
    new Date().getFullYear();
  const yearPack = reading.yearFortune?.byYear?.[analysisYear];

  // 신년: 총운 전문 반복 금지 — 점수·좋은달·역할만 짧게
  if (item.id === "newyear") {
    const lines = [];
    if (yearPack?.score != null) {
      const best = (yearPack.bestMonths || []).slice(0, 3).map((m) => `${m.month}월`).join("·");
      const hard = (yearPack.hardMonths || []).slice(0, 3).map((m) => `${m.month}월`).join("·");
      lines.push(
        `${analysisYear}년 종합 세운 ${yearPack.score}점(${yearPack.level || "—"}). ${rolePhrase(reading.profile)} 기준으로 보면, 힘이 실리는 달 ${best || "—"} · 속도를 낮출 달 ${hard || "—"}을 달력에 먼저 표시하세요.`,
      );
    }
    (yearPack?.focus || []).slice(0, 2).forEach((f) => lines.push(f));
    const nextYear = (reading.tenYear?.years || []).find((y) => Number(y.year) === analysisYear + 1);
    if (nextYear?.headline) {
      lines.push(`${nextYear.year}년 예고: ${String(nextYear.headline).replace(/세는나이 \d+세,\s*/, "")}`);
    }
    return uniq(lines);
  }

  const sitNow = resolveLifeSituation(reading);
  const sectionLines = (item.sections || []).flatMap((s) => {
    if (/향후 10년 세운 요약|10년 세운/.test(String(s.title || ""))) return [];
    if (item.id === "wealth" && /재물 그릇/.test(String(s.title || ""))) return [];
    if (item.id === "career" && /적성|잘 맞는/.test(String(s.title || ""))) return [];
    const title = item.id === "wealth" ? "" : s.title ? `[${s.title}] ` : "";
    return (s.lines || []).map((line) => {
      let out = `${title}${overlayCareerYearText(line, sitNow)}`;
      if (item.id === "business") {
        out = out
          .replace(/친구, 동료, 가족/g, "만날 사람, 함께 일하는 사람, 가족")
          .replace(/보직/g, "주문")
          .replace(/성과 평가/g, "매출 점검")
          .replace(/업무 성과/g, "매출");
        if (/상사|성과 평가|보직/.test(out) && /직장|출근/.test(out)) return "";
      }
      return out;
    }).filter(Boolean);
  });
  const life = item.id === "wealth" || item.id === "career" ? [] : item.lifePlain?.lines || [];
  const lines = [...sectionLines.slice(0, item.id === "wealth" ? 4 : 8), ...life.slice(0, 5)];
  const years = reading.tenYear?.years || [];
  years.slice(0, 2).forEach((ten) => {
    if (!ten) return;
    let tip = ten.headline;
    const overallScore =
      Number(ten.year) === Number(analysisYear) && yearPack?.score != null ? yearPack.score : ten.score;
    const overallLevel =
      Number(ten.year) === Number(analysisYear) && yearPack?.level ? yearPack.level : ten.level;
    let scoreLabel = `종합 세운 ${overallScore ?? "—"}점${overallLevel ? `(${overallLevel})` : ""}`;
    const sit = resolveLifeSituation(reading, ten.year);
    if (item.id === "wealth") {
      tip = overlayCareerYearText(ten.wealth?.text || tip, sit);
      scoreLabel = `재물 전용 ${ten.wealth?.score ?? "—"}점(종합 ${overallScore ?? "—"})`;
    } else if (item.id === "business") {
      tip = overlayCareerYearText(ten.wealth?.text || tip, sit) || tip;
      scoreLabel = `사업 참고 ${ten.wealth?.score ?? "—"}점(종합 ${overallScore ?? "—"})`;
      if (sit.mode === "switching" && ten.career?.score != null && !isAfterStartupYear(sit, ten.year)) {
        lines.push(
          `${ten.year}년 직업운 참고 ${ten.career.score}점 — 지금 직장 생활의 참고이며 사업 참고 지수와 다른 계산 축입니다.`,
        );
      }
      if (sit.mode === "switching" && isAfterStartupYear(sit, ten.year)) {
        tip = `계획대로 사업을 이어 가신다면 ${tip}`;
      }
      if (!allowsBusinessExpansionCopy(sit)) {
        tip = "이 해는 가게를 키우기보다 맡은 일과 고정비를 점검하는 흐름으로 읽습니다.";
      }
    } else if (item.id === "career") {
      tip = overlayCareerYearText(ten.career?.text, sit) || tip;
      scoreLabel = `직업 전용 ${ten.career?.score ?? "—"}점(종합 ${overallScore ?? "—"})`;
    } else if (item.id === "marriage" || item.id === "compatibility") {
      tip = ten.love?.text || tip;
      scoreLabel = `관계 전용 ${ten.love?.score ?? "—"}점(종합 ${overallScore ?? "—"})`;
    }
    if (tip) {
      lines.push(`${ten.year}년 ${ten.gzKo || ten.gz || ""} · ${scoreLabel}. ${tip}`);
    }
  });
  if (reading.profile?.role && reading.profile.role !== "general") {
    lines.push(
      `현재 역할 설정은 ${rolePhrase(reading.profile)} 기준으로 읽어, 실행 단위를 그에 맞게 잡습니다.`,
    );
  }
  return uniq(lines);
}

function futureLines(item, reading) {
  const lines = [];
  if (!(item.timing?.lines?.length || item.majors?.lines?.length)) {
    (item.timing?.lines || []).forEach((l) => lines.push(l));
    (item.majors?.lines || []).forEach((l) => lines.push(l));
  }
  (item.taegilGuide?.lines || []).forEach((l) => lines.push(l));
  // 월별 리듬은 실천 단 카드로만 배치 — 향후 흐름에 중복하지 않음
  const analysisYear =
    Number(reading.yearFortune?.defaultYear) ||
    Number(reading.analysisYear) ||
    new Date().getFullYear();
  // 기준연도 이전에 끝난 대운은 향후 흐름에 넣지 않음 — 현재·미래만
  const decades = (reading.guide?.decades || reading.chart?.daYun?.cycles || []).filter((d) => {
    if (!d || d.gzKo === "대운 전" || d.gzKo === "대운 시작 전" || !d.gz) return false;
    return Number(d.endYear) >= analysisYear;
  });
  const current = decades.find(
    (d) => analysisYear >= Number(d.startYear) && analysisYear <= Number(d.endYear),
  );
  const upcoming = decades.filter((d) => Number(d.startYear) > analysisYear).slice(0, 2);
  const focus = [current, ...upcoming].filter(Boolean).slice(0, item.id === "newyear" ? 2 : 4);
  focus.forEach((d) => {
    const label = d.gzKo || d.gz || "";
    const span = d.startYear && d.endYear ? `${d.startYear}–${d.endYear}` : "";
    const sit = resolveLifeSituation(reading);
    let text = overlayCareerYearText(String(d.text || d.level || "").trim(), sit);
    const tag =
      current && d.startYear === current.startYear && d.endYear === current.endYear
        ? "현재 대운"
        : "앞으로의 대운";
    if (label || text) lines.push(`${tag} ${label} ${span}${text ? `: ${text}` : ""}`.trim());
  });
  (reading.tenYear?.years || [])
    .filter((y) => Number(y.year) >= analysisYear)
    .slice(0, 3)
    .forEach((y) => {
      const sitY = resolveLifeSituation(reading, y.year);
      if (y?.headline) lines.push(`세운 ${y.year}: ${overlayCareerYearText(y.headline, sitY)}`);
    });
  if (!lines.length) {
    const ys = yongsin(reading.chart);
    lines.push(
      `도움이 되는 기운 ${favorBundlePhrase(ys.hee, item.id)}이 들어오는 해·달에 ${item.title} 관련 일정이 비교적 수월합니다. 월운·세운 표를 함께 보세요.`,
    );
  }
  if (current && upcoming[0]) {
    const cur = current;
    const nxt = upcoming[0];
    const curGan = String(cur.gz || "")[0];
    const nxtGan = String(nxt.gz || "")[0];
    const curTg = curGan ? tenGod(reading.chart.dayStem, curGan) : "";
    const nxtTg = nxtGan ? tenGod(reading.chart.dayStem, nxtGan) : "";
    const curEl = STEM_ELEMENT[curGan] || "";
    const nxtEl = STEM_ELEMENT[nxtGan] || "";
    const fav = reading.chart.strength?.favorable || [];
    const unfav = reading.chart.strength?.unfavorable || [];
    const side = (el) =>
      fav.includes(el) ? "글자 개수 기준 도움 기운과 맞닿는 쪽" : unfav.includes(el) ? "글자 개수 기준 부담 기운과 맞닿는 쪽" : "중간으로 읽는 쪽";
    if (curTg && nxtTg && (cur.gzKo !== nxt.gzKo)) {
      lines.push(
        `현재 대운 ${eun(cur.gzKo || cur.gz)}(${cur.startYear}–${cur.endYear}) 천간은 ${curTg}입니다. ${TG_DAYUN[curTg] || `${curEl} 기운으로 ${side(curEl)}입니다.`}`,
      );
      lines.push(
        `다음 대운 ${eun(nxt.gzKo || nxt.gz)}(${nxt.startYear}–${nxt.endYear}) 천간은 ${nxtTg}입니다. ${TG_DAYUN[nxtTg] || `${nxtEl} 기운으로 ${side(nxtEl)}입니다.`} 지금 대운과 같은 속도로 밀지 마세요.`,
      );
    }
  }
  if (item.id === "wealth") {
    lines.push("재물에서 기대할 부분은 입금 날짜가 보이는 달입니다. 점수는 수익률이 아니니, 남는 액수를 보시면 다음 선택이 분명해집니다.");
  } else if (item.id === "career") {
    lines.push("일에서 기대할 부분은 보고·마감이 모이는 달입니다. 업무 성과와 직장 내 호흡을 남기시면 다음 평가가 편해집니다.");
  } else if (item.id === "business") {
    lines.push("사업에서 기대할 부분은 장부와 역할이 맞는 달입니다. 고정비와 고객을 맞추시면 운영이 안정됩니다.");
  } else if (item.id === "retirement") {
    lines.push("노후에서 기대할 부분은 고정비와 병원 일정이 겹치지 않는 주입니다. 은퇴 시점은 제도와 몸의 영역이니 하루 일과를 먼저 지키세요.");
  } else if (item.id === "health") {
    lines.push("건강에서 기대할 부분은 생활 리듬이 무너지지 않는 달입니다. 검진과 치료 시기는 의료진 판단을 따릅니다.");
  } else if (item.id === "family") {
    lines.push("가족에서 기대할 부분은 짧은 연락과 약속 날짜가 겹치지 않는 주입니다. 적어 주신 가족 관계만 참고합니다.");
  } else {
    lines.push(
      `${item.title}에서 기대할 부분은 점수가 높은 해만이 아니라, 서류와 일정이 준비된 날입니다. 오늘 할 수 있는 일 하나가 다음 흐름을 엽니다.`,
    );
  }
  return uniq(lines);
}

function cautionLines(item, reading) {
  const chart = reading.chart;
  const ys = yongsin(chart);
  const year =
    Number(reading.yearFortune?.defaultYear) ||
    Number(reading.analysisYear) ||
    new Date().getFullYear();
  const pack = reading.yearFortune?.byYear?.[year];
  const hardMonths = (pack?.hardMonths || []).slice(0, 3);
  const lines = [
    `과하면 부담이 되기 쉬운 기운 ${favorBundlePhrase(ys.gi, item.id)}이 센 날에는 큰 결정을 하루 미루는 편이 안전합니다.`,
    `공망(${chart.xunKong || "—"})이 뜨는 구간에서는 약속·계약 문구를 한 번 더 확인하세요.`,
  ];
  if (item.id === "newyear") {
    lines.push(
      `${year}년 한 해는 ‘좋은 달’에만 몰아넣기보다, 주의 달에 서명·송금·큰 약속을 하루 미루는 편이 실수와 일정 충돌을 줄입니다.`,
    );
    if (hardMonths.length) {
      lines.push(
        `주의 달 후보: ${hardMonths
          .map((m) => `${m.month}월(${m.level || m.score || "—"})`)
          .join("·")}. ${hardMonths.map((m) => `${m.month}월`).join("·")}에는 신규 계약·보증보다 기존 일정·서류 점검이 우선입니다.`,
      );
    }
    lines.push(
      "세운 점수와 월운 점수가 다르게 보여도 모순이 아닙니다. 연간 점수는 큰 방향, 월별 점수는 그 안의 페이스로 읽으세요.",
    );
    lines.push(
      "흥분이 큰 날과 장부·계약을 맞추는 날을 하루 이상 나누면, 한 해 총운의 흔들림이 생활에서 눈에 띄게 줄어듭니다.",
    );
  }
  if (item.id === "retirement") {
    const ten = reading.tenYear?.years || [];
    const soft = [...ten]
      .filter((y) => Number(y.year) >= year)
      .sort((a, b) => (a.score ?? 99) - (b.score ?? 99))
      .slice(0, 2);
    lines.push(
      "노후·10년 구간에서는 한 번의 큰 확장보다 고정비·의료·주거 리듬이 흔들릴 때 먼저 속도를 낮추세요.",
    );
    if (soft.length) {
      lines.push(
        `상대적으로 속도를 낮출 해: ${soft
          .map((y) => `${y.year}년(${y.level || y.score || "—"})`)
          .join("·")}. 이 해에는 신규 투자·동업보다 점검·정리 쪽이 맞습니다.`,
      );
    }
    lines.push(
      "은퇴·이직·상속·주거 이전을 같은 해에 몰아넣지 마세요. 서류·가족 합의·현금 여유를 분기별로 나누면 리스크가 분산됩니다.",
    );
  }
  if (item.id === "health") {
    lines.push("컨디션이 떨어지면 일정을 하나 줄이는 것이 부담이 가장 적은 조절입니다. 사주로 질병을 진단하지 않습니다.");
  }
  if (item.id === "wealth") {
    lines.push("보증·당일 큰 송금·비교 소비는 ‘하지 않을 일’로 메모해 두세요.");
    lines.push("흥분이 큰 날과 장부를 맞추는 날을 하루 이상 나누면 실수가 줄어듭니다.");
  }
  if (item.id === "business") {
    const sit = resolveLifeSituation(reading);
    if (allowsBusinessExpansionCopy(sit)) {
      lines.push("동업·대출·대규모 재고는 계약서와 현금흐름표를 같은 날에 맞추지 마세요.");
      lines.push("확장·채용·광고 중 하나만 고르고, 나머지는 한 분기 미루는 편이 안전합니다.");
    } else {
      lines.push("확장보다 이번 주 입금·지출 날짜를 먼저 맞추세요.");
    }
  }
  if (item.id === "moving") {
    lines.push("현장 확인 날과 계약·등기 날을 하루 이상 나누고, 계약금은 확인 전에 보내지 마세요.");
  }
  if (item.id === "travel") {
    lines.push("점수 낮은 달에는 장거리보다 근교 회복을 고르고, 출국 전 이틀 수면을 지키세요.");
  }
  if (item.id === "marriage" || item.id === "compatibility") {
    lines.push("감정적인 장문·즉흥 약속은 하루 미루고, 양가·주거·예산 메모를 먼저 맞추세요.");
  }
  const riskLimit = item.id === "newyear" || item.id === "retirement" ? 1 : 2;
  (reading.guide?.risks || []).slice(0, riskLimit).forEach((risk) => {
    if (
      item.id === "career" &&
      /금전|송금|보증|투자/.test(`${risk.title || ""}${risk.warning || ""}`)
    ) {
      return;
    }
    if (risk?.warning) lines.push(`${risk.title || "주의"}: ${risk.warning}`);
    const remedy = String(risk?.remedy || "");
    if (remedy && !/(동북|서남|서북|동남|생문|사문|개문).{0,16}(쪽|방향|벽|두지|두고)/.test(remedy)) {
      lines.push(`막는 법 · ${remedy}`);
    }
  });
  return uniq(lines);
}

function practiceLines(item, reading) {
  const actions = item.actions?.length ? item.actions : [];
  const life = item.lifePlain?.lines || [];
  const bridge = item.bridge?.paragraphs || [];
  // 주제 고유 실천만 — 공통 습관/색 팁은 리포트당 1회
  const lines =
    item.id === "wealth" && actions.length
      ? [...actions]
      : [...actions, ...life.slice(-2), ...bridge.slice(0, 1)];
  const ys = yongsin(reading.chart);
  const year =
    Number(reading.yearFortune?.defaultYear) ||
    Number(reading.analysisYear) ||
    new Date().getFullYear();
  const pack = reading.yearFortune?.byYear?.[year];
  if (item.id === "newyear") {
    const best = (pack?.bestMonths || []).slice(0, 3);
    if (best.length) {
      lines.push(
        `${year}년 우선 달: ${best
          .map((m) => `${m.month}월`)
          .join("·")}. 이 달에 한 해의 핵심 일정(청구·서명·면담) 중 하나만 먼저 구체 날짜로 옮기세요.`,
      );
    }
    lines.push(
      "월초에는 수입·고정 지출·약속 세 줄을 같은 메모에 적고, 월말에는 ‘미룬 일’ 하나만 다음 달로 넘기세요.",
    );
  }
  if (item.id === "retirement") {
    const ten = (reading.tenYear?.years || []).filter((y) => Number(y.year) >= year).slice(0, 3);
    if (ten.length) {
      lines.push(
        `앞으로 가까운 세운: ${ten
          .map((y) => `${y.year}년 ${y.level || ""}`.trim())
          .join(" · ")}. 각 해에는 유지할 고정비와 줄일 일정만 한 줄씩 남기면 됩니다.`,
      );
    }
    lines.push(
      "주거·의료·가족 돌봄 중 올해 손댈 항목을 하나만 고르고, 나머지는 내년 이후로 미루는 속도가 노후 리듬에 맞습니다.",
    );
    lines.push(
      "10년 표를 볼 때는 점수 높은 해에만 몰아 쓰지 말고, 점수 낮은 해의 ‘점검·정리’ 일정을 미리 넣어 두세요.",
    );
  }
  if (item.id === "wealth") {
    if (!actions.length) {
      lines.push("이번 주에는 입금 날짜와 생활비 이체 날짜만 나눠 적으세요.");
    }
  } else if (item.id === "career") {
    lines.push("이번 주 일: 마감 하나와 미룰 일 하나를 나누세요. 평가와 큰 서명을 같은 날에 두지 마세요.");
  } else if (item.id === "business") {
    lines.push("이번 주 사업: 장부 한 줄과 하지 않을 확장 하나를 정하세요.");
  } else if (item.id === "marriage" || item.id === "compatibility" || item.id === "family") {
    lines.push("이번 주 관계: 일정·말투·돈 이야기 중 하나만 짧게 맞추세요. 적어 주신 가족 관계만 참고합니다.");
  } else if (item.id === "children") {
    lines.push("이번 주 자녀: 연락이나 식사 약속을 하나만 두고, 훈계는 한 줄로 줄이세요.");
  } else if (item.id === "health") {
    lines.push("이번 주: 일정을 하나 줄이고, 병원은 의료진과 맞춥니다.");
  } else if (item.id === "moving") {
    lines.push("이번 주 주거: 현장 확인과 서명 날을 나누세요. 확인 전 계약금은 보내지 마세요.");
  } else if (item.id === "travel") {
    lines.push("이번 주 여행: 목적 하나인 짧은 일정만 남기세요. 출국 전 이틀 수면을 지킵니다.");
  } else if (!(item.id === "newyear" || item.id === "retirement")) {
    lines.push(`이번 주 ${item.title}: 할 일 하나와 하지 않을 일 하나를 나누세요.`);
  } else {
    lines.push(`도움 기운(${favorBundlePhrase(ys.hee, item.id)})은 이번 주 규칙 하나만 지켜 보세요.`);
  }
  if (!sharedPracticeTipsEmitted && item.id !== "wealth") {
    sharedPracticeTipsEmitted = true;
    if (reading.guide?.table?.habit) lines.push(`생활 습관 참고(공통): ${reading.guide.table.habit}`);
    if (reading.guide?.palette?.items?.length) {
      const colors = reading.guide.palette.items
        .slice(0, 3)
        .map((c) => `${c.title || ""} ${c.name || ""}`.trim())
        .filter(Boolean)
        .join(", ");
      if (colors) lines.push(`색·분위기 참고(공통·도움이 되는 기운): ${colors}`);
    }
  }
  if (!actions.length && !life.length) {
    lines.push(`${item.title}에서 숫자·약속·사람을 같은 달력에 옮기는 것부터 시작하세요.`);
  }
  return uniq(lines);
}

/**
 * @returns {{ title: string, lines: string[] }[]}
 */
export function buildTopicCounselSections(item, reading, western) {
  const chart = reading.chart;
  const sections = [
    { title: "타고난 성향", lines: innateLines(item, reading) },
    { title: "명식·십성 근거", lines: causeLines(item, chart, reading) },
    { title: "현재 대운과 세운", lines: currentLines(item, reading) },
    { title: "기대할 수 있는 부분", lines: futureLines(item, reading) },
    { title: "주의할 부분", lines: cautionLines(item, reading) },
    { title: "현실적인 생활 조언", lines: practiceLines(item, reading) },
  ];

  // 짧은 교차 렌즈는 별도 장으로 고립되지 않게 주의/실천에 흡수
  const engines = pickEngineLines(reading, item.id);
  const west = westernLines(western, item.id, item);
  const caution = sections.find((s) => s.title === "주의할 부분");
  const practice = sections.find((s) => s.title === "현실적인 생활 조언");
  if (engines.length && caution) {
    caution.lines = uniq([...caution.lines, ...engines.map((l) => `역학 포인트 · ${l}`)]);
  } else if (engines.length) {
    sections.push({ title: "이 주제와 맞닿은 역학 포인트", lines: engines });
  }
  if (west.length && practice) {
    practice.lines = uniq([...west.map((l) => `서양 점성학 참고 · ${l}`), ...practice.lines]);
  } else if (west.length) {
    sections.push({ title: "서양 점성학 · 주제 교차", lines: west });
  }

  // 주제 간 동일·유사 긴 문장만 1회 유지(섹션 내부는 이미 uniq)
  return sections
    .map((s) => ({
      ...s,
      lines: (s.lines || []).map(takeSharedFresh).filter(Boolean),
    }))
    .filter((s) => s.lines.length > 0);
}
