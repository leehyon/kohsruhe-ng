import { createHash, timingSafeEqual } from 'node:crypto';

import { proxyAmap } from './amap-proxy.mjs';
import { DEFAULT_BASE_URL, DEFAULT_PUBLISH_TAG, fetchPublishedMoments } from './moments.mjs';

/** @typedef {{ version: number, syncedAt: string, moments: import('./moments.mjs').PublicMoment[] }} Snapshot */
/** @typedef {{
 *   get(key: string, type: 'json'): Promise<Snapshot | null>,
 *   put(key: string, value: string, options: { expirationTtl: number }): Promise<void>
 * }} MomentsKV */
/** @typedef {{
 *   MOMENTS_KV: MomentsKV, MOMENTS_SYNC_TOKEN?: string, AMAP_SECURITY_JSCODE?: string,
 *   MEMOS_BASE_URL?: string, MEMOS_TOKEN?: string, MEMOS_PUBLISH_TAG?: string
 * }} Env */

const SNAPSHOT_KEY = 'moments:published:v1';
const SNAPSHOT_TTL_SECONDS = 72 * 60 * 60;
const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
};

/**
 * @param {Request} request
 * @param {unknown} body
 * @param {number} [status]
 * @param {Record<string, string>} [headers]
 */
function json(request, body, status = 200, headers = {}) {
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(body), {
    status, headers: { ...JSON_HEADERS, ...headers },
  });
}

/** @param {Env} env */
async function syncMoments(env) {
  const moments = await fetchPublishedMoments({
    baseUrl: env.MEMOS_BASE_URL ?? DEFAULT_BASE_URL,
    token: env.MEMOS_TOKEN,
    tag: env.MEMOS_PUBLISH_TAG ?? DEFAULT_PUBLISH_TAG,
  });
  const syncedAt = new Date().toISOString();
  const snapshot = { version: 1, syncedAt, moments };
  await env.MOMENTS_KV.put(SNAPSHOT_KEY, JSON.stringify(snapshot), {
    expirationTtl: SNAPSHOT_TTL_SECONDS,
  });
  return { syncedAt, count: moments.length };
}

/** @param {string} value */
function digest(value) {
  return createHash('sha256').update(value).digest();
}

/** @param {Request} request @param {Env} env */
async function manualSync(request, env) {
  const token = env.MOMENTS_SYNC_TOKEN;
  if (!token)
    return json(request, { error: 'not found' }, 404);
  if (request.method !== 'POST')
    return json(request, { error: 'method not allowed' }, 405, { allow: 'POST' });

  const suppliedToken = /^Bearer +(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!suppliedToken || !timingSafeEqual(digest(suppliedToken), digest(token)))
    return json(request, { error: 'unauthorized' }, 401, { 'www-authenticate': 'Bearer' });

  try {
    return json(request, await syncMoments(env));
  } catch (error) {
    console.error('moments sync:', error instanceof Error ? error.message : String(error));
    return json(request, { error: 'moments sync failed' }, 502);
  }
}

/** @param {Request} request @param {Env} env */
async function readMoments(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return json(request, { error: 'method not allowed' }, 405, { allow: 'GET, HEAD' });

  try {
    const snapshot = await env.MOMENTS_KV.get(SNAPSHOT_KEY, 'json');
    if (snapshot !== null) {
      const age = Date.now() - Date.parse(snapshot.syncedAt);
      if (snapshot.version !== 1 || !Array.isArray(snapshot.moments) || !Number.isFinite(age) || age < 0)
        throw new Error('invalid published snapshot');
      // A previous version may still be served from KV's regional cache.
      if (age < SNAPSHOT_TTL_SECONDS * 1000)
        return json(request, { moments: snapshot.moments });
    }
  } catch (error) {
    console.error('moments read:', error instanceof Error ? error.message : String(error));
  }
  return json(request, { error: 'moments unavailable' }, 503);
}

export default {
  /** @param {Request} request @param {Env} env */
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/_AMapService' || pathname.startsWith('/_AMapService/'))
      return proxyAmap(request, env.AMAP_SECURITY_JSCODE);
    switch (pathname) {
      case '/api/moments': return readMoments(request, env);
      case '/api/moments/sync': return manualSync(request, env);
      default: return json(request, { error: 'not found' }, 404);
    }
  },

  /** @param {{ cron: string, scheduledTime: number }} _controller @param {Env} env */
  async scheduled(_controller, env) {
    await syncMoments(env);
  },
};
