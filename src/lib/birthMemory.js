/**
 * 동의 시에만 이 기기 브라우저에 최소 출생정보를 저장한다.
 * 이름·한자·궁합 상대는 저장하지 않는다. 운세 점수/문구는 저장하지 않는다.
 */

export const BIRTH_MEMORY_KEY = "cheongi-birth-memory-v1";

const MEMORY_FIELDS = [
  "calendar",
  "leap",
  "year",
  "month",
  "day",
  "hour",
  "minute",
  "gender",
  "yaja",
  "status",
  "role",
  "birthPlaceId",
];

function safeStorage() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 카카오·당근 등 인앱 WebView / 사생활 모드 등 저장이 불안정할 수 있는 환경 */
export function isStorageReliable() {
  if (typeof navigator === "undefined") return false;
  const ua = String(navigator.userAgent || "").toLowerCase();
  const inApp =
    /kakaotalk|kakao|daangn|karrot|instagram|fb_iab|fban|fbav|line\/|naver\(inapp|band\//i.test(ua) ||
    (/mobile/.test(ua) && /wv\)/.test(ua));
  if (inApp) return false;
  const storage = safeStorage();
  if (!storage) return false;
  try {
    const probe = `${BIRTH_MEMORY_KEY}:probe`;
    storage.setItem(probe, "1");
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function storageCautionMessage() {
  if (isStorageReliable()) return "";
  return "카카오톡·당근 등 인앱 브라우저나 일부 기기에서는 저장이 유지되지 않거나 삭제될 수 있습니다. 가능하면 Safari·Chrome 등 일반 브라우저에서 이용해 주세요.";
}

function pickMemoryFields(form) {
  const out = {};
  for (const key of MEMORY_FIELDS) {
    if (form[key] === undefined) continue;
    out[key] = form[key];
  }
  out.leap = Boolean(form.leap);
  out.yaja = Boolean(form.yaja);
  out.calendar = form.calendar === "lunar" ? "lunar" : "solar";
  out.birthPlaceId = String(form.birthPlaceId || "");
  out.hour = form.hour === "" || form.hour == null ? "" : String(form.hour);
  out.minute = form.minute === "" || form.minute == null ? "" : String(form.minute);
  out.year = String(form.year ?? "");
  out.month = String(form.month ?? "");
  out.day = String(form.day ?? "");
  out.gender = String(form.gender || "");
  out.status = String(form.status || "");
  out.role = String(form.role || "");
  return out;
}

export function loadBirthMemory() {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(BIRTH_MEMORY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const memory = pickMemoryFields(parsed);
    if (!memory.year || !memory.month || !memory.day || !memory.gender || !memory.status || !memory.role) {
      return null;
    }
    return { ...memory, rememberAt: parsed.rememberAt || null };
  } catch {
    return null;
  }
}

export function saveBirthMemory(form) {
  const storage = safeStorage();
  if (!storage) {
    return { ok: false, reason: "unavailable", message: storageCautionMessage() || "이 기기에서 저장소를 쓸 수 없습니다." };
  }
  try {
    const fields = pickMemoryFields(form);
    if (!fields.year || !fields.month || !fields.day || !fields.gender || !fields.status || !fields.role) {
      return { ok: false, reason: "incomplete", message: "생년월일·성별·생활환경을 모두 입력한 뒤에 기억할 수 있습니다." };
    }
    const payload = {
      ...fields,
      rememberAt: new Date().toISOString(),
      version: 1,
    };
    storage.setItem(BIRTH_MEMORY_KEY, JSON.stringify(payload));
    const caution = storageCautionMessage();
    return {
      ok: true,
      reliable: isStorageReliable(),
      message: caution || "이 기기에 최소 출생정보를 기억해 두었습니다. 이름·한자는 저장하지 않습니다.",
    };
  } catch {
    return {
      ok: false,
      reason: "write_failed",
      message: storageCautionMessage() || "저장에 실패했습니다. 브라우저 저장 권한을 확인해 주세요.",
    };
  }
}

export function clearBirthMemory() {
  const storage = safeStorage();
  if (!storage) return { ok: true };
  try {
    storage.removeItem(BIRTH_MEMORY_KEY);
    return { ok: true };
  } catch {
    return { ok: false, message: "저장 정보를 지우지 못했습니다." };
  }
}

/** 폼 자동 채움용 — 이름·한자는 비움(미저장) */
export function personFieldsFromBirthMemory(memory) {
  if (!memory) return null;
  return {
    surname: "",
    given: "",
    surnameHanja: "",
    givenHanja: "",
    calendar: memory.calendar === "lunar" ? "lunar" : "solar",
    leap: Boolean(memory.leap),
    year: String(memory.year),
    month: String(memory.month),
    day: String(memory.day),
    hour: memory.hour === "" || memory.hour == null ? "" : String(memory.hour),
    minute: memory.minute === "" || memory.minute == null ? "" : String(memory.minute),
    gender: memory.gender,
    yaja: Boolean(memory.yaja),
    status: memory.status,
    role: memory.role,
    birthPlaceId: memory.birthPlaceId || "",
  };
}

/** 바로 보기용 — 이름 미저장이므로 표시용 placeholder만 사용 */
export function formFromBirthMemory(memory, basePerson = {}) {
  if (!memory) return null;
  const fields = personFieldsFromBirthMemory(memory);
  return {
    ...fields,
    // displayName = surname+given → "손님"; UI가 "님"을 붙이므로 given에 "님"을 넣지 않음
    surname: basePerson.surname || "손",
    given: basePerson.given || "님",
    surnameHanja: basePerson.surnameHanja || "",
    givenHanja: basePerson.givenHanja || "",
    minute: fields.minute === "" ? "0" : fields.minute,
  };
}

export function hasBirthMemory() {
  return Boolean(loadBirthMemory());
}
