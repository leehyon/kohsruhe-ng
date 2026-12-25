import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

import { readBlog } from '../scripts/blog';
import { resolveSiteOrigin } from '../scripts/site-origin';

test('built RSS links only public Blog posts while sections stay in the sitemap', () => {
  const origin = resolveSiteOrigin();
  const catalog = readBlog(resolve('content'));
  const rss = readFileSync(resolve('dist/rss.xml'), 'utf8');
  const sitemap = readFileSync(resolve('dist/sitemap.xml'), 'utf8');

  const items = [...rss.matchAll(/<item>[\s\S]*?<\/item>/g)].map(match => match[0]);
  const itemLinks = items.map(item => /<link>([^<]*)<\/link>/.exec(item)?.[1] ?? '');
  expect(itemLinks).toHaveLength(catalog.posts.length);

  const publicSlugs = new Set(catalog.posts.map(post => post.slug));
  for (const link of itemLinks) {
    const url = new URL(link);
    expect(url.origin, link).toBe(origin);
    const slug = /^\/blog\/([^/]+)$/.exec(url.pathname)?.[1];
    expect(slug, link).toBeDefined();
    expect(publicSlugs.has(slug!), link).toBe(true);
  }
  expect(new Set(itemLinks)).toEqual(new Set(catalog.posts.map(post => `${origin}/blog/${post.slug}`)));

  const allLinks = [...rss.matchAll(/<link>([^<]*)<\/link>/g)].map(match => match[1]);
  expect(allLinks.filter(link => !itemLinks.includes(link!))).toEqual([`${origin}/blog`]);
  expect(rss).not.toContain(`<link>${origin}/</link>`);

  for (const section of ['memos', 'photos', 'media', 'bookmarks', 'lab']) {
    expect(rss, section).not.toContain(`${origin}/${section}`);
    expect(sitemap, section).toContain(`<loc>${origin}/${section}</loc>`);
  }
  expect(sitemap).toContain(`<loc>${origin}/</loc>`);
});

test('built Blog archive omits numbering while home Latest posts keep numbers and dates', () => {
  const blog = readFileSync(resolve('dist/blog.html'), 'utf8');
  expect(blog).not.toContain('dated=""');
  expect(blog).not.toContain('class="feed numbered"');
  expect(blog).not.toContain('<span>No.</span>');

  const home = readFileSync(resolve('dist/index.html'), 'utf8');
  expect(home).toContain('class="feed numbered"');
  expect(home).toContain('<span>No.</span>');
  expect(home).toMatch(/<span class="meta">\d+<\/span><time class="meta" datetime="\d{4}-\d{2}-\d{2}">/);
});
