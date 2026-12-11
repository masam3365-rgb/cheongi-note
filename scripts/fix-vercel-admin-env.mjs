import { readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

function load(path) {
  const out = {}
  if (!existsSync(path)) return out
  for (const line of readFileSync(path, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i < 0) continue
    let v = t.slice(i + 1).trim()
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1)
    }
    out[t.slice(0, i).trim()] = v
  }
  return out
}

const env = { ...load('.env'), ...load('.env.local') }
const needed = ['ADMIN_PASSWORD', 'ADMIN_SESSION_SECRET']
for (const key of needed) {
  if (!env[key]) {
    console.error('MISSING_LOCAL', key)
    process.exit(2)
  }
}

function run(args, input) {
  const r = spawnSync('npx', ['--yes', 'vercel', ...args], {
    input,
    encoding: 'utf8',
    shell: true,
    cwd: process.cwd(),
  })
  const out = `${r.stdout || ''}${r.stderr || ''}`
  // Never print secret values; keep only CLI status lines.
  const lines = out
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !needed.some((k) => line.includes(env[k])))
  for (const line of lines) console.log(line)
  return r.status ?? 1
}

run(['env', 'rm', 'admin_password', 'production', '-y'])
run(['env', 'rm', 'admin_session_secret', 'production', '-y'])

for (const key of needed) {
  run(['env', 'rm', key, 'production', '-y'])
  const code = run(['env', 'add', key, 'production'], `${env[key]}\n`)
  if (code !== 0) {
    console.error('FAILED_ADD', key)
    process.exit(1)
  }
  console.log('ADDED', key)
}

console.log('ENV_KEYS_OK')
