/**
 * 공개 무료 사주 입력의 성명 규칙.
 * 이름 없음은 허용하고, 한쪽만 있거나 형식이 어긋나면 거절한다.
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

export function resolvePublicName(input, label = "본인") {
  const surname = normalizeName(input?.surname);
  const given = normalizeName(input?.given);
  const surnameHanja = hanjaChars(normalizeName(input?.surnameHanja));
  const givenHanja = hanjaChars(normalizeName(input?.givenHanja));
  const hangulReady = /^[가-힣]{1,5}$/.test(surname) && /^[가-힣]{1,5}$/.test(given);

  if (!surname && !given) {
    if (surnameHanja || givenHanja) {
      throw new Error(`${label} 한자는 한글 성명과 함께 적어 주세요.`);
    }
    return { surname: "", given: "", surnameHanja: "", givenHanja: "", nameMissing: true };
  }

  if (!hangulReady) {
    throw new Error(`${label} 성과 이름을 한글로 입력해 주세요.`);
  }
  if ((input?.surnameHanja || input?.givenHanja) && (!surnameHanja || !givenHanja)) {
    throw new Error(`${label} 한자는 성과 이름을 함께 적어 주세요.`);
  }
  if (surnameHanja && ([...surnameHanja].length !== [...surname].length || [...givenHanja].length !== [...given].length)) {
    throw new Error(`${label} 한자 글자 수가 한글과 같지 않습니다.`);
  }
  return { surname, given, surnameHanja, givenHanja, nameMissing: false };
}
