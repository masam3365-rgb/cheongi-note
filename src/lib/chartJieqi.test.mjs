/**
 * 79-B: 절입(UTC+8 벽) vs 일주·시주(한국 민정 벽). 전역 −1h 금지.
 */
import { Solar } from "lunar-javascript";
import { buildChart } from "./chart.js";
import { resolveKoreaBirthInstant } from "./koreaBirthInstant.js";

let failed = 0;
function check(name, cond, detail = "") {
  if (cond) console.log("PASS", name);
  else {
    failed += 1;
    console.log("FAIL", name, detail);
  }
}

function pillars(c) {
  return c.pillars.map((p) => `${p.label}:${p.gzKo}`).join(" ");
}

const base = { gender: "male", calendar: "solar", yaja: false };

// 2024 입춘 KASI 17:27 KST ≈ 라이브러리 16:27 UTC+8
{
  const before = buildChart({ ...base, year: 2024, month: 2, day: 4, hour: 16, minute: 57 });
  const near = buildChart({ ...base, year: 2024, month: 2, day: 4, hour: 17, minute: 10 });
  const after = buildChart({ ...base, year: 2024, month: 2, day: 4, hour: 17, minute: 28 });
  check("입춘 전 16:57 월지 축", before.pillars[1].zhi === "丑", pillars(before));
  check("입춘 전 16:57 절기 대한", before.jieQiKo === "대한" || before.jieQi.includes("大寒"), `${before.jieQiKo} ${before.jieQi}`);
  check("입춘 전 17:10 월지 축(엔진이 입춘 후로 읽으면 실패)", near.pillars[1].zhi === "丑", pillars(near));
  check("입춘 전 17:10 시지 유(전역 −1h면 신)", near.pillars[3].zhi === "酉", pillars(near));
  check("입춘 후 17:28 월지 인", after.pillars[1].zhi === "寅", pillars(after));
  check("입춘 후 17:28 시지 유", after.pillars[3].zhi === "酉", pillars(after));
  check("17:10 clock 민정 유지", near.clock === "17:10");
}

{
  const inst = resolveKoreaBirthInstant({ year: 2024, month: 2, day: 4, hour: 17, minute: 10, second: 0 });
  check("17:10 민정 offset +09", inst.utc.offset === "+09:00", inst.utc.offset);
  check("17:10 절입벽 16:10 UTC+8", inst.jieqiWall.hour === 16 && inst.jieqiWall.minute === 10, JSON.stringify(inst.jieqiWall));
}

{
  const m1 = buildChart({ ...base, year: 2024, month: 2, day: 4, hour: 16, minute: 26 });
  const p1 = buildChart({ ...base, year: 2024, month: 2, day: 4, hour: 16, minute: 28 });
  check("입춘 라이브러리 16:27 UTC+8 직전 축(민정 16:26=벽 15:26)", m1.pillars[1].zhi === "丑", pillars(m1));
  check("민정 16:28=벽 15:28 아직 축", p1.pillars[1].zhi === "丑", pillars(p1));
}

{
  const lib = Solar.fromYmdHms(2024, 2, 4, 16, 27, 7).getLunar().getPrevJieQi(false);
  check("라이브러리 16:27:07은 입춘 시각", lib.getName() === "立春", lib.getName());
}

{
  const d = buildChart({ ...base, year: 2024, month: 4, day: 15, hour: 21, minute: 45 });
  check("김래환형 4/15 21:45 시지 해(벽 20:45면 술 — 시주 오염 금지)", d.pillars[3].zhi === "亥", pillars(d));
}

{
  const mid = buildChart({ ...base, year: 2024, month: 6, day: 15, hour: 12, minute: 0 });
  const yajaOn = buildChart({ ...base, year: 2024, month: 6, day: 15, hour: 23, minute: 30, yaja: true });
  const yajaOff = buildChart({ ...base, year: 2024, month: 6, day: 15, hour: 23, minute: 30, yaja: false });
  check("자정 전후와 무관 6/15 정오 일주 유지", Boolean(mid.pillars[2].gz));
  check("야자시 적용 시 23:30 일주가 다음날", yajaOn.pillars[2].gz !== yajaOff.pillars[2].gz, `${yajaOn.pillars[2].gzKo} vs ${yajaOff.pillars[2].gzKo}`);
}

{
  const a = buildChart({ ...base, year: 2024, month: 1, day: 1, hour: 0, minute: 0 });
  const b = buildChart({ ...base, year: 2024, month: 1, day: 1, hour: 0, minute: 1 });
  check("자정 일주=전날 23시와 다를 수 있음(자시)", a.pillars[3].zhi === "子", pillars(a));
  check("00:01 시지 자", b.pillars[3].zhi === "子");
}

{
  const unk = buildChart({ ...base, year: 2024, month: 2, day: 4, hour: "", hourUnknown: true });
  check("시주 미상 clock 표기", String(unk.clock).includes("미입력"));
  check("시주 미상도 년월은 정오 절입", unk.pillars[0].gz && unk.pillars[1].gz);
  check("시주 미상 timeMeta 안내", unk.timeMeta.notices.some((n) => n.includes("미상")));
}

{
  const lunar = buildChart({
    gender: "female",
    calendar: "lunar",
    year: 2023,
    month: 2,
    day: 15,
    hour: 10,
    minute: 0,
    leap: false,
    yaja: false,
  });
  check("음력 입력 양력 변환 존재", lunar.solar.year >= 2023, lunar.solarText);
}

process.exitCode = failed ? 1 : 0;
console.log(failed ? `FAILED ${failed}` : "OK chartJieqi");
