/**
 * astronomy-engine 로드 호환.
 * Vercel Node ESM이 CJS(main)로 잡으면 named export Body가 없어 API가 기동 전에 죽는다.
 * 계산 공식은 westernRefine.js에 두고, 여기서는 모듈 바인딩만 고른다.
 */
import * as astronomyEngineNs from "astronomy-engine";

function bindAstronomyEngine(ns) {
  if (ns && ns.Body && typeof ns.MakeTime === "function") return ns;
  const fallback = ns && ns.default;
  if (fallback && fallback.Body && typeof fallback.MakeTime === "function") return fallback;
  throw new Error("astronomy-engine Body/MakeTime 바인딩을 찾지 못했습니다.");
}

const ae = bindAstronomyEngine(astronomyEngineNs);

export const Body = ae.Body;
export const Ecliptic = ae.Ecliptic;
export const EclipticGeoMoon = ae.EclipticGeoMoon;
export const EclipticLongitude = ae.EclipticLongitude;
export const GeoVector = ae.GeoVector;
export const MakeTime = ae.MakeTime;
export const SiderealTime = ae.SiderealTime;
export const SunPosition = ae.SunPosition;
export const e_tilt = ae.e_tilt;
