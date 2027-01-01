/**
 * 출생 시각 정규화. 엔진 공식은 바꾸지 않고, 입력 경로만 맞춘다.
 * "false" 문자열을 모름으로 읽거나, 시·분이 있는데 모름 깃발로 지우는 일을 막는다.
 */

export function parseUnknownTimeFlag(value) {
  if (value === true || value === 1) return true;
  if (value === false || value === 0 || value == null || value === "") return false;
  const s = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on", "y"].includes(s)) return true;
  if (["0", "false", "no", "off", "n"].includes(s)) return false;
  return false;
}

function inHour(n) {
  return Number.isInteger(n) && n >= 0 && n <= 23;
}

function inMinute(n) {
  return Number.isInteger(n) && n >= 0 && n <= 59;
}

function parseClockString(raw) {
  const t = String(raw || "")
    .replace(/오전/g, " ")
    .replace(/오후/g, " ")
    .trim();
  if (!t) return null;
  if (/^\d{1,2}$/.test(t)) return null;
  const hm = t.match(/(\d{1,2})\s*[:시]\s*(\d{1,2})/);
  if (hm) {
    const hour = Number(hm[1]);
    const minute = Number(hm[2]);
    if (inHour(hour) && inMinute(minute)) return { hour, minute };
  }
  const spaced = t.match(/^(\d{1,2})\s+(\d{1,2})$/);
  if (spaced) {
    const hour = Number(spaced[1]);
    const minute = Number(spaced[2]);
    if (inHour(hour) && inMinute(minute)) return { hour, minute };
  }
  const onlyHour = t.match(/^(\d{1,2})\s*시\s*$/);
  if (onlyHour) {
    const hour = Number(onlyHour[1]);
    if (inHour(hour)) return { hour, minute: 0 };
  }
  return null;
}

/**
 * @returns {{ hour: number, minute: number, unknown: boolean, recovered?: boolean, parseError?: boolean }}
 */
export function parseBirthClock(input = {}) {
  const flagged = parseUnknownTimeFlag(input.unknownTime) || parseUnknownTimeFlag(input.hourUnknown);
  const blob = [input.clock, input.birthTime, input.hour, input.minute]
    .filter((v) => v !== "" && v != null)
    .join(" ");
  const fromText = parseClockString(blob) || parseClockString(input.hour);

  if (fromText) {
    return {
      hour: fromText.hour,
      minute: fromText.minute,
      unknown: false,
      recovered: Boolean(flagged),
    };
  }

  const hourNum = Number(input.hour);
  const minuteNum =
    input.minute === "" || input.minute == null ? 0 : Number(input.minute);
  const hourOk = inHour(hourNum);
  const minuteOk = inMinute(minuteNum);

  if (hourOk && minuteOk) {
    if (flagged && (input.hour === "" || input.hour == null)) {
      return { hour: 12, minute: 0, unknown: true };
    }
    return {
      hour: hourNum,
      minute: minuteOk ? minuteNum : 0,
      unknown: false,
      recovered: Boolean(flagged),
    };
  }

  if (flagged || input.hour === "" || input.hour == null) {
    return { hour: 12, minute: 0, unknown: true };
  }
  return { hour: 12, minute: 0, unknown: true, parseError: true };
}
