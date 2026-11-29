import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/* Same-origin proxy for the email reader's model call. */
function llmProxy(env: Record<string, string>): Plugin {
  const key = env.EVENTFLOW_LLM_API_KEY?.trim() ?? ''
  const base = (env.EVENTFLOW_LLM_BASE_URL?.trim() || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/$/, '')
  const model = env.EVENTFLOW_LLM_MODEL?.trim() || 'glm-4-flash'
  const timeout = Number(env.EVENTFLOW_LLM_TIMEOUT_MS) || 30_000
  const upstream = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`

  const send = (res: any, status: number, body: unknown) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(body))
  }

  const handler = async (req: any, res: any): Promise<void> => {
    if (req.method !== 'POST') return send(res, 405, { error: 'POST required' })
    if (!key) return send(res, 503, { error: 'no_key' })

    try {
      let raw = ''
      for await (const chunk of req) raw += String(chunk)
      const body = JSON.parse(raw || '{}') as Record<string, unknown>

      const upstreamResponse = await fetch(upstream, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
// `model` after the spread: the server owns the choice, so a page cannot ask for a billable model by editing its own request.
        body: JSON.stringify({ ...body, model }),
        signal: AbortSignal.timeout(timeout),
      })

      const text = await upstreamResponse.text()
      res.statusCode = upstreamResponse.status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(text)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'proxy failed'
      const timedOut = /timeout|abort/i.test(message)
      send(res, timedOut ? 504 : 502, { error: timedOut ? 'model_timeout' : 'model_unreachable' })
    }
  }

  return {
    name: 'eventflow-llm-proxy',
    configureServer(server) {
      server.middlewares.use('/api/analyse-email', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/analyse-email', handler)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), llmProxy(env)],
/* Pin PostCSS config resolution to this directory. */
    css: {
      postcss: { plugins: [] },
    },
    server: {
      port: 5199,
      strictPort: true,
    },
    preview: {
      port: 5199,
/* The published app sits behind a reverse proxy on a single port and its own
   domain: bind every interface, honour the PORT the platform injects, and let
   the proxied host through instead of the strict 5199 localhost pin. */
      host: true,
      allowedHosts: true,
/* The preview serves dist/ without hot reload. Never let an old index.html or
   an old hashed bundle survive in the browser cache after a rebuild. */
      headers: { 'Cache-Control': 'no-store' },
    },
  }
})
