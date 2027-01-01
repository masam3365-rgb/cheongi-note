/**
 * 서양 점성 개선형. 운영 westernAstrology.js / reading.js 미연결.
 * 위치: astronomy-engine (MIT, VSOP87·ELP). 하우스 플라시두스 미구현.
 */

import {
  Body,
  Ecliptic,
  EclipticGeoMoon,
  EclipticLongitude,
  GeoVector,
  MakeTime,
  SiderealTime,
  SunPosition,
  e_tilt,
} from "./astronomyEngine.js";
import { resolveBirthPlace } from "./birthPlaces.js";
import { DISAMBIGUATION, koreaCivilToUtc } from "./koreaCivilTime.js";
import { buildWesternAstrology } from "./westernAstrology.js";

const SIGN_KO = ["양", "황소", "쌍둥이", "게", "사자", "처녀", "천칭", "전갈", "사수", "염소", "물병", "물고기"];

/** 홈페이지 목록에 없는 검토용 좌표. 운영 폼에 노출하지 않음. */
export const REFINE_EXTRA_PLACES = [
  { id: "bucheon", name: "부천", lat: 37.5034, lng: 126.766, tz: 9, iana: "Asia/Seoul" },
];

const IANA = {
  seoul: "Asia/Seoul",
  busan: "Asia/Seoul",
  daegu: "Asia/Seoul",
  incheon: "Asia/Seoul",
  gwangju: "Asia/Seoul",
  daejeon: "Asia/Seoul",
  ulsan: "Asia/Seoul",
  suwon: "Asia/Seoul",
  jeju: "Asia/Seoul",
  chuncheon: "Asia/Seoul",
  gangneung: "Asia/Seoul",
  cheongju: "Asia/Seoul",
  jeonju: "Asia/Seoul",
  changwon: "Asia/Seoul",
  tokyo: "Asia/Tokyo",
  beijing: "Asia/Shanghai",
  la: "America/Los_Angeles",
  nyc: "America/New_York",
  bucheon: "Asia/Seoul",
};

const PLANET_META = [
  { id: "sun", name: "태양", body: null },
  { id: "moon", name: "달", body: null },
  { id: "mercury", name: "수성", body: Body.Mercury },
  { id: "venus", name: "금성", body: Body.Venus },
  { id: "mars", name: "화성", body: Body.Mars },
  { id: "jupiter", name: "목성", body: Body.Jupiter },
  { id: "saturn", name: "토성", body: Body.Saturn },
  { id: "uranus", name: "천왕성", body: Body.Uranus },
  { id: "neptune", name: "해왕성", body: Body.Neptune },
  { id: "pluto", name: "명왕성", body: Body.Pluto },
];

/** 서양 점성학 주요 각. 사주 육합·삼합·충과 다른 용어. 길흉 단정 아님. */
export const ASPECTS = [
  { name: "합", deg: 0, orb: 8 },
  { name: "육분각", deg: 60, orb: 6 },
  { name: "사각", deg: 90, orb: 7 },
  { name: "삼분각", deg: 120, orb: 7 },
  { name: "대립각", deg: 180, orb: 8 },
];

export const ASPECT_POLICY = {
  source: "현대 점성 통용 허용각(태양·달 넓게, 그 외 -1°). 특정 저자 지면 미대조.",
  luck: "합·삼분각을 무조건 길, 사각·대립각을 무조건 흉으로 읽지 않음.",
};

export const WESTERN_COORD_FRAME = "geocentric-true-ecliptic-of-date";

/** 52-1과 같은 JPL 대조 조건. VECTORS+atan2는 쓰지 않음(60단계 0.5° 오차 원인). */
export const WESTERN_JPL_COMPARE = {
  ephem: "OBSERVER",
  quantities: "31",
  quantityName: "ObsEcLon",
  center: "500@399 Earth geocenter",
  angFormat: "DEG",
  aberration: "astronomy-engine GeoVector(..., true) 광행차 포함",
  korea1960: "1960-04-20 22:00 서울 민정 = UTC 13:30 (UTC+8:30)",
  passDeg: 0.05,
};

export const WESTERN_REFINE_META = {
  library: "astronomy-engine 2.x MIT https://github.com/cosinekitty/astronomy",
  license: "MIT (상업 이용 가능)",
  range: "연도 제한은 라이브러리 문서 기준 수 세기. 이번 검증은 1950–2027.",
  houses: "균등(Equal) 하우스만. 플라시두스 미구현.",
  ops: "westernAstrology.js 근사식은 운영 유지",
  frame: WESTERN_COORD_FRAME,
  frameNote:
    "출생 차트·트랜짓 행성은 지심(地球 중심) 진황도 분점(of date). EclipticLongitude는 일심이라 행성에 쓰지 않음.",
};

function norm360(n) {
  const x = n % 360;
  return x < 0 ? x + 360 : x;
}

function signFromLon(lon) {
  const L = norm360(lon);
  const idx = Math.floor(L / 30) % 12;
  return { name: SIGN_KO[idx], index: idx, lon: L, degree: L % 30 };
}

function parseClock(chart) {
  const unknown = Boolean(chart?.hourUnknown) || !chart?.clock || String(chart.clock).includes("미입력");
  if (unknown) return { hour: 12, minute: 0, hourUnknown: true };
  const [h, m] = String(chart.clock).split(":");
  const hour = Number(h);
  const minute = Number(m);
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) return { hour: 12, minute: 0, hourUnknown: true };
  return { hour, minute: Number.isFinite(minute) ? minute : 0, hourUnknown: false };
}

function resolveRefinePlace(placeId) {
  const extra = REFINE_EXTRA_PLACES.find((p) => p.id === placeId);
  if (extra) return { ...extra, assumed: false, label: extra.name, iana: extra.iana };
  const base = resolveBirthPlace(placeId || "");
  return { ...base, iana: IANA[base.id] || null };
}

function civilToUtcDate(solar, hour, minute, place) {
  const iana = place?.iana;
  const parts = {
    year: Number(solar.year),
    month: Number(solar.month),
    day: Number(solar.day),
    hour,
    minute,
    second: 0,
  };
  if (iana === "Asia/Seoul") {
    try {
      const utc = koreaCivilToUtc(parts, { disambiguation: DISAMBIGUATION.EARLIER });
      const ms = utc?.epochMs ?? utc?.instant;
      if (ms != null) return { date: new Date(typeof ms === "number" ? ms : Date.parse(ms)), dst: "asia-seoul-iana", ok: true };
    } catch (err) {
      return { date: null, dst: "gap-or-ambiguous", ok: false, reason: String(err.message || err) };
    }
  }
  if (iana && typeof Temporal !== "undefined" && Temporal.ZonedDateTime) {
    try {
      const z = Temporal.ZonedDateTime.from({ ...parts, timeZone: iana }, { disambiguation: "earlier" });
      return { date: new Date(z.epochMilliseconds), dst: `iana:${iana}`, ok: true };
    } catch (err) {
      return { date: null, dst: "iana-fail", ok: false, reason: String(err.message || err) };
    }
  }
  if (place?.tz == null) {
    return { date: null, dst: "no-tz", ok: false, reason: "시간대 없음" };
  }
  const utcMs = Date.UTC(parts.year, parts.month - 1, parts.day, hour, minute) - place.tz * 3600 * 1000;
  return { date: new Date(utcMs), dst: "fixed-offset-no-dst", ok: true };
}

function eclipticLon(id, time) {
  if (id === "sun") return SunPosition(time).elon;
  if (id === "moon") return EclipticGeoMoon(time).lon;
  const meta = PLANET_META.find((p) => p.id === id);
  if (!meta?.body) return Number.NaN;
  const vec = GeoVector(meta.body, time, true);
  return Ecliptic(vec).elon;
}

/** 검증·대조용. 일심 EclipticLongitude와 구분. */
export function geoEclipticLongitude(id, time) {
  return eclipticLon(id, time);
}

export function helioEclipticLongitude(id, time) {
  const meta = PLANET_META.find((p) => p.id === id);
  if (!meta?.body) return Number.NaN;
  return EclipticLongitude(meta.body, time);
}

function retrograde(id, time) {
  if (id === "sun" || id === "moon") return false;
  const t0 = time.AddDays(-0.5);
  const t1 = time.AddDays(0.5);
  let d = eclipticLon(id, t1) - eclipticLon(id, t0);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d < 0;
}

function ascMc(time, lat, lng) {
  const ramc = (SiderealTime(time) * 15 + Number(lng)) * (Math.PI / 180);
  const eps = e_tilt(time).tobl * (Math.PI / 180);
  const phi = Number(lat) * (Math.PI / 180);
  const y = -Math.cos(ramc);
  const x = Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps);
  let asc = (Math.atan2(y, x) * 180) / Math.PI;
  if (asc < 0) asc += 360;
  let mc = (Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * 180) / Math.PI;
  if (mc < 0) mc += 360;
  return { asc: norm360(asc), mc: norm360(mc) };
}

function aspectsOf(planets) {
  const out = [];
  for (let i = 0; i < planets.length; i += 1) {
    for (let j = i + 1; j < planets.length; j += 1) {
      const a = planets[i];
      const b = planets[j];
      if (a.withheld || b.withheld || !Number.isFinite(Number(a.lon)) || !Number.isFinite(Number(b.lon))) continue;
      let d = Math.abs(a.lon - b.lon);
      if (d > 180) d = 360 - d;
      for (const asp of ASPECTS) {
        const orb = Math.abs(d - asp.deg);
        const maxOrb = a.id === "sun" || a.id === "moon" || b.id === "sun" || b.id === "moon" ? asp.orb : asp.orb - 1;
        if (orb <= maxOrb) {
          out.push({
            a: a.name,
            b: b.name,
            aspect: asp.name,
            actualAngle: Number(d.toFixed(2)),
            orb: Number(orb.toFixed(2)),
            maxOrb,
            tone: "길흉 단정 아님",
          });
          break;
        }
      }
    }
  }
  return out;
}

function transits2027(natal, timeNatal) {
  const months = [];
  for (let m = 1; m <= 12; m += 1) {
    const t = MakeTime(new Date(Date.UTC(2027, m - 1, 15, 3, 0)));
    const jup = signFromLon(eclipticLon("jupiter", t));
    const sat = signFromLon(eclipticLon("saturn", t));
    months.push({
      month: m,
      jupiter: `${jup.name} ${jup.degree.toFixed(1)}°`,
      saturn: `${sat.name} ${sat.degree.toFixed(1)}°`,
      note: "목성·토성 월중순 UTC 위치. 사건·하우스 트랜싯 아님.",
    });
  }
  const decade = [];
  for (let y = 2027; y <= 2036; y += 1) {
    const t = MakeTime(new Date(Date.UTC(y, 6, 1, 3, 0)));
    const jup = signFromLon(eclipticLon("jupiter", t));
    const sat = signFromLon(eclipticLon("saturn", t));
    decade.push({
      year: y,
      jupiter: `${jup.name} ${jup.degree.toFixed(1)}°`,
      saturn: `${sat.name} ${sat.degree.toFixed(1)}°`,
    });
  }
  return {
    natalVsTransit: "출생 차트(natal)와 트랜싯(이동)을 섞지 않음. 사주 월운·세운 점수를 쓰지 않음.",
    natalSun: natal?.sun?.name || "",
    months2027: months,
    months: months,
    decade2027to2036: decade,
    natalRef: Boolean(timeNatal),
    implemented: ["2027 월중순 목성·토성 황경", "2027–2036 연중순 목성·토성 황경"],
    missing: ["개인 하우스 트랜싯", "솔라리턴", "진행법", "천왕·해왕·명왕 사건 해석", "날짜 사건 예언"],
  };
}

/**
 * @param {object} chart
 * @param {{ birthPlaceId?: string, analysisYear?: number }} [options]
 */
export function buildWesternRefine(chart, options = {}) {
  const { hour, minute, hourUnknown } = parseClock(chart);
  const place = resolveRefinePlace(options.birthPlaceId || chart.birthPlaceId || "");
  const hasPlace =
    Boolean(options.birthPlaceId || chart.birthPlaceId) &&
    !place.assumed &&
    place.precise !== false &&
    place.lat != null &&
    place.lng != null;
  const solar = chart.solar || {};
  const placeForUtc = hasPlace || place.iana === "Asia/Seoul" ? place : { tz: 9, iana: "Asia/Seoul" };
  const utc = civilToUtcDate(solar, hour, minute, placeForUtc);
  const utcStart = civilToUtcDate(solar, 0, 0, placeForUtc);
  const utcEnd = civilToUtcDate(solar, 23, 59, placeForUtc);

  const statuses = {
    sunMoon: hourUnknown ? "sun-computed-moon-noon-approx" : "computed",
    planets: "computed",
    outer: "computed",
    retrograde: "computed",
    aspects: "computed",
    asc: hourUnknown || !hasPlace ? "withheld" : utc.ok ? "computed" : "unsupported",
    mc: hourUnknown || !hasPlace ? "withheld" : utc.ok ? "computed" : "unsupported",
    houses: hourUnknown || !hasPlace ? "withheld" : utc.ok ? "approximate-equal" : "unsupported",
    placidus: "unimplemented",
    dst: utc.dst,
  };

  if (!utc.ok || !utc.date) {
    return {
      id: "westernRefine",
      ok: false,
      reason: utc.reason || "시각 변환 실패",
      statuses,
      place,
      hourUnknown,
      hasPlace,
      formalHouses: false,
    };
  }

  const time = MakeTime(utc.date);
  let sunDayRange = null;
  let moonDayRange = null;
  if (utcStart.ok && utcEnd.ok) {
    const s0 = signFromLon(eclipticLon("sun", MakeTime(utcStart.date)));
    const s1 = signFromLon(eclipticLon("sun", MakeTime(utcEnd.date)));
    const m0 = signFromLon(eclipticLon("moon", MakeTime(utcStart.date)));
    const m1 = signFromLon(eclipticLon("moon", MakeTime(utcEnd.date)));
    sunDayRange = { start: s0.name, end: s1.name, same: s0.name === s1.name };
    moonDayRange = { start: m0.name, end: m1.name, same: m0.name === m1.name };
  }
  const planets = PLANET_META.map((meta) => {
    const lon = eclipticLon(meta.id, time);
    const sign = signFromLon(lon);
    const withholdMoon = hourUnknown && meta.id === "moon" && moonDayRange && !moonDayRange.same;
    const withholdSun = hourUnknown && meta.id === "sun" && sunDayRange && !sunDayRange.same;
    const withheld = withholdMoon || withholdSun;
    return {
      id: meta.id,
      name: meta.name,
      lon: withheld ? null : lon,
      sign: withheld ? null : sign.name,
      degree: withheld ? null : Number(sign.degree.toFixed(2)),
      retrograde: withheld ? null : retrograde(meta.id, time),
      noonApprox: Boolean(hourUnknown && !withheld && meta.id !== "sun"),
      withheld,
      withholdReason: withholdMoon
        ? "시각 미입력 — 하루 안에 달 별자리가 갈림"
        : withholdSun
          ? "시각 미입력 — 하루 안에 태양 별자리가 갈림. 날짜만으로 정하지 않음"
          : "",
    };
  });

  let angles = null;
  let houses = null;
  if (statuses.asc === "computed") {
    const am = ascMc(time, place.lat, place.lng);
    const ascSign = signFromLon(am.asc);
    const mcSign = signFromLon(am.mc);
    angles = {
      asc: { lon: am.asc, sign: ascSign.name, degree: Number(ascSign.degree.toFixed(2)) },
      mc: { lon: am.mc, sign: mcSign.name, degree: Number(mcSign.degree.toFixed(2)) },
    };
    houses = Array.from({ length: 12 }, (_, i) => {
      const cusp = signFromLon(am.asc + i * 30);
      return { house: i + 1, sign: cusp.name, degree: Number(cusp.degree.toFixed(2)), system: "equal" };
    });
  }

  const ops = buildWesternAstrology(chart, { birthPlaceId: options.birthPlaceId || chart.birthPlaceId || "" });
  const sun = planets.find((p) => p.id === "sun");
  const moon = planets.find((p) => p.id === "moon");

  return {
    id: "westernRefine",
    ok: true,
    library: WESTERN_REFINE_META.library,
    statuses,
    place: { id: place.id, name: place.name, lat: hasPlace ? place.lat : null, lng: hasPlace ? place.lng : null, assumed: !hasPlace, label: hasPlace ? place.label : "좌표 미입력" },
    hourUnknown,
    hasPlace,
    formalHouses: statuses.houses === "approximate-equal",
    utc: utc.date.toISOString(),
    dstNote: utc.dst,
    sun,
    moon,
    sunCusp: sun ? sun.degree != null && (sun.degree < 1 || sun.degree > 29) : false,
    sunDayRange,
    moonDayRange,
    moonUncertain: Boolean(hourUnknown && moonDayRange && !moonDayRange.same),
    planets,
    angles,
    houses,
    aspects: aspectsOf(planets.filter((p) => ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"].includes(p.id))),
    coordFrame: WESTERN_COORD_FRAME,
    transits2027: transits2027({ sun }, time),
    compareOps: {
      sunOps: ops.sun?.name,
      sunRefine: sun.sign,
      sunMatch: ops.sun?.name === sun.sign,
      moonOps: ops.moon?.name,
      moonRefine: moon.sign,
      moonMatch: ops.moon?.name === moon.sign,
      risingOps: ops.rising?.name,
      risingRefine: angles?.asc?.sign || "(미확정)",
      note: "운영은 일차 근사식(시각을 UTC처럼 씀, 역사 오프셋 없음). 개선형은 astronomy-engine+IANA. 김영수 1960-04-20은 태양이 경계 근처라 근사는 양, 개선은 황소가 될 수 있음.",
      aspectPolicy: ASPECT_POLICY,
    },
    notes: [
      hourUnknown
        ? "출생 시각 없음. 상승궁·중천점·하우스는 만들지 않음. 태양은 당일 00–24시 별자리가 같으면 참고, 갈리면 미확정. 달은 하루 안 이동을 안내."
        : "",
      !hasPlace ? "출생지 좌표 없음. 서울 좌표로 정밀 상승궁을 계산한 것처럼 표시하지 않음." : "",
      "플라시두스 하우스·항성황도 미구현.",
      "확정 예언·적중률 없음.",
    ].filter(Boolean),
  };
}

export function classifyWesternItems() {
  return [
    { item: "태양 별자리", ops: "근사 계산", refine: "실제 계산(astronomy-engine)" },
    { item: "달 별자리", ops: "근사 계산", refine: "실제 계산. 시각 없으면 정오 참고" },
    { item: "상승궁 ASC", ops: "근사(시각 없어도 정오)", refine: "시각+좌표 있을 때만 계산" },
    { item: "중천점 MC", ops: "미구현", refine: "시각+좌표 있을 때만 계산" },
    { item: "수성~토성", ops: "근사 계산", refine: "지심 진황도(of date). 일심 경도 사용 안 함" },
    { item: "천왕·해왕·명왕", ops: "미구현", refine: "지심 진황도(of date)" },
    { item: "12하우스", ops: "근사 균등(시각 없어도 표시)", refine: "균등만. 시각·좌표 없으면 미확정. 플라시두스 미구현" },
    { item: "주요 각도", ops: "미구현", refine: "합·육분각·사각·삼분각·대립각(허용각 명시, 길흉 단정 아님)" },
    { item: "역행", ops: "미구현", refine: "실제 계산(태양·달 제외)" },
    { item: "출생지 위경도", ops: "목록 있으면 사용, 없으면 서울로 가정 표시", refine: "없으면 상승 미확정. 부천은 개선형만" },
    { item: "KST·서머타임", ops: "미적용(시계 그대로)", refine: "IANA Asia/Seoul 등. 운영 사주 엔진과 분리" },
    { item: "2027 트랜짓", ops: "미구현", refine: "목성·토성 월중순 지심 위치 참고. 플라시두스 트랜짓 하우스 미구현" },
  ];
}
