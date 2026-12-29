/**
 * 2인 종합운세 및 궁합 (55,000원)
 * — 1인 풀 PDF + 2인 풀 PDF + 궁합 PDF (각각 저장)
 * createReading·궁합 엔진·generateProductReportHtml 재사용. 두 사람 정보 혼합 금지.
 */

import { createReading } from "./reading.js";
import { generateProductReportHtml } from "./productReportHtml.js";
import { clampAnalysisYear, defaultAnalysisYear } from "./analysisYear.js";

function personKey(form) {
  return [
    form.year,
    form.month,
    form.day,
    form.hour,
    form.minute,
    form.gender,
    form.calendar,
    form.surname,
    form.given,
  ].join("|");
}

export function assertDistinctPersons(a, b) {
  if (!a || !b) throw new Error("두 사람의 출생정보를 모두 입력해 주세요.");
  if (personKey(a) === personKey(b)) {
    throw new Error("두 사람의 출생정보·이름이 동일합니다. 서로 다른 명식으로 입력해 주세요.");
  }
}

function resolveYear(input) {
  if (input.analysisYear != null && input.analysisYear !== "") {
    return clampAnalysisYear(input.analysisYear);
  }
  return defaultAnalysisYear();
}

/**
 * @param {object} formA buildFormFromInput 결과
 * @param {object} formB
 * @param {{ analysisYear?: number }} [options]
 */
export function buildDualPackReports(formA, formB, options = {}) {
  assertDistinctPersons(formA, formB);
  const analysisYear = resolveYear(options);

  const readingA = createReading(formA, { analysisYear });
  const readingB = createReading(formB, { analysisYear });

  // 궁합: A 기준으로 B를 partner로 — createReading이 궁합 엔진을 채움
  const readingCompat = createReading(
    {
      ...formA,
      partner: {
        surname: formB.surname,
        given: formB.given,
        surnameHanja: formB.surnameHanja,
        givenHanja: formB.givenHanja,
        gender: formB.gender,
        calendar: formB.calendar,
        year: formB.year,
        month: formB.month,
        day: formB.day,
        hour: formB.hour,
        minute: formB.minute,
        unknownTime: formB.unknownTime,
        yaja: formB.yaja,
        leap: Boolean(formB.leap),
      },
    },
    { analysisYear },
  );

  if (!readingCompat.compat) {
    throw new Error("궁합 계산에 실패했습니다. 두 사람 입력을 확인해 주세요.");
  }

  // 혼합 검증: 원국 간지 문자열이 서로 다른지
  const pillarsA = (readingA.chart?.pillars || []).map((p) => p.gz).join("");
  const pillarsB = (readingB.chart?.pillars || []).map((p) => p.gz).join("");
  if (pillarsA === pillarsB && personKey(formA) === personKey(formB)) {
    throw new Error("두 사람 명식이 동일합니다.");
  }

  const extraFlags = {
    ...(options.improvedWealthCounsel === true || options.localImprovedIntegration === true || options.improvedCounsel === true
      ? { improvedWealthCounsel: true, improvedCounsel: true, localImprovedIntegration: true }
      : {}),
    ...(options.legacyVerbosePages === true ? { legacyVerbosePages: true } : {}),
  };
  const dualPersonCover = "2인 프리미엄 종합운세 · 개인별 보고서";
  const dualCompatCover = "2인 프리미엄 종합운세 · 두 사람의 심층 궁합";
  const htmlOptsA = { mode: "full", productId: "dual", analysisYear, coverLabel: dualPersonCover, ...extraFlags };
  const htmlOptsB = { mode: "full", productId: "dual", analysisYear, coverLabel: dualPersonCover, ...extraFlags };
  const htmlOptsCompat = {
    mode: "single",
    productId: "dual",
    topicId: "compatibility",
    selected: ["compatibility"],
    analysisYear,
    coverLabel: dualCompatCover,
    ...extraFlags,
  };
  const htmlA = generateProductReportHtml(readingA, htmlOptsA);
  const htmlB = generateProductReportHtml(readingB, htmlOptsB);
  const htmlCompat = generateProductReportHtml(readingCompat, htmlOptsCompat);

  const countPages = (html) => (html.match(/class="page[\s"]/g) || []).length;

  return {
    mode: "dual",
    productLabel: "2인 종합운세 및 궁합",
    analysisYear,
    price: 55000,
    reports: [
      {
        key: "personA",
        label: `${readingA.displayName} · 개인별 보고서`,
        displayName: readingA.displayName,
        pillars: (readingA.chart?.pillars || []).map((p) => p.gzKo).join("|"),
        html: htmlA,
        pages: countPages(htmlA),
        reading: readingA,
        htmlOptions: htmlOptsA,
      },
      {
        key: "personB",
        label: `${readingB.displayName} · 개인별 보고서`,
        displayName: readingB.displayName,
        pillars: (readingB.chart?.pillars || []).map((p) => p.gzKo).join("|"),
        html: htmlB,
        pages: countPages(htmlB),
        reading: readingB,
        htmlOptions: htmlOptsB,
      },
      {
        key: "compat",
        label: `${readingA.displayName}·${readingB.displayName} 심층 궁합`,
        displayName: `${readingA.displayName}+${readingB.displayName}`,
        pillars: `${pillarsA}/${pillarsB}`,
        html: htmlCompat,
        pages: countPages(htmlCompat),
        reading: readingCompat,
        htmlOptions: htmlOptsCompat,
        compatScore: readingCompat.compat.score,
        compatLevel: readingCompat.compat.level,
      },
    ],
  };
}
