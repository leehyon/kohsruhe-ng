// Serves GET /api/moments and /_AMapService/* in `vite dev` and `vite preview` so the Moments
// channel and the Footprints map can be exercised locally before the Worker is deployed. It runs
// the same rules modules as worker/index.js; Memos configuration is read from the environment /
// ~/.config/kohsruhe/memos.env and the AMap security key from the environment / .dev.vars on this
// machine only.

import { fileURLToPath } from 'node:url';

import { memosConfigFromEnv, readEnvFile } from '../scripts/memos-env.mjs';
import { proxyAmap } from './amap-proxy.mjs';
import { fetchPublishedMoments } from './moments.mjs';

const PATH = '/api/moments';
const DEV_VARS = fileURLToPath(new URL('../.dev.vars', import.meta.url));

function amapSecret() {
  const fromEnv = process.env.AMAP_SECURITY_JSCODE?.trim();
  if (fromEnv) return fromEnv;
  return readEnvFile(DEV_VARS).AMAP_SECURITY_JSCODE?.trim() || undefined;
}

async function answer() {
  try {
    const moments = await fetchPublishedMoments(memosConfigFromEnv());
    return { status: 200, body: { moments } };
  } catch (error) {
    console.error(`[moments] ${error instanceof Error ? error.message : String(error)}`);
    return { status: 502, body: { error: 'moments unavailable' } };
  }
}

export function momentsEndpoint() {
  const handle = async (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/_AMapService' || url.pathname.startsWith('/_AMapService/')) {
      const headers = new Headers();
      for (const name of ['accept', 'accept-language', 'referer', 'user-agent']) {
        const value = req.headers[name];
        if (value) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
      }
      const request = new Request(new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`), {
        method: req.method,
        headers,
      });
      const response = await proxyAmap(request, amapSecret());
      res.statusCode = response.status;
      for (const name of ['allow', 'content-type', 'cache-control']) {
        const value = response.headers.get(name);
        if (value) res.setHeader(name, value);
      }
      res.end(req.method === 'HEAD' ? '' : Buffer.from(await response.arrayBuffer()));
      return;
    }
    if (url.pathname !== PATH)
      return next();
    res.setHeader('cache-control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('allow', 'GET, HEAD');
      res.end('');
      return;
    }
    const { status, body } = await answer();
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(req.method === 'HEAD' ? '' : JSON.stringify(body));
  };

  return {
    name: 'kohsruhe-local-endpoints',
    configureServer(server) {
      server.middlewares.use((req, res, next) => { void handle(req, res, next); });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => { void handle(req, res, next); });
    },
  };
}
