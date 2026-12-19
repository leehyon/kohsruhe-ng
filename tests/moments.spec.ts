import { expect, test } from '@playwright/test';

import worker from '../worker/index.js';
import { displayText, fetchPublishedMoments, publishFilter } from '../worker/moments.mjs';

const MOMENTS = [
  { id: 'memos/3', createdAt: '2026-12-19T08:00:00Z', text: '傍晚的光留在屏幕里。' },
  { id: 'memos/2', createdAt: '2026-12-18T08:00:00Z', text: '先记在这里。' },
  { id: 'memos/1', createdAt: '2026-12-17T08:00:00Z', text: '留一点空白。' },
];

test('Moments channel shows what the endpoint returns, and the CRT screen mirrors it', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 1000 });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: MOMENTS } }));
  await page.goto('/');
  const records = page.locator('#records');
  await expect(records.locator('.timeline').first()).toContainText('傍晚的光留在屏幕里。');
  await expect(records.locator('.timeline')).toHaveCount(1);
  await expect(page.getByText('Moments · Preview')).toHaveCount(0);

  await page.getByRole('navigation', { name: 'Channels', exact: true })
    .getByRole('button', { name: 'Moments' }).click();
  await expect(records.getByRole('heading', { level: 2 })).toHaveText('Moments');
  await expect(records.locator('.timeline')).toHaveCount(3);
  await expect(records.locator('.timeline p')).toHaveText(MOMENTS.map((moment) => moment.text));
  await expect(records.locator('.count')).toHaveText('3 moments');
  await expect(records.locator('.timeline .meta').first()).toHaveText(/19 Dec 2026/);

  await page.getByRole('group', { name: 'Channel presets' }).getByRole('button', { name: '01 Moments' }).click();
  const results = page.locator('#term-results');
  await expect(results.locator('.term-moment')).toHaveText(MOMENTS.map((moment) => moment.text));
  await expect(results).not.toContainText('Loading moments');
});

test('Moments channel reports empty, unavailable and single-record states', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  const records = page.locator('#records');
  await expect(records).toContainText('No moments yet.');
  await page.getByRole('navigation', { name: 'Channels', exact: true })
    .getByRole('button', { name: 'Moments' }).click();
  await expect(records.locator('.timeline')).toHaveCount(0);
  await expect(records.locator('.count')).toHaveText('0 moments');

  await page.unroute('**/api/moments');
  await page.route('**/api/moments', (route) => route.fulfill({ status: 502, json: { error: 'moments unavailable' } }));
  await page.goto('/');
  await expect(records).toContainText('Moments unavailable.');
  await expect(records.locator('.timeline')).toHaveCount(0);

  await page.unroute('**/api/moments');
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [MOMENTS[0]] } }));
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Channels', exact: true })
    .getByRole('button', { name: 'Moments' }).click();
  await expect(records.locator('.timeline')).toHaveCount(1);
  await expect(records.locator('.count')).toHaveText('1 moment');
});

const SNAPSHOT_KEY = 'moments:published:v1';
const publicMemo = {
  name: 'memos/4', content: '公开带标签 #kohsruhe', visibility: 'PUBLIC',
  tags: ['kohsruhe'], createTime: '2026-12-19T09:00:00Z',
};

function workerFixture() {
  const entries = new Map<string, { value: string; expirationTtl: number }>();
  const env: Parameters<typeof worker.fetch>[1] = {
    MEMOS_BASE_URL: 'https://memos.example.test',
    MEMOS_TOKEN: 'upstream-token',
    MOMENTS_SYNC_TOKEN: 'admin-token',
    MOMENTS_KV: {
      async get(key) {
        const entry = entries.get(key);
        return entry ? JSON.parse(entry.value) : null;
      },
      async put(key, value, { expirationTtl }) {
        entries.set(key, { value, expirationTtl });
      },
    },
  };
  const call = (path = '/api/moments', init?: RequestInit) =>
    worker.fetch(new Request(`https://blog.example.test${path}`, init), env);
  const sync = (token?: string) => call('/api/moments/sync', {
    method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  const scheduled = () => worker.scheduled({ cron: '0 19 * * *', scheduledTime: Date.now() }, env);
  return { entries, env, call, sync, scheduled };
}

test('scheduled sync writes only public top-level moments, and visitor requests never call Memos', async () => {
  expect(publishFilter('kohsruhe')).toBe('parent == null && visibility == "PUBLIC" && "kohsruhe" in tags');
  expect(displayText('see #kohsruhe this', 'kohsruhe')).toBe('see this');
  expect(displayText('#kohsruhe', 'kohsruhe')).toBe('');
  expect(displayText('a#kohsruhe b', 'kohsruhe')).toBe('a#kohsruhe b');

  const { entries, call, scheduled } = workerFixture();
  expect((await call()).status).toBe(503);
  const originalFetch = globalThis.fetch;
  const pageTokens: (string | null)[] = [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    expect(url.pathname).toBe('/api/memos');
    expect(url.searchParams.get('filter')).toBe(publishFilter('kohsruhe'));
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer upstream-token');
    pageTokens.push(url.searchParams.get('page_token'));
    if (pageTokens.length === 1) {
      return Response.json({
        memos: [
          { ...publicMemo, name: 'memos/3', content: '公开没标签', tags: [] },
          { ...publicMemo, name: 'memos/2', content: '私密带标签', visibility: 'PRIVATE' },
        ],
        nextPageToken: 'next-page',
      });
    }
    return Response.json({
      memos: [
        publicMemo,
        { ...publicMemo, name: 'memos/1', content: '回复带标签', parent: 'memos/4' },
      ],
      nextPageToken: '',
    });
  };

  try {
    await scheduled();
    const expected = { moments: [{ id: 'memos/4', createdAt: publicMemo.createTime, text: '公开带标签' }] };
    const stored = entries.get(SNAPSHOT_KEY);
    expect(stored?.expirationTtl).toBe(72 * 60 * 60);
    expect(JSON.parse(stored?.value ?? '')).toEqual({
      version: 1, syncedAt: expect.any(String), ...expected,
    });
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual(expected);
    const head = await call('/api/moments', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    expect((await call('/api/other')).status).toBe(404);
    expect((await call('/api/moments', { method: 'POST' })).status).toBe(405);
    expect(pageTokens).toEqual([null, 'next-page']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('manual sync requires a separate token and a valid empty result revokes the previous snapshot', async () => {
  const { entries, env, call, sync } = workerFixture();
  const originalFetch = globalThis.fetch;
  let pulls = 0;
  globalThis.fetch = async () => Response.json(pulls++ === 0 ? { memos: [publicMemo] } : { memos: [] });
  try {
    expect((await call('/api/moments/sync')).status).toBe(405);
    expect((await sync()).status).toBe(401);
    expect((await sync(env.MEMOS_TOKEN)).status).toBe(401);
    const token = env.MOMENTS_SYNC_TOKEN;
    delete env.MOMENTS_SYNC_TOKEN;
    expect((await sync(token)).status).toBe(404);
    env.MOMENTS_SYNC_TOKEN = token;
    expect(pulls).toBe(0);
    expect(entries.size).toBe(0);

    const first = await sync(token);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ syncedAt: expect.any(String), count: 1 });
    const next = await sync(token);
    expect(next.status).toBe(200);
    expect(await next.json()).toEqual({ syncedAt: expect.any(String), count: 0 });
    expect(await (await call()).json()).toEqual({ moments: [] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('failed or incomplete sync preserves a previous snapshot only until it is 72 hours old', async () => {
  const { entries, env, call, sync, scheduled } = workerFixture();
  const hour = 60 * 60 * 1000;
  const value = (age: number) => JSON.stringify({
    version: 1, syncedAt: new Date(Date.now() - age).toISOString(), moments: MOMENTS,
  });
  const previous = { value: value(72 * hour - 60_000), expirationTtl: 72 * hour / 1000 };
  entries.set(SNAPSHOT_KEY, previous);
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('upstream error body', { status: 500 });
    const failure = await sync(env.MOMENTS_SYNC_TOKEN);
    expect(failure.status).toBe(502);
    expect(await failure.json()).toEqual({ error: 'moments sync failed' });

    globalThis.fetch = async (input) => new URL(String(input)).searchParams.has('page_token')
      ? Response.json({ error: 'maintenance' })
      : Response.json({ memos: [publicMemo], nextPageToken: 'next' });
    await expect(scheduled()).rejects.toThrow('malformed listing');
    globalThis.fetch = async () => Response.json({ memos: [publicMemo], nextPageToken: 'loop' });
    await expect(scheduled()).rejects.toThrow('repeated page token');
    let pages = 0;
    globalThis.fetch = async () => Response.json({ memos: [publicMemo], nextPageToken: `page-${++pages}` });
    await expect(scheduled()).rejects.toThrow('exceeded 40 pages');
    expect(pages).toBe(40);
    expect(entries.get(SNAPSHOT_KEY)).toBe(previous);
    expect(await (await call()).json()).toEqual({ moments: MOMENTS });

    entries.set(SNAPSHOT_KEY, { ...previous, value: value(72 * hour) });
    const expired = await call();
    expect(expired.status).toBe(503);
    expect(await expired.json()).toEqual({ error: 'moments unavailable' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('all upstream pages share one deadline', async () => {
  const signals: (AbortSignal | null | undefined)[] = [];
  const fetchPage: typeof fetch = async (_input, init) => {
    const signal = init?.signal;
    signals.push(signal);
    if (signals.length === 1)
      return Response.json({ memos: [publicMemo], nextPageToken: 'next' });
    return new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  };
  await expect(fetchPublishedMoments({ baseUrl: 'https://memos.example.test', tag: 'kohsruhe' }, fetchPage))
    .rejects.toThrow(/timeout|timed out/i);
  expect(signals).toHaveLength(2);
  expect(signals[1]).toBe(signals[0]);
});
