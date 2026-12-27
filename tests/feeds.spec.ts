import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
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
    if (section === 'memos') expect(sitemap, section).not.toContain(`${origin}/${section}`);
    else expect(sitemap, section).toContain(`<loc>${origin}/${section}</loc>`);
  }
  expect(sitemap).toContain(`<loc>${origin}/</loc>`);
  expect(sitemap).not.toContain(`${origin}/memos`);
  for (const post of catalog.posts) {
    expect(sitemap, post.slug).toContain(
      `<url><loc>${origin}/blog/${post.slug}</loc><lastmod>${post.updated ?? post.date}</lastmod></url>`,
    );
  }

  const robots = readFileSync(resolve('dist/robots.txt'), 'utf8');
  expect(robots).toContain('User-agent: *');
  expect(robots).toContain('Allow: /');
  expect(robots).toContain('Sitemap: https://kohsruhe.com/sitemap.xml');
});

test('built posts lazy-load local images with dimensions and remote images without dimensions', () => {
  const local = readFileSync(resolve('dist/blog/weekly-10.html'), 'utf8');
  expect(local).toContain(
    '<img src="/blog-images/weekly-10/home-network.png" alt="Home network topology diagram" loading="lazy" width="1223" height="822">',
  );
  const remote = readFileSync(resolve('dist/blog/chatgpt-api-python.html'), 'utf8');
  expect(remote).toContain(
    '<img src="https://images.kohsruhe.com/2024/chatgpt-api-key.jpg" alt="chatgpt-api-key" loading="lazy">',
  );
  expect(remote).not.toMatch(/<img[^>]*chatgpt-api-key[^>]*(?:width|height)=/);
});

test('weak image alts warn with file and line without blocking the build', ({}, info) => {
  const root = info.outputPath('alt-content');
  mkdirSync(join(root, 'blog', 'images'), { recursive: true });
  writeFileSync(join(root, 'blog', 'images', 'photo.png'), 'not-an-image');
  writeFileSync(join(root, 'blog', 'weak.md'), [
    '---', 'slug: weak', 'title: Weak', 'date: 2026-01-01',
    'tags: [example]', 'excerpt: Sample', 'status: public', '---',
    '![ ](images/photo.png)', '', '![123](images/photo.png)', '',
    '![photo](images/photo.png)', '', '![photo.png](images/photo.png)', '',
    '![good alt](images/photo.png)',
  ].join('\n'));
  const warnings: string[] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]) => { warnings.push(args.join(' ')); };
  try {
    expect(() => readBlog(root)).not.toThrow();
  } finally {
    console.warn = original;
  }
  expect(warnings).toHaveLength(4);
  expect(warnings[0]).toContain('weak.md:9 (empty)');
  expect(warnings[1]).toContain('weak.md:11 (numeric)');
  expect(warnings[2]).toContain('weak.md:13 (matches filename)');
  expect(warnings[3]).toContain('weak.md:15 (matches filename)');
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
