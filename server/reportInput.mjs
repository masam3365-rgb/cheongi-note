/**
 * 보고서 입력 정규화 — Puppeteer 비의존 (Vercel HTML API용)
 */

import { sanitizeConcern } from "../src/lib/concernAdvice.js";
import { normalizeRole, normalizeStatus } from "../src/lib/profile.js";
import { resolvePublicName } from "../src/lib/publicPerson.js";

export function buildFormFromInput(input) {
  const year = Number(input.year);
  const month = Number(input.month);
  const day = Number(input.day);
  const hour = input.unknownTime || input.hour === "" || input.hour == null ? 12 : Number(input.hour);
  const minute = input.unknownTime || input.minute === "" || input.minute == null ? 0 : Number(input.minute);
  const surname = String(input.surname ?? "").trim() || "고";
  const given = String(input.given ?? "").trim() || "객";
  const gender = input.gender === "female" || input.gender === "여" ? "female" : "male";
  const calendar = input.calendar === "lunar" || input.calendar === "음력" ? "lunar" : "solar";
  const surnameHanja = [...String(input.surnameHanja ?? "")].filter((ch) => /\p{Script=Han}/u.test(ch)).join("");
  const givenHanja = [...String(input.givenHanja ?? "")].filter((ch) => /\p{Script=Han}/u.test(ch)).join("");
  // 한자는 관리자·고객이 넣은 값만 사용. 불완전하면 비워 임의 한자·획수를 만들지 않음
  const hanjaReady =
    surnameHanja &&
    givenHanja &&
    [...surnameHanja].length === [...surname].length &&
    [...givenHanja].length === [...given].length;

  if (!Number.isFinite(year) || year < 1900 || year > 2100) throw new Error("출생 연도가 올바르지 않습니다.");
  if (!Number.isFinite(month) || month < 1 || month > 12) throw new Error("출생 월이 올바르지 않습니다.");
  if (!Number.isFinite(day) || day < 1 || day > 31) throw new Error("출생 일이 올바르지 않습니다.");

  const birthPlaceId = String(input.birthPlaceId || "").trim();

  return {
    surname,
    given,
    surnameHanja: hanjaReady ? surnameHanja : "",
    givenHanja: hanjaReady ? givenHanja : "",
    gender,
    calendar,
    year,
    month,
    day,
    hour: Number.isFinite(hour) ? hour : 12,
    minute: Number.isFinite(minute) ? minute : 0,
    unknownTime: Boolean(input.unknownTime),
    yaja: Boolean(input.yaja),
    leap: calendar === "lunar" && Boolean(input.leap),
    status: normalizeStatus(input.status),
    role: normalizeRole(input.role),
    concern: sanitizeConcern(input.concern),
    birthPlaceId,
  };
}

/**
 * 공개 무료운세 입력. 이름은 없어도 되고, 생년월일은 필요하다.
 * 유료 보고서 경로(buildFormFromInput)는 기존처럼 빈 이름을 고/객으로 채운다.
 */
export function buildFreePublicForm(input) {
  const year = Number(input?.year);
  const month = Number(input?.month);
  const day = Number(input?.day);
  if (!Number.isFinite(year) || year < 1900 || year > 2100) throw new Error("출생 연도가 올바르지 않습니다.");
  if (!Number.isFinite(month) || month < 1 || month > 12) throw new Error("출생 월이 올바르지 않습니다.");
  if (!Number.isFinite(day) || day < 1 || day > 31) throw new Error("출생 일이 올바르지 않습니다.");
  const named = resolvePublicName(input, "본인");
  const hour = input.unknownTime || input.hour === "" || input.hour == null ? 12 : Number(input.hour);
  const minute = input.unknownTime || input.minute === "" || input.minute == null ? 0 : Number(input.minute);
  const gender = input.gender === "female" || input.gender === "여" ? "female" : "male";
  const calendar = input.calendar === "lunar" || input.calendar === "음력" ? "lunar" : "solar";
  return {
    ...named,
    gender,
    calendar,
    year,
    month,
    day,
    hour: Number.isFinite(hour) ? hour : 12,
    minute: Number.isFinite(minute) ? minute : 0,
    unknownTime: Boolean(input.unknownTime),
    yaja: Boolean(input.yaja),
    leap: calendar === "lunar" && Boolean(input.leap),
    status: normalizeStatus(input.status),
    role: normalizeRole(input.role),
    concern: sanitizeConcern(input.concern),
    birthPlaceId: String(input.birthPlaceId || "").trim(),
  };
}

export function productMode(product) {
  const p = String(product || "full").toLowerCase();
  if (p === "single" || p === "단품") return { mode: "single", topicId: "wealth", label: "단품" };
  if (p === "triple" || p === "3종") {
    return { mode: "triple", selected: ["wealth", "career", "marriage"], label: "3종맞춤" };
  }
  if (p === "dual" || p === "2인" || p === "2인궁합") {
    return { mode: "dual", selected: null, label: "2인종합·궁합" };
  }
  return { mode: "full", selected: null, label: "풀패키지" };
}
