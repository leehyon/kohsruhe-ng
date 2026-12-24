import { expect, test } from '@playwright/test';

import { proxyAmap } from '../worker/amap-proxy.mjs';
import worker from '../worker/index.js';

function withFetch(handler: typeof fetch, run: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return run().finally(() => { globalThis.fetch = original; });
}

test('AMap proxy forwards map styles to webapi and other services to restapi with server jscode', async () => {
  const requests: { url: string; method: string; headers: Headers }[] = [];
  await withFetch(async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
    });
    return new Response('{"status":"1"}', {
      status: 200,
      headers: { 'content-type': 'application/json', 'set-cookie': 'private=1' },
    });
  }, async () => {
    const styles = await proxyAmap(new Request(
      'https://kohsruhe.com/_AMapService/v4/map/styles?styleid=grey&jscode=client-supplied',
      { headers: { referer: 'https://kohsruhe.com/', cookie: 'session=1' } },
    ), 'server-secret');
    expect(styles.status).toBe(200);
    expect(styles.headers.get('content-type')).toBe('application/json');
    expect(styles.headers.get('set-cookie')).toBeNull();

    const geocode = await proxyAmap(new Request(
      'https://kohsruhe.com/_AMapService/v3/geocode/geo?address=Karlsruhe',
    ), 'server-secret');
    expect(geocode.status).toBe(200);
  });

  expect(requests.map((request) => request.url)).toEqual([
    'https://webapi.amap.com/v4/map/styles?styleid=grey&jscode=server-secret',
    'https://restapi.amap.com/v3/geocode/geo?address=Karlsruhe&jscode=server-secret',
  ]);
  expect(requests[0]!.headers.get('referer')).toBe('https://kohsruhe.com/');
  expect(requests[0]!.headers.get('cookie')).toBeNull();
  expect(requests[0]!.method).toBe('GET');
});

test('AMap proxy rejects unsupported methods, paths and missing secret without leaking upstream', async () => {
  let called = 0;
  await withFetch(async () => {
    called++;
    return new Response('{}');
  }, async () => {
    const post = await proxyAmap(new Request('https://kohsruhe.com/_AMapService/v3/geocode/geo', { method: 'POST' }), 'secret');
    expect(post.status).toBe(405);
    expect(post.headers.get('allow')).toBe('GET, HEAD');

    for (const path of ['/_AMapService', '/_AMapService/', '/_AMapService/v9/other', '/_AMapService//evil.test/v3/x', '/other']) {
      const response = await proxyAmap(new Request(`https://kohsruhe.com${path}`), 'secret');
      expect(response.status, path).toBe(404);
    }

    const missing = await proxyAmap(new Request('https://kohsruhe.com/_AMapService/v4/map/styles'), undefined);
    expect(missing.status).toBe(503);
    expect(await missing.text()).not.toContain('jscode');
  });
  expect(called).toBe(0);
});

test('Worker routes /_AMapService to the proxy while keeping API behavior', async () => {
  const original = globalThis.fetch;
  const upstreams: string[] = [];
  globalThis.fetch = async (input) => {
    upstreams.push(String(input));
    return new Response('ok', { status: 200, headers: { 'content-type': 'text/plain' } });
  };
  try {
    const response = await worker.fetch(
      new Request('https://kohsruhe.com/_AMapService/v4/map/styles?styleid=dark'),
      { AMAP_SECURITY_JSCODE: 'secret', MOMENTS_KV: {} },
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('ok');
    expect(upstreams).toEqual(['https://webapi.amap.com/v4/map/styles?styleid=dark&jscode=secret']);

    const missing = await worker.fetch(
      new Request('https://kohsruhe.com/_AMapService/v4/map/styles'),
      { MOMENTS_KV: {} },
    );
    expect(missing.status).toBe(503);

    const api = await worker.fetch(new Request('https://kohsruhe.com/api/unknown'), { MOMENTS_KV: {} });
    expect(api.status).toBe(404);
    expect(api.headers.get('content-type')).toContain('application/json');
  } finally {
    globalThis.fetch = original;
  }
});
