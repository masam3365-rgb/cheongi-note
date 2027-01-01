/**
 * 한국 출생 민정시 → UTC 절대시각 → 절입 비교용 라이브러리 벽시계(UTC+8).
 * 일주·시주용 민정 시각과 절입용 벽을 나누되, 같은 Instant를 쓴다.
 * 진태양시(경도)는 적용하지 않는다.
 */
import {
  classifyKoreaCivil,
  DISAMBIGUATION,
  koreaCivilToUtc,
  KOREA_TIME_ZONE,
} from "./koreaCivilTime.js";

export const LIBRARY_JIEQI_OFFSET = "+08:00";

function utcToOffsetWall(epochMs, offset) {
  if (typeof Temporal !== "undefined" && Temporal.Instant) {
    const z = Temporal.Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO(offset);
    return {
      year: z.year,
      month: z.month,
      day: z.day,
      hour: z.hour,
      minute: z.minute,
      second: z.second,
      offset,
    };
  }
  const add = offset === "+08:00" ? 8 : 9;
  const d = new Date(epochMs + add * 3600 * 1000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    offset,
  };
}

function naivePlus9Epoch(parts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second || 0) - 9 * 3600 * 1000;
}

/**
 * @param {{ year:number, month:number, day:number, hour:number, minute:number, second?:number }} civil solar 민정
 */
export function resolveKoreaBirthInstant(civil) {
  const parts = {
    year: Number(civil.year),
    month: Number(civil.month),
    day: Number(civil.day),
    hour: Number(civil.hour),
    minute: Number(civil.minute),
    second: Number(civil.second || 0),
  };
  const notices = [];
  let utc;
  let tzStatus = "unique";
  try {
    const classified = classifyKoreaCivil(parts);
    tzStatus = classified.status;
    if (classified.status === "unique") {
      utc = koreaCivilToUtc(parts, { disambiguation: DISAMBIGUATION.REJECT });
    } else if (classified.status === "ambiguous") {
      utc = koreaCivilToUtc(parts, { disambiguation: DISAMBIGUATION.EARLIER });
      notices.push("서머타임·표준시 겹침으로 같은 벽시계가 두 시각에 해당합니다. 더 이른 UTC로 절입을 비교했습니다. 고객이 적은 시·분은 바꾸지 않았습니다.");
    } else {
      const zdt = Temporal.ZonedDateTime.from(
        { timeZone: KOREA_TIME_ZONE, ...parts },
        { disambiguation: "compatible" },
      );
      utc = {
        year: zdt.year,
        month: zdt.month,
        day: zdt.day,
        hour: zdt.hour,
        minute: zdt.minute,
        second: zdt.second,
        offset: zdt.offset,
        epochMs: zdt.epochMilliseconds,
        instant: zdt.toInstant().toString(),
        timeZone: KOREA_TIME_ZONE,
      };
      notices.push("서머타임 점프로 존재하지 않는 민정시입니다. 일·시주는 적어 주신 시각을 유지하고, 절입만 점프 이후 Instant로 비교했습니다.");
    }
  } catch (err) {
    const epochMs = naivePlus9Epoch(parts);
    utc = {
      ...parts,
      offset: "+09:00",
      epochMs,
      instant: new Date(epochMs).toISOString(),
      timeZone: KOREA_TIME_ZONE,
    };
    notices.push(`한국 시간대 변환을 쓰지 못해 UTC+9로 절입만 비교했습니다. (${String(err.message || err).slice(0, 80)})`);
    tzStatus = "plus9-fallback";
  }

  const jieqiWall = utcToOffsetWall(utc.epochMs, LIBRARY_JIEQI_OFFSET);
  return {
    civil: parts,
    utc: {
      instant: utc.instant,
      epochMs: utc.epochMs,
      offset: utc.offset,
      timeZone: utc.timeZone || KOREA_TIME_ZONE,
    },
    jieqiWall,
    tzStatus,
    trueSolar: false,
    notices,
    hostTz: typeof process !== "undefined" ? process.env.TZ || "unset" : "unknown",
  };
}
