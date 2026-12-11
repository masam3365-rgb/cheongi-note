/**
 * 관리자 한자 성명 → 유료 보고서 성명학 전달 검증
 * - 선택한 한자가 PDF/HTML에 반영
 * - 미입력 시 임의 한자·추천 한자 미생성
 */
import assert from "node:assert/strict";
import { buildPaidReport } from "../server/buildPaidReport.mjs";
import { buildFormFromInput } from "../server/reportInput.mjs";
import {
  emptyAdminDraft,
  normalizeAdminPayload,
  resolvedAdminHanja,
} from "../src/lib/adminFormFromReading.js";
import { createReading } from "../src/lib/reading.js";
import { preferredGiven, preferredSurname, surnameChoices, givenChoices } from "../src/lib/hanjaSuggest.js";
import { PLANS } from "../src/lib/customFortune.js";

const base = {
  ...emptyAdminDraft(),
  surname: "이",
  given: "민수",
  year: "1990",
  month: "5",
  day: "15",
  hour: "14",
  minute: "30",
  gender: "male",
  calendar: "solar",
  status: "single",
  role: "employee",
  yaja: true,
  unknownTime: false,
};

const surnameOpts = surnameChoices("이");
const givenSyll = givenChoices("민수");
assert.ok(surnameOpts.length >= 2, "이 성 후보가 2개 이상이어야 선택 테스트 가능");
assert.ok(givenSyll.every((g) => g.choices.length >= 1), "민·수 후보 필요");

// 첫 후보가 아닌 한자를 관리자가 고른 경우
const pickSurname = surnameOpts[1].h;
const pickGiven = givenSyll.map((g) => g.choices[g.choices.length > 1 ? 1 : 0].h).join("");
assert.notEqual(pickSurname + pickGiven, preferredSurname("이") + preferredGiven("민수"), "비추천 첫글자 조합으로 검증");

const withHanja = {
  ...base,
  surnameHanja: pickSurname,
  givenHanja: pickGiven,
};

const payload = normalizeAdminPayload(withHanja, "full", []);
assert.equal(payload.surnameHanja, pickSurname);
assert.equal(payload.givenHanja, pickGiven);

const form = buildFormFromInput(payload);
assert.equal(form.surnameHanja, pickSurname);
assert.equal(form.givenHanja, pickGiven);

const reading = createReading(form);
assert.equal(reading.hanja, `${pickSurname}${pickGiven}`);
assert.equal(reading.notices.hanjaSuggested, false);
const nameEngine = reading.engines.find((e) => e.id === "name");
assert.ok(nameEngine, "성명학 엔진");
assert.ok(nameEngine.hanja?.grids, "한자 획 기반 격");
assert.match(nameEngine.summary, /한자 획수/);
assert.ok(
  nameEngine.hanja.syllables.some((s) => s.ch === pickSurname) ||
    `${pickSurname}${pickGiven}`.includes(nameEngine.hanja.syllables[0]?.ch),
  "선택 한자 음절 반영",
);

const paid = buildPaidReport(payload);
const fullHanja = `${pickSurname}${pickGiven}`;
assert.ok(paid.html.includes(fullHanja), `표지·성명학에 선택 한자 ${fullHanja}`);
assert.ok(paid.html.includes("적용 한자 성명"), "성명학에 적용 한자 명시");
assert.ok(paid.html.includes("한자 획수"), "한자 획수 기반 요약");
assert.ok(!paid.html.includes("임의의 한자나 획수를 추정하지 않았습니다."), "한자 입력 시 미입력 안내 없음");
assert.ok(paid.pages >= 90, `pages ${paid.pages}`);

// 한자 미입력: 임의 생성 금지
const noHanjaPayload = normalizeAdminPayload(base, "full", []);
assert.equal(noHanjaPayload.surnameHanja, "");
assert.equal(noHanjaPayload.givenHanja, "");
const noForm = buildFormFromInput(noHanjaPayload);
assert.equal(noForm.surnameHanja, "");
assert.equal(noForm.givenHanja, "");
const noReading = createReading(noForm);
assert.equal(noReading.hanja, "");
assert.equal(noReading.notices.hanjaSuggested, false);
const noName = noReading.engines.find((e) => e.id === "name");
assert.equal(noName.hanja, null);
assert.match(noName.summary, /한글 자획/);
const autoS = preferredSurname("이");
const autoG = preferredGiven("민수");
assert.ok(autoS && autoG, "추천 후보 존재");
assert.notEqual(noReading.hanja, `${autoS}${autoG}`);
const noPaid = buildPaidReport(noHanjaPayload);
assert.ok(noPaid.html.includes("임의의 한자나 획수를 추정하지 않았습니다."));
assert.ok(!noPaid.html.includes(`${autoS}${autoG}`), "추천 한자 문자열을 성명에 넣지 않음");
assert.match(noName.summary, /한글 자획/);

// 불완전 한자(성만) → 페이로드에서 비움
assert.deepEqual(
  resolvedAdminHanja({ surname: "이", given: "민수", surnameHanja: pickSurname, givenHanja: "" }),
  { surnameHanja: "", givenHanja: "" },
);

// 가격·모드 유지
assert.deepEqual(
  [PLANS.single.price, PLANS.triple.price, PLANS.full.price],
  [8000, 19000, 29000],
);

console.log(
  JSON.stringify(
    {
      ok: true,
      selectedHanja: `${pickSurname}${pickGiven}`,
      paidPages: paid.pages,
      hanjaInHtml: true,
      emptyHanjaNoInvent: true,
      prices: [8000, 19000, 29000],
    },
    null,
    2,
  ),
);
