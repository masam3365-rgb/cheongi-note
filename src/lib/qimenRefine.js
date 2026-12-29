/**
 * 기문둔갑 개선형 — 절기일 vs 절입 시각 국수를 나눠 기록.
 * 운영 qimen.js 포국 공식은 복사하지 않고 결과를 재사용·대조한다.
 * 질문 시각이 없으면 출생시 명리 참고로만 표기.
 */

import { buildQimen } from "./qimen.js";
import { inspectJieQi } from "./jieqiPrecise.js";
import { Solar } from "lunar-javascript";

const YANG = {
  冬至: [1, 7, 4],
  小寒: [2, 8, 5],
  大寒: [3, 9, 6],
  立春: [8, 5, 2],
  雨水: [9, 6, 3],
  惊蛰: [1, 7, 4],
  春分: [3, 9, 6],
  清明: [4, 1, 7],
  谷雨: [5, 2, 8],
  立夏: [4, 1, 7],
  小满: [5, 2, 8],
  芒种: [6, 3, 9],
};
const YIN = {
  夏至: [9, 3, 6],
  小暑: [8, 2, 5],
  大暑: [7, 1, 4],
  立秋: [2, 5, 8],
  处暑: [1, 4, 7],
  白露: [9, 3, 6],
  秋分: [7, 1, 4],
  寒露: [6, 9, 3],
  霜降: [5, 8, 2],
  立冬: [6, 9, 3],
  小雪: [5, 8, 2],
  大雪: [4, 7, 1],
};

function juFromTerm(term, days) {
  const yangRow = YANG[term];
  const row = yangRow || YIN[term] || YANG.冬至;
  const yin = !yangRow && Boolean(YIN[term]);
  const yuanIndex = Math.max(0, Math.min(2, Math.floor(days / 5)));
  return {
    dun: yin ? "음둔" : "양둔",
    ju: row[yuanIndex],
    yuan: ["상원", "중원", "하원"][yuanIndex],
    term,
    days,
  };
}

function daysIntoTermExact(year, month, day, hour, minute) {
  const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
  const lunar = solar.getLunar();
  const prev = lunar.getPrevJieQi(false);
  const prevSolar = prev.getSolar();
  const t0 = Date.UTC(
    prevSolar.getYear(),
    prevSolar.getMonth() - 1,
    prevSolar.getDay(),
    prevSolar.getHour(),
    prevSolar.getMinute(),
    prevSolar.getSecond(),
  );
  const t1 = Date.UTC(year, month - 1, day, hour, minute, 0);
  return {
    term: prev.getName(),
    days: Math.max(0, Math.floor((t1 - t0) / 86400000)),
  };
}

export function buildQimenRefine(chart, options = {}) {
  const ops = buildQimen(chart);
  const sol = chart.solar;
  const hm = /^(\d{2}):(\d{2})$/.exec(String(chart.clock || ""));
  const hour = hm ? Number(hm[1]) : 12;
  const minute = hm ? Number(hm[2]) : 0;
  const jq = inspectJieQi(sol.year, sol.month, sol.day, hour, minute);
  const daySchool = juFromTerm(chart.jieQi, Number(chart.jieQiDays) || 0);
  const exactInfo = daysIntoTermExact(sol.year, sol.month, sol.day, hour, minute);
  const exactSchool = juFromTerm(exactInfo.term, exactInfo.days);

  const hourUnknown = Boolean(chart.hourUnknown);

  const questionTime = options.questionTime || null;
  let questionJu = null;
  if (questionTime) {
    const q = daysIntoTermExact(
      questionTime.year,
      questionTime.month,
      questionTime.day,
      questionTime.hour,
      questionTime.minute,
    );
    questionJu = juFromTerm(q.term, q.days);
  }

  return {
    id: "qimenRefine",
    school: "절기일 초국(운영과 동일 학파) vs 절입시각 초국(대조만). 시초점·정시파 아님",
    mixSchools: false,
    birthHourUnknown: hourUnknown,
    ops: {
      meta: ops.meta,
      doors: hourUnknown ? null : ops.doors,
      summary: hourUnknown ? "출생 시각이 없어 시주 포국·팔문을 확정하지 않습니다." : ops.summary,
    },
    dayBased: daySchool,
    exactBased: {
      ...exactSchool,
      noonApprox: hourUnknown,
      note: hourUnknown ? "절입 시각 대조도 정오 참고. 확정 시초점 아님" : "",
    },
    mismatch: daySchool.dun !== exactSchool.dun || daySchool.ju !== exactSchool.ju || daySchool.yuan !== exactSchool.yuan,
    jieqi: {
      displayed: chart.jieQiKo,
      wholeDay: jq?.wholeDay?.nameKo,
      exact: jq?.exact?.nameKo,
      mismatch: jq?.mismatch,
    },
    sanqiLiuyi: {
      note: "지반 천간 무·기·경·신·임·계(육의)와 을·병·정(삼기). 운영 포국이 무부터 국수 궁에 깐다.",
      opsEarthOrder: "무부터 음양둔 방향",
    },
    questionTime: questionTime
      ? { used: true, ju: questionJu }
      : { used: false, note: "질문 시각 없음 — 출생시 명리 참고 포국만. 시초점으로 표시하지 않음." },
    implemented: hourUnknown
      ? ["음양둔(절기일)", "삼원(경과일/5)", "국수"]
      : ["음양둔(절기일)", "삼원", "국수", "구궁 이름", "직부·직사 이름"],
    missing: ["천반 완전체 문헌 대교", "정시/차시 독립 목성", "팔문·구성·팔신 원전 검증"],
    juLife: {
      traditionalNote: `${daySchool.dun} ${daySchool.yuan} ${daySchool.ju}국(절기일). 전통 길흉 단정 아님`,
      modern:
        daySchool.dun === "음둔"
          ? "지금은 안으로 정리하고 고정 약속을 지키는 페이스로 읽습니다."
          : "지금은 밖으로 한 가지 일정을 옮기는 페이스로 읽습니다.",
    },
    sources: {
      ops: "src/lib/qimen.js 절기일 국수표",
      jieqiSplit: "src/lib/jieqiPrecise.js",
      classicPages: "미확인",
    },
  };
}
