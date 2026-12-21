import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { build } from 'vite';
import { photos } from '../scripts/photos';

test('only public albums contribute photo URLs, routes and tag counts', async ({}, info) => {
  const root = info.outputPath('content');
  const folder = join(root, 'photos');
  mkdirSync(folder, { recursive: true });
  for (const status of ['draft', 'private', 'public']) {
    writeFileSync(join(folder, `${status}-album.yaml`), `title: ${status}-marker
status: ${status}
photos:
  - file: https://images.kohsruhe.com/${status}-marker.webp
    caption: Example
    tags: [street, street, ${status}-marker]`);
  }
  const gallery = photos(root);
  expect(gallery.tags.find(item => item.tag === 'street')?.count).toBe(1);
  expect(gallery.paths).toEqual(['/photos/public-album', '/photos/tag/street', '/photos/tag/public-marker']);
  writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.js"></script>');
  writeFileSync(join(root, 'main.js'), "import { albums, tags } from 'virtual:photos'; console.log(albums, tags);");
  const result = await build({
    root, plugins: [gallery.plugin], configFile: false, logLevel: 'error', build: { write: false },
  });
  if (Array.isArray(result) || !('output' in result)) throw new Error('Expected a single Vite build');
  const output = result.output.map(file => file.type === 'asset' ? file.source : file.code).join('\n');
  expect(output).not.toMatch(/(?:draft|private)-marker/);
  expect(output).toContain('https://images.kohsruhe.com/public-marker.webp');
});

test('photos require file and reject the old link field and untrusted origins', ({}, info) => {
  const root = info.outputPath('content');
  const folder = join(root, 'photos');
  mkdirSync(folder, { recursive: true });
  for (const source of ['', 'file: https://example.com/photo.webp', 'link: https://images.kohsruhe.com/photo.webp']) {
    writeFileSync(join(folder, 'trip.yaml'), `title: Trip
status: public
photos:
  - caption: Morning
    tags: []
    ${source}`);
    expect(() => photos(root)).toThrow(source.startsWith('link:') ? 'use file instead of link' : 'file must be');
  }
});
