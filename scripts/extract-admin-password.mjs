/**
 * 클립보드/환경변수 줄에서 관리자 비밀번호 값만 추출 (원문 로그 금지).
 * - ADMIN_PASSWORD=... / PREVIEW_ADMIN_PASSWORD=... / export KEY=...
 * - 양끝 BOM·따옴표·CRLF만 제거. 값 중간 문자는 변경하지 않음.
 *
 * CLI: node scripts/extract-admin-password.mjs --meta-only   (stdin → JSON 메타만)
 *      node scripts/extract-admin-password.mjs --self-test
 */
export function extractAdminPassword(raw) {
  if (raw == null) {
    return { ok: false, password: null, reason: "empty", meta: emptyMeta() };
  }
  let text = String(raw).replace(/^\uFEFF/, "");

  // 여러 줄이면 관련 KEY 줄 우선
  const lines = text.split(/\r?\n/);
  let candidate = null;
  for (const line of lines) {
    const trimmedStart = line.replace(/^\uFEFF/, "");
    const m = trimmedStart.match(
      /^\s*(?:export\s+)?(ADMIN_PASSWORD|PREVIEW_ADMIN_PASSWORD)\s*=\s*(.*)$/i,
    );
    if (m) {
      candidate = m[2];
      break;
    }
  }
  if (candidate == null) {
    // 단일 줄 KEY=value (개행 없이 통째로 온 경우)
    const one = text.match(
      /^\s*(?:export\s+)?(ADMIN_PASSWORD|PREVIEW_ADMIN_PASSWORD)\s*=\s*(.*)$/is,
    );
    if (one) candidate = one[2];
    else candidate = text;
  }

  let value = String(candidate);
  // 값의 양끝 공백·CRLF만 제거 (중간 공백·특수문자는 유지)
  value = value.replace(/^\uFEFF/, "").replace(/^[\r\n]+/, "").replace(/[\r\n]+$/, "");
  value = value.replace(/^[ \t]+/, "").replace(/[ \t]+$/, "");
  value = stripWrappingQuotes(value);

  const meta = {
    length: value.length,
    lookedLikeEnvAssignment: /(?:ADMIN_PASSWORD|PREVIEW_ADMIN_PASSWORD)\s*=/i.test(String(raw)),
    hadWrappingQuotes: false,
    isPlaceholder: value === "[SENSITIVE]",
    empty: value.length === 0,
  };
  // 따옴표 제거 여부 (원문 미포함)
  const beforeQuote = String(candidate)
    .replace(/^\uFEFF/, "")
    .replace(/^[\r\n]+/, "")
    .replace(/[\r\n]+$/, "")
    .replace(/^[ \t]+/, "")
    .replace(/[ \t]+$/, "");
  meta.hadWrappingQuotes =
    (beforeQuote.startsWith('"') && beforeQuote.endsWith('"') && beforeQuote.length >= 2) ||
    (beforeQuote.startsWith("'") && beforeQuote.endsWith("'") && beforeQuote.length >= 2);

  if (!value || value === "[SENSITIVE]") {
    return { ok: false, password: null, reason: value === "[SENSITIVE]" ? "placeholder" : "empty", meta };
  }
  if (value.length < 4) {
    return { ok: false, password: null, reason: "too_short", meta };
  }
  return { ok: true, password: value, reason: "ok", meta };
}

function stripWrappingQuotes(v) {
  let s = String(v);
  // 양끝만 한 겹씩 제거 (중첩 가능). 내부 따옴표는 유지.
  while (
    s.length >= 2 &&
    ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'"))
  ) {
    s = s.slice(1, -1);
  }
  return s;
}

function emptyMeta() {
  return {
    length: 0,
    lookedLikeEnvAssignment: false,
    hadWrappingQuotes: false,
    isPlaceholder: false,
    empty: true,
  };
}

function selfTest() {
  const cases = [
    { in: "plainSecretValue99", expect: "plainSecretValue99" },
    { in: "ADMIN_PASSWORD=plainSecretValue99", expect: "plainSecretValue99" },
    { in: "PREVIEW_ADMIN_PASSWORD=plainSecretValue99", expect: "plainSecretValue99" },
    { in: 'export ADMIN_PASSWORD="plainSecretValue99"', expect: "plainSecretValue99" },
    { in: "ADMIN_PASSWORD='plainSecretValue99'\r\n", expect: "plainSecretValue99" },
    { in: "\uFEFFADMIN_PASSWORD=plainSecretValue99", expect: "plainSecretValue99" },
    { in: 'ADMIN_PASSWORD="sp ace!@#inner\'keep"', expect: "sp ace!@#inner'keep" },
    { in: "OTHER=1\nADMIN_PASSWORD=fromLine\nX=2", expect: "fromLine" },
    { in: "[SENSITIVE]", expectOk: false },
    { in: "ADMIN_PASSWORD=", expectOk: false },
    { in: "ab", expectOk: false },
  ];
  for (const c of cases) {
    const r = extractAdminPassword(c.in);
    if (c.expectOk === false) {
      if (r.ok) throw new Error(`expected_fail: ${JSON.stringify(c.in)}`);
      continue;
    }
    if (!r.ok || r.password !== c.expect) {
      throw new Error(
        `mismatch fixtureLen=${String(c.in).length} gotOk=${r.ok} gotLen=${r.password?.length ?? 0}`,
      );
    }
    // 중간 문자 보존: 기대값과 바이트 단위 동일
    if (r.password !== c.expect) throw new Error("value_corrupted");
  }
  console.log(JSON.stringify({ ok: true, selfTest: true, cases: cases.length }));
}

const args = process.argv.slice(2);
if (args.includes("--self-test")) {
  selfTest();
} else if (args.includes("--meta-only") || args.includes("--emit")) {
  const chunks = [];
  for await (const ch of process.stdin) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString("utf8");
  const r = extractAdminPassword(raw);
  if (args.includes("--meta-only")) {
    // 비밀번호는 출력하지 않음
    console.log(JSON.stringify({ ok: r.ok, reason: r.reason, meta: r.meta }));
  } else if (args.includes("--emit")) {
    // stdout: 비밀번호만 (호출자가 화면에 찍지 말 것). stderr: 메타 JSON
    console.error(JSON.stringify({ ok: r.ok, reason: r.reason, meta: r.meta }));
    if (!r.ok) process.exit(2);
    process.stdout.write(r.password);
  }
}
