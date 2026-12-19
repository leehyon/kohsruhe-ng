// Serves GET /api/moments in `vite dev` and `vite preview` so the Moments channel can be exercised
// locally before the Worker is deployed. It runs the same rules module as worker/index.js, and the
// token is read from the environment / ~/.config/kohsruhe/memos.env on this machine only.

import { memosConfigFromEnv } from '../scripts/memos-env.mjs';
import { fetchPublishedMoments } from './moments.mjs';

const PATH = '/api/moments';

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
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (pathname !== PATH)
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
    name: 'kohsruhe-moments-endpoint',
    configureServer(server) {
      server.middlewares.use((req, res, next) => { void handle(req, res, next); });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => { void handle(req, res, next); });
    },
  };
}
