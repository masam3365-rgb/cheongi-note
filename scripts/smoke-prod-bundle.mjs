const home = await (await fetch("https://dalbit-sajugwan.vercel.app/")).text();
const m = home.match(/src="(\/assets\/index-[^"]+\.js)"/);
if (!m) throw new Error(`bundle not found in: ${home.slice(0, 300)}`);
const jsUrl = `https://dalbit-sajugwan.vercel.app${m[1]}`;
const js = await (await fetch(jsUrl)).text();
const sample = await (await fetch("https://dalbit-sajugwan.vercel.app/samples/paid-report-sample.html")).text();
const admin = await fetch("https://dalbit-sajugwan.vercel.app/api/admin/report", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: "{}",
});

const out = {
  jsUrl,
  has55000: js.includes("55000"),
  hasDualLabel: js.includes("2인 종합운세"),
  hasFreePdfBtn: js.includes("무료 사주 PDF"),
  hasStatuses: js.includes("연애 중") && js.includes("재혼"),
  hasStudent: js.includes("학생"),
  prices: {
    p8: js.includes("8000"),
    p19: js.includes("19000"),
    p29: js.includes("29000"),
  },
  samplePath: js.includes("/samples/paid-report-sample.html"),
  sampleOk: sample.includes("샘플") && /charset/i.test(sample),
  admin401: admin.status === 401,
};
console.log(JSON.stringify(out, null, 2));
if (!out.has55000 || !out.hasDualLabel || !out.hasFreePdfBtn || !out.admin401 || !out.sampleOk) {
  process.exit(1);
}
