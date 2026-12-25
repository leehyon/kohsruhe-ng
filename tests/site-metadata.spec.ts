import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

import { readBlog } from '../scripts/blog';
import { DEFAULT_SITE_ORIGIN, resolveSiteOrigin } from '../scripts/site-origin';
import { buildPageHead, pagePath } from '../src/page-meta';
import { tagPath } from '../src/post';

test.use({ javaScriptEnabled: false });

const metaContent = (head: ReturnType<typeof buildPageHead>, key: string) =>
  head.meta.find(item => ('property' in item ? item.property : item.name) === key)?.content;

const linkHref = (head: ReturnType<typeof buildPageHead>, rel: string) =>
  head.link.find(item => item.rel === rel)?.href;

test('SITE_URL resolves to a single validated HTTP(S) origin', () => {
  const previous = process.env.SITE_URL;
  try {
    delete process.env.SITE_URL;
    expect(DEFAULT_SITE_ORIGIN).toBe('http://127.0.0.1:4173');
    expect(resolveSiteOrigin()).toBe(DEFAULT_SITE_ORIGIN);
    process.env.SITE_URL = 'https://example.test/';
    expect(resolveSiteOrigin()).toBe('https://example.test');
    expect(resolveSiteOrigin('http://localhost:8080')).toBe('http://localhost:8080');
    expect(resolveSiteOrigin('https://[::1]:8443/')).toBe('https://[::1]:8443');
  } finally {
    if (previous === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previous;
  }
  for (const value of [
    '', 'not-a-url', 'ftp://example.test', 'https://user:pass@example.test',
    'https://example.test/path', 'https://example.test/?q=1', 'https://example.test/#x',
    'https://example.test/sub/..', 'https://example.test/.', 'https://example.test/%2e',
    'https://example.test\\sub\\..', 'https://example.test//', 'https://example.test:65536',
  ]) {
    expect(() => resolveSiteOrigin(value), value).toThrow(/SITE_URL/);
  }
});

test('page head builds stable canonical and Open Graph metadata for synthetic origins', () => {
  const origin = 'https://release-check.example.test';
  const home = buildPageHead({ channel: 'home', path: '/' }, origin);
  expect(home.title).toBe('Home · Kohsruhe');
  expect(home.canonical).toBe(`${origin}/`);
  expect(home.image).toBe(`${origin}/avatar.webp`);
  expect(metaContent(home, 'description')).toBe("Kohsruhe, my journal from five cities I've called home.");
  expect(metaContent(home, 'og:title')).toBe('Home · Kohsruhe');
  expect(metaContent(home, 'og:url')).toBe(`${origin}/`);
  expect(metaContent(home, 'og:image')).toBe(`${origin}/avatar.webp`);
  expect(linkHref(home, 'canonical')).toBe(`${origin}/`);
  expect(linkHref(home, 'alternate')).toBe(`${origin}/rss.xml`);

  const about = buildPageHead({ channel: 'about', path: '/#whoami' }, origin);
  expect(about.title).toBe('About · Kohsruhe');
  expect(about.canonical).toBe(`${origin}/`);
  expect(metaContent(about, 'og:url')).toBe(`${origin}/`);

  const post = buildPageHead({
    channel: 'blog', path: '/blog/first-note?ref=feed#section-2',
    post: { title: '第一篇笔记', excerpt: '独立摘要' },
  }, origin);
  expect(post.title).toBe('第一篇笔记 · Kohsruhe');
  expect(post.canonical).toBe(`${origin}/blog/first-note`);
  expect(metaContent(post, 'og:title')).toBe('第一篇笔记 · Kohsruhe');
  expect(metaContent(post, 'description')).toBe('独立摘要');

  const tag = buildPageHead({ channel: 'blog', path: tagPath('coding'), tag: 'coding' }, origin);
  expect(tag.title).toBe('#coding · Blog · Kohsruhe');
  expect(tag.canonical).toBe(`${origin}/blog/tag/coding`);
  expect(metaContent(tag, 'description')).toBe('Kohsruhe 中标记为「coding」的文章。');

  const album = buildPageHead({
    channel: 'photos', path: '/photos/trip', album: { title: 'Trip', description: 'Two days' },
  }, origin);
  expect(album.title).toBe('Trip · Photos · Kohsruhe');
  expect(album.canonical).toBe(`${origin}/photos/trip`);
  expect(metaContent(album, 'description')).toBe('Two days');

  const photoTag = buildPageHead({
    channel: 'photos', path: '/photos/tag/street', photoTag: 'street',
  }, origin);
  expect(photoTag.title).toBe('#street · Photos · Kohsruhe');
  expect(metaContent(photoTag, 'description')).toBe('Kohsruhe 摄影集 · #street');

  const media = buildPageHead({ channel: 'media', path: '/media' }, origin);
  expect(media.title).toBe('Media · Kohsruhe');
  expect(pagePath('/media/?view=gallery')).toBe('/media');
});

test('prerendered pages carry one canonical, matching og:url and stable share titles', async ({ page, request }) => {
  const origin = resolveSiteOrigin();
  const catalog = readBlog(resolve('content'));
  const post = catalog.posts[0];
  if (!post) throw new Error('Expected at least one public post');
  const tag = catalog.posts.flatMap(entry => entry.tags)[0];
  if (!tag) throw new Error('Expected at least one public tag');
  const pages = [
    { path: '/', title: 'Home · Kohsruhe' },
    { path: `/blog/${post.slug}`, title: `${post.title} · Kohsruhe` },
    { path: tagPath(tag), title: `#${tag} · Blog · Kohsruhe` },
    { path: '/media', title: 'Media · Kohsruhe' },
  ];
  for (const { path, title } of pages) {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.status(), path).toBe(200);
    const canonical = page.locator('head link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute('href', `${origin}${path}`);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute('content', title);
    await expect(page.locator('head meta[property="og:url"]')).toHaveAttribute('content', `${origin}${path}`);
    await expect(page.locator('head meta[property="og:image"]')).toHaveAttribute('content', `${origin}/avatar.webp`);
    await expect(page.locator('head link[rel="alternate"][type="application/rss+xml"]'))
      .toHaveAttribute('href', `${origin}/rss.xml`);
  }
  const image = await request.get('/avatar.webp');
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toBe('image/webp');
});

test('static 404 page and Cloudflare asset routing avoid a SPA fallback', () => {
  const page = readFileSync(resolve('public/404.html'), 'utf8');
  expect(page).not.toMatch(/<script/i);
  expect(page).toContain('404 · Page not found');
  expect(page).toContain('这条地址不存在，或内容已经移动。');
  expect(page).toContain('noindex');
  expect(page).toMatch(/<a[^>]*href="\/"[^>]*>← Back to Kohsruhe home<\/a>/);
  const built = resolve('dist/404.html');
  expect(existsSync(built)).toBe(true);
  expect(readFileSync(built, 'utf8')).toBe(page);

  const config = JSON.parse(
    readFileSync(resolve('wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''),
  );
  expect(config.assets.directory).toBe('./dist');
  expect(config.assets.not_found_handling).toBe('404-page');
  expect(config.assets.run_worker_first).toEqual(['/api/*', '/_AMapService/*']);
});
