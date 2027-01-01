/**
 * 로컬 개선형 통합. reading.js / 운영 기본 엔진은 호출하지 않음.
 * 판매 경로는 buildPaidReport에 명시한 true만 켠다.
 */
import { buildWesternAstrology, signByName } from "./westernAstrology.js";
import { buildWesternRefine, WESTERN_COORD_FRAME } from "./westernRefine.js";
import { classifyEastTen } from "./eastTenCounsel.js";
import { buildIntegratedCounsel, counselFingerprint } from "./integratedCounsel.js";
import { buildWesternLifeCounsel } from "./westernLifeCounsel.js";

export function isLocalImproved(options = {}) {
  return options.improvedWealthCounsel === true || options.improvedCounsel === true || options.localImprovedIntegration === true;
}

export function localImprovedHtmlFlags(input = {}) {
  const on = isLocalImproved(input);
  const flags = {};
  if (on) {
    flags.improvedWealthCounsel = true;
    flags.improvedCounsel = true;
    flags.localImprovedIntegration = true;
  }
  if (input.legacyVerbosePages === true) flags.legacyVerbosePages = true;
  return flags;
}

export function attachImprovedLayer(reading, options = {}) {
  const birthPlaceId = options.birthPlaceId || reading.birthPlaceId || reading.chart?.birthPlaceId || "";
  const refine = buildWesternRefine(reading.chart, { birthPlaceId });
  return {
    source: "localImprovedIntegration",
    readingJsUntouched: true,
    coordFrame: WESTERN_COORD_FRAME,
    westernRefine: refine,
    eastCatalog: classifyEastTen(),
    counsel: buildIntegratedCounsel(reading, { ...options, birthPlaceId }),
    westLife: buildWesternLifeCounsel({
      refine,
      concern: reading.concern,
      role: reading.profile?.role,
      birthYear: reading.chart?.solar?.year,
      analysisYear: options.analysisYear || 2027,
      chart: reading.chart,
    }),
  };
}

function placeIdOf(reading, options) {
  return options.birthPlaceId || reading.birthPlaceId || reading.chart?.birthPlaceId || "";
}

/** 운영 근사 객체 위에 지심 별자리만 덮어 보고서 서양 장에 전달. 공식 교체 아님. */
export function westernForReport(reading, options = {}) {
  const ops = buildWesternAstrology(reading.chart, { birthPlaceId: placeIdOf(reading, options) });
  if (!isLocalImproved(options)) return ops;
  const refine = buildWesternRefine(reading.chart, { birthPlaceId: placeIdOf(reading, options) });
  if (!refine?.ok) {
    return {
      ...ops,
      accuracyNotes: [...(ops.accuracyNotes || []), "개선형 지심 위치를 쓰지 못했습니다. 근사 별자리만 참고합니다."],
    };
  }
  const sunName = refine.sun?.sign || null;
  const moonName = refine.moonUncertain || refine.moon?.withheld ? null : refine.moon?.sign || null;
  const risingName = refine.formalHouses ? refine.angles?.asc?.sign : null;
  const sunMeta = signByName(sunName);
  const moonMeta = signByName(moonName);
  const planets = (ops.planets || []).map((p) => {
    const r = (refine.planets || []).find((x) => x.id === p.id);
    if (!r || r.withheld || !r.sign) {
      return {
        ...p,
        sign: null,
        name: "미확정",
        house: null,
        houseLabel: "",
        text: "출생 시각이 부족해 이 행성 별자리를 확정하지 않습니다.",
      };
    }
    const meta = signByName(r.sign);
    const label = p.id === "venus" ? "금성" : p.id === "mercury" ? "수성" : p.name;
    return {
      id: p.id,
      name: r.sign,
      meaning: p.meaning,
      easy: meta?.easy || "",
      sign: r.sign,
      element: meta?.element || "",
      retrograde: r.retrograde,
      tip: meta?.tip || "",
      house: null,
      houseLabel: "",
      text: `${label}은 ${r.sign}자리${meta?.easy ? `(${meta.easy})` : ""}입니다. 하우스 번호는 균등 분할 확인값만 따로 적습니다.`,
    };
  });
  return {
    ...ops,
    sun: {
      name: sunName || "미확정",
      label: sunName ? `태양 ${sunName}자리` : "태양 별자리 미확정",
      easy: sunMeta?.easy || "",
      element: sunMeta?.element || "",
      tip: sunMeta?.tip || "",
      text: sunName
        ? `태양이 ${sunName}자리입니다. 겉으로 밀고 싶은 목표의 참고입니다.${sunMeta?.tip ? ` ${sunMeta.tip}` : ""} 12운성 양(養)과는 다른 말입니다.`
        : "시각이 없어 하루 안에 태양 별자리가 갈릴 수 있어 확정하지 않습니다.",
    },
    moon: {
      name: moonName || "미확정",
      label: moonName ? `달 ${moonName}자리` : "달 별자리 미확정",
      easy: moonMeta?.easy || "",
      element: moonMeta?.element || "",
      tip: moonMeta?.tip || "",
      text: moonName
        ? `달이 ${moonName}자리입니다. 지쳤을 때 쉬고 싶은 방식의 참고입니다.${moonMeta?.tip ? ` ${moonMeta.tip}` : ""}`
        : "출생 시각이 없어 달 별자리를 확정하지 않습니다. 하루 안에 별자리가 바뀔 수 있습니다.",
    },
    rising: risingName
      ? {
          name: risingName,
          label: `상승 ${risingName}자리`,
          approximate: false,
          easy: signByName(risingName)?.easy || "",
          element: signByName(risingName)?.element || "",
          tip: signByName(risingName)?.tip || "",
          text: `상승 ${risingName}자리입니다. 처음 드러나는 태도 참고입니다. 이 리포트는 플라시두스 하우스 방식을 쓰지 않습니다.`,
        }
      : {
          name: "미확정",
          label: "상승 미확정",
          approximate: true,
          text: "출생 시각이 없거나 출생지가 도 단위·미선택이어서 상승궁·중천·하우스를 확정하지 않습니다.",
        },
    planets,
    houses: refine.formalHouses && refine.houses?.length
      ? refine.houses.map((h) => ({
          house: h.house,
          sign: h.sign,
          degree: h.degree,
          system: "equal",
          short: (ops.houses || [])[h.house - 1]?.short || "",
          easy: (ops.houses || [])[h.house - 1]?.easy || "",
        }))
      : [],
    aspects: refine.aspects || [],
    transits2027: refine.transits2027 || null,
    mc: refine.angles?.mc || null,
    summary: `태양 ${sunName || "미확정"}자리, 달 ${moonName || "미확정"}자리${risingName ? `, 상승 ${risingName}자리` : ", 상승은 미확정"}. 길흉 점수가 아닙니다.`,
    accuracyNotes: [
      "태양·달·행성은 지심 황도 위치입니다. 미래를 확정하거나 수익을 예측하지 않습니다.",
      risingName
        ? "상승·중천은 시각과 좌표가 있을 때만 계산했습니다. 플라시두스 하우스는 없습니다."
        : "상승·하우스를 확정하지 않았습니다.",
      "사주와 서양 점성학을 합친 종합 점수는 없습니다.",
    ],
    refineFrame: WESTERN_COORD_FRAME,
  };
}

/** Meeus GMST(deg) — astronomy-engine과 다른 식. 외부 사이트 명반은 아님. */
export function independentGmstHours(utcDate) {
  const jd = utcDate.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525;
  const theta = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - T * T * T / 38710000;
  const deg = ((theta % 360) + 360) % 360;
  return deg / 15;
}

export function counselDiffers(readingA, readingB, options = {}) {
  const a = buildIntegratedCounsel(readingA, options);
  const b = buildIntegratedCounsel(readingB, options);
  return counselFingerprint(a) !== counselFingerprint(b);
}
