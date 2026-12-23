import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { createServer, type Plugin } from 'vite';
import type { MediaKind, MediaLists } from '../src/media';

const longReview = [
  '这是一段很长的中文短评，用来检查在窄屏幕上能否自然换行而不会把右侧的记录列挤出页面。',
  'A long English review keeps wrapping without pushing the status or rating out of view.',
  'continuous-string-without-any-spaces-'.repeat(6),
].join('\n');
const okCover = 'https://images.kohsruhe.com/media/book.webp';
const brokenCover = 'https://images.kohsruhe.com/media/broken.webp';
const coverSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="#8b8578"/></svg>';

const fixture: MediaLists = {
  book: [
    { id: 'book-one', title: 'Fixture Book One' },
    {
      id: 'book-two', title: 'Fixture Book Two', author: 'Author B', releaseYear: 2024,
      status: 'in_progress', progress: 42, cover: brokenCover,
    },
    {
      id: 'book-three', title: 'Fixture Book Three', author: 'Author C',
      originalTitle: 'Fixture Book Original', releaseYear: 2020, status: 'completed',
      startedAt: '2026-01-01', completedAt: '2026-01-02', rating: 5,
      review: 'First line.\nSecond line with <b>plain</b> & <i>text</i>.',
      genres: ['fiction', 'favorite'],
      cover: okCover,
      url: 'https://example.org/books/three', translator: 'Translator C',
      format: 'ebook', progress: 100, isbn: '9780000000000',
    },
    { id: 'book-four', title: 'Fixture Book Four', author: 'Author D', status: 'dropped' },
    { id: 'book-five', title: 'Fixture Book Five', author: 'Author E', releaseYear: 2020, status: 'completed', completedAt: '2026-01-03' },
    { id: 'book-six', title: 'Fixture Book Six', author: 'Author F', status: 'completed' },
    { id: 'book-seven', title: 'Fixture Book Seven', author: 'Author G', rating: 4 },
  ],
  movie: [
    {
      id: 'movie-one', title: 'Fixture Movie One', originalTitle: 'Movie Original', director: 'Director A', releaseYear: 2021,
      status: 'completed', completedAt: '2026-02-03', rating: 4, review: longReview, platform: 'Cinema',
    },
    { id: 'movie-two', title: 'Fixture Movie Two', director: 'Director B', status: 'wishlist' },
  ],
  series: [
    {
      id: 'series-one', title: 'Fixture Series One', originalTitle: '시그널',
      season: 'whole', releaseYear: 2015, status: 'completed', completedAt: '2026-03',
      episode: 10, totalEpisodes: 10, platform: 'Streaming', review: longReview,
    },
    {
      id: 'series-two', title: 'Fixture Series Two', season: 2, releaseYear: 2016,
      status: 'in_progress', episode: 3, totalEpisodes: 10, platform: 'Streaming',
    },
    { id: 'series-three', title: 'Fixture Series Three', releaseYear: 2017 },
  ],
  game: [
    {
      id: 'game-one', title: 'Fixture Game One', originalTitle: 'Game Original', developer: 'Studio A', releaseYear: 2020,
      status: 'in_progress', platform: 'XSX', review: longReview, playtimeHours: 12.5, completion: 'main_story',
    },
    {
      id: 'game-two', title: 'Fixture Game Two', developer: 'Studio B',
      status: 'completed', completedAt: '2026-04-05', platform: 'NS2', completion: 'all_achievements',
    },
    {
      id: 'game-three', title: 'Fixture Game Three', developer: 'Studio C',
      status: 'on_hold', platform: 'PC', genres: ['action'], completion: 'personal_goal',
    },
    {
      id: 'game-four', title: 'Fixture Game Four', developer: 'Studio D',
      status: 'in_progress', platform: 'PS5', completion: 'main_story',
    },
  ],
};

const kinds = {
  book: { label: 'Book', detail: 'Author', record: 'Status' },
  movie: { label: 'Movie', detail: 'Director', record: 'Status' },
  series: { label: 'Series', detail: 'Season', record: 'Status' },
  game: { label: 'Game', detail: 'Studio', record: 'Status' },
} satisfies Record<MediaKind, { label: string; detail: string; record: string }>;

type ExpectedRow = {
  title: string;
  originalTitle?: string;
  detail: string;
  platform?: string;
  status?: string;
  date?: string;
  rating?: number;
  review?: string;
  cover?: 'ok' | 'fail';
};

function withoutCovers(data: MediaLists): MediaLists {
  const strip = <T extends { cover?: string }>(rows: T[]) => rows.map((row) => {
    const rest = { ...row };
    delete rest.cover;
    return rest;
  });
  return {
    book: strip(data.book),
    movie: strip(data.movie),
    series: strip(data.series),
    game: strip(data.game),
  };
}
const noCoverFixture = withoutCovers(fixture);

const expectedRows = {
  book: [
    { title: 'Fixture Book One', detail: '—' },
    { title: 'Fixture Book Two (2024)', detail: 'Author B', status: 'Reading', cover: 'fail' },
    {
      title: 'Fixture Book Three (2020)', originalTitle: 'Fixture Book Original', detail: 'Author C', status: 'Finished', date: '2026-01-02',
      rating: 5, review: 'First line.\nSecond line with <b>plain</b> & <i>text</i>.', cover: 'ok',
    },
    { title: 'Fixture Book Four', detail: 'Author D', status: 'Dropped' },
    { title: 'Fixture Book Five (2020)', detail: 'Author E', status: 'Finished', date: '2026-01-03' },
    { title: 'Fixture Book Six', detail: 'Author F', status: 'Finished' },
    { title: 'Fixture Book Seven', detail: 'Author G', rating: 4 },
  ],
  movie: [
    {
      title: 'Fixture Movie One (2021)', originalTitle: 'Movie Original', detail: 'Director A',
      status: 'Finished', date: '2026-02-03',
      rating: 4, review: longReview,
    },
    { title: 'Fixture Movie Two', detail: 'Director B', status: 'Wishlist' },
  ],
  series: [
    {
      title: 'Fixture Series One (2015)', originalTitle: '시그널', detail: 'Whole series',
      status: 'Finished', date: '2026-03', review: longReview,
    },
    { title: 'Fixture Series Two (2016)', detail: '2', status: 'Watching' },
    { title: 'Fixture Series Three (2017)', detail: '—' },
  ],
  game: [
    {
      title: 'Fixture Game One (2020)', originalTitle: 'Game Original',
      detail: 'Studio A', status: 'Playing', review: longReview, platform: 'XSX',
    },
    { title: 'Fixture Game Two', detail: 'Studio B', status: 'Finished', date: '2026-04-05', platform: 'NS2' },
    { title: 'Fixture Game Three', detail: 'Studio C', status: 'Paused', platform: 'PC' },
    { title: 'Fixture Game Four', detail: 'Studio D', status: 'Playing', platform: 'PS5' },
  ],
} satisfies Record<MediaKind, ExpectedRow[]>;

function mediaFixture(data: MediaLists): Plugin {
  const moduleId = '\0media-fixture';
  return {
    name: 'media-fixture',
    enforce: 'pre',
    resolveId(id) {
      if (id === 'virtual:media') return moduleId;
    },
    load(id) {
      if (id !== moduleId) return;
      return `export const media = ${JSON.stringify(data)};`;
    },
  };
}

async function startMediaSite(root: string, data: MediaLists = fixture) {
  const projectRequire = createRequire(join(process.cwd(), 'package.json'));
  const vueEntry = projectRequire.resolve('vue/dist/vue.runtime.esm-bundler.js');
  const routerEntry = projectRequire.resolve('vue-router/dist/vue-router.mjs');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'index.html'), `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body><div id="app"></div><script type="module" src="/main.ts"></script></body>
</html>`);
  writeFileSync(join(root, 'main.ts'), `import { createApp, h } from 'vue';
import { createRouter, createWebHistory, RouterView } from 'vue-router';
import '@repo/src/homepage.css';
import MediaPage from '@repo/src/media-page.vue';

const router = createRouter({ history: createWebHistory(), routes: [
  { path: '/', component: { render: () => h('p', 'Start') } },
  { path: '/media', component: MediaPage },
] });
const app = createApp({ render: () => h('div', { class: 'win' }, [h(RouterView)]) });
app.use(router);
router.isReady().then(() => app.mount('#app'));
`);
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    resolve: {
      alias: [
        { find: /^vue$/, replacement: vueEntry },
        { find: /^vue-router$/, replacement: routerEntry },
        { find: /@repo/, replacement: process.cwd() },
      ],
    },
    plugins: [mediaFixture(data), vue()],
    server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [root, process.cwd()] } },
  });
  await server.listen();
  return { server, origin: server.resolvedUrls!.local[0]!.replace(/\/$/, '') };
}

async function expectFixtureMedia(page: Page, kind: MediaKind) {
  await expect(page.locator('.channel-heading .count')).toHaveText(`${fixture[kind].length} kept`);
  const nav = page.getByRole('navigation', { name: 'Kinds' });
  await expect(nav.getByRole('link')).toHaveText(
    (Object.keys(kinds) as MediaKind[]).map(item => `${kinds[item].label}${fixture[item].length}`),
  );
  await expect(nav.getByRole('link', { name: new RegExp(kinds[kind].label) }))
    .toHaveAttribute('aria-current', 'page');
  const table = page.getByRole('table', { name: kinds[kind].label });
  await expect(table).toBeVisible();
  const compact = await page.evaluate(() => matchMedia('(max-width: 45em)').matches);
  const headers = kind === 'game'
    ? ['Title', 'On', 'Status', 'Rating']
    : kind === 'series'
      ? ['Title', 'Status', 'Rating']
      : ['Title', kinds[kind].detail, kinds[kind].record, 'Rating'];
  if (!compact) headers.push('Review');
  await expect(table.getByRole('columnheader')).toHaveText(headers);
  const rows = table.getByRole('row');
  await expect(rows).toHaveCount(fixture[kind].length + 1);
  for (const [index, expected] of expectedRows[kind].entries()) {
    const cells = rows.nth(index + 1).getByRole('cell');
    await expect(cells).toHaveCount(headers.length);
    await expect(cells.nth(0).locator('.heading')).toHaveText(expected.title);
    if (expected.originalTitle) {
      await expect(cells.nth(0).locator('.original-title')).toHaveText(expected.originalTitle);
    } else {
      await expect(cells.nth(0).locator('.original-title')).toHaveCount(0);
    }
    const review = rows.nth(index + 1).locator('.review');
    if (compact) {
      await expect(review).not.toBeVisible();
    } else if (expected.review) {
      await expect(cells.last().locator('.review')).toBeVisible();
      expect(await review.evaluate((element) => element.textContent)).toBe(expected.review);
      await expect(review).toHaveCSS('white-space', 'pre-wrap');
      expect(await review.evaluate((element) => element.childElementCount)).toBe(0);
    } else {
      await expect(review).toHaveCount(0);
    }
    if (kind === 'book' || kind === 'movie') await expect(cells.nth(1)).toHaveText(expected.detail);
    if (kind === 'game') {
      await expect(cells.nth(0)).not.toContainText(expected.detail);
      await expect(cells.nth(0).locator('.review')).toHaveCount(0);
      await expect(cells.nth(1)).toHaveText(expected.platform ?? '—');
      await expect(cells.getByRole('img')).toHaveCount(0);
    }
    await expectRecord(cells.nth(headers.indexOf('Status')), { ...expected, rating: undefined });
    await expectRating(cells.nth(headers.indexOf('Rating')), expected.rating);
  }
}

async function mockCovers(page: Page) {
  const requests: string[] = [];
  await page.route('https://images.kohsruhe.com/**', async (route) => {
    const url = route.request().url();
    requests.push(url);
    if (url === brokenCover) {
      await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' });
    } else {
      await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: coverSvg });
    }
  });
  return requests;
}

async function expectTitle(container: Locator, expected: ExpectedRow) {
  await expect(container.locator('.heading')).toHaveText(expected.title);
  if (expected.originalTitle) {
    await expect(container.locator('.original-title')).toHaveText(expected.originalTitle);
  } else {
    await expect(container.locator('.original-title')).toHaveCount(0);
  }
  const review = container.locator('.review');
  if (expected.review) {
    expect(await review.evaluate((element) => element.textContent)).toBe(expected.review);
    await expect(review).toHaveCSS('white-space', 'pre-wrap');
    expect(await review.evaluate((element) => element.childElementCount)).toBe(0);
  } else {
    await expect(review).toHaveCount(0);
  }
}

async function expectRecord(record: Locator, expected: ExpectedRow) {
  if (expected.status) await expect(record.locator('.record-status')).toHaveText(expected.status);
  else await expect(record.locator('.record-status')).toHaveCount(0);
  if (expected.date) {
    await expect(record.locator('time')).toHaveText(expected.date);
    await expect(record.locator('time')).toHaveAttribute('datetime', expected.date);
  } else {
    await expect(record.locator('time')).toHaveCount(0);
  }
  if (expected.rating) {
    await expectRating(record.locator('.rating'), expected.rating);
  } else {
    await expect(record.locator('.rating')).toHaveCount(0);
  }
  if (!expected.status && !expected.date && !expected.rating) {
    await expect(record).toHaveText('—');
  } else {
    await expect(record).not.toContainText('—');
  }
}

async function expectRating(rating: Locator, value?: number) {
  if (value) {
    await expect(rating.locator('.sr-only')).toHaveText(`Rating: ${value} out of 5`);
    await expect(rating.locator('[aria-hidden="true"]')).toHaveText(`${value}/5`);
  } else {
    await expect(rating).toHaveText('—');
  }
}

async function expectFixtureGallery(page: Page, kind: MediaKind, data: MediaLists = fixture) {
  await expect(page.locator('.channel-heading .count')).toHaveText(`${data[kind].length} kept`);
  const nav = page.getByRole('navigation', { name: 'Kinds' });
  await expect(nav.getByRole('link')).toHaveText(
    (Object.keys(kinds) as MediaKind[]).map(item => `${kinds[item].label}${data[item].length}`),
  );
  await expect(nav.getByRole('link', { name: new RegExp(kinds[kind].label) }))
    .toHaveAttribute('aria-current', 'page');
  const views = page.getByRole('navigation', { name: 'Views' });
  await expect(views).toBeVisible();
  await expect(views.getByRole('link')).toHaveText(['List', 'Gallery']);
  await expect(views.getByRole('link', { name: 'Gallery' })).toHaveAttribute('aria-current', 'page');
  await expect(views.getByRole('link', { name: 'List' })).not.toHaveAttribute('aria-current', 'page');
  const gallery = page.getByRole('list', { name: `${kinds[kind].label} gallery` });
  await expect(gallery).toBeVisible();
  await expect(page.locator('.tbl')).toHaveCount(0);
  const cards = gallery.getByRole('listitem');
  await expect(cards).toHaveCount(data[kind].length);
  const coverBoxes: Record<string, { width: number; height: number }> = {};
  for (const [index, expected] of expectedRows[kind].entries()) {
    const card = cards.nth(index);
    await card.scrollIntoViewIfNeeded();
    await expectTitle(card, expected);
    await expectRecord(card.locator('.record'), expected);
    const cover = card.locator('.cover');
    const box = await cover.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs(box!.width / box!.height - 2 / 3)).toBeLessThan(0.03);
    if (expected.cover === 'ok') {
      const img = cover.locator('img');
      await expect(img).toHaveCount(1);
      await expect(cover.locator('.cover-placeholder')).toHaveCount(0);
      await expect(img).toHaveAttribute('alt', '');
      await expect(img).toHaveAttribute('loading', 'lazy');
      await expect(img).toHaveAttribute('src', okCover);
      expect(await img.evaluate((element) => getComputedStyle(element).objectFit)).toBe('contain');
      await expect.poll(() =>
        img.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0),
      ).toBe(true);
      const imgBox = await img.boundingBox();
      expect(imgBox).not.toBeNull();
      coverBoxes.ok = { width: imgBox!.width, height: imgBox!.height };
    } else {
      await expect(cover.locator('img')).toHaveCount(0);
      const placeholder = cover.locator('.cover-placeholder');
      await expect(placeholder).toBeVisible();
      const placeholderBox = await placeholder.boundingBox();
      expect(placeholderBox).not.toBeNull();
      coverBoxes[expected.cover ?? 'none'] = { width: placeholderBox!.width, height: placeholderBox!.height };
    }
  }
  if (coverBoxes.ok) {
    for (const key of ['fail', 'none']) {
      if (!coverBoxes[key]) continue;
      expect(coverBoxes[key]!.width).toBeCloseTo(coverBoxes.ok.width, 0);
      expect(coverBoxes[key]!.height).toBeCloseTo(coverBoxes.ok.height, 0);
    }
  }
}

test('both Media views show only the title on mobile and full title metadata on desktop', async ({ page }, info) => {
  const { server, origin } = await startMediaSite(info.outputPath('browser-original-titles'));
  try {
    for (const width of [1366, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const kind of ['book', 'movie', 'series', 'game'] as const) {
        for (const view of ['list', 'gallery'] as const) {
          await page.goto(`${origin}/media?type=${kind}&view=${view}`);
          const index = kind === 'book' ? 2 : 0;
          const entry = fixture[kind][index]!;
          const item = page.locator(view === 'list' ? '.tr:not(.head)' : '.card').nth(index);
          const title = item.locator('.title');
          const heading = title.locator('.heading');
          const original = title.locator('.original-title');
          const review = item.locator('.review');
          await expect(original).toHaveText(entry.originalTitle!);
          if (kind === 'game') await expect(title).not.toContainText('Studio A');
          if (width === 320) {
            await expect(heading).toHaveText(entry.title, { useInnerText: true });
            await expect(original).not.toBeVisible();
            await expect(review).not.toBeVisible();
            continue;
          }
          await expect(heading).toHaveText(expectedRows[kind][index]!.title, { useInnerText: true });
          await expect(review).toBeVisible();
          const headingBox = await heading.boundingBox();
          const originalBox = await original.boundingBox();
          expect(headingBox).not.toBeNull();
          expect(originalBox).not.toBeNull();
          expect(originalBox!.y).toBeGreaterThanOrEqual(headingBox!.y + headingBox!.height);
          const sizes = await title.evaluate(element => ({
            heading: parseFloat(getComputedStyle(element.querySelector('.heading')!).fontSize),
            original: parseFloat(getComputedStyle(element.querySelector('.original-title')!).fontSize),
          }));
          expect(sizes.original).toBeLessThan(sizes.heading);
        }
      }
    }
  } finally {
    await server.close();
  }
});

test('the Media fixture renders records, reviews and switches kinds in place', async ({ page }, info) => {
  const root = info.outputPath('browser-media');
  const { server, origin } = await startMediaSite(root);
  const requests = await mockCovers(page);
  try {
    await page.setViewportSize({ width: 1366, height: 280 });
    await page.goto(`${origin}/media`);
    await expectFixtureMedia(page, 'book');
    const views = page.getByRole('navigation', { name: 'Views' });
    await expect(views).toBeVisible();
    await expect(views.getByRole('link', { name: 'List' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.media-page .cover img')).toHaveCount(0);
    await expect(page.locator('.media-page')).not.toContainText('2026-01-01');
    await expect(page.locator('.media-page')).not.toContainText('book.webp');
    await expect(page.locator('.media-page')).not.toContainText('example.org/books/three');
    await expect(page.locator('.media-page .review *')).toHaveCount(0);
    const geometry = () => page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Kinds"]')!;
      const links = Array.from(nav.querySelectorAll('a'), (link) => {
        const { x, y, width, height } = link.getBoundingClientRect();
        return [x, y, width, height, getComputedStyle(link).fontWeight];
      });
      const cells = Array.from(document.querySelectorAll('.media-page .head + .tr [role="cell"]'), (cell) => {
        const { x, y, width } = cell.getBoundingClientRect();
        return { x, y, width };
      });
      return { links, cells, scrollX: nav.scrollLeft, scrollY: window.scrollY, documentWidth: document.documentElement.scrollWidth };
    });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0, 36));
    const before = await geometry();
    expect(before.scrollY).toBe(36);
    expect(before.documentWidth).toBe(1366);
    expect(before.cells).toHaveLength(5);
    expect(before.cells[1]!.x).toBeGreaterThan(before.cells[0]!.x);
    expect(before.cells[2]!.x).toBeGreaterThan(before.cells[1]!.x);
    expect(before.cells[3]!.x).toBeGreaterThan(before.cells[2]!.x);
    expect(before.cells[4]!.x).toBeGreaterThan(before.cells[3]!.x);
    const nav = page.getByRole('navigation', { name: 'Kinds' });
    for (const kind of ['movie', 'book', 'series', 'book', 'game', 'movie', 'series', 'book'] as const) {
      await nav.getByRole('link', { name: new RegExp(kinds[kind].label, 'i') }).click();
      await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}$`));
      await expectFixtureMedia(page, kind);
      const state = await geometry();
      expect(state.links, kind).toEqual(before.links);
      expect(state.scrollX, kind).toBe(before.scrollX);
      expect(state.scrollY, kind).toBe(before.scrollY);
      expect(state.documentWidth, kind).toBe(before.documentWidth);
      expect(state.cells).toHaveLength(kind === 'series' ? 4 : 5);
      for (let index = 1; index < state.cells.length; index++)
        expect(state.cells[index]!.x, kind).toBeGreaterThan(state.cells[index - 1]!.x);
      if (kind === 'book')
        expect(state.cells.map(cell => ({ x: cell.x, width: cell.width })), kind)
          .toEqual(before.cells.map(cell => ({ x: cell.x, width: cell.width })));
    }
    expect(requests).toEqual([]);
  } finally {
    await server.close();
  }
});

test('the Media fixture renders empty states when every kind is empty', async ({ page }, info) => {
  const root = info.outputPath('browser-media-empty');
  const empty: MediaLists = { book: [], movie: [], series: [], game: [] };
  const { server, origin } = await startMediaSite(root, empty);
  try {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(`${origin}/media`);
    await expect(page.locator('.channel-heading .count')).toHaveText('0 kept');
    const nav = page.getByRole('navigation', { name: 'Kinds' });
    await expect(nav.getByRole('link')).toHaveText(['Book0', 'Movie0', 'Series0', 'Game0']);
    await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(0);
    for (const kind of ['book', 'movie', 'series', 'game'] as const) {
      if (kind !== 'book') {
        const link = nav.getByRole('link', { name: new RegExp(kinds[kind].label, 'i') });
        await link.click();
        await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}$`));
        await expect(link).toHaveAttribute('aria-current', 'page');
      }
      await expect(page.locator('.channel-heading .count')).toHaveText('0 kept');
      const emptyText = { book: 'No books yet.', movie: 'No movies yet.', series: 'No series yet.', game: 'No games yet.' };
      await expect(page.getByText(emptyText[kind])).toBeVisible();
      await expect(page.getByRole('table')).toHaveCount(0);
      await expect(page.locator('.tbl')).toHaveCount(0);
    }
  } finally {
    await server.close();
  }
});

test('the Media fixture limits review widths and keeps content readable', async ({ page }, info) => {
  const root = info.outputPath('browser-media-responsive');
  const { server, origin } = await startMediaSite(root);
  const requests = await mockCovers(page);
  try {
    for (const [width, rootFontSize] of [[1920, 16], [1366, 16], [721, 16], [390, 16], [320, 16], [320, 24]] as const) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${origin}/media`);
      await page.addStyleTag({ content: `html { font-size: ${rootFontSize}px; }` });
      await expect(page.getByRole('navigation', { name: 'Kinds' })).toBeVisible();
      await expectFixtureMedia(page, 'book');
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const nav = page.getByRole('navigation', { name: 'Kinds' });
      const mobile = width <= 720;
      if (mobile) {
        for (const name of ['Kinds', 'Views']) {
          const menu = page.getByRole('navigation', { name });
          const box = (await menu.boundingBox())!;
          for (const link of await menu.getByRole('link').all()) {
            const linkBox = (await link.boundingBox())!;
            expect(linkBox.x).toBeGreaterThanOrEqual(box.x - 1);
            expect(linkBox.x + linkBox.width).toBeLessThanOrEqual(box.x + box.width + 1);
            expect(linkBox.height).toBeGreaterThanOrEqual(44);
          }
        }
      }
      for (const kind of ['book', 'movie', 'series', 'game'] as const) {
        if (kind !== 'book') {
          await nav.getByRole('link', { name: new RegExp(kinds[kind].label, 'i') }).click();
          await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}$`));
        }
        await expectFixtureMedia(page, kind);
        const table = page.getByRole('table', { name: kinds[kind].label });
        const tableWidth = (await table.boundingBox())!.width;
        if (!mobile) {
          const reviewHeader = (await table.getByRole('columnheader', { name: 'Review' }).boundingBox())!;
          expect(reviewHeader.width).toBeLessThanOrEqual(tableWidth / 3);
        }
        const layout = await page.evaluate(() => {
          const rows = Array.from(document.querySelectorAll<HTMLElement>('.media-page .tr:not(.head)'));
          return rows.map((row) => {
            const cells = Array.from(row.querySelectorAll<HTMLElement>('[role="cell"]'), (cell) => {
              const box = cell.getBoundingClientRect();
              return {
                x: box.x, y: box.y, width: box.width, height: box.height,
                scrollWidth: cell.scrollWidth, clientWidth: cell.clientWidth,
              };
            });
            const review = row.querySelector<HTMLElement>('.review');
            const reviewBox = review?.getBoundingClientRect();
            const reviewStyle = review ? getComputedStyle(review) : null;
            return {
              cells,
              review: review && reviewBox && reviewStyle ? {
                x: reviewBox.x, y: reviewBox.y, width: reviewBox.width, height: reviewBox.height,
                fontSize: parseFloat(reviewStyle.fontSize),
                lineHeight: parseFloat(reviewStyle.lineHeight),
                whiteSpace: reviewStyle.whiteSpace,
                children: review.childElementCount,
                scrollWidth: review.scrollWidth,
                clientWidth: review.clientWidth,
                text: review.textContent,
              } : null,
            };
          });
        });
        expect(layout.length).toBe(fixture[kind].length);
        for (const [index, row] of layout.entries()) {
          expect(row.cells).toHaveLength(kind === 'series' ? 4 : 5);
          const title = row.cells[0]!;
          const record = row.cells.at(-3)!;
          const rating = row.cells.at(-2)!;
          const reviewCell = row.cells.at(-1)!;
          expect(rating.x).toBeGreaterThan(record.x);
          expect(rating.x + rating.width).toBeLessThanOrEqual(width);
          expect(rating.scrollWidth).toBeLessThanOrEqual(rating.clientWidth + 1);
          if (mobile) {
            expect(title.width).toBeGreaterThan(tableWidth * 0.85);
            expect(record.y).toBeGreaterThanOrEqual(title.y + title.height);
            expect(rating.y).toBe(record.y);
            expect(reviewCell.width).toBe(0);
            const detail = row.cells.slice(1, -3)[0];
            if (detail) {
              expect(detail.x).toBeCloseTo(title.x, 0);
              expect(detail.y).toBe(record.y);
              expect(detail.x + detail.width).toBeLessThan(record.x);
            }
          } else {
            expect(reviewCell.width).toBeLessThanOrEqual(tableWidth / 3);
            expect(reviewCell.x).toBeGreaterThan(rating.x);
            for (let column = 1; column < row.cells.length; column++)
              expect(row.cells[column]!.x).toBeGreaterThan(row.cells[column - 1]!.x);
          }
          expect(record.x + record.width).toBeLessThanOrEqual(width);
          expect(record.width).toBeGreaterThan(60);
          expect(record.scrollWidth).toBeLessThanOrEqual(record.clientWidth + 1);
          const expected = expectedRows[kind][index]!;
          if (expected.review && !mobile) {
            expect(row.review).not.toBeNull();
            const review = row.review!;
            expect(review.text).toBe(expected.review);
            expect(review.children).toBe(0);
            expect(review.whiteSpace).toBe('pre-wrap');
            expect(review.fontSize).toBeGreaterThanOrEqual(12);
            expect(review.height).toBeGreaterThan(review.lineHeight * 1.5);
            expect(review.x).toBeGreaterThanOrEqual(0);
            expect(review.x + review.width).toBeLessThanOrEqual(width);
            expect(review.scrollWidth).toBeLessThanOrEqual(review.clientWidth + 1);
          } else if (!expected.review) {
            expect(row.review).toBeNull();
          }
        }
        if (mobile) {
          const head = await page.locator('.media-page .tr.head').evaluate((element) => {
            const style = getComputedStyle(element);
            const box = element.getBoundingClientRect();
            return { position: style.position, clipPath: style.clipPath, width: box.width, height: box.height };
          });
          expect(head.position).toBe('absolute');
          expect(head.clipPath).toContain('50%');
          expect(head.width).toBeLessThanOrEqual(1);
          expect(head.height).toBeLessThanOrEqual(1);
        }
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
    }
    expect(requests).toEqual([]);
  } finally {
    await server.close();
  }
});
test('Media records do not render as opaque blocks', async ({ page }, info) => {
  const { server, origin } = await startMediaSite(info.outputPath('browser-media-record-style'));
  try {
    await page.goto(`${origin}/media?type=game`);
    const record = page.getByRole('table', { name: 'Game' }).locator('.record').first();
    await expect(record).toBeVisible();
    await expect(record).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(record.locator('.record-status')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(record.locator('.record-status')).toHaveCSS('position', 'static');
    await page.getByRole('navigation', { name: 'Views' }).getByRole('link', { name: 'Gallery' }).click();
    const galleryStatus = page.getByRole('list', { name: 'Game gallery' }).locator('.record .record-status').first();
    await expect(galleryStatus).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const dayColor = await galleryStatus.evaluate(element => getComputedStyle(element).color);
    await page.locator('body').evaluate(element => element.classList.add('night'));
    const nightColor = await page.locator('.card .title').first().evaluate(element => getComputedStyle(element).color);
    expect(nightColor).not.toBe(dayColor);
    await expect(galleryStatus).toHaveCSS('color', nightColor);
  } finally {
    await server.close();
  }
});

test('the Media gallery shows every record, covers and placeholders while List stays cover-free', async ({ page }, info) => {
  const root = info.outputPath('browser-media-gallery');
  const { server, origin } = await startMediaSite(root);
  const requests = await mockCovers(page);
  try {
    await page.setViewportSize({ width: 1366, height: 1200 });
    await page.goto(`${origin}/media?type=book&view=gallery`);
    await expectFixtureGallery(page, 'book');
    await expect.poll(() => requests.filter(url => url === brokenCover).length).toBe(1);
    await page.waitForTimeout(150);
    expect(requests.filter(url => url === brokenCover)).toHaveLength(1);
    expect(requests.filter(url => url === okCover)).toHaveLength(1);
    expect(requests.every(url => url === okCover || url === brokenCover)).toBe(true);

    const kindsNav = page.getByRole('navigation', { name: 'Kinds' });
    for (const kind of ['movie', 'series', 'game'] as const) {
      await kindsNav.getByRole('link', { name: new RegExp(kinds[kind].label, 'i') }).click();
      await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}&view=gallery$`));
      await expectFixtureGallery(page, kind);
    }
    expect(requests).toHaveLength(2);

    await page.getByRole('navigation', { name: 'Views' }).getByRole('link', { name: 'List' }).click();
    await expect(page).toHaveURL(/\/media\?type=game$/);
    await expectFixtureMedia(page, 'game');
    await expect(page.locator('.media-page .cover img')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(requests).toHaveLength(2);

    await kindsNav.getByRole('link', { name: /Book/ }).click();
    await expect(page).toHaveURL(/\/media\?type=book$/);
    await expectFixtureMedia(page, 'book');
    await expect(page.locator('.media-page .cover img')).toHaveCount(0);
    expect(requests).toHaveLength(2);
  } finally {
    await server.close();
  }
});

test('the Media view defaults to List, preserves query parameters and replaces history entries', async ({ page }, info) => {
  const root = info.outputPath('browser-media-query');
  const { server, origin } = await startMediaSite(root);
  await mockCovers(page);
  try {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(`${origin}/`);
    await page.goto(`${origin}/media`);
    await expectFixtureMedia(page, 'book');
    const views = page.getByRole('navigation', { name: 'Views' });
    await expect(views.getByRole('link', { name: 'List' })).toHaveAttribute('aria-current', 'page');
    const kindsNav = page.getByRole('navigation', { name: 'Kinds' });

    await views.getByRole('link', { name: 'Gallery' }).click();
    await expect(page).toHaveURL(/\/media\?view=gallery$/);
    await expectFixtureGallery(page, 'book');
    await kindsNav.getByRole('link', { name: /Movie/ }).click();
    await expect(page).toHaveURL(/\/media\?type=movie&view=gallery$/);
    await expectFixtureGallery(page, 'movie');
    await views.getByRole('link', { name: 'List' }).click();
    await expect(page).toHaveURL(/\/media\?type=movie$/);
    await expectFixtureMedia(page, 'movie');
    await kindsNav.getByRole('link', { name: /Series/ }).click();
    await expect(page).toHaveURL(/\/media\?type=series$/);
    await expectFixtureMedia(page, 'series');
    const galleryLink = views.getByRole('link', { name: 'Gallery' });
    await galleryLink.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/media\?type=series&view=gallery$/);
    await expectFixtureGallery(page, 'series');

    await page.goBack();
    await expect(page).toHaveURL(`${origin}/`);

    await page.goto(`${origin}/media?type=movie&view=gallery`);
    await expectFixtureGallery(page, 'movie');
    await page.reload();
    await expectFixtureGallery(page, 'movie');
    await page.goto(`${origin}/media?type=series&view=bogus`);
    await expectFixtureMedia(page, 'series');
    await expect(views.getByRole('link', { name: 'List' })).toHaveAttribute('aria-current', 'page');
    await views.getByRole('link', { name: 'Gallery' }).click();
    await expect(page).toHaveURL(/\/media\?type=series&view=gallery$/);
    await page.goto(`${origin}/media?view=gallery`);
    await expectFixtureGallery(page, 'book');
    await page.goto(`${origin}/media?view=unknown`);
    await expectFixtureMedia(page, 'book');
  } finally {
    await server.close();
  }
});
test('the Media view switch is hidden and gallery URLs fall back to List when no kind has a cover', async ({ page }, info) => {
  const root = info.outputPath('browser-media-no-covers');
  const { server, origin } = await startMediaSite(root, noCoverFixture);
  const requests = await mockCovers(page);
  try {
    await page.setViewportSize({ width: 1366, height: 900 });
    const cases: [string, MediaKind][] = [
      ['/media', 'book'],
      ['/media?view=gallery', 'book'],
      ['/media?type=game&view=gallery', 'game'],
      ['/media?type=movie&view=invalid', 'movie'],
    ];
    for (const [path, kind] of cases) {
      await page.goto(`${origin}${path}`);
      await expectFixtureMedia(page, kind);
      await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(0);
      await expect(page.locator('.cards')).toHaveCount(0);
      await expect(page.locator('.media-page .cover img')).toHaveCount(0);
    }
    await page.goto(`${origin}/media?view=gallery`);
    await expectFixtureMedia(page, 'book');
    await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(0);
    await page.reload();
    await expectFixtureMedia(page, 'book');
    await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(requests).toEqual([]);
  } finally {
    await server.close();
  }
});

test('the Media gallery keeps the empty state and the view switch when a kind is empty', async ({ page }, info) => {
  const root = info.outputPath('browser-media-empty-kind');
  const partial: MediaLists = { ...fixture, movie: [] };
  const { server, origin } = await startMediaSite(root, partial);
  const requests = await mockCovers(page);
  try {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(`${origin}/media?type=movie&view=gallery`);
    const views = page.getByRole('navigation', { name: 'Views' });
    await expect(views).toBeVisible();
    await expect(views.getByRole('link', { name: 'Gallery' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('No movies yet.')).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.locator('.tbl')).toHaveCount(0);
    await expect(page.locator('.cards')).toHaveCount(0);
    await expect(page.locator('.card')).toHaveCount(0);
    await expect(page.locator('.media-page .cover img')).toHaveCount(0);
    expect(requests).toEqual([]);

    await views.getByRole('link', { name: 'List' }).click();
    await expect(page).toHaveURL(/\/media\?type=movie$/);
    await expect(page.getByText('No movies yet.')).toBeVisible();
    await expect(views.getByRole('link', { name: 'List' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.locator('.cards')).toHaveCount(0);

    await views.getByRole('link', { name: 'Gallery' }).click();
    await expect(page).toHaveURL(/\/media\?type=movie&view=gallery$/);
    await expect(page.getByText('No movies yet.')).toBeVisible();
    await page.getByRole('navigation', { name: 'Kinds' }).getByRole('link', { name: /Book/ }).click();
    await expect(page).toHaveURL(/\/media\?type=book&view=gallery$/);
    await expectFixtureGallery(page, 'book', partial);
  } finally {
    await server.close();
  }
});

test('the Media gallery keeps covers, records and long reviews readable across screen sizes', async ({ page }, info) => {
  const root = info.outputPath('browser-media-gallery-responsive');
  const { server, origin } = await startMediaSite(root);
  await mockCovers(page);
  try {
    for (const width of [1366, 600, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${origin}/media?type=book&view=gallery`);
      await page.evaluate(() => document.fonts.ready);
      for (const kind of ['book', 'movie', 'series', 'game'] as const) {
        if (kind !== 'book') {
          await page.getByRole('navigation', { name: 'Kinds' })
            .getByRole('link', { name: new RegExp(kinds[kind].label, 'i') }).click();
          await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}&view=gallery$`));
        }
        await expectFixtureGallery(page, kind);
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        const layout = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll<HTMLElement>('.media-page .card'));
          return cards.map((card) => {
            const box = card.getBoundingClientRect();
            const cover = card.querySelector<HTMLElement>('.cover')!;
            const coverBox = cover.getBoundingClientRect();
            const image = card.querySelector<HTMLElement>('.cover img');
            const placeholder = card.querySelector<HTMLElement>('.cover-placeholder');
            const record = card.querySelector<HTMLElement>('.record')!;
            const recordBox = record.getBoundingClientRect();
            const review = card.querySelector<HTMLElement>('.review');
            const reviewBox = review?.getBoundingClientRect();
            const reviewStyle = review ? getComputedStyle(review) : null;
            return {
              x: box.x,
              width: box.width,
              cover: { x: coverBox.x, width: coverBox.width, height: coverBox.height },
              coverContent: {
                imageX: image?.getBoundingClientRect().x ?? null,
                placeholderX: placeholder?.getBoundingClientRect().x ?? null,
                imageWidth: image?.getBoundingClientRect().width ?? null,
                placeholderWidth: placeholder?.getBoundingClientRect().width ?? null,
              },
              record: {
                x: recordBox.x,
                width: recordBox.width,
                scrollWidth: record.scrollWidth,
                clientWidth: record.clientWidth,
              },
              review: review && reviewBox && reviewStyle ? {
                x: reviewBox.x,
                y: reviewBox.y,
                width: reviewBox.width,
                height: reviewBox.height,
                fontSize: parseFloat(reviewStyle.fontSize),
                lineHeight: parseFloat(reviewStyle.lineHeight),
                whiteSpace: reviewStyle.whiteSpace,
                children: review.childElementCount,
                scrollWidth: review.scrollWidth,
                clientWidth: review.clientWidth,
                text: review.textContent,
              } : null,
            };
          });
        });
        expect(layout.length).toBe(fixture[kind].length);
        if (width === 600) expect(layout[1]!.x).toBeGreaterThan(layout[0]!.x);
        if (width <= 390) expect(layout[1]!.x).toBe(layout[0]!.x);
        for (const [index, card] of layout.entries()) {
          expect(card.x).toBeGreaterThanOrEqual(0);
          expect(card.x + card.width).toBeLessThanOrEqual(width + 0.5);
          expect(card.cover.x).toBeGreaterThanOrEqual(card.x);
          expect(card.cover.x + card.cover.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
          expect(Math.abs(card.cover.width / card.cover.height - 2 / 3)).toBeLessThan(0.03);
          expect(card.coverContent.imageX ?? card.coverContent.placeholderX).not.toBeNull();
          expect(card.record.x).toBeGreaterThanOrEqual(card.x);
          expect(card.record.x + card.record.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
          expect(card.record.scrollWidth).toBeLessThanOrEqual(card.record.clientWidth + 1);
          const expected = expectedRows[kind][index]!;
          if (expected.review && width > 720) {
            expect(card.review).not.toBeNull();
            const review = card.review!;
            expect(review.text).toBe(expected.review);
            expect(review.children).toBe(0);
            expect(review.whiteSpace).toBe('pre-wrap');
            expect(review.fontSize).toBeGreaterThanOrEqual(12);
            expect(review.x).toBeGreaterThanOrEqual(card.x);
            expect(review.x + review.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
            expect(review.scrollWidth).toBeLessThanOrEqual(review.clientWidth + 1);
            if (expected.review === longReview) expect(review.height).toBeGreaterThan(review.lineHeight * 1.5);
          } else if (expected.review) {
            expect(card.review?.width).toBe(0);
          } else {
            expect(card.review).toBeNull();
          }
        }
      }
    }
  } finally {
    await server.close();
  }
});

test('the Media view and kind switches preserve scroll and do not add history entries', async ({ page }, info) => {
  const root = info.outputPath('browser-media-scroll');
  const { server, origin } = await startMediaSite(root);
  await mockCovers(page);
  try {
    for (const width of [1366, 390, 320]) {
      await page.setViewportSize({ width, height: 280 });
      await page.goto(`${origin}/media`);
      await page.evaluate(() => document.fonts.ready);
      const initial = await page.evaluate(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, Math.min(36, max));
        return { max, y: window.scrollY };
      });
      expect(initial.max).toBeGreaterThan(0);
      expect(initial.y).toBeGreaterThan(0);
      let previous = initial.y;
      const check = async () => {
        const state = await page.evaluate(() => ({
          y: window.scrollY,
          max: document.documentElement.scrollHeight - window.innerHeight,
          documentWidth: document.documentElement.scrollWidth,
        }));
        expect(state.y).toBe(Math.min(previous, state.max));
        previous = state.y;
        expect(state.documentWidth).toBe(width);
      };
      const views = page.getByRole('navigation', { name: 'Views' });
      const kindsNav = page.getByRole('navigation', { name: 'Kinds' });
      await views.getByRole('link', { name: 'Gallery' }).click();
      await expect(page).toHaveURL(/\/media\?view=gallery$/);
      await expect(page.getByRole('list', { name: 'Book gallery' })).toBeVisible();
      await check();
      await kindsNav.getByRole('link', { name: /Movie/ }).click();
      await expect(page).toHaveURL(/\/media\?type=movie&view=gallery$/);
      await expect(page.getByRole('list', { name: 'Movie gallery' })).toBeVisible();
      await check();
      await kindsNav.getByRole('link', { name: /Book/ }).click();
      await expect(page).toHaveURL(/\/media\?type=book&view=gallery$/);
      await expect(page.getByRole('list', { name: 'Book gallery' })).toBeVisible();
      await check();
      await views.getByRole('link', { name: 'List' }).click();
      await expect(page).toHaveURL(/\/media\?type=book$/);
      await expect(page.getByRole('table', { name: 'Book' })).toBeVisible();
      await check();
      await kindsNav.getByRole('link', { name: /Series/ }).click();
      await expect(page).toHaveURL(/\/media\?type=series$/);
      await expect(page.getByRole('table', { name: 'Series' })).toBeVisible();
      await check();
    }
  } finally {
    await server.close();
  }
});
