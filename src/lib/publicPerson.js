/**
 * 공개 무료 사주 입력의 성명 규칙.
 * 이름 없음은 허용한다. 한자 성명은 선택 입력이며, 불완전하면 한자만 비우고 한글 성명으로 진행한다.
 * 사주 원국 계산은 여기서 하지 않는다.
 */

function normalizeName(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/\s+/g, "");
}

function hanjaChars(value) {
  return [...value].filter((ch) => /\p{Script=Han}/u.test(ch)).join("");
}

/** 한자 성과 이름이 한글 글자 수와 맞을 때만 성명학에 쓴다. 아니면 한자를 비운다. */
export function optionalHanjaPair(surname, given, surnameHanjaRaw, givenHanjaRaw) {
  const surnameHanja = hanjaChars(normalizeName(surnameHanjaRaw));
  const givenHanja = hanjaChars(normalizeName(givenHanjaRaw));
  if (
    surnameHanja &&
    givenHanja &&
    [...surnameHanja].length === [...String(surname || "")].length &&
    [...givenHanja].length === [...String(given || "")].length
  ) {
    return { surnameHanja, givenHanja };
  }
  return { surnameHanja: "", givenHanja: "" };
}

export function resolvePublicName(input, label = "본인") {
  const surname = normalizeName(input?.surname);
  const given = normalizeName(input?.given);
  const rawSurnameHanja = hanjaChars(normalizeName(input?.surnameHanja));
  const rawGivenHanja = hanjaChars(normalizeName(input?.givenHanja));
  const hangulReady = /^[가-힣]{1,5}$/.test(surname) && /^[가-힣]{1,5}$/.test(given);

  if (!surname && !given) {
    if (rawSurnameHanja || rawGivenHanja) {
      throw new Error(`${label} 한자는 한글 성명과 함께 적어 주세요.`);
    }
    return { surname: "", given: "", surnameHanja: "", givenHanja: "", nameMissing: true };
  }

  if (!hangulReady) {
    throw new Error(`${label} 성과 이름을 한글로 입력해 주세요.`);
  }
  const { surnameHanja, givenHanja } = optionalHanjaPair(
    surname,
    given,
    input?.surnameHanja,
    input?.givenHanja,
  );
  return { surname, given, surnameHanja, givenHanja, nameMissing: false };
}
