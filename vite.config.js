import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { handleOrderLookup, routeAdminApi } from './server/adminHandlers.mjs'
import { listPublishedReviews } from './server/reviewsStore.mjs'

async function handlePublicReviews(req, res) {
  if (req.method !== 'GET') {
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }))
    return
  }
  const reviews = await listPublishedReviews()
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ ok: true, reviews }))
}

async function routePublicApi(req, res, pathname) {
  if (pathname === '/api/reviews') {
    await handlePublicReviews(req, res)
    return true
  }
  if (pathname === '/api/orders/lookup') {
    await handleOrderLookup(req, res)
    return true
  }
  return false
}

function adminApiPlugin() {
  return {
    name: 'dalbit-admin-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || ''
        const pathname = url.split('?')[0]
        try {
          if (await routePublicApi(req, res, pathname)) return
          if (!pathname.startsWith('/api/admin')) return next()
          await routeAdminApi(req, res, pathname)
        } catch (cause) {
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ ok: false, error: cause instanceof Error ? cause.message : 'server error' }))
          }
        }
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || ''
        const pathname = url.split('?')[0]
        try {
          if (await routePublicApi(req, res, pathname)) return
          if (!pathname.startsWith('/api/admin')) return next()
          await routeAdminApi(req, res, pathname)
        } catch (cause) {
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ ok: false, error: cause instanceof Error ? cause.message : 'server error' }))
          }
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // .env 변경 시 이전 process.env 값을 반드시 덮어쓴다 (관리자 비밀번호 갱신 반영)
  const env = loadEnv(mode, process.cwd(), '')
  for (const [key, value] of Object.entries(env)) {
    process.env[key] = value
  }

  return {
    plugins: [react(), tailwindcss(), adminApiPlugin()],
  }
})
