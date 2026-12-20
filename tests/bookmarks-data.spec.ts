import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { createSnapshot, runBookmarksBuild, SOURCE_URL } from '../scripts/bookmarks-build.mjs';

const record = (title: string, date = '2026-12-18') => ({
  title,
  url: `https://example.com/${encodeURIComponent(title)}`,
  date,
  tldr: '这是一条摘要。',
  summary: '202612/summary.md',
  tags: ['reading'],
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
  const directory = await mkdtemp(join(tmpdir(), 'bookmarks-build-'));
  const outputPath = join(directory, 'bookmarks-data.ts');
  try {
    await writeFile(outputPath, 'previous snapshot', 'utf8');
    for (const [response, error] of [
      [new Response(null, { status: 503 }), 'returned 503'],
      [Response.json([{ ...record('missing TL;DR'), tldr: undefined }]), 'Bookmark 1'],
    ] as const) {
      await expect(runBookmarksBuild({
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
