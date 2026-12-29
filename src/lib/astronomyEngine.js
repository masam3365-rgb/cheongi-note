/**
 * astronomy-engine 로드 호환 (Vercel Node 래퍼).
 * package.json exports.import → esm/astronomy.js 인데, Vercel은 그 파일을 CJS로 읽어
 * `export const`에서 기동 전 실패한다. createRequire는 main CJS(astronomy.js)만 쓴다.
 * 계산 공식은 westernRefine.js. 라이브러리 버전은 바꾸지 않는다.
 */
import { createRequire } from "node:module";

const ae = createRequire(import.meta.url)("astronomy-engine");
if (!ae?.Body || typeof ae.MakeTime !== "function") {
  throw new Error("astronomy-engine CJS Body/MakeTime 바인딩을 찾지 못했습니다.");
}

export const Body = ae.Body;
export const Ecliptic = ae.Ecliptic;
export const EclipticGeoMoon = ae.EclipticGeoMoon;
export const EclipticLongitude = ae.EclipticLongitude;
export const GeoVector = ae.GeoVector;
export const MakeTime = ae.MakeTime;
export const SiderealTime = ae.SiderealTime;
export const SunPosition = ae.SunPosition;
export const e_tilt = ae.e_tilt;
