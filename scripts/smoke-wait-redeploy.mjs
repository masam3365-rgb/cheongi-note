const base = 'https://dalbit-sajugwan.vercel.app'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function probeLogin() {
  const r = await fetch(`${base}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: 'x' }),
  })
  const body = await r.text()
  return {
    status: r.status,
    body: body.slice(0, 180),
    deployment: r.headers.get('x-vercel-id') || null,
  }
}

const start = Date.now()
let last = null
for (let i = 0; i < 24; i++) {
  last = await probeLogin()
  console.log(
    JSON.stringify({
      sec: Math.round((Date.now() - start) / 1000),
      attempt: i + 1,
      ...last,
    }),
  )
  // 401 = env present, wrong password; 200 unexpected; 503 = env still missing
  if (last.status === 401 || last.status === 200) {
    process.exit(0)
  }
  await sleep(15000)
}

console.error('still_503_after_wait')
process.exit(2)
