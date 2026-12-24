// Same-origin AMap security proxy shared by the Worker and the local dev server.
// The public Web JS API key stays in the browser; the security key (jscode) is appended here and
// never reaches the client bundle.
// https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode

export const AMAP_SERVICE_PREFIX = '/_AMapService';

/** @param {unknown} body @param {number} status @param {Record<string, string>} [headers] */
function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

/** @param {string} pathname */
function targetFor(pathname) {
  if (!pathname.startsWith(`${AMAP_SERVICE_PREFIX}/`))
    return undefined;
  const path = pathname.slice(AMAP_SERVICE_PREFIX.length);
  if (path === '/v4/map/styles' || path.startsWith('/v4/map/styles/'))
    return { host: 'webapi.amap.com', path };
  if (/^\/v[34]\//.test(path))
    return { host: 'restapi.amap.com', path };
  return undefined;
}

/**
 * Forward an /_AMapService request to AMap with the server-held security key.
 * @param {Request} request
 * @param {string | undefined} secret
 */
export async function proxyAmap(request, secret) {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return json({ error: 'method not allowed' }, 405, { allow: 'GET, HEAD' });

  const url = new URL(request.url);
  const target = targetFor(url.pathname);
  if (!target)
    return json({ error: 'not found' }, 404);
  if (!secret)
    return json({ error: 'amap proxy unavailable' }, 503);

  const upstream = new URL(`https://${target.host}${target.path}`);
  const params = new URLSearchParams(url.search);
  params.delete('jscode');
  params.set('jscode', secret);
  upstream.search = params.toString();

  const headers = new Headers();
  for (const name of ['accept', 'accept-language', 'referer', 'user-agent']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const response = await fetch(upstream, { method: request.method, headers, redirect: 'follow' });
    const responseHeaders = new Headers();
    const contentType = response.headers.get('content-type');
    if (contentType) responseHeaders.set('content-type', contentType);
    if (response.headers.has('cache-control')) responseHeaders.set('cache-control', response.headers.get('cache-control'));
    return new Response(request.method === 'HEAD' ? null : response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('amap proxy:', error instanceof Error ? error.message : String(error));
    return json({ error: 'amap upstream unavailable' }, 502);
  }
}
