import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, createServer } from 'vite';
import { createSSRApp, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { renderToString } from 'vue/server-renderer';
import { blog } from '../scripts/blog';
import { lab } from '../scripts/lab';
import { media } from '../scripts/media';
import { photos } from '../scripts/photos';
import { resolveSiteOrigin } from '../scripts/site-origin';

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

function browserPhotoFixture(root: string) {
  const folder = join(root, 'photos');
  const images = join(folder, 'images');
  mkdirSync(images, { recursive: true });
  mkdirSync(join(root, 'blog'), { recursive: true });
  mkdirSync(join(root, 'lab'), { recursive: true });
  mkdirSync(join(root, 'media'), { recursive: true });
  writeFileSync(join(root, 'lab', 'projects.yaml'), '{}\n');
  for (const file of ['books', 'movies', 'series', 'games'])
    writeFileSync(join(root, 'media', `${file}.yaml`), '[]\n');
  const svg = (width: number, height: number, fill: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${fill}"/></svg>`;
  writeFileSync(join(images, 'karlsruhe-afternoon.svg'), svg(1600, 1067, '#c33'));
  writeFileSync(join(images, 'tram-in-the-rain.svg'), svg(1067, 1600, '#36c'));
  writeFileSync(join(images, 'schlossgarten-morning.svg'), svg(1200, 1200, '#3a6'));
  writeFileSync(join(images, 'kitchen-sill.svg'), svg(1600, 900, '#cb3'));
  writeFileSync(join(folder, 'karlsruhe.yaml'), `title: 卡尔苏厄街头
description: 午后的街道，雨里的电车站。沿着卡尔苏厄的电车线，看看这座城市在不同天气里的模样。
status: public
photos:
  - file: /photos/karlsruhe-afternoon.svg
    caption: 卡尔苏厄的午后
    tags: [街拍, 风景]
  - file: /photos/tram-in-the-rain.svg
    caption: 雨天里的电车站
    tags: [街拍]
`);
  writeFileSync(join(folder, 'mornings.yaml'), `title: 清晨的光
description: 从王宫花园到厨房窗台，记录晨光落在树梢和日常器物上的样子。
status: public
photos:
  - file: /photos/schlossgarten-morning.svg
    caption: 王宫花园的清晨
    tags: [风景, 日常]
  - file: /photos/kitchen-sill.svg
    caption: 窗台上的罐子
    tags: [日常, 静物]
`);
}

async function startPhotoSite(root: string) {
  const gallery = photos(root);
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    define: { __SITE_ORIGIN__: JSON.stringify(resolveSiteOrigin()) },
    logLevel: 'silent',
    plugins: [vue(), blog(root, gallery.paths), gallery.plugin, lab(root), media(root)],
    server: { host: '127.0.0.1', port: 0, hmr: false },
  });
  await server.listen();
  return { server, origin: server.resolvedUrls!.local[0]!.replace(/\/$/, '') };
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

test('Photos starts with covers and tags collect only matching prints across albums', async ({ page }, info) => {
  const root = info.outputPath('browser-photos');
  mkdirSync(root, { recursive: true });
  browserPhotoFixture(root);
  const { server, origin } = await startPhotoSite(root);
  try {
    const image = await page.request.get(`${origin}/photos/karlsruhe-afternoon.svg`);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/svg+xml');
    expect(await image.text()).toContain('<svg');
    await page.goto(`${origin}/photos`);
    await expect(page.locator('.album-card img')).toHaveCount(2);
    await expect(page.locator('.album-card img').last()).toHaveAttribute('src', '/photos/schlossgarten-morning.svg');
    await expect(page.locator('.photos-page .description')).toHaveCount(0);
    await expect(page.locator('.prints')).toHaveCount(0);
    await page.getByRole('link', { name: '#风景 · 2' }).click();
    await expect(page).toHaveTitle('#风景 · Photos · Kohsruhe');
    const sitemap = await (await page.request.get(`${origin}/sitemap.xml`)).text();
    expect(sitemap).toContain('/photos/mornings</loc>');
    expect(sitemap).toMatch(/\/photos\/tag\/[^<]+<\/loc>/);
    await page.reload();
    await expect(page.locator('figcaption a')).toHaveText(['卡尔苏厄街头 →', '清晨的光 →']);
    await page.locator('.prints img').first().click();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Image: 王宫花园的清晨');
    await expect(page.getByRole('dialog')).toContainText('清晨的光');
    await page.keyboard.press('Escape');
    await page.locator('figcaption a').last().click();
    await expect(page).toHaveURL(/\/photos\/mornings$/);
    await expect(page.locator('.photos-page .description')).toContainText('从王宫花园到厨房窗台');
    await expect(page.locator('.prints img').first()).toHaveAttribute('src', '/photos/schlossgarten-morning.svg');
    await expect(page.locator('.prints img').last()).toHaveAttribute('alt', '窗台上的罐子');
    await page.goBack();
    await expect(page.locator('.photos-page .description')).toHaveCount(0);
    await expect(page.locator('.prints img').last()).toHaveAttribute('alt', '王宫花园的清晨');
    await page.getByRole('link', { name: 'Albums' }).click();
    await expect(page.locator('.album-card')).toHaveCount(2);
  } finally {
    await server.close();
  }
});

test('the Photos page shows prints on a grid, and a print opens large with its neighbours', async ({ page }, info) => {
  const root = info.outputPath('browser-photos-grid');
  mkdirSync(root, { recursive: true });
  browserPhotoFixture(root);
  const { server, origin } = await startPhotoSite(root);
  try {
    await page.goto(`${origin}/photos`);
    await page.getByRole('link', { name: /卡尔苏厄街头/ }).click();
    const prints = page.locator('.prints figure');
    await expect(prints).toHaveCount(2);
    const first = page.locator('.prints img').first();
    await expect.poll(() => first.evaluate(img => img.clientWidth > img.clientHeight)).toBe(true);
    await expect.poll(() => page.locator('.prints img').last().evaluate(img => img.clientHeight > img.clientWidth)).toBe(true);

    // Crop / Whole switches between a square crop and each print's own shape
    const crop = page.getByRole('button', { name: 'Crop' });
    const whole = page.getByRole('button', { name: 'Whole' });
    await expect(whole).toHaveAttribute('aria-pressed', 'true');
    await crop.click();
    await expect(crop).toHaveAttribute('aria-pressed', 'true');
    await expect(first).toHaveClass(/crop/);
    await expect.poll(() => first.evaluate((img) => {
      const box = img.getBoundingClientRect();
      return Math.abs(box.width - box.height) < 1;
    })).toBe(true);
    await whole.click();
    await expect(first).toHaveClass(/whole/);

    // hovering a print shows the camera feed; leaving takes it away
    await first.hover();
    await expect(page.locator('.shot.feed')).toHaveCount(1);
    await expect(page.locator('.hud')).toContainText('CAM 01/02');
    await expect(page.locator('.hud')).toContainText('1600×1067');
    await page.mouse.move(2, 2);
    await expect(page.locator('.shot.feed')).toHaveCount(0);

    // a click opens the viewer on that print, with a window of its own
    await first.click();
    const viewer = page.getByRole('dialog');
    await expect(viewer).toBeVisible();
    await expect(viewer).toHaveAccessibleName('Image: 卡尔苏厄的午后');
    await expect(viewer.locator('img')).toHaveAttribute('src', '/photos/karlsruhe-afternoon.svg');
    await expect(viewer.getByRole('button', { name: 'Close' })).toBeFocused();
    await expect(viewer.getByRole('button', { name: 'Previous image' })).toBeDisabled();
    await expect(viewer.locator('.at')).toHaveText('CAM 01/02');

    // the arrows step through the prints in the order they hang
    await page.keyboard.press('ArrowRight');
    await expect(viewer).toHaveAccessibleName('Image: 雨天里的电车站');
    await expect(viewer.locator('img')).toHaveAttribute('src', '/photos/tram-in-the-rain.svg');
    await expect(viewer.locator('.at')).toHaveText('CAM 02/02');
    await page.keyboard.press('ArrowLeft');
    await expect(viewer.locator('img')).toHaveAttribute('src', '/photos/karlsruhe-afternoon.svg');
    await viewer.getByRole('button', { name: 'Next image' }).click();
    await expect(viewer.locator('.at')).toHaveText('CAM 02/02');

    // Tab stays inside the window, Esc closes it and hands the focus back to the print
    await page.keyboard.press('Tab');
    await expect(viewer.locator('button:focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(viewer).toHaveCount(0);
    await expect(first).toBeFocused();

    // the keyboard opens a print too
    await first.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    // the last print has no next
    await page.locator('.prints img').last().click();
    const last = page.getByRole('dialog', { name: 'Image: 雨天里的电车站' });
    await expect(last.getByRole('button', { name: 'Next image' })).toBeDisabled();
    await page.mouse.click(4, 4);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // on a phone the prints stay in one column
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${origin}/photos`);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.locator('.album-card').first().click();
    await expect(page.locator('.prints figure')).toHaveCount(2);
    const boxes = await page.locator('.prints figure').evaluateAll((figures) =>
      figures.map((figure) => figure.getBoundingClientRect().x));
    expect(new Set(boxes.map((x) => Math.round(x))).size).toBe(1);
  } finally {
    await server.close();
  }
});

test('photo viewer handles keys and swipes only when it is the top layer', async ({ page }, info) => {
  const root = info.outputPath('browser-photos-viewer');
  mkdirSync(root, { recursive: true });
  browserPhotoFixture(root);
  const { server, origin } = await startPhotoSite(root);
  try {
    await page.goto(`${origin}/photos/karlsruhe`);
    const first = page.locator('.prints img').first();
    const viewer = page.getByRole('dialog', { name: 'Image: 卡尔苏厄的午后' });
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    const field = palette.getByRole('combobox', { name: 'Search' });
    const swipeLeft = (locator: Locator) => locator.evaluate((target) => {
      const start = new Touch({ identifier: 1, target, clientX: 200 });
      const end = new Touch({ identifier: 1, target, clientX: 100 });
      target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start] }));
      target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [end] }));
    });

    await first.focus();
    await first.press('Enter');
    await expect(viewer).toBeVisible();
    const close = viewer.getByRole('button', { name: 'Close' });
    await expect(close).toBeFocused();

    // Tab walks the viewer one stop at a time and skips the disabled button
    await page.keyboard.press('Tab');
    await expect(viewer.getByRole('button', { name: 'Next image' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(viewer.getByRole('button', { name: 'Previous image' })).toBeDisabled();
    await expect(close).toBeFocused();

    // the palette opens above the viewer: the viewer stays on its print while the palette takes keys
    await page.keyboard.press('Control+k');
    await expect(palette).toBeVisible();
    await expect(field).toBeFocused();
    await field.fill('博客');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(field).toHaveValue('博客');
    await expect(viewer.locator('.at')).toHaveText('CAM 01/02');
    expect(await field.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(0);
    await swipeLeft(field);
    await expect(page.locator('.viewer .at')).toHaveText('CAM 01/02');

    // first Esc closes the palette and returns focus to the viewer; the second closes the viewer
    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);
    await expect(viewer).toBeVisible();
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(viewer).toHaveCount(0);
    await expect(first).toBeFocused();

    // with no palette above it the viewer still steps through prints with the arrow keys
    await first.press('Enter');
    const reopened = page.getByRole('dialog');
    await expect(reopened).toBeVisible();
    await swipeLeft(reopened.locator('img'));
    await expect(reopened.locator('.at')).toHaveText('CAM 02/02');
    await page.keyboard.press('ArrowLeft');
    await expect(reopened.locator('.at')).toHaveText('CAM 01/02');
    await page.keyboard.press('Escape');
    await expect(reopened).toHaveCount(0);
  } finally {
    await server.close();
  }
});
