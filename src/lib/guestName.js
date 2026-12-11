/**
 * 유료·무료 PDF / 화면 공통 — 고객 성명·호칭 표기.
 * 입력 성명에 글자를 임의로 붙이지 않고, 호칭만 「○○ 님」으로 통일한다.
 */

const HONORIFIC_TAIL = /(선생님|선생)$/u;

/**
 * 성명에서 중복될 수 있는 호칭 꼬리만 제거. 본명 글자는 바꾸지 않는다.
 * 예: "김연화님" → "김연화", "김연화선생님" → "김연화"
 * "손님"처럼 이름이 님으로 끝나는 경우는 유지(2글자 이하는 님 미제거).
 */
export function plainGuestName(raw, fallback = "고객") {
  let name = String(raw || "")
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .trim();
  if (!name) return fallback;

  for (let i = 0; i < 4; i += 1) {
    if (HONORIFIC_TAIL.test(name)) {
      name = name.replace(HONORIFIC_TAIL, "");
      continue;
    }
    // 이미 붙은 「님」만 제거. "손님"(2글자)은 건드리지 않음.
    if (name.length > 2 && /님$/u.test(name)) {
      const without = name.slice(0, -1);
      if (without.length >= 2 && /^[가-힣]+$/u.test(without)) {
        name = without;
        continue;
      }
    }
    break;
  }

  return name || fallback;
}

/** 일반 고객 호칭: 「김연화 님」 */
export function guestHonorific(raw, fallback = "고객") {
  return `${plainGuestName(raw, fallback)} 님`;
}

/** 한자 성명 — 공백만 정리. 한글과 섞지 않음. */
export function plainGuestHanja(raw) {
  return String(raw || "")
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .trim();
}

/**
 * 표지용 HTML 조각 (貴人 옆). 한글 「○○ 님」과 한자를 분리.
 * @param {{ displayName?: string, hanja?: string, partner?: { displayName?: string, hanja?: string } }} reading
 * @param {(s: string) => string} esc
 */
export function coverGuestNameBlock(reading, esc) {
  const escape = typeof esc === "function" ? esc : (s) => String(s ?? "");
  const selfName = plainGuestName(reading?.displayName);
  const selfHanja = plainGuestHanja(reading?.hanja);
  const partnerName = plainGuestName(reading?.partner?.displayName, "");
  const partnerHanja = plainGuestHanja(reading?.partner?.hanja);

  const one = (hangul, hanja, dual = false) => {
    const cls = dual ? "guest-name-text is-dual" : "guest-name-text";
    const text = `<span class="${cls}">${escape(hangul)} 님</span>`;
    if (!hanja) return dual ? `<span class="guest-name-person">${text}</span>` : text;
    const hanjaEl = `<span class="guest-hanja${dual ? " is-dual" : ""}">${escape(hanja)}</span>`;
    if (dual) return `<span class="guest-name-person">${text}${hanjaEl}</span>`;
    return `${text}${hanjaEl}`;
  };

  if (partnerName) {
    return `${one(selfName, selfHanja, true)}<span class="guest-name-sep">·</span>${one(partnerName, partnerHanja, true)}`;
  }
  return one(selfName, selfHanja, false);
}

/** 본문 헤더 등: 「천기노트 | 김연화 님 맞춤 리포트」 */
export function guestReportHeaderLabel(raw, fallback = "고객") {
  return guestHonorific(raw, fallback);
}
