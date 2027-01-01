import { buildChart } from "./chart.js";
import { independentDaYunFromWall } from "./daYunIndependent.js";

let failed = 0;
function check(name, cond, detail = "") {
  if (cond) console.log("PASS", name);
  else {
    failed += 1;
    console.log("FAIL", name, detail);
  }
}

const samples = [
  { gender: "male", year: 1976, month: 4, day: 15, hour: 21, minute: 45 },
  { gender: "female", year: 1976, month: 4, day: 15, hour: 21, minute: 45 },
  { gender: "male", year: 1990, month: 5, day: 15, hour: 12, minute: 0 },
  { gender: "female", year: 1990, month: 5, day: 15, hour: 12, minute: 0 },
  { gender: "male", year: 1960, month: 3, day: 16, hour: 22, minute: 0 },
  { gender: "female", year: 1988, month: 11, day: 3, hour: 9, minute: 0 },
];

for (const s of samples) {
  const c = buildChart({ ...s, calendar: "solar", yaja: false });
  const ind = independentDaYunFromWall(c.timeMeta.jieqiWall, s.gender);
  check(
    `${s.gender} ${s.year}-${s.month}-${s.day} 순행=${ind.forward}`,
    c.daYun.forward === ind.forward && ind.lib.forward === ind.forward,
    `chart ${c.daYun.forward} ind ${ind.forward} lib ${ind.lib.forward}`,
  );
  check(
    `${s.year} 기산 연월일`,
    ind.match &&
      c.daYun.startText === `${ind.lib.startYear}년 ${ind.lib.startMonth}개월 ${ind.lib.startDay}일`,
    JSON.stringify({ chart: c.daYun.startText, ind, lib: ind.lib }),
  );
}

{
  const yangMale = buildChart({ gender: "male", calendar: "solar", year: 1990, month: 5, day: 15, hour: 12, minute: 0, yaja: false });
  const yinMale = buildChart({ gender: "male", calendar: "solar", year: 1991, month: 5, day: 15, hour: 12, minute: 0, yaja: false });
  check("양남 순행", yangMale.daYun.forward === true);
  check("음남 역행", yinMale.daYun.forward === false);
  const yangFemale = buildChart({ gender: "female", calendar: "solar", year: 1990, month: 5, day: 15, hour: 12, minute: 0, yaja: false });
  const yinFemale = buildChart({ gender: "female", calendar: "solar", year: 1991, month: 5, day: 15, hour: 12, minute: 0, yaja: false });
  check("양녀 역행", yangFemale.daYun.forward === false);
  check("음녀 순행", yinFemale.daYun.forward === true);
}

process.exitCode = failed ? 1 : 0;
console.log(failed ? `FAILED ${failed}` : "OK daYunIndependent");
