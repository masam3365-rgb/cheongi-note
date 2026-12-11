import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findMislabeledLifeStageInHtml } from '../src/lib/lifeStages.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function loadEnv(path) {
  const out = {}
  if (!existsSync(path)) return out
  for (const line of readFileSync(path, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i < 0) continue
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    out[t.slice(0, i).trim()] = v
  }
  return out
}

const env = loadEnv(resolve(root, '.env'))
const base = 'https://dalbit-sajugwan.vercel.app'
const password = env.ADMIN_PASSWORD
if (!password) {
  console.log(JSON.stringify({ ok: false, error: 'local_env_missing' }))
  process.exit(2)
}

function cookieFrom(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
  if (list?.length) return list.map((c) => c.split(';')[0]).join('; ')
  const one = res.headers.get('set-cookie')
  return one ? one.split(';')[0] : ''
}

const login = await fetch(`${base}/api/admin/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ password }),
})
const loginBody = await login.json().catch(() => ({}))
const cookie = cookieFrom(login)
if (!login.ok || !loginBody.authenticated || !cookie) {
  console.log(JSON.stringify({ ok: false, step: 'login', status: login.status }))
  process.exit(1)
}

const report = await fetch(`${base}/api/admin/report`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({
    surname: '가',
    given: '상갑',
    year: 1990,
    month: 5,
    day: 15,
    hour: 14,
    minute: 30,
    gender: 'female',
    calendar: 'solar',
    yaja: true,
    status: 'single',
    role: 'employee',
    product: 'full',
  }),
})
const body = await report.json().catch(() => ({}))
const html = typeof body.html === 'string' ? body.html : ''
const issues = findMislabeledLifeStageInHtml(html)
const result = {
  ok:
    report.status === 200 &&
    body.ok === true &&
    Number(body.pages) >= 80 &&
    html.includes('대운 시작 전') &&
    html.includes('생애 단계') &&
    issues.length === 0 &&
    !/대운 상세\s*[·・]\s*중년\s*\(/.test(html),
  pages: body.pages,
  hasPreDaYun: html.includes('대운 시작 전'),
  hasLifeStageSection: html.includes('생애 단계'),
  hasPrintCss: /@page|@media\s+print/.test(html),
  mislabeled: issues,
}

console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)
