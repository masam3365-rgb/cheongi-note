import assert from "node:assert/strict";
import { SCORE_READING_GUIDE, closingThemeOf, closingWarmTitle, fitTimeScope, periodEncourage, polishCustomerCopy, scoreBandOf, scoreCounsel, stripHonorific, withHonorific } from "./counselTone.js";

assert.equal(withHonorific("김래환"), "김래환 님");
assert.equal(withHonorific("김래환 님"), "김래환 님");
assert.equal(withHonorific("김래환님"), "김래환 님");
assert.equal(withHonorific("김래환 님 님"), "김래환 님");
assert.equal(stripHonorific("고객님"), "고객");

assert.equal(scoreBandOf(91), "peak");
assert.equal(scoreBandOf(80), "strong");
assert.equal(scoreBandOf(70), "good");
assert.equal(scoreBandOf(60), "possible");
assert.equal(scoreBandOf(50), "below");
assert.equal(scoreBandOf(49), "below");
assert.match(scoreCounsel(88).line, /자신/);
assert.match(scoreCounsel(65).line, /가능성이 있으니/);
assert.match(scoreCounsel(65).line, /충분히 준비하여 도전해/);
assert.match(scoreCounsel(45).line, /보완하면서 최선을 다해/);
assert.match(scoreCounsel(45).line, /결과는 달라질 수 있습니다/);
assert.match(scoreCounsel(45, { voice: "hiring" }).line, /이력서/);
assert.match(scoreCounsel(65).line, /주변 여건을 다시 한번 살피시고/);
assert.match(scoreCounsel(65, { voice: "business" }).line, /자금|고객|고정비/);
assert.equal(closingWarmTitle("business"), "새로운 사업의 시작을 응원합니다");
assert.equal(closingWarmTitle("switching"), "직장에서 쌓아 온 힘을 새 일에 잇는 길을 응원합니다");
assert.equal(closingWarmTitle("hiring"), "취업 준비와 도전을 응원합니다");
assert.equal(closingThemeOf({ topicId: "business", concern: "2027년 사업전환 궁금" }), "business");
assert.equal(
  closingThemeOf({
    topicId: "business",
    concern: "2027년 3월 사업전환 예정",
    sit: { mode: "switching", role: "employee", asked: { business: true, startupMonth: 3 } },
  }),
  "switching",
);
assert.equal(closingThemeOf({ topicId: "career", concern: "올해 직장운과 취업운이 궁금합니다.", intents: [{ id: "hiring" }, { id: "workplace" }] }), "careerMix");
assert.equal(polishCustomerCopy("쓰지 않을 쓰지 않을 약속"), "쓰지 않을 약속");
assert.match(polishCustomerCopy("가벼운 달"), /추진하기 좋은 달/);
assert.match(polishCustomerCopy("비교적 가벼운 달"), /기회를 활용하기 좋은 달/);
assert.match(polishCustomerCopy("밀어 가기 좋은 달"), /적극적으로 추진하기 좋은 달/);
assert.match(polishCustomerCopy("속도를 낮추는 편이 맞습니다"), /부족한 부분을 보완하며 꾸준히 도전해 보세요/);
assert.match(periodEncourage(80, { voice: "hiring", slot: "month", month: 5 }), /자신감을 가지고 추진/);
assert.match(periodEncourage(91, { voice: "hiring", slot: "month", month: 5 }), /적극적으로 준비하고 도전/);
assert.match(periodEncourage(72, { voice: "hiring", slot: "month", month: 5 }), /충분히 도전해 볼 만/);
assert.match(SCORE_READING_GUIDE, /합격률·성공률·수익률이 아니/);
assert.match(SCORE_READING_GUIDE, /60~69점은 가능성이 있으니/);
const m1 = periodEncourage(80, { voice: "hiring", slot: "month", month: 1 });
const m2 = periodEncourage(80, { voice: "hiring", slot: "month", month: 2 });
assert.notEqual(m1, m2);
assert.match(periodEncourage(50, { voice: "hiring", slot: "month", month: 3 }), /보완하면서 최선을 다해/);
assert.equal(/지원을 줄/.test(periodEncourage(40, { voice: "hiring", slot: "month", month: 4 })), false);
assert.match(polishCustomerCopy("열지 않고 준비할 달: 3월. 개업·채용·광고는 미루세요."), /기회를 준비하며 도전할 달/);
assert.match(polishCustomerCopy("열지 않고 준비할 달: 3월. 개업·채용·광고는 미루세요."), /준비한 개업·홍보는 한 가지씩/);
assert.equal(/개업·채용·광고는 미루세요/.test(polishCustomerCopy("개업·채용·광고는 미루세요")), false);
assert.equal(/없는 날짜는 만들지/.test(polishCustomerCopy("없는 날짜는 만들지 마세요.")), false);
assert.match(polishCustomerCopy("이미 정한 일정만 유지하면 됩니다"), /하루 여유/);
assert.match(polishCustomerCopy("단골 고객 한 곳의 반응만 확인하세요."), /이미 연결된 고객/);
assert.match(fitTimeScope("이번 주 마감 하나를 기한 안에 마치세요.", "month"), /이 달/);
assert.match(fitTimeScope("이번 주 규칙 하나만 메모하세요.", "year"), /올해/);
assert.equal(/이번 주/.test(fitTimeScope("이번 주 마감", "month")), false);
assert.match(SCORE_READING_GUIDE, /점수가 같은 달/);
assert.match(polishCustomerCopy("그달의 숨결, 준비 숫자, 새 판을 열기보다, 페이스를 낮출 달"), /기운/);
assert.equal(/숨결|준비 숫자|판을 열|페이스/.test(polishCustomerCopy("그달의 숨결, 준비 숫자, 새 판을 열기보다, 페이스를 낮출 달")), false);
assert.equal(/단골/.test(polishCustomerCopy("단골을 남기는 해")), false);
assert.equal(/동업자/.test(polishCustomerCopy("거래처, 동업자, 가족")), false);
