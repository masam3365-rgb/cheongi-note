/**
 * 동의 시에만 이 기기 브라우저(localStorage)에 출생·성명 정보를 저장한다.
 * 궁합 상대·고민 문구·운세 점수/문구는 저장하지 않는다. 서버에는 보내지 않는다.
 */

export const BIRTH_MEMORY_KEY = "cheongi-birth-memory-v1";

const MEMORY_FIELDS = [
  "surname",
  "given",
  "surnameHanja",
  "givenHanja",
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
  return "카카오톡·당근 등 인앱 브라우저나 일부 기기에서는 저장이 유지되지 않거나 삭제될 수 있습니다. 가능하면 Safari·Chrome 등 일반 브라우저에서 이용해 주세요. 당근·카카오 인앱에서도 동의 시 시도는 가능하나, 앱을 종료하면 지워질 수 있습니다.";
}

function hangulName(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (!/^[가-힣]{1,5}$/.test(text)) return "";
  return text;
}

function hanjaName(value) {
  const text = String(value || "")
    .trim()
    .replace(/\s+/g, "");
  if (!text) return "";
  if (![...text].every((ch) => /[\u4e00-\u9fff\u3400-\u4dbf]/.test(ch))) return "";
  if ([...text].length > 5) return "";
  return text;
}

function pickMemoryFields(form) {
  const out = {};
  for (const key of MEMORY_FIELDS) {
    if (form[key] === undefined) continue;
    out[key] = form[key];
  }
  out.surname = hangulName(form.surname);
  out.given = hangulName(form.given);
  out.surnameHanja = hanjaName(form.surnameHanja);
  out.givenHanja = hanjaName(form.givenHanja);
  // 한글·한자 글자 수가 다르면 한자는 비움(잘못된 복원 방지)
  if (
    out.surnameHanja &&
    (!out.surname || [...out.surnameHanja].length !== [...out.surname].length)
  ) {
    out.surnameHanja = "";
  }
  if (out.givenHanja && (!out.given || [...out.givenHanja].length !== [...out.given].length)) {
    out.givenHanja = "";
  }
  if (!out.surnameHanja || !out.givenHanja) {
    out.surnameHanja = "";
    out.givenHanja = "";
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
    const typedName = `${form?.surname || ""}${form?.given || ""}`.trim();
    if ((fields.surname && !fields.given) || (!fields.surname && fields.given) || (typedName && (!fields.surname || !fields.given))) {
      return {
        ok: false,
        reason: "incomplete_name",
        message: "성명을 기억하려면 한글 성과 이름을 함께 입력해 주세요. 이름 없이 출생정보만 기억할 수도 있습니다.",
      };
    }
    const named = Boolean(fields.surname && fields.given);
    const payload = {
      ...fields,
      rememberAt: new Date().toISOString(),
      version: 2,
    };
    storage.setItem(BIRTH_MEMORY_KEY, JSON.stringify(payload));
    const caution = storageCautionMessage();
    return {
      ok: true,
      reliable: isStorageReliable(),
      message:
        caution ||
        (named
          ? "이 기기에 성명·한자·출생정보를 기억해 두었습니다. 서버로는 보내지 않으며, 이 기기 브라우저에만 남습니다."
          : "이 기기에 출생정보를 기억해 두었습니다. 이름은 입력되지 않아 저장하지 않았습니다. 서버로는 보내지 않습니다."),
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

/** 폼 자동 채움용 — 동의 저장된 한글·한자 성명 포함 */
export function personFieldsFromBirthMemory(memory) {
  if (!memory) return null;
  return {
    surname: hangulName(memory.surname),
    given: hangulName(memory.given),
    surnameHanja: hanjaName(memory.surnameHanja),
    givenHanja: hanjaName(memory.givenHanja),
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

/** 바로 보기용 — 저장된 성명이 있으면 쓰고, 없으면 이름 없이 출생정보만 반환 */
export function formFromBirthMemory(memory, basePerson = {}) {
  if (!memory) return null;
  const fields = personFieldsFromBirthMemory(memory);
  const surname = fields.surname || hangulName(basePerson.surname) || "";
  const given = fields.given || hangulName(basePerson.given) || "";
  const surnameHanja = fields.surnameHanja || hanjaName(basePerson.surnameHanja) || "";
  const givenHanja = fields.givenHanja || hanjaName(basePerson.givenHanja) || "";
  return {
    ...fields,
    surname,
    given,
    surnameHanja: surnameHanja && givenHanja ? surnameHanja : "",
    givenHanja: surnameHanja && givenHanja ? givenHanja : "",
    minute: fields.minute === "" ? "0" : fields.minute,
  };
}

export function hasBirthMemory() {
  return Boolean(loadBirthMemory());
}
