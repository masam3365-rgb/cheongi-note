/**
 * astronomy-engine 로드 호환 (Vercel Node 래퍼).
 * 패키지명 import는 exports.import → esm/astronomy.js 를 고르고,
 * Vercel은 그 ESM 파일을 CJS로 읽어 `export`에서 기동 전 실패한다.
 * CJS main(astronomy.js)을 상대 경로로 고정해 NFT가 파일을 포함하고 CJS로 로드한다.
 * 계산 공식은 westernRefine.js. 라이브러리 버전은 바꾸지 않는다.
 */
import astronomyCjs from "../../node_modules/astronomy-engine/astronomy.js";

function bindAstronomyEngine(mod) {
  if (mod && mod.Body && typeof mod.MakeTime === "function") return mod;
  const fallback = mod && mod.default;
  if (fallback && fallback.Body && typeof fallback.MakeTime === "function") return fallback;
  throw new Error("astronomy-engine CJS Body/MakeTime 바인딩을 찾지 못했습니다.");
}

const ae = bindAstronomyEngine(astronomyCjs);

export const Body = ae.Body;
export const Ecliptic = ae.Ecliptic;
export const EclipticGeoMoon = ae.EclipticGeoMoon;
export const EclipticLongitude = ae.EclipticLongitude;
export const GeoVector = ae.GeoVector;
export const MakeTime = ae.MakeTime;
export const SiderealTime = ae.SiderealTime;
export const SunPosition = ae.SunPosition;
export const e_tilt = ae.e_tilt;
