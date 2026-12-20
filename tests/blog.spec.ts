import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { build } from 'vite';
import { blog, readBlog } from '../scripts/blog';

function fixture(root: string) {
  mkdirSync(join(root, 'posts'), { recursive: true });
  return (file: string, slug: string, status = 'public', date = '2026-01-01', body = 'Body') => {
    writeFileSync(join(root, 'posts', file), `---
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
  post('b.md', 'newer', 'public', '2026-01-02', '![missing](photo.png)');
  expect(() => readBlog(root)).toThrow('missing image');
});

test('only public metadata, lazy bodies and referenced images reach Vite output', async ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  for (const status of ['private', 'draft', 'public']) {
    const slug = `${status}-marker`;
    const folder = join(root, 'images', slug);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'photo.png'), `${slug}-image`);
    writeFileSync(join(folder, 'unused.png'), 'unused-marker');
    post(`${slug}.md`, slug, status, '2026-01-01', `**${slug}-body** ![example](photo.png)`);
  }
  writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.js"></script>');
  writeFileSync(join(root, 'main.js'), "import { posts } from 'virtual:blog'; console.log(posts);");
  const result = await build({
    root, plugins: [blog(root)], configFile: false, logLevel: 'error', build: { write: false },
  });
  if (Array.isArray(result) || !('output' in result)) throw new Error('Expected a single Vite build');
  const files = result.output.map(file => `${file.fileName}: ${file.type === 'asset' ? file.source : file.code}`);
  const output = files.join('\n');
  expect(output).not.toMatch(/(?:draft|private|unused)-marker/);
  expect(output).toContain('blog-images/public-marker/photo.png: public-marker-image');
  expect(output).toContain('<strong>public-marker-body</strong>');
  const entry = result.output.find(file => file.type === 'chunk' && file.isEntry);
  expect(entry?.type === 'chunk' && entry.code).toContain('public-marker');
  expect(entry?.type === 'chunk' && entry.code).not.toContain('public-marker-body');
});
