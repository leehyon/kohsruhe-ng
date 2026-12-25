import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

import { readBlog } from '../scripts/blog';

const REMARK_HOST = 'https://comments.kohsruhe.com';
const SLUG = 'cusdis-to-remark42';
const REMARK_ID = `blog/${SLUG}`;
const THREAD_URL = `https://kohsruhe.com/blog/${SLUG}`;

interface RemarkSpy {
  created: Array<{
    url: string;
    siteId: string;
    host: string;
    theme: string;
    pageTitle: string;
    remarkId: string | null;
    id: string | null;
  }>;
  themes: string[];
  destroyed: number;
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
      });
      const frame = document.createElement('iframe');
      frame.className = 'remark42-mock';
      frame.title = 'Comments';
      frame.style.cssText = 'display:block;width:100%;height:160px;border:1px solid currentColor;';
      config.node.replaceChildren(frame);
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

async function mockRemark42(page: Page) {
  await page.route(`${REMARK_HOST}/**`, async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/web/embed.mjs') {
      await route.fulfill({
        status: 200,
        headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/javascript; charset=utf-8' },
        body: mockWidget,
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

test('article pages lazy-load Remark42 with explicit data-remark-id and stable thread URLs', async ({ page }) => {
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
  const mount = page.locator('.comments-root');
  await expect(page.locator('.comments-root iframe.remark42-mock')).toBeVisible();
  await expect(mount).toHaveAttribute('data-remark-id', REMARK_ID);
  await expect(page.locator('.comments-fallback')).toHaveCount(0);
  expect(scriptRequests.length).toBeGreaterThan(0);
  expect(remarkRequests).toEqual([`${REMARK_HOST}/web/embed.mjs`]);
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

  await page.getByRole('link', { name: '← Back to Blog' }).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect.poll(async () => (await remarkSpy(page))?.destroyed).toBeGreaterThanOrEqual(1);

  const another = 'weekly-13';
  await page.locator(`.feed [data-post="${another}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/blog/${another}$`));
  await expect(page.locator('.comments-root iframe.remark42-mock')).toBeVisible();
  const next = await remarkSpy(page);
  expect(next?.created).toHaveLength(2);
  expect(next?.created[1]).toMatchObject({
    url: `https://kohsruhe.com/blog/${another}`,
    siteId: 'kohsruhe',
    host: REMARK_HOST,
    remarkId: `blog/${another}`,
  });
  await expect(page.locator('.comments-root')).toHaveAttribute('data-remark-id', `blog/${another}`);
  await expect(page.locator('.comments-fallback')).toHaveCount(0);
  expect(remarkRequests).toEqual([`${REMARK_HOST}/web/embed.mjs`]);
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

test('comments show a fallback status when Remark42 is unreachable', async ({ page }) => {
  await page.route(`${REMARK_HOST}/**`, route => route.abort());
  await page.goto(`/blog/${SLUG}`);
  await expect(page.locator('article h1')).toBeVisible();
  await expect(page.locator('.prose')).toContainText('博客之前的评论系统');
  await expect(page.locator('.comments-fallback')).toBeVisible();
  await expect(page.locator('.comments-fallback')).toContainText('Comments need JavaScript.');
  await expect(page.locator('.comments-status')).toContainText('Comments are unavailable right now.');
  await expect(page.locator('.comments-status').getByRole('link', { name: 'comments.kohsruhe.com' }))
    .toHaveAttribute('href', REMARK_HOST);
});

test('comments follow day/night mode and fit at 1366px and 390px', async ({ page }) => {
  await mockRemark42(page);
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/blog/${SLUG}`);
    await expect(page.locator('.comments-root iframe.remark42-mock')).toBeVisible();
    await expect(page.locator('.comments-fallback')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.comments').scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const light = await page.locator('.comments').boundingBox();
    expect(light).not.toBeNull();
    expect(light!.x).toBeGreaterThanOrEqual(0);
    expect(light!.x + light!.width).toBeLessThanOrEqual(width + 0.5);
    expect(light!.width).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Switch to night mode' }).click();
    await expect(page.locator('.site')).toHaveClass(/\bnight\b/);
    await expect.poll(async () => (await remarkSpy(page))?.themes.at(-1)).toBe('dark');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const night = await page.locator('.comments').boundingBox();
    expect(night).not.toBeNull();
    expect(night!.x).toBeGreaterThanOrEqual(0);
    expect(night!.x + night!.width).toBeLessThanOrEqual(width + 0.5);

    await page.getByRole('button', { name: 'Switch to day mode' }).click();
    await expect(page.locator('.site')).not.toHaveClass(/\bnight\b/);
    await expect.poll(async () => (await remarkSpy(page))?.themes.at(-1)).toBe('light');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.comments')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
});
