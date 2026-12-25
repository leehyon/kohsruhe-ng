import { expect, test, type Page } from '@playwright/test';

import worker from '../worker/index.js';
import { displayText, fetchPublishedMoments, publishFilter } from '../worker/moments.mjs';

async function clickChannel(page: Page, name: string) {
  const inline = page.locator('#desktop').getByRole('link', { name, exact: true });
  if (await inline.isVisible()) {
    await inline.click();
    return;
  }
  await page.locator('.channel-drawer summary').click();
  await page.locator('.channel-drawer nav').getByRole('link', { name, exact: true }).click();
}

const MOMENTS = [
  { id: 'memos/3', createdAt: '2026-12-19T08:00:00Z', text: '傍晚的光留在屏幕里。' },
  { id: 'memos/2', createdAt: '2026-12-18T08:00:00Z', text: '先记在这里。' },
  { id: 'memos/1', createdAt: '2026-12-17T08:00:00Z', text: '留一点空白。' },
];

test('Memos sorts by the actual instant across offsets and fractional precisions', async () => {
  const records = [
    { ...publicMemo, name: 'memos/whole', createTime: '2026-01-01T23:00:00Z' },
    { ...publicMemo, name: 'memos/offset', createTime: '2026-01-02T01:00:00+08:00' },
    { ...publicMemo, name: 'memos/millisecond', createTime: '2026-01-01T23:00:00.500Z' },
    { ...publicMemo, name: 'memos/submillisecond', createTime: '2026-01-02T07:00:00.500001+08:00' },
  ];
  const moments = await fetchPublishedMoments(
    { baseUrl: 'https://memos.example.test', tag: 'post' },
    async () => Response.json({ memos: records }),
  );
  expect(moments.map((moment) => moment.id)).toEqual([
    'memos/submillisecond', 'memos/millisecond', 'memos/whole', 'memos/offset',
  ]);
});

test('Memos removes only the publish tag and its surrounding spacing', () => {
  expect(displayText('甲\n#post 乙', 'post')).toBe('甲\n乙');
  expect(displayText('甲\r\n#post\r\n乙', 'post')).toBe('甲\n乙');
  expect(displayText('#post 开头', 'post')).toBe('开头');
  expect(displayText('前面 #post 后面', 'post')).toBe('前面 后面');
  expect(displayText('第一段\n\n#post\n\n第二段', 'post')).toBe('第一段\n\n第二段');
  expect(displayText('第一段\n#post\n第二段', 'post')).toBe('第一段\n第二段');
  expect(displayText('#post\n\n第一段', 'post')).toBe('第一段');
  expect(displayText('#post #post', 'post')).toBe('');
  expect(displayText('甲 #post #other 乙', 'post')).toBe('甲 #other 乙');
  expect(displayText('#post2 与 #post-one', 'post')).toBe('#post2 与 #post-one');
  expect(displayText('标题\n    缩进  保留 #post\n\n  下一段', 'post'))
    .toBe('标题\n    缩进  保留\n\n  下一段');
  expect(displayText('甲\u3000#post\u3000乙', 'post')).toBe('甲 乙');
});

test('Memos is a page of its own that shows what the endpoint returns and stays out of TERM', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 1000 });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: MOMENTS } }));
  await page.goto('/');
  // the homepage keeps only the hero and the latest posts; no memo band or preview
  await expect(page.locator('#records .band h2')).toHaveText(['Latest posts']);
  await expect(page.locator('.timeline')).toHaveCount(0);
  await expect(page.locator('#records')).not.toContainText('傍晚的光留在屏幕里。');

  await clickChannel(page, 'Memos');
  await expect(page).toHaveURL(/\/memos$/);
  await expect(page.locator('.channel-heading h2')).toHaveText('Memos');
  await expect(page.locator('.channel-heading .number')).toHaveText('02');
  await expect(page.locator('.channel-heading .count')).toHaveText('3 memos');
  await expect(page.locator('.timeline')).toHaveCount(3);
  await expect(page.locator('.timeline p')).toHaveText(MOMENTS.map((moment) => moment.text));
  await expect(page.locator('.timeline .meta').first()).toHaveText(/19 Dec 2026/);
  await expect(page.locator('#desktop').getByRole('link', { name: 'Memos' }))
    .toHaveAttribute('aria-current', 'page');
  // the Memos page has no homepage bands and no CRT
  await expect(page.locator('#records')).toHaveCount(0);
  await expect(page.locator('.hero')).toHaveCount(0);
  await expect(page.locator('.machine')).toHaveCount(0);

  await page.goto('/');
  await page.getByRole('button', { name: 'Open archive' }).click();
  const results = page.locator('#term-results');
  await expect(results.getByRole('button').first()).toBeVisible();
  await expect(results).not.toContainText('傍晚的光留在屏幕里');
});

test('Memos page reports empty, unavailable and single-record states', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  await page.goto('/memos');
  await expect(page.locator('.channel-heading h2')).toHaveText('Memos');
  await expect(page.locator('.timeline')).toHaveCount(0);
  await expect(page.locator('.channel-heading .count')).toHaveText('0 memos');
  await expect(page.locator('.notice')).toHaveText('No memos yet.');

  // malformed snapshots are not an empty list, and diagnostics carry no memo text
  const warnings: string[] = [];
  page.on('console', (message) => { if (message.type() === 'warning') warnings.push(message.text()); });
  await page.unroute('**/api/moments');
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ id: 'memos/9', createdAt: 12345, text: '不应出现的私密正文' }] },
  }));
  await page.goto('/memos');
  await expect(page.locator('.channel-heading .count')).toHaveText('UNAVAILABLE');
  await expect(page.locator('.notice')).toHaveText('Memos unavailable.');
  await expect(page.locator('.timeline')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('不应出现的私密正文');

  // one invalid entry rejects the whole batch rather than showing a partial timeline
  await page.unroute('**/api/moments');
  await page.route('**/api/moments', (route) => route.fulfill({
    json: {
      moments: [
        MOMENTS[0],
        { id: 'memos/bad', createdAt: 'invalid date', text: '坏数据的正文' },
      ],
    },
  }));
  await page.goto('/memos');
  await expect(page.locator('.channel-heading .count')).toHaveText('UNAVAILABLE');
  await expect(page.locator('.notice')).toHaveText('Memos unavailable.');
  await expect(page.locator('.timeline')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('坏数据的正文');
  expect(warnings.join('\n')).toContain('invalid moment at position 1');
  expect(warnings.join('\n')).not.toMatch(/不应出现的私密正文|坏数据的正文/);

  await page.unroute('**/api/moments');
  await page.route('**/api/moments', (route) => route.fulfill({ status: 502, json: { error: 'moments unavailable' } }));
  await page.goto('/memos');
  await expect(page.locator('.channel-heading .count')).toHaveText('UNAVAILABLE');
  await expect(page.locator('.notice')).toHaveText('Memos unavailable.');
  await expect(page.locator('.timeline')).toHaveCount(0);

  await page.unroute('**/api/moments');
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [MOMENTS[0]] } }));
  await clickChannel(page, 'Photos');
  await expect(page).toHaveURL(/\/photos$/);
  await clickChannel(page, 'Memos');
  await expect(page.locator('.timeline')).toHaveCount(1);
  await expect(page.locator('.channel-heading .count')).toHaveText('1 memo');
});

test('Memos wraps long links on a phone and renders line breaks', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const url = `https://example.com/${'a'.repeat(100)}`;
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ ...MOMENTS[0], text: `${url}\n\n第二段` }] },
  }));
  await page.goto('/memos');
  const body = page.locator('.memo-body');
  await expect(body).toBeVisible();
  await expect(body.locator('p')).toHaveCount(2);
  const link = body.locator('a');
  await expect(link).toHaveText(url);
  await expect(link).toHaveAttribute('href', url);
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(body.locator('p').nth(1)).toHaveText('第二段');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('Memos renders Markdown formatting, task lists, code, tables, links and footnotes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const text = [
    '# 标题',
    '',
    '段落 **粗体** *斜体* ~~删除线~~ `inline` 和 #tag',
    '下一行',
    '',
    '## 子标题',
    '',
    '> 引用文字',
    '',
    '- 无序一',
    '- 无序二',
    '',
    '1. 有序一',
    '2. 有序二',
    '',
    '- [ ] 待办',
    '- [x] 完成',
    '',
    '```js',
    `const longLine = '${'x'.repeat(120)}';`,
    '```',
    '',
    '| 列 A | 列 B |',
    '| --- | --- |',
    '| 1 | 2 |',
    '',
    '[外链](https://example.com/path) 与 [站内](/blog)',
    '',
    '脚注引用[^1]',
    '',
    '[^1]: 脚注正文',
  ].join('\n');
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ ...MOMENTS[0], text }] },
  }));
  await page.goto('/memos');
  const body = page.locator('.memo-body');
  await expect(body).toBeVisible();

  // headings are clamped below the page h1/h2
  await expect(body.locator('h3')).toHaveText('标题');
  await expect(body.locator('h4')).toHaveText('子标题');
  await expect(body.locator('h1, h2')).toHaveCount(0);
  await expect(body.locator('strong')).toHaveText('粗体');
  await expect(body.locator('em')).toHaveText('斜体');
  await expect(body.locator('s')).toHaveText('删除线');
  await expect(body.locator(':not(pre) > code')).toHaveText('inline');
  await expect(body).toContainText('#tag');
  await expect(body.locator('a', { hasText: '#tag' })).toHaveCount(0);
  await expect(body.locator('br')).toHaveCount(1);

  await expect(body.locator('blockquote')).toContainText('引用文字');
  await expect(body.locator('ul:not(.contains-task-list) > li')).toHaveText(['无序一', '无序二']);
  await expect(body.locator(':scope > ol > li')).toHaveText(['有序一', '有序二']);
  const tasks = body.locator('li.task-list-item');
  await expect(tasks).toHaveText(['待办', '完成']);
  await expect(tasks.locator('input[type="checkbox"]')).toHaveCount(2);
  await expect(tasks.nth(0).locator('input')).not.toBeChecked();
  await expect(tasks.nth(1).locator('input')).toBeChecked();
  await expect(tasks.nth(0).locator('input')).toBeDisabled();

  // code keeps its language label, highlights, and scrolls horizontally instead of wrapping
  const code = body.locator('.memo-code');
  await expect(code.locator('.memo-code-language')).toHaveText('js');
  await expect(code.locator('pre code')).toHaveClass(/language-js/);
  await expect(code.locator('.hljs-keyword').first()).toHaveText('const');
  const codeMetrics = await code.locator('pre').evaluate((pre) => {
    const style = getComputedStyle(pre);
    return {
      whiteSpace: style.whiteSpace,
      overflowX: style.overflowX,
      overflowWrap: style.overflowWrap,
      scrollWidth: pre.scrollWidth,
      clientWidth: pre.clientWidth,
    };
  });
  expect(codeMetrics.whiteSpace).toBe('pre');
  expect(codeMetrics.overflowX).toBe('auto');
  expect(codeMetrics.overflowWrap).toBe('normal');
  expect(codeMetrics.scrollWidth).toBeGreaterThan(codeMetrics.clientWidth);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await expect(body.locator('table th')).toHaveText(['列 A', '列 B']);
  await expect(body.locator('table td')).toHaveText(['1', '2']);

  const external = body.locator('a', { hasText: '外链' });
  await expect(external).toHaveAttribute('href', 'https://example.com/path');
  await expect(external).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(external).toHaveAttribute('target', '_blank');
  const internal = body.locator('a', { hasText: '站内' });
  await expect(internal).toHaveAttribute('href', '/blog');
  await expect(internal).not.toHaveAttribute('rel', /noopener/);

  const footnote = body.locator('.footnote-ref a');
  await expect(footnote).toHaveCount(1);
  const footnoteId = await body.locator('.footnote-item').getAttribute('id');
  expect(footnoteId).toMatch(/^fn-/);
  await expect(footnote).toHaveAttribute('href', `#${footnoteId}`);
  await expect(body.locator('.footnotes')).toContainText('脚注正文');

  // night mode switches the code palette to the light-on-dark tokens
  await page.getByRole('button', { name: 'Switch to night mode' }).click();
  await expect(page.locator('.site')).toHaveClass(/night/);
  expect(await body.locator('.hljs-keyword').first().evaluate((node) => getComputedStyle(node).color))
    .toBe('rgb(239, 167, 187)');
  expect(await body.locator('.memo-code').evaluate((node) => getComputedStyle(node).backgroundColor))
    .not.toBe('rgba(0, 0, 0, 0)');
});

test('Memos escapes raw HTML and rejects dangerous links', async ({ page }) => {
  const text = [
    '<script>window.__memoXss = "script"</script>',
    '',
    '<img src=x onerror="window.__memoXss = \'onerror\'">',
    '',
    '[js](javascript:alert(1))',
    '[js2](javascript:window.__memoXss="js")',
    '[data](data:text/html;base64,PHNjcmlwdD53aW5kb3cuX19tZW1vWHNzPSJkYXRhIjwvc2NyaXB0Pg==)',
    '',
    '![img](javascript:window.__memoXss="img")',
  ].join('\n');
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ ...MOMENTS[0], text }] },
  }));
  await page.goto('/memos');
  const body = page.locator('.memo-body');
  await expect(body).toBeVisible();
  await expect(body).toContainText('<script>');
  await expect(body).toContainText('onerror=');
  await expect(body.locator('script')).toHaveCount(0);
  await expect(body.locator('[onerror]')).toHaveCount(0);
  await expect(body.locator('img')).toHaveCount(0);
  const unsafe = await body.evaluate((element) =>
    [...element.querySelectorAll('[href], [src]')].map((node) =>
      (node.getAttribute('href') ?? node.getAttribute('src') ?? '').toLowerCase()),
  );
  expect(unsafe.filter((url) => url.startsWith('javascript:') || url.startsWith('data:'))).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { __memoXss?: string }).__memoXss)).toBeUndefined();
});

test('Memos falls back to plain text when Markdown rendering throws', async ({ page }) => {
  const text = '**粗体**\n\n- 列表';
  const warnings: string[] = [];
  page.on('console', (message) => { if (message.type() === 'warning') warnings.push(message.text()); });
  await page.route('**/assets/memos-markdown-*.js', (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: 'export function renderMemoMarkdown() { throw new Error("render failed"); }',
  }));
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ ...MOMENTS[0], text }] },
  }));
  await page.goto('/memos');
  const plain = page.locator('.timeline .memo-plain');
  await expect(plain).toBeVisible();
  expect(await plain.innerText()).toBe(text);
  await expect(page.locator('.timeline .memo-body')).toHaveCount(0);
  expect(warnings.join('\n')).toContain('Memos Markdown rendering failed');
  expect(warnings.join('\n')).not.toContain('粗体');
});

test('Memos falls back to plain text when the Markdown renderer cannot load', async ({ page }) => {
  const text = '# 标题\n\n段落';
  await page.route('**/assets/memos-markdown-*.js', (route) => route.abort());
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ ...MOMENTS[0], text }] },
  }));
  await page.goto('/memos');
  const plain = page.locator('.timeline .memo-plain');
  await expect(plain).toBeVisible();
  expect(await plain.innerText()).toBe(text);
  await expect(page.locator('.timeline .memo-body')).toHaveCount(0);
});

test('channel switches start at the top and browser history restores scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 600 });
  await page.route('**/api/moments', (route) => route.fulfill({
    json: {
      moments: Array.from({ length: 25 }, (_, index) => ({
        ...MOMENTS[0], id: `memos/${index}`,
      })),
    },
  }));
  await page.goto('/memos');
  await expect(page.locator('.timeline')).toHaveCount(25);
  await page.evaluate(() => window.scrollTo(0, 1000));
  await clickChannel(page, 'Photos');
  await expect(page).toHaveURL(/\/photos$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  const photoScroll = await page.evaluate(() => {
    const target = Math.min(100, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, target);
    return target;
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(photoScroll);
  await page.goBack();
  await expect(page).toHaveURL(/\/memos$/);
  await expect(page.locator('.timeline')).toHaveCount(25);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(1000);
  await page.goForward();
  await expect(page).toHaveURL(/\/photos$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(photoScroll);
});

const SNAPSHOT_KEY = 'moments:published:v1';
const publicMemo = {
  name: 'memos/4', content: '公开带标签 #post', visibility: 'PUBLIC',
  tags: ['post'], createTime: '2026-12-19T09:00:00Z',
};

interface UpstreamMemo {
  name: string;
  content: string;
  visibility: string;
  tags: string[];
  createTime: string;
  parent?: string | null;
}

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

function mockUpstream(records: UpstreamMemo[]) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    expect(url.pathname).toBe('/api/memos');
    expect(url.searchParams.get('filter')).toBe(publishFilter('post'));
    return Response.json({
      memos: records.filter((record) =>
        record.parent == null && record.visibility === 'PUBLIC' && record.tags.includes('post')),
    });
  };
  return () => {
    globalThis.fetch = originalFetch;
  };
}

async function expectRevokedWithoutCollateral(
  revoke: (records: UpstreamMemo[], target: UpstreamMemo) => void,
) {
  const { env, call, sync } = workerFixture();
  const kept: UpstreamMemo = {
    ...publicMemo, name: 'memos/keep', content: '保留 #post', createTime: '2026-12-19T09:00:00Z',
  };
  const target: UpstreamMemo = {
    ...publicMemo, name: 'memos/target', content: '撤回 #post', createTime: '2026-12-18T09:00:00Z',
  };
  const records = [kept, target];
  const restore = mockUpstream(records);
  try {
    const first = await sync(env.MOMENTS_SYNC_TOKEN);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ syncedAt: expect.any(String), count: 2 });
    const before = await call();
    expect(before.status).toBe(200);
    expect((await before.json()).moments.map((moment: { id: string }) => moment.id))
      .toEqual(['memos/keep', 'memos/target']);

    revoke(records, target);

    const second = await sync(env.MOMENTS_SYNC_TOKEN);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ syncedAt: expect.any(String), count: 1 });
    const after = await call();
    expect(after.status).toBe(200);
    expect(await after.json()).toEqual({
      moments: [{ id: 'memos/keep', createdAt: kept.createTime, text: '保留' }],
    });
  } finally {
    restore();
  }
}

test('scheduled sync writes only public top-level moments, and visitor requests never call Memos', async () => {
  expect(publishFilter('post')).toBe('parent == null && visibility == "PUBLIC" && "post" in tags');
  expect(displayText('see #post this', 'post')).toBe('see this');
  expect(displayText('#post', 'post')).toBe('');
  expect(displayText('a#post b', 'post')).toBe('a#post b');

  const { entries, call, scheduled } = workerFixture();
  expect((await call()).status).toBe(503);
  const originalFetch = globalThis.fetch;
  const pageTokens: (string | null)[] = [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    expect(url.pathname).toBe('/api/memos');
    expect(url.searchParams.get('filter')).toBe(publishFilter('post'));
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

test('manual sync removes a deleted memo without dropping the others', async () => {
  await expectRevokedWithoutCollateral((records, target) => {
    records.splice(records.indexOf(target), 1);
  });
});

test('manual sync removes a memo changed to PRIVATE without dropping the others', async () => {
  await expectRevokedWithoutCollateral((_records, target) => {
    target.visibility = 'PRIVATE';
  });
});

test('manual sync removes a memo whose publish tag was removed without dropping the others', async () => {
  await expectRevokedWithoutCollateral((_records, target) => {
    target.tags = target.tags.filter((tag) => tag !== 'post');
  });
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
  await expect(fetchPublishedMoments({ baseUrl: 'https://memos.example.test', tag: 'post' }, fetchPage))
    .rejects.toThrow(/timeout|timed out/i);
  expect(signals).toHaveLength(2);
  expect(signals[1]).toBe(signals[0]);
});
