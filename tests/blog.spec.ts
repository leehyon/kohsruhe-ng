import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { build } from 'vite';
import { blog, readBlog } from '../scripts/blog';
import { BOOKMARKS } from '../src/bookmarks';

function fixture(root: string) {
  mkdirSync(join(root, 'blog'), { recursive: true });
  return (file: string, slug: string, status = 'public', date = '2026-01-01', body = 'Body') => {
    writeFileSync(join(root, 'blog', file), `---
slug: ${slug}
title: ${slug}
date: ${date}
kind: Notes
tags: [example]
excerpt: Sample
status: ${status}
---
${body}`);
  };
}

test('catalog identity survives insertion; invalid publishing data stops the build', ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  post('a.md', 'original');
  post('b.md', 'newer', 'public', '2026-01-02');
  expect(readBlog(root).posts.map(item => item.slug)).toEqual(['newer', 'original']);
  post('b.md', 'original');
  expect(() => readBlog(root)).toThrow('duplicate slug');
  post('b.md', 'newer', 'public', '2026-02-29');
  expect(() => readBlog(root)).toThrow('invalid date');
  post('b.md', 'newer', '');
  expect(() => readBlog(root)).toThrow('status');
  post('b.md', 'newer', 'public', '2026-01-02', '![missing](images/photo.png)');
  expect(() => readBlog(root)).toThrow('missing image');
});

test('only the configured HTTPS image origin and flat local paths are allowed', ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  for (const src of [
    'http://images.kohsruhe.com/photo.png',
    'https://example.com/photo.png',
    'blob:https://images.kohsruhe.com/photo.png',
    'images/nested/photo.png',
  ]) {
    post('a.md', 'original', 'public', '2026-01-01', `![](${src})`);
    expect(() => readBlog(root)).toThrow(`a.md: invalid image ${src}`);
  }
});

test('only public metadata, lazy bodies and referenced images reach Vite output', async ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  const folder = join(root, 'blog', 'images');
  mkdirSync(folder);
  writeFileSync(join(folder, 'unused.png'), 'unused-marker');
  for (const status of ['private', 'draft', 'public']) {
    const slug = `${status}-marker`;
    writeFileSync(join(folder, `${slug}.png`), `${slug}-image`);
    post(`${slug}.md`, slug, status, '2026-01-01', `**${slug}-body** ![example](images/${slug}.png)`);
  }
  const remote = 'https://images.kohsruhe.com/blog/remote.webp';
  post('shared.md', 'shared', 'public', '2026-01-01', `![shared](images/public-marker.png) ![remote](${remote})`);
  writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.js"></script>');
  writeFileSync(join(root, 'main.js'), "import { posts } from 'virtual:blog'; console.log(posts, import('virtual:blog-search'));");
  const result = await build({
    root, plugins: [blog(root)], configFile: false, logLevel: 'error', build: { write: false },
  });
  if (Array.isArray(result) || !('output' in result)) throw new Error('Expected a single Vite build');
  const files = result.output.map(file => `${file.fileName}: ${file.type === 'asset' ? file.source : file.code}`);
  const output = files.join('\n');
  expect(output).not.toMatch(/(?:draft|private|unused)-marker/);
  expect(output).toContain('blog-images/public-marker/public-marker.png: public-marker-image');
  expect(output).toContain('blog-images/shared/public-marker.png: public-marker-image');
  expect(output).toContain(`src="${remote}"`);
  expect(result.output.some(file => file.type === 'asset' && file.fileName.endsWith('remote.webp'))).toBe(false);
  expect(output).toContain('<strong>public-marker-body</strong>');
  const entry = result.output.find(file => file.type === 'chunk' && file.isEntry);
  expect(entry?.type === 'chunk' && entry.code).toContain('public-marker');
  expect(entry?.type === 'chunk' && entry.code).not.toContain('public-marker-body');
  expect(files.find(file => file.startsWith('rss.xml:'))).toContain('/blog/public-marker</link>');
  expect(files.find(file => file.startsWith('sitemap.xml:'))).toContain('/blog/public-marker</loc>');
  expect(files.find(file => file.includes('blog-search') && file.includes('public-marker-body'))).toBeDefined();
});

test('body search opens a readable post with mobile anchors and static tag archives', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/blog');
  await page.keyboard.press('Control+k');
  const field = page.getByRole('combobox');
  await field.fill('胎压');
  await expect(page.getByRole('option').first()).toContainText('第一性原理理解 LLM');
  await field.press('Enter');
  await expect(page.locator('.footnotes li')).toHaveCount(5);
  await page.locator('.toc').getByText('从 RNN 到 Transformer').click();
  await expect(page.locator('#section-2')).toBeInViewport();
  await page.reload();
  await expect(page.locator('#section-2')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.locator('.tags').getByText('#llm').click();
  await expect(page).toHaveURL(/\/blog\/tag\/llm$/);
  await expect(page.locator('.entry')).toHaveCount(2);
  await expect(page).toHaveTitle('#llm · Blog · Kohsruhe');
  await page.reload();
  await expect(page.locator('.entry')).toHaveCount(2);
});

test('bookmark search targets the matching static entry', async ({ page }) => {
  test.skip(!BOOKMARKS.length, 'No bookmarks in snapshot');
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill(BOOKMARKS[0].tldr || BOOKMARKS[0].title);
  await page.getByRole('option').filter({ hasText: BOOKMARKS[0].title }).first().click();
  await expect(page.locator('#bookmark-0')).toBeFocused();
});
