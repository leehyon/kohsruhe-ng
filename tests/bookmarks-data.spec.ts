import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { createSnapshot, runBookmarksRefresh, SOURCE_URL } from '../scripts/bookmarks-refresh.mjs';
import { bookmarkId } from '../src/bookmarks';

const record = (title: string, date = '2026-12-18') => ({
  title,
  url: `https://example.com/${encodeURIComponent(title)}`,
  date,
  tldr: '这是一条摘要。',
  summary: '202612/summary.md',
  tags: ['reading'],
});

test('bookmark anchor ids follow URLs and survive a new entry at the top of the list', () => {
  const existing = Array.from({ length: 5 }, (_, index) => `https://example.com/entry-${index}`);
  const inserted = ['https://example.com/new-entry', ...existing];
  expect(inserted.map(bookmarkId).slice(1)).toEqual(existing.map(bookmarkId));
  expect(new Set(inserted.map(bookmarkId)).size).toBe(inserted.length);
});

test('snapshot keeps the source order and up to 20 summaries without a date cutoff', () => {
  const records = [
    { ...record('first'), tldr: '' },
    record('second on the same date'),
    ...Array.from({ length: 19 }, (_, index) => record(`older-${index}`, '2026-01-01')),
  ];
  const entries = createSnapshot(records);
  expect(entries.map(({ title }) => title)).toEqual(records.slice(0, 20).map(({ title }) => title));
  expect(entries[0].tldr).toBe('');
  expect(entries[19]).toEqual({
    title: 'older-17',
    url: 'https://example.com/older-17',
    date: '2026-01-01',
    tldr: '这是一条摘要。',
  });
  expect(createSnapshot([])).toEqual([]);
  expect(() => createSnapshot([record('invalid date', '2026-02-30')])).toThrow('Bookmark 1');
  expect(() => createSnapshot([{ ...record('invalid URL'), url: 'javascript:void(0)' }])).toThrow('Bookmark 1');
});

test('an unavailable or malformed latest.json leaves the previous snapshot intact', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bookmarks-refresh-'));
  const outputPath = join(directory, 'bookmarks-data.ts');
  try {
    await writeFile(outputPath, 'previous snapshot', 'utf8');
    for (const [response, error] of [
      [new Response(null, { status: 503 }), 'returned 503'],
      [Response.json([{ ...record('missing TL;DR'), tldr: undefined }]), 'Bookmark 1'],
    ] as const) {
      await expect(runBookmarksRefresh({
        fetcher: async (url) => {
          expect(url).toBe(SOURCE_URL);
          return response;
        },
        outputPath,
      })).rejects.toThrow(error);
      await expect(readFile(outputPath, 'utf8')).resolves.toBe('previous snapshot');
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('a successful refresh atomically writes the validated snapshot in source order', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bookmarks-refresh-'));
  const outputPath = join(directory, 'bookmarks-data.ts');
  try {
    await writeFile(outputPath, 'previous snapshot', 'utf8');
    const records = [
      { ...record('first'), tldr: '' },
      record('second on the same date'),
      ...Array.from({ length: 19 }, (_, index) => record(`older-${index}`, '2026-01-01')),
    ];
    const requests: Array<{ url: string; accept?: string }> = [];
    await runBookmarksRefresh({
      fetcher: async (url, options) => {
        requests.push({ url, accept: options?.headers?.accept });
        return Response.json(records);
      },
      outputPath,
    });
    expect(requests).toEqual([{ url: SOURCE_URL, accept: 'application/json' }]);
    const entries = createSnapshot(records);
    expect(entries).toHaveLength(20);
    expect(entries.map(({ title }) => title)).toEqual(records.slice(0, 20).map(({ title }) => title));
    expect(entries[0].tldr).toBe('');
    await expect(readFile(outputPath, 'utf8'))
      .resolves.toBe(`export const BOOKMARK_DATA = ${JSON.stringify(entries, null, 2)} as const;\n`);
    expect(await readdir(directory)).toEqual(['bookmarks-data.ts']);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('network failures and invalid JSON are reported without changing the previous snapshot bytes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bookmarks-refresh-'));
  const outputPath = join(directory, 'bookmarks-data.ts');
  try {
    await writeFile(outputPath, 'previous snapshot\r\n', 'utf8');
    const before = await readFile(outputPath);
    const cases = [
      {
        fetcher: async (url: string) => {
          expect(url).toBe(SOURCE_URL);
          throw new Error('upstream unreachable');
        },
        error: /Could not fetch .*upstream unreachable/,
      },
      {
        fetcher: async (url: string) => {
          expect(url).toBe(SOURCE_URL);
          return new Response('not json', { status: 200, headers: { 'content-type': 'application/json' } });
        },
        error: 'did not return valid JSON',
      },
    ];
    for (const { fetcher, error } of cases) {
      await expect(runBookmarksRefresh({ fetcher, outputPath })).rejects.toThrow(error);
      expect(await readFile(outputPath)).toEqual(before);
      expect(await readdir(directory)).toEqual(['bookmarks-data.ts']);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
