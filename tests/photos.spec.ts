import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, createServer } from 'vite';
import { createSSRApp, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { renderToString } from 'vue/server-renderer';
import { blog } from '../scripts/blog';
import { photos } from '../scripts/photos';

function photoFixture(root: string) {
  const folder = join(root, 'photos');
  const images = join(folder, 'images');
  mkdirSync(images, { recursive: true });
  return {
    album(file: string, status: string, entries: string) {
      writeFileSync(join(folder, file), `title: ${file.slice(0, -5)}-marker\nstatus: ${status}\nphotos:\n${entries}`);
    },
    image(name: string, marker: string) {
      writeFileSync(join(images, name), `<svg xmlns="http://www.w3.org/2000/svg">${marker}</svg>`);
    },
  };
}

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

test('only local images referenced by public albums reach build output and the public sitemap', async ({}, info) => {
  const root = info.outputPath('content');
  const fixture = photoFixture(root);
  mkdirSync(join(root, 'blog'));
  fixture.image('public.svg', 'public-image-marker');
  fixture.image('draft.svg', 'draft-image-marker');
  fixture.image('private.svg', 'private-image-marker');
  fixture.image('shared.svg', 'shared-image-marker');
  fixture.image('unreferenced.svg', 'unreferenced-image-marker');
  fixture.album('public-album.yaml', 'public', [
    '  - file: /photos/public.svg',
    '    caption: public-photo-caption',
    '    tags: [street, public-tag]',
    '  - file: /photos/shared.svg',
    '    caption: shared-photo-caption',
    '    tags: [street]',
    '  - file: https://images.kohsruhe.com/photos/remote.webp',
    '    caption: remote-photo-caption',
    '    tags: [public-tag]',
    '',
  ].join('\n'));
  fixture.album('draft-album.yaml', 'draft', [
    '  - file: /photos/draft.svg',
    '    caption: draft-photo-caption',
    '    tags: [draft-tag, street]',
    '  - file: /photos/shared.svg',
    '    caption: draft-shared-caption',
    '    tags: [draft-tag]',
    '',
  ].join('\n'));
  fixture.album('private-album.yaml', 'private', [
    '  - file: /photos/private.svg',
    '    caption: private-photo-caption',
    '    tags: [private-tag]',
    '',
  ].join('\n'));
  writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.js"></script>');
  writeFileSync(join(root, 'main.js'), "import { albums, tags } from 'virtual:photos'; console.log(albums, tags);");
  const gallery = photos(root);
  expect(gallery.paths).not.toContain('/photos/draft-album');
  expect(gallery.paths).not.toContain('/photos/private-album');
  const site = blog(root, gallery.paths);
  const result = await build({
    root, plugins: [site, gallery.plugin], configFile: false, logLevel: 'error', build: { write: false },
  });
  if (Array.isArray(result) || !('output' in result)) throw new Error('Expected a single Vite build');
  const files = new Map(result.output.map(file => [file.fileName, file]));
  const contentOf = (fileName: string) => {
    const file = files.get(fileName);
    if (!file) throw new Error(`Missing build file ${fileName}`);
    return file.type === 'asset'
      ? (typeof file.source === 'string' ? file.source : Buffer.from(file.source).toString())
      : file.code;
  };
  expect(contentOf('photos/public.svg')).toContain('public-image-marker');
  expect(contentOf('photos/shared.svg')).toContain('shared-image-marker');
  for (const absent of ['photos/draft.svg', 'photos/private.svg', 'photos/unreferenced.svg', 'photos/remote.webp'])
    expect(files.has(absent)).toBe(false);
  const output = result.output.map(file => `${file.fileName}:${contentOf(file.fileName)}`).join('\n');
  expect(output).not.toMatch(/(?:draft|private|unreferenced)-image-marker/);
  const entry = result.output.find(file => file.type === 'chunk' && file.isEntry);
  if (!entry) throw new Error('Missing entry chunk');
  const data = contentOf(entry.fileName);
  expect(data).toContain('public-album-marker');
  expect(data).toContain('public-photo-caption');
  expect(data).toContain('/photos/public.svg');
  expect(data).toContain('/photos/shared.svg');
  expect(data).toContain('https://images.kohsruhe.com/photos/remote.webp');
  expect(data).not.toMatch(/draft-album-marker|private-album-marker|draft-photo-caption|private-photo-caption|draft-tag|private-tag/);
  const sitemap = contentOf('sitemap.xml');
  expect(sitemap).toContain('/photos/public-album</loc>');
  expect(sitemap).toContain('/photos/tag/street</loc>');
  expect(sitemap).toContain('/photos/tag/public-tag</loc>');
  expect(sitemap).not.toMatch(/draft-album|private-album|draft-tag|private-tag/);
});

test('the dev server serves public local images and hides the rest', async ({}, info) => {
  const root = info.outputPath('content');
  const fixture = photoFixture(root);
  fixture.image('public.svg', 'public-dev-marker');
  fixture.image('draft.svg', 'draft-dev-marker');
  fixture.image('shared.svg', 'shared-dev-marker');
  fixture.image('unreferenced.svg', 'unreferenced-dev-marker');
  fixture.album('public-album.yaml', 'public', [
    '  - file: /photos/public.svg',
    '    caption: Public',
    '    tags: [street]',
    '  - file: /photos/shared.svg',
    '    caption: Shared',
    '    tags: [street]',
    '',
  ].join('\n'));
  fixture.album('draft-album.yaml', 'draft', [
    '  - file: /photos/draft.svg',
    '    caption: Draft',
    '    tags: []',
    '  - file: /photos/shared.svg',
    '    caption: Draft shared',
    '    tags: []',
    '',
  ].join('\n'));
  writeFileSync(join(root, 'index.html'), '<main></main>');
  const gallery = photos(root);
  const server = await createServer({
    root, plugins: [gallery.plugin], configFile: false, logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, hmr: false },
  });
  try {
    await server.listen();
    const origin = server.resolvedUrls!.local[0]!;
    const publicImage = await fetch(new URL('/photos/public.svg', origin));
    expect(publicImage.status).toBe(200);
    expect(publicImage.headers.get('content-type')).toBe('image/svg+xml');
    expect(await publicImage.text()).toContain('public-dev-marker');
    const shared = await fetch(new URL('/photos/shared.svg', origin));
    expect(shared.status).toBe(200);
    expect(await shared.text()).toContain('shared-dev-marker');
    for (const [hidden, marker] of [['draft.svg', 'draft-dev-marker'], ['unreferenced.svg', 'unreferenced-dev-marker']]) {
      const response = await fetch(new URL(`/photos/${hidden}`, origin));
      expect(response.headers.get('content-type') ?? '').not.toMatch(/^image\//);
      expect(await response.text()).not.toContain(marker);
    }
  } finally {
    await server.close();
  }
});

test('a public album missing a local image fails with the album file and photo entry', ({}, info) => {
  const root = info.outputPath('content');
  const fixture = photoFixture(root);
  fixture.image('present.svg', 'present');
  fixture.album('trip.yaml', 'public', [
    '  - file: /photos/present.svg',
    '    caption: Present',
    '    tags: []',
    '  - file: /photos/missing.svg',
    '    caption: Missing',
    '    tags: []',
    '',
  ].join('\n'));
  expect(() => photos(root)).toThrow(/trip\.yaml: photo 2: missing image .*missing\.svg/);
});

test('only a missing or empty photo directory is treated as no albums', ({}, info) => {
  const root = info.outputPath('missing-content');
  mkdirSync(root, { recursive: true });
  const missing = photos(root);
  expect(missing.tags).toEqual([]);
  expect(missing.paths).toEqual([]);

  const folder = join(root, 'photos');
  mkdirSync(folder);
  const empty = photos(root);
  expect(empty.tags).toEqual([]);
  expect(empty.paths).toEqual([]);

  const notDir = info.outputPath('not-directory-content');
  mkdirSync(notDir, { recursive: true });
  writeFileSync(join(notDir, 'photos'), 'not a directory');
  expect(() => photos(notDir)).toThrow(/ENOTDIR/);

  const invalid = info.outputPath('invalid-yaml-content');
  mkdirSync(join(invalid, 'photos'), { recursive: true });
  writeFileSync(join(invalid, 'photos', 'broken.yaml'), 'title: [unterminated');
  expect(() => photos(invalid)).toThrow(/broken\.yaml/);

  if (process.platform !== 'win32' && process.getuid?.() !== 0) {
    const locked = info.outputPath('locked-content');
    const lockedFolder = join(locked, 'photos');
    mkdirSync(lockedFolder, { recursive: true });
    chmodSync(lockedFolder, 0o000);
    try {
      expect(() => photos(locked)).toThrow(/EACCES|EPERM/);
    } finally {
      chmodSync(lockedFolder, 0o755);
    }
  }
});

test('missing photo folder builds empty static output without album routes or assets', async ({}, info) => {
  const root = info.outputPath('empty-content');
  mkdirSync(join(root, 'blog'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.js"></script>');
  writeFileSync(join(root, 'main.js'), "import { albums, tags } from 'virtual:photos'; console.log(albums, tags);");
  const gallery = photos(root);
  expect(gallery.tags).toEqual([]);
  expect(gallery.paths).toEqual([]);
  const site = blog(root, gallery.paths);
  const result = await build({
    root, plugins: [site, gallery.plugin], configFile: false, logLevel: 'error', build: { write: false },
  });
  if (Array.isArray(result) || !('output' in result)) throw new Error('Expected a single Vite build');
  const files = new Map(result.output.map(file => [file.fileName, file]));
  const sitemap = files.get('sitemap.xml');
  if (!sitemap || sitemap.type !== 'asset') throw new Error('Missing sitemap.xml');
  const sitemapText = typeof sitemap.source === 'string' ? sitemap.source : Buffer.from(sitemap.source).toString();
  expect(sitemapText).toContain('/photos</loc>');
  expect(sitemapText).not.toMatch(/\/photos\/[^<]+<\/loc>/);
  expect([...files.keys()].some(name => name.startsWith('photos/'))).toBe(false);
  const entry = result.output.find(file => file.type === 'chunk' && file.isEntry);
  if (!entry || entry.type !== 'chunk') throw new Error('Missing entry chunk');
  expect(entry.code).not.toContain('/photos/');

  mkdirSync(join(root, 'photos'), { recursive: true });
  const emptyDir = photos(root);
  expect(emptyDir.tags).toEqual([]);
  expect(emptyDir.paths).toEqual([]);
});

test('empty photo catalog still renders the /photos page with 0 albums and no album cards', async ({}, info) => {
  const root = info.outputPath('empty-site');
  mkdirSync(root, { recursive: true });
  const gallery = photos(root);
  expect(gallery.paths).toEqual([]);
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    logLevel: 'silent',
    appType: 'custom',
    plugins: [vue(), gallery.plugin],
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { default: PhotosPage } = await server.ssrLoadModule('/src/photos-page.vue');
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/photos', component: PhotosPage, meta: { channel: 'photos' } }],
    });
    await router.push('/photos');
    await router.isReady();
    const app = createSSRApp({ render: () => h(PhotosPage) });
    app.use(router);
    const html = await renderToString(app);
    expect(html).toContain('0 albums');
    expect(html).toContain('No albums yet.');
    expect(html).not.toContain('album-card');
    expect(html).not.toContain('<img');
  } finally {
    await server.close();
  }
});
