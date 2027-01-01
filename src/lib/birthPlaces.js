/** 서양 점성학(상승궁·하우스) 근사 계산용 출생지 목록 */

export const DEFAULT_BIRTH_PLACE_ID = "seoul";

export const BIRTH_PLACES = [
  { id: "seoul", name: "서울", lat: 37.5665, lng: 126.978, tz: 9 },
  { id: "busan", name: "부산", lat: 35.1796, lng: 129.0756, tz: 9 },
  { id: "daegu", name: "대구", lat: 35.8714, lng: 128.6014, tz: 9 },
  { id: "incheon", name: "인천", lat: 37.4563, lng: 126.7052, tz: 9 },
  { id: "gwangju", name: "광주", lat: 35.1595, lng: 126.8526, tz: 9 },
  { id: "daejeon", name: "대전", lat: 36.3504, lng: 127.3845, tz: 9 },
  { id: "ulsan", name: "울산", lat: 35.5384, lng: 129.3114, tz: 9 },
  { id: "suwon", name: "수원", lat: 37.2636, lng: 127.0286, tz: 9 },
  { id: "jeju", name: "제주", lat: 33.4996, lng: 126.5312, tz: 9 },
  { id: "chuncheon", name: "춘천", lat: 37.8813, lng: 127.73, tz: 9 },
  { id: "gangneung", name: "강릉", lat: 37.7519, lng: 128.8761, tz: 9 },
  { id: "cheongju", name: "청주", lat: 36.6424, lng: 127.489, tz: 9 },
  { id: "jeonju", name: "전주", lat: 35.8242, lng: 127.148, tz: 9 },
  {
    id: "jeonnam",
    name: "전남",
    aliases: ["전라남도", "전라남"],
    lat: 34.9904,
    lng: 126.4816,
    tz: 9,
    precise: false,
  },
  {
    id: "jeonbuk",
    name: "전북",
    aliases: ["전라북도", "전라북"],
    lat: 35.82,
    lng: 127.15,
    tz: 9,
    precise: false,
  },
  {
    id: "gyeonggi",
    name: "경기",
    aliases: ["경기도"],
    lat: 37.4138,
    lng: 127.5183,
    tz: 9,
    precise: false,
  },
  {
    id: "gangwon",
    name: "강원",
    aliases: ["강원도", "강원특별자치도"],
    lat: 37.8228,
    lng: 128.1555,
    tz: 9,
    precise: false,
  },
  {
    id: "chungnam",
    name: "충남",
    aliases: ["충청남도", "충청남"],
    lat: 36.5184,
    lng: 126.8,
    tz: 9,
    precise: false,
  },
  {
    id: "chungbuk",
    name: "충북",
    aliases: ["충청북도", "충청북"],
    lat: 36.8,
    lng: 127.7,
    tz: 9,
    precise: false,
  },
  {
    id: "gyeongnam",
    name: "경남",
    aliases: ["경상남도", "경상남"],
    lat: 35.4606,
    lng: 128.2132,
    tz: 9,
    precise: false,
  },
  {
    id: "gyeongbuk",
    name: "경북",
    aliases: ["경상북도", "경상북"],
    lat: 36.4919,
    lng: 128.8889,
    tz: 9,
    precise: false,
  },
  { id: "changwon", name: "창원", lat: 35.228, lng: 128.6811, tz: 9 },
  { id: "tokyo", name: "도쿄(해외)", lat: 35.6762, lng: 139.6503, tz: 9 },
  { id: "beijing", name: "베이징(해외)", lat: 39.9042, lng: 116.4074, tz: 8 },
  { id: "la", name: "로스앤젤레스(해외)", lat: 34.0522, lng: -118.2437, tz: -8 },
  { id: "nyc", name: "뉴욕(해외)", lat: 40.7128, lng: -74.006, tz: -5 },
];

export function findBirthPlace(placeId) {
  const raw = String(placeId || "").trim();
  if (!raw) return null;
  const byId = BIRTH_PLACES.find((item) => item.id === raw);
  if (byId) return byId;
  const byName = BIRTH_PLACES.find((item) => item.name === raw || (item.aliases || []).includes(raw));
  if (byName) return byName;
  return null;
}

export function placeHasPreciseCoords(place) {
  return Boolean(place && place.precise !== false && !place.assumed);
}

export function resolveBirthPlace(placeId) {
  const raw = String(placeId || "").trim();
  if (!raw) {
    const seoul = BIRTH_PLACES.find((item) => item.id === DEFAULT_BIRTH_PLACE_ID) || BIRTH_PLACES[0];
    return { ...seoul, assumed: true, imprecise: false, label: `${seoul.name}(기본·미선택)` };
  }
  const place = findBirthPlace(raw);
  if (!place) {
    return {
      id: "",
      name: raw,
      lat: null,
      lng: null,
      tz: 9,
      assumed: false,
      imprecise: true,
      unrecognized: true,
      precise: false,
      label: `${raw}(상세 시·군 필요)`,
    };
  }
  const imprecise = place.precise === false;
  return {
    ...place,
    assumed: false,
    imprecise,
    label: imprecise ? `${place.name}(상세 시·군 미확인)` : place.name,
  };
}
