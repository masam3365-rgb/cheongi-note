/**
 * 배포 전 필수 게이트. 실패 시 exit 1.
 * 계산 엔진·가격·결제는 검사만 한다.
 */
import { spawnSync } from "node:child_process";
import path from "path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const tests = [
  "src/lib/lifeSituation.test.mjs",
  "src/lib/counselTone.test.mjs",
  "src/lib/reportIntegrity.test.mjs",
  "src/lib/chartJieqi.test.mjs",
  "src/lib/daYunIndependent.test.mjs",
  "src/lib/engineFinal79C.test.mjs",
  "scripts/qa-report-quality.mjs",
  "scripts/qa-pdf-smoke.mjs",
];

let fail = 0;
for (const file of tests) {
  const run = spawnSync(process.execPath, [path.join(root, file)], {
    encoding: "utf8",
    cwd: root,
    timeout: 180000,
  });
  const ok = run.status === 0;
  if (!ok) fail += 1;
  console.log(JSON.stringify({ file, ok, status: run.status, err: ok ? "" : (run.stderr || run.stdout || "").slice(-800) }));
}
if (fail) {
  console.error(`qa-release-gate fail ${fail}`);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, fail: 0 }));
