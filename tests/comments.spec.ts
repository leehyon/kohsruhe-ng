import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

import { readBlog } from '../scripts/blog';
import { REMARK42_DARK_PROPERTIES, REMARK42_LIGHT_PROPERTIES } from '../src/remark42-theme';

const REMARK_HOST = 'https://comments.kohsruhe.com';
const SLUG = 'cusdis-to-remark42';
const REMARK_ID = `blog/${SLUG}`;
const THREAD_URL = `https://kohsruhe.com/blog/${SLUG}`;
const findUrl = (thread: string) =>
  `${REMARK_HOST}/api/v1/find?site=kohsruhe&format=tree&url=${encodeURIComponent(thread)}`;

interface RemarkSpy {
  created: Array<{
    url: string;
    siteId: string;
    host: string;
    theme: string;
    pageTitle: string;
    remarkId: string | null;
    id: string | null;
    customProperties: Record<string, string> | null;
    customPropertiesDark: Record<string, string> | null;
  }>;
  themes: string[];
  destroyed: number;
}

interface MockComment {
  id: string;
  /** Raw Markdown (Remark42's `orig`); the site renders this itself */
  orig?: string;
  /** HTML rendered by the instance; the site must not inject it */
  text?: string;
  name: string;
  time: string;
  admin?: boolean;
  delete?: boolean;
  replies?: MockComment[];
}

const mockWidget = `(() => {
  const state = { created: [], themes: [], destroyed: 0 };
  window.__remark = state;
  window.REMARK42 = {
    createInstance(config) {
      state.created.push({
        url: config.url,
        siteId: config.site_id,
        host: config.host,
        theme: config.theme,
        pageTitle: config.page_title,
        remarkId: config.node?.dataset?.remarkId ?? null,
        id: config.node?.id ?? null,
        customProperties: config.custom_properties ?? null,
        customPropertiesDark: config.custom_properties_dark ?? null,
      });
      const frame = document.createElement('iframe');
      frame.className = 'remark42-mock';
      frame.title = 'Comments';
      frame.style.cssText = 'display:block;width:100%;height:160px;border:1px solid currentColor;';
      config.node.replaceChildren(frame);
      if (window.__remarkInited !== false) {
        frame.srcdoc = '<script>parent.postMessage({ inited: true }, "*")</script>';
      }
      return {
        changeTheme(theme) { state.themes.push(theme); },
        destroy() { state.destroyed += 1; config.node.replaceChildren(); },
      };
    },
    changeTheme(theme) { state.themes.push(theme); },
    destroy() { state.destroyed += 1; },
  };
  window.dispatchEvent(new Event('REMARK42::ready'));
})();`;

function toNodes(list: MockComment[] = []): unknown[] {
  return list.map(item => ({
    comment: {
      id: item.id,
      text: item.text ?? '',
      orig: item.orig,
      user: { name: item.name, admin: !!item.admin },
      time: item.time,
      ...(item.delete ? { delete: true } : {}),
    },
    replies: toNodes(item.replies),
  }));
}

interface MockOptions {
  comments?: MockComment[];
  findUnavailable?: () => boolean;
  embedUnavailable?: () => boolean;
}

async function mockRemark42(page: Page, options: MockOptions = {}) {
  await page.route(`${REMARK_HOST}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/web/embed.mjs') {
      if (options.embedUnavailable?.()) {
        await route.abort();
        return;
      }
      await route.fulfill({
        status: 200,
        headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/javascript; charset=utf-8' },
        body: mockWidget,
      });
      return;
    }
    if (url.pathname === '/api/v1/find') {
      if (options.findUnavailable?.()) {
        await route.abort();
        return;
      }
      const thread = url.searchParams.get('url') ?? '';
      const comments = thread === THREAD_URL ? options.comments ?? [] : [];
      await route.fulfill({
        status: 200,
        headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ comments: toNodes(comments), info: { count: comments.length } }),
      });
      return;
    }
    await route.abort();
  });
}

function remarkSpy(page: Page) {
  return page.evaluate(() => (window as unknown as { __remark?: RemarkSpy }).__remark);
}

function loaderAsset() {
  const folder = resolve('dist/assets');
  const file = readdirSync(folder).find(name => name.endsWith('.js')
    && readFileSync(join(folder, name), 'utf8').includes('/web/embed.mjs'));
  expect(file).toBeDefined();
  return file!;
}

test('comments stay out of build artifacts and global search', async ({ page }) => {
  const catalog = readBlog(resolve('content'));
  const dist = resolve('dist');
  const loader = loaderAsset();
  const articleHtml = readFileSync(join(dist, 'blog', `${SLUG}.html`), 'utf8');
  expect(articleHtml).toContain(`data-remark-id="${REMARK_ID}"`);
  expect(articleHtml).toContain('Comments need JavaScript.');
  expect(articleHtml).not.toContain('/web/embed.mjs');
  expect(articleHtml).not.toContain('REMARK42::ready');
  expect(articleHtml).not.toMatch(/<script[^>]*comments\.kohsruhe\.com/);
  expect(articleHtml).toMatch(new RegExp(`<link[^>]*rel="preconnect"[^>]*href="${REMARK_HOST}"`));
  expect(readFileSync(join(dist, 'blog.html'), 'utf8')).not.toContain('comments.kohsruhe.com');
  expect(readFileSync(join(dist, 'index.html'), 'utf8')).not.toContain('comments.kohsruhe.com');
  for (const pagePath of ['index.html', 'blog.html', `blog/${SLUG}.html`]) {
    expect(readFileSync(join(dist, pagePath), 'utf8'), pagePath).not.toContain(loader);
  }
  const entryHtml = readFileSync(join(dist, 'index.html'), 'utf8');
  const entryScripts = [...entryHtml.matchAll(/<script[^>]*src="([^"]+)"/g)].map(match => match[1]!);
  for (const src of entryScripts) {
    const code = readFileSync(join(dist, src.replace(/^\//, '')), 'utf8');
    expect(code, src).not.toContain('/web/embed.mjs');
    expect(code, src).not.toContain('REMARK42::ready');
  }

  const indexFiles = readdirSync(dist).filter(name => /^blog-search-[0-9a-f]+\.json$/.test(name));
  expect(indexFiles).toHaveLength(1);
  const searchRaw = readFileSync(join(dist, indexFiles[0]!), 'utf8');
  const search = JSON.parse(searchRaw) as Record<string, string>;
  expect(Object.keys(search).sort()).toEqual(catalog.posts.map(post => post.slug).sort());
  expect(search).toEqual(Object.fromEntries(catalog.search));

  const rss = readFileSync(join(dist, 'rss.xml'), 'utf8');
  const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
  for (const text of ['Comments need JavaScript', 'data-remark-id', '/web/embed.mjs', 'REMARK42::ready']) {
    expect(searchRaw, `search index contains ${text}`).not.toContain(text);
    expect(rss, `RSS contains ${text}`).not.toContain(text);
    expect(sitemap, `sitemap contains ${text}`).not.toContain(text);
  }
  expect(rss).not.toContain('comments.kohsruhe.com');
  expect(sitemap).not.toContain('comments.kohsruhe.com');

  const remarkRequests: string[] = [];
  page.on('request', request => {
    if (request.url().startsWith(REMARK_HOST)) remarkRequests.push(request.url());
  });
  const indexResponse = page.waitForResponse(response => /blog-search-[^/]+\.json/.test(response.url()));
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await indexResponse;
  const field = page.getByRole('combobox');
  await field.fill('胎压');
  await expect(page.getByRole('option').first()).toContainText('第一性原理理解 LLM');
  for (const query of ['Comments need JavaScript', 'data-remark-id', '/web/embed.mjs']) {
    await field.fill(query);
    await expect(page.getByRole('option')).toHaveText(['No matches.']);
  }
  expect(remarkRequests).toEqual([]);
});

test('article pages read the thread near the viewport and mount Remark42 only on demand', async ({ page }) => {
  const loader = loaderAsset();
  const remarkRequests: string[] = [];
  const scriptRequests: string[] = [];
  page.on('request', request => {
    if (request.url().startsWith(REMARK_HOST)) remarkRequests.push(request.url());
    if (request.url().endsWith(`/${loader}`)) scriptRequests.push(request.url());
  });
  await mockRemark42(page);

  await page.goto('/blog');
  await expect(page.locator('.feed .entry').first()).toBeVisible();
  expect(remarkRequests).toEqual([]);
  expect(scriptRequests).toEqual([]);

  await page.goto(`/blog/${SLUG}?utm_source=test#section-1`);
  const comments = page.locator('.comments');
  const mount = page.locator('.comments-root');
  await expect(mount).toHaveAttribute('data-remark-id', REMARK_ID);
  await expect(mount).toBeHidden();
  await expect(page.locator('.comments-fallback')).toHaveCount(0);
  expect(remarkRequests).toEqual([]);

  await comments.scrollIntoViewIfNeeded();
  await expect(comments.locator('.comments-status')).toHaveText('No comments yet.');
  expect(remarkRequests).toEqual([findUrl(THREAD_URL)]);
  await expect(mount).toBeHidden();

  await comments.getByRole('button', { name: 'Write a comment' }).click();
  await expect(mount.locator('iframe.remark42-mock')).toBeVisible();
  expect(scriptRequests.length).toBeGreaterThan(0);
  expect(remarkRequests).toEqual([findUrl(THREAD_URL), `${REMARK_HOST}/web/embed.mjs`]);
  expect(await page.locator('#remark42').count()).toBe(0);

  const spy = await remarkSpy(page);
  expect(spy?.created).toHaveLength(1);
  expect(spy?.created[0]).toMatchObject({
    url: THREAD_URL,
    siteId: 'kohsruhe',
    host: REMARK_HOST,
    theme: 'light',
    pageTitle: '从 Cusdis 到 Remark42：博客评论系统迁移记',
    remarkId: REMARK_ID,
    id: '',
  });
  expect(spy?.created[0].customProperties).toMatchObject({
    '--primary-background-color': '245, 242, 233',
    '--primary-text-color': '25, 25, 29',
    '--line-color': '213, 207, 194',
    '--font-family': expect.stringContaining('IBM Plex Sans'),
  });
  expect(spy?.created[0].customPropertiesDark).toMatchObject({
    '--primary-background-color': '20, 20, 20',
    '--primary-text-color': '238, 234, 224',
    '--line-color': '67, 65, 60',
    '--font-family': expect.stringContaining('IBM Plex Sans'),
  });

  await page.getByRole('link', { name: '← Back to Blog' }).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect.poll(async () => (await remarkSpy(page))?.destroyed).toBeGreaterThanOrEqual(1);

  const another = 'weekly-13';
  await page.locator(`.feed [data-post="${another}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/blog/${another}$`));
  const nextComments = page.locator('.comments');
  await expect(page.locator('.comments-root')).toHaveAttribute('data-remark-id', `blog/${another}`);
  await nextComments.scrollIntoViewIfNeeded();
  await expect(nextComments.locator('.comments-status')).toHaveText('No comments yet.');
  await nextComments.getByRole('button', { name: 'Write a comment' }).click();
  await expect(page.locator('.comments-root iframe.remark42-mock')).toBeVisible();
  const next = await remarkSpy(page);
  expect(next?.created).toHaveLength(2);
  expect(next?.created[1]).toMatchObject({
    url: `https://kohsruhe.com/blog/${another}`,
    siteId: 'kohsruhe',
    host: REMARK_HOST,
    remarkId: `blog/${another}`,
  });
  expect(remarkRequests).toEqual([
    findUrl(THREAD_URL),
    `${REMARK_HOST}/web/embed.mjs`,
    findUrl(`https://kohsruhe.com/blog/${another}`),
  ]);
});

test('article pages render the thread returned by the public Remark42 API', async ({ page }) => {
  const fixture: MockComment[] = [
    {
      id: 'c1',
      name: 'Ada',
      time: '2026-12-20T12:00:00Z',
      orig: 'First **note**',
      text: '<p>First <strong>note</strong></p>',
      replies: [
        { id: 'c2', name: 'Koh', admin: true, time: '2026-12-21T12:00:00Z', orig: 'A reply', text: '<p>A reply</p>' },
      ],
    },
    {
      id: 'c3',
      name: 'Removed',
      time: '2026-12-19T12:00:00Z',
      orig: 'Gone',
      text: '<p>Gone</p>',
      delete: true,
      replies: [
        { id: 'c4', name: 'Bob', time: '2026-12-19T13:00:00Z', orig: 'Still readable', text: '<p>Still readable</p>' },
      ],
    },
    { id: 'c5', name: 'Quiet', time: '2026-12-18T12:00:00Z', orig: 'Deleted leaf', text: '<p>Deleted leaf</p>', delete: true },
  ];
  await mockRemark42(page, { comments: fixture });
  await page.goto(`/blog/${SLUG}`);
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  const items = comments.locator('.comment-item');
  await expect(comments.getByRole('heading', { name: 'Comments · 3' })).toBeVisible();
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toHaveAttribute('id', 'comment-c1');
  await expect(items.nth(1)).toHaveAttribute('id', 'comment-c2');
  await expect(items.nth(2)).toHaveAttribute('id', 'comment-c4');
  await expect(items.nth(0)).toContainText('Ada');
  await expect(items.nth(0)).toContainText('2026-12-20');
  await expect(items.nth(0).locator('.comment-body')).toContainText('First note');
  await expect(items.nth(1)).toContainText('Koh');
  await expect(items.nth(1).locator('.comment-admin')).toHaveText('Admin');
  await expect(items.nth(1)).toContainText('A reply');
  await expect(items.nth(1)).toHaveClass(/\bnested\b/);
  await expect(items.nth(2)).toContainText('Bob');
  await expect(items.nth(2)).toContainText('Still readable');
  await expect(items.nth(2)).not.toHaveClass(/\bnested\b/);
  await expect(comments).not.toContainText('Gone');
  await expect(comments).not.toContainText('Deleted leaf');
});

test('comments without orig fall back to plain text from the HTML field, or a visible notice', async ({ page }) => {
  const fixture: MockComment[] = [
    {
      id: 'f1',
      name: 'Legacy',
      time: '2026-12-20T12:00:00Z',
      text: '<p>Legacy <strong>HTML</strong><br>line two &amp; more</p>',
    },
    { id: 'f2', name: 'Blank', time: '2026-12-19T12:00:00Z', text: '<p> </p>' },
  ];
  await mockRemark42(page, { comments: fixture });
  await page.goto(`/blog/${SLUG}`);
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  const items = comments.locator('.comment-item');
  await expect(items).toHaveCount(2);
  const legacyBody = items.nth(0).locator('.comment-body');
  await expect(legacyBody).toContainText('Legacy HTML');
  await expect(legacyBody).toContainText('line two & more');
  expect(await legacyBody.locator('strong').count()).toBe(0);
  await expect(items.nth(1).locator('.comment-body')).toHaveText('Comment content is unavailable.');
});

test('comments render site-safe Markdown and never inject the instance HTML', async ({ page }) => {
  const fixture: MockComment[] = [
    {
      id: 'x1',
      name: 'Mallory',
      time: '2026-12-20T12:00:00Z',
      orig: [
        '<script>window.__pwned = true</script>',
        '',
        '<img src=x onerror="window.__pwned = true">',
        '',
        '[bad](javascript:window.__pwned=true) and [good](https://example.com/a?b=1)',
        '',
        '![tracker](https://evil.example/pixel.png)',
        '',
        '```js',
        'const answer = 42',
        '```',
      ].join('\n'),
      text: '<p>HTML from the instance is ignored</p><img src=x onerror="window.__pwned = true">',
    },
  ];
  await mockRemark42(page, { comments: fixture });
  await page.goto(`/blog/${SLUG}`);
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  const item = comments.locator('.comment-item');
  await expect(item).toHaveCount(1);
  const body = item.locator('.comment-body');
  // Raw HTML in the Markdown is shown as text, and the instance's HTML field is not used.
  await expect(body).toContainText('<script>window.__pwned = true</script>');
  await expect(body).toContainText('<img src=x onerror=');
  await expect(body).not.toContainText('HTML from the instance is ignored');
  expect(await body.locator('script, img, iframe, object, embed').count()).toBe(0);
  expect(await body.locator('[onerror], [onclick], [onload]').count()).toBe(0);
  const hrefs = await body.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href')));
  expect(hrefs.some(href => /^javascript:/i.test(href ?? ''))).toBe(false);
  const good = body.locator('a', { hasText: 'good' });
  await expect(good).toHaveAttribute('href', 'https://example.com/a?b=1');
  await expect(good).toHaveAttribute('rel', 'noopener noreferrer ugc nofollow');
  await expect(good).toHaveAttribute('target', '_blank');
  const tracker = body.locator('a', { hasText: 'tracker' });
  await expect(tracker).toHaveAttribute('href', 'https://evil.example/pixel.png');
  await expect(tracker).toHaveAttribute('rel', 'noopener noreferrer ugc nofollow');
  await expect(tracker).toHaveAttribute('target', '_blank');
  expect(await body.locator('img').count()).toBe(0);
  // Markdown formatting still renders: bold and a highlighted code block.
  await expect(body.locator('pre code')).toContainText('const answer = 42');
  expect(await page.evaluate(() => (window as unknown as { __pwned?: boolean }).__pwned)).toBeUndefined();
});

test('the read list is replaced by the Remark42 embed, which renders its own list and form', async ({ page }) => {
  const fixture: MockComment[] = [
    { id: 'k1', name: 'Ada', time: '2026-12-20T12:00:00Z', orig: 'First **note**' },
    { id: 'k2', name: 'Bob', time: '2026-12-19T12:00:00Z', orig: 'Second note' },
  ];
  await mockRemark42(page, { comments: fixture });
  await page.goto(`/blog/${SLUG}`);
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  const items = comments.locator('.comment-item');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0).locator('.comment-body strong')).toHaveText('note');
  await comments.getByRole('button', { name: 'Write a comment' }).click();
  await expect(comments.getByRole('heading', { name: 'Comments · 2' })).toBeVisible();
  const frame = comments.locator('.comments-root iframe.remark42-mock');
  await expect(frame).toBeVisible();
  await expect(items).toHaveCount(0);
  await expect(comments.locator('.comment-list')).toHaveCount(0);
  await expect(comments.locator('.comments-status')).toHaveCount(0);
  await expect(comments.getByRole('button', { name: 'Write a comment' })).toHaveCount(0);
  await expect(comments.getByRole('button', { name: 'Close editor' })).toBeVisible();
});

test('closing the editor destroys Remark42 and reloads the thread with new comments', async ({ page }) => {
  const fixture: MockComment[] = [
    { id: 'r1', name: 'Ada', time: '2026-12-20T12:00:00Z', orig: 'First **note**' },
  ];
  await mockRemark42(page, { comments: fixture });
  await page.goto(`/blog/${SLUG}`);
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  await expect(comments.getByRole('heading', { name: 'Comments · 1' })).toBeVisible();
  await expect(comments.locator('.comment-item')).toHaveCount(1);

  await comments.getByRole('button', { name: 'Write a comment' }).click();
  await expect(comments.locator('iframe.remark42-mock')).toBeVisible();
  fixture.push({ id: 'r2', name: 'Bob', time: '2026-12-21T12:00:00Z', orig: 'Fresh comment' });

  await comments.getByRole('button', { name: 'Close editor' }).click();
  await expect(comments.locator('iframe.remark42-mock')).toHaveCount(0);
  await expect(comments.getByRole('heading', { name: 'Comments · 2' })).toBeVisible();
  await expect(comments.locator('.comment-item')).toHaveCount(2);
  await expect(comments.locator('#comment-r2')).toContainText('Fresh comment');
  await expect(comments.getByRole('button', { name: 'Close editor' })).toHaveCount(0);
  await expect(comments.getByRole('button', { name: 'Write a comment' })).toBeVisible();
  const spy = await remarkSpy(page);
  expect(spy?.destroyed).toBeGreaterThanOrEqual(1);
  expect(spy?.created).toHaveLength(1);
});

test('comment anchors let deep links land on the matching comment', async ({ page }) => {
  const fixture: MockComment[] = [
    { id: 'a1', name: 'Ada', time: '2026-12-20T12:00:00Z', orig: 'Top note' },
    { id: 'a2', name: 'Bob', time: '2026-12-19T12:00:00Z', orig: 'Middle note' },
    { id: 'a3', name: 'Cid', time: '2026-12-18T12:00:00Z', orig: 'Linked note' },
  ];
  await mockRemark42(page, { comments: fixture });
  await page.goto(`/blog/${SLUG}#comment-a3`);
  const target = page.locator('#comment-a3');
  await expect(target).toContainText('Linked note');
  await expect(target).toBeInViewport({ ratio: 1 });
  await expect(target).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test('article pages keep readable fallback without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(`/blog/${SLUG}`);
    await expect(page.locator('article h1')).toHaveText('从 Cusdis 到 Remark42：博客评论系统迁移记');
    await expect(page.locator('.prose')).toContainText('博客之前的评论系统');
    await expect(page.getByRole('heading', { name: 'Comments' })).toBeVisible();
    const fallback = page.locator('.comments-fallback');
    await expect(fallback).toBeVisible();
    await expect(fallback).toContainText('Comments need JavaScript.');
    await expect(fallback.getByRole('link', { name: 'permanent link' })).toHaveAttribute('href', THREAD_URL);
    await expect(fallback.getByRole('link', { name: 'comments.kohsruhe.com' }))
      .toHaveAttribute('href', REMARK_HOST);
    await expect(page.locator('script[src*="comments.kohsruhe.com"]')).toHaveCount(0);
  } finally {
    await page.close();
  }
});

test('comments show a status and can retry when Remark42 is unreachable', async ({ page }) => {
  let unavailable = true;
  await mockRemark42(page, { findUnavailable: () => unavailable });
  await page.goto(`/blog/${SLUG}`);
  await expect(page.locator('article h1')).toBeVisible();
  await expect(page.locator('.prose')).toContainText('博客之前的评论系统');
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  const status = comments.locator('.comments-status');
  await expect(status).toContainText('Comments are unavailable right now.');
  await expect(status.getByRole('link', { name: 'comments.kohsruhe.com' })).toHaveAttribute('href', REMARK_HOST);
  await expect(page.locator('.comments-fallback')).toHaveCount(0);
  await expect(page.locator('.comments-root')).toBeHidden();
  await expect(comments.getByRole('button', { name: 'Write a comment' })).toBeVisible();

  unavailable = false;
  await status.getByRole('button', { name: 'Try again' }).click();
  await expect(comments.locator('.comments-status')).toHaveText('No comments yet.');
});

test('a failed thread read still offers the embed for writing', async ({ page }) => {
  await mockRemark42(page, { findUnavailable: () => true });
  await page.goto(`/blog/${SLUG}`);
  await expect(page.locator('article h1')).toBeVisible();
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  await expect(comments.locator('.comments-status')).toContainText('Comments are unavailable right now.');
  await comments.getByRole('button', { name: 'Write a comment' }).click();
  await expect(page.locator('.comments-root iframe.remark42-mock')).toBeVisible();
  await expect(comments.locator('.comments-status')).toHaveCount(0);
});

test('embed failure shows the status and can retry', async ({ page }) => {
  let unavailable = true;
  await mockRemark42(page, { embedUnavailable: () => unavailable });
  await page.goto(`/blog/${SLUG}`);
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  await expect(comments.locator('.comments-status')).toHaveText('No comments yet.');

  await comments.getByRole('button', { name: 'Write a comment' }).click();
  const status = comments.locator('.comments-embed-status');
  await expect(status).toContainText('Comments are unavailable right now.');
  await expect(page.locator('.comments-root')).toBeHidden();
  await expect(comments.locator('.comments-status')).toHaveText('No comments yet.');

  unavailable = false;
  await status.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.comments-root iframe.remark42-mock')).toBeVisible();
  await expect(comments.locator('.comments-embed-status')).toHaveCount(0);
  await expect(comments.locator('.comments-status')).toHaveCount(0);
});

test('a blocked or silent iframe shows the status after the embed timeout and can retry', async ({ page }) => {
  await mockRemark42(page);
  await page.goto(`/blog/${SLUG}`);
  const comments = page.locator('.comments');
  await comments.scrollIntoViewIfNeeded();
  await expect(comments.locator('.comments-status')).toHaveText('No comments yet.');
  await page.evaluate(() => {
    (window as unknown as { __remarkInited?: boolean }).__remarkInited = false;
  });
  await page.clock.install();
  await comments.getByRole('button', { name: 'Write a comment' }).click();
  // A CSP-blocked or cached-error iframe still loads, but never posts inited.
  await expect(page.locator('.comments-root iframe.remark42-mock')).toBeAttached();
  await page.evaluate(() => new Promise<void>((resolve) => {
    window.addEventListener('message', () => resolve(), { once: true });
    window.postMessage({ inited: true }, '*');
  }));
  await page.clock.runFor(20_000);
  const status = comments.locator('.comments-embed-status');
  await expect(status).toContainText('Comments are unavailable right now.');
  await expect(status.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(status.getByRole('link', { name: 'comments.kohsruhe.com' })).toHaveAttribute('href', REMARK_HOST);
  await expect(page.locator('.comments-root')).toBeHidden();
  await expect(page.locator('.comments-root iframe')).toHaveCount(0);
  await expect(comments.locator('.comments-status')).toHaveText('No comments yet.');

  await page.evaluate(() => {
    (window as unknown as { __remarkInited?: boolean }).__remarkInited = true;
  });
  await status.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.comments-root iframe.remark42-mock')).toBeVisible();
  await expect(comments.locator('.comments-embed-status')).toHaveCount(0);
});

test('comments follow day/night mode and fit at 1366px and 390px', async ({ page }) => {
  await mockRemark42(page);
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/blog/${SLUG}`);
    const comments = page.locator('.comments');
    await comments.scrollIntoViewIfNeeded();
    await expect(comments.locator('.comments-status')).toHaveText('No comments yet.');
    await expect(page.locator('.comments-fallback')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const light = await comments.boundingBox();
    expect(light).not.toBeNull();
    expect(light!.x).toBeGreaterThanOrEqual(0);
    expect(light!.x + light!.width).toBeLessThanOrEqual(width + 0.5);
    expect(light!.width).toBeGreaterThan(0);

    await comments.getByRole('button', { name: 'Write a comment' }).click();
    await expect(comments.locator('iframe.remark42-mock')).toBeVisible();

    await page.getByRole('button', { name: 'Night mode' }).click();
    await expect(page.locator('.site')).toHaveClass(/\bnight\b/);
    await expect.poll(async () => (await remarkSpy(page))?.themes.at(-1)).toBe('dark');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const night = await comments.boundingBox();
    expect(night).not.toBeNull();
    expect(night!.x).toBeGreaterThanOrEqual(0);
    expect(night!.x + night!.width).toBeLessThanOrEqual(width + 0.5);

    await page.getByRole('button', { name: 'Night mode' }).click();
    await expect(page.locator('.site')).not.toHaveClass(/\bnight\b/);
    await expect.poll(async () => (await remarkSpy(page))?.themes.at(-1)).toBe('light');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.comments')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
});

const hexToTriplet = (hex: string) => {
  const value = hex.trim().replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => Number.parseInt(value.slice(i, i + 2), 16));
  return `${r}, ${g}, ${b}`;
};

const LIGHT_TOKEN_MAP: Record<string, string> = {
  '--primary-background-color': '--paper',
  '--secondary-background-color': '--well',
  '--primary-text-color': '--ink',
  '--secondary-text-color': '--muted',
  '--lighter-text-color': '--rivet',
  '--deactivated-color': '--rivet',
  '--inverse-text-color': '--well',
  '--line-color': '--line',
  '--line-brighter-color': '--rule',
  '--highlight-color': '--light',
  '--selection-color': '--rule',
  '--ghost-color': '--rule',
  '--primary-color': '--ink',
  '--primary-brighter-color': '--muted',
  '--link-color': '--ink',
  '--link-hover-color': '--muted',
};

const DARK_TOKEN_MAP: Record<string, string> = {
  '--primary-background-color': '--paper',
  '--secondary-background-color': '--well',
  '--primary-text-color': '--ink',
  '--secondary-text-color': '--muted',
  '--lighter-text-color': '--muted',
  '--deactivated-color': '--muted',
  '--line-color': '--line',
  '--line-brighter-color': '--rule',
  '--highlight-color': '--light',
  '--selection-color': '--rule',
  '--ghost-color': '--rule',
};

test('comment theme mirrors the site tokens in both modes', async ({ page }) => {
  const readTokens = (selector: string) => page.evaluate((sel) => {
    const element = document.querySelector(sel);
    if (!element) throw new Error(`missing ${sel}`);
    const style = getComputedStyle(element);
    const tokens: Record<string, string> = {};
    for (const name of ['--paper', '--well', '--ink', '--muted', '--rule', '--line', '--light', '--rivet']) {
      tokens[name] = style.getPropertyValue(name).trim();
    }
    return tokens;
  }, selector);

  await page.goto(`/blog/${SLUG}`);
  await expect(page.locator('article h1')).toBeVisible();
  const light = await readTokens(':root');
  for (const [variable, token] of Object.entries(LIGHT_TOKEN_MAP)) {
    expect(REMARK42_LIGHT_PROPERTIES[variable], variable).toBe(hexToTriplet(light[token]!));
  }

  await page.getByRole('button', { name: 'Night mode' }).click();
  await expect(page.locator('.site')).toHaveClass(/\bnight\b/);
  const dark = await readTokens('.site');
  for (const [variable, token] of Object.entries(DARK_TOKEN_MAP)) {
    expect(REMARK42_DARK_PROPERTIES[variable], variable).toBe(hexToTriplet(dark[token]!));
  }

  // The dark accent must be set explicitly: light values persist into the dark theme otherwise
  expect(REMARK42_DARK_PROPERTIES).toMatchObject({
    '--primary-color': '0, 153, 153',
    '--primary-brighter-color': '0, 170, 170',
    '--inverse-text-color': '255, 255, 255',
    '--link-color': '0, 153, 153',
    '--link-hover-color': '0, 170, 170',
  });
});
