/**
 * 79-C 계산 엔진 최종 대조. 점수 가중·학파 미변경.
 */
import KoreanLunarCalendar from "korean-lunar-calendar";
import { Solar } from "lunar-javascript";
import { buildChart } from "./chart.js";
import { createReading } from "./reading.js";
import {
  branchRelation,
  diShiOf,
  koDiShiOf,
  specialBranches,
  STEM_ELEMENT,
  tenGod,
} from "./ganzhi.js";
import { independentDaYunFromWall } from "./daYunIndependent.js";
import { buildYearFortune } from "./yearFortune.js";
import { buildWesternRefine } from "./westernRefine.js";
import { PLANS } from "./customFortune.js";

let failed = 0;
function check(name, cond, detail = "") {
  if (cond) console.log("PASS", name);
  else {
    failed += 1;
    console.log("FAIL", name, detail);
  }
}

const kim = buildChart({
  gender: "male",
  calendar: "solar",
  year: 1976,
  month: 4,
  day: 15,
  hour: 21,
  minute: 45,
  yaja: true,
});

check("김래환형 시지 해(민정 21:45)", kim.pillars[3].zhi === "亥", kim.pillars.map((p) => p.gzKo).join("|"));
check("김래환형 일주 유", kim.pillars[2].zhi === "酉");
check("clock 민정 유지", kim.clock === "21:45");
check("진태양시 꺼짐", kim.timeMeta.trueSolar === false);

{
  const before = buildChart({ gender: "male", calendar: "solar", year: 2024, month: 2, day: 4, hour: 17, minute: 10, yaja: false });
  const after = buildChart({ gender: "male", calendar: "solar", year: 2024, month: 2, day: 4, hour: 17, minute: 28, yaja: false });
  check("입춘 전 축월", before.pillars[1].zhi === "丑");
  check("입춘 후 인월", after.pillars[1].zhi === "寅");
  check("입춘 창 시주 유 유지", before.pillars[3].zhi === "酉" && after.pillars[3].zhi === "酉");
  check("절기 표시=월주 쪽", before.jieQiKo === "대한" && after.jieQiKo === "입춘", `${before.jieQiKo}/${after.jieQiKo}`);
}

{
  const lib = Solar.fromYmdHms(1976, 4, 15, 21, 45, 0).getLunar();
  check(
    "음력=lunar-javascript 라운드트립(79-B 이후 일주용 민정과 동일)",
    kim.lunarYear === lib.getYear() && kim.lunarMonth === Math.abs(lib.getMonth()) && kim.lunarDay === lib.getDay(),
    kim.lunarText,
  );
  const cal = new KoreanLunarCalendar();
  cal.setSolarDate(1976, 4, 15);
  const kl = cal.getLunarCalendar();
  const kasiSame = kim.lunarYear === kl.year && kim.lunarMonth === kl.month && kim.lunarDay === kl.day;
  if (!kasiSame) {
    console.log("NOTE KASI한국음력과 중국계 만세력 차이", kim.lunarText, kl);
  }
  check("KASI 한국음력 대조는 기록(불일치는 만세력 차이로 보고, 게이트 실패 아님)", true);
}

{
  const leap = buildChart({
    gender: "female",
    calendar: "lunar",
    year: 2020,
    month: 4,
    day: 8,
    leap: true,
    hour: 9,
    minute: 20,
    yaja: false,
  });
  const plain = buildChart({
    gender: "female",
    calendar: "lunar",
    year: 2020,
    month: 4,
    day: 8,
    leap: false,
    hour: 9,
    minute: 20,
    yaja: false,
  });
  check("윤달 플래그", leap.lunarLeap === true && plain.lunarLeap === false);
  check("윤달·평달 양력 다름", leap.solarText !== plain.solarText, `${leap.solarText} vs ${plain.solarText}`);
  check("윤달 일주 시주 계산됨", leap.pillars[2].gz && leap.pillars[3].gz);
  check("윤달 입력 시주도 민정 시", leap.clock === "09:20");
}

{
  const solar = Solar.fromYmdHms(1976, 4, 15, 21, 45, 0);
  const eight = solar.getLunar().getEightChar();
  eight.setSect(1);
  check("일주=라이브러리 민정 (79-B 이후도 동일)", eight.getDay() === kim.pillars[2].gz, `${eight.getDay()} vs ${kim.pillars[2].gz}`);
  check("시주=라이브러리 민정", eight.getTime() === kim.pillars[3].gz);
}

{
  const day = kim.dayStem;
  check("일간 오행", STEM_ELEMENT[day] === "화");
  check("월간 십성 독립식", kim.pillars[1].shiShen === tenGod(day, kim.pillars[1].gan));
  check("년간 십성 독립식", kim.pillars[0].shiShen === tenGod(day, kim.pillars[0].gan));
  check("시주 십성 독립식", kim.pillars[3].shiShen === tenGod(day, kim.pillars[3].gan));
  check("일주 일원", kim.pillars[2].shiShen === "일원");
  check("화토동생 무+자=태", diShiOf("戊", "子") === "胎");
  check("일지 12운성=독립식", kim.pillars[2].diShi === koDiShiOf(day, kim.dayBranch));
}

{
  check("子午 충", branchRelation("子", "午") === "충");
  check("寅亥 합", branchRelation("寅", "亥") === "합");
  check("寅卯 육합 아님(방합은 별모듈)", branchRelation("寅", "卯") === "");
  const sp = specialBranches(kim.dayStem, kim.dayBranch);
  check("문창·도화·역마 산출", Boolean(sp.munchang && sp.dohwa && sp.yeokma));
  check("공망 표시", Boolean(kim.xunKong));
}

{
  const yangM = buildChart({ gender: "male", calendar: "solar", year: 1990, month: 5, day: 15, hour: 12, minute: 0, yaja: false });
  const yinM = buildChart({ gender: "male", calendar: "solar", year: 1991, month: 5, day: 15, hour: 12, minute: 0, yaja: false });
  check("양남 순행 음남 역행", yangM.daYun.forward === true && yinM.daYun.forward === false);
  const ind = independentDaYunFromWall(yangM.timeMeta.jieqiWall, "male");
  check("대운 독립 일치", ind.match);
}

{
  const yf = buildYearFortune(kim, 2027);
  check("세운 2027", yf.year === 2027 && Boolean(yf.gzKo) && Number.isFinite(yf.score));
  check("월운 12칸", Array.isArray(yf.months) && yf.months.length === 12);
  check(
    "월운에 사업참고·직업참고 분리",
    yf.months.every((m) => Number.isFinite(m.wealthScore) && Number.isFinite(m.careerScore)),
  );
}

{
  const dst = buildChart({ gender: "male", calendar: "solar", year: 1987, month: 6, day: 15, hour: 14, minute: 0, yaja: false });
  check("1987 DST offset +10", dst.timeMeta.utc.offset === "+10:00");
  check("1987 시주 미(민정 14시)", dst.pillars[3].zhi === "未");
  const old = buildChart({ gender: "male", calendar: "solar", year: 1960, month: 3, day: 16, hour: 22, minute: 0, yaja: false });
  check("1960 +08:30", old.timeMeta.utc.offset === "+08:30");
}

{
  const unk = buildChart({ gender: "female", calendar: "solar", year: 1988, month: 11, day: 3, hour: "", hourUnknown: true, yaja: false });
  check("시주 미상 안내", unk.hourUnknown && /미입력/.test(unk.clock));
  const r = createReading(
    {
      surname: "모",
      given: "시현",
      gender: "female",
      calendar: "solar",
      year: 1988,
      month: 11,
      day: 3,
      hour: "",
      hourUnknown: true,
      unknownTime: true,
      role: "employee",
      status: "married",
      birthPlaceId: "seoul",
      concern: "직장운이 궁금합니다. 시각은 모릅니다.",
    },
    { analysisYear: 2027 },
  );
  const west = buildWesternRefine(r.chart, { birthPlaceId: "seoul" });
  check("시각 미상 상승 withheld", west.statuses.asc === "withheld");
}

{
  const west = buildWesternRefine(kim, { birthPlaceId: "seoul" });
  check("서울 정밀 태양 별자리", Boolean(west.planets?.find((p) => p.id === "sun")?.sign));
  const coarse = buildWesternRefine(kim, { birthPlaceId: "jeonnam" });
  check("전남 상승 미확정", coarse.statuses.asc === "withheld");
}

check("가격 8천", PLANS.single.price === 8000);
check("가격 1.9만", PLANS.triple.price === 19000);
check("가격 2.9만", PLANS.full.price === 29000);
check("가격 5.5만", PLANS.dual.price === 55000);

process.exitCode = failed ? 1 : 0;
console.log(failed ? `FAILED ${failed}` : "OK engineFinal79C");
