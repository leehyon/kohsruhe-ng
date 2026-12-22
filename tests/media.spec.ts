import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { createServer, type Plugin } from 'vite';
import type { MediaKind, MediaLists } from '../src/media';

const longReview = [
  '这是一段很长的中文短评，用来检查在窄屏幕上能否自然换行而不会把右侧的记录列挤出页面。',
  'A long English review keeps wrapping inside the title column without pushing the record column out of view.',
  'continuous-string-without-any-spaces-'.repeat(6),
].join('\n');

const fixture: MediaLists = {
  book: [
    { id: 'book-one', title: 'Fixture Book One' },
    { id: 'book-two', title: 'Fixture Book Two', author: 'Author B', releaseYear: 2024, status: 'in_progress', progress: 42 },
    {
      id: 'book-three', title: 'Fixture Book Three', author: 'Author C',
      originalTitle: 'Fixture Book Original', lang: 'en', status: 'completed',
      startedAt: '2026-01-01', completedAt: '2026-01-02', rating: 5,
      review: 'First line.\nSecond line with <b>plain</b> & <i>text</i>.',
      tags: ['fiction', 'favorite'],
      cover: 'https://images.kohsruhe.com/media/book.webp',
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
      id: 'movie-one', title: 'Fixture Movie One', director: 'Director A', releaseYear: 2021,
      status: 'completed', completedAt: '2026-02-03', rating: 4, review: longReview, platform: 'Cinema',
    },
    { id: 'movie-two', title: 'Fixture Movie Two', director: 'Director B', status: 'wishlist' },
  ],
  series: [
    {
      id: 'series-one', title: 'Fixture Series One', season: 'whole', releaseYear: 2015,
      status: 'completed', completedAt: '2026-03-04', episode: 10, totalEpisodes: 10, platform: 'Streaming',
    },
    {
      id: 'series-two', title: 'Fixture Series Two', season: 2, releaseYear: 2016,
      status: 'in_progress', episode: 3, totalEpisodes: 10, platform: 'Streaming',
    },
    { id: 'series-three', title: 'Fixture Series Three', releaseYear: 2017 },
  ],
  game: [
    {
      id: 'game-one', title: 'Fixture Game One', developer: 'Studio A', releaseYear: 2020,
      status: 'in_progress', platform: 'PC', playtimeHours: 12.5, completion: 'main_story',
    },
    {
      id: 'game-two', title: 'Fixture Game Two', developer: 'Studio B',
      status: 'completed', completedAt: '2026-04-05', completion: 'all_achievements',
    },
    {
      id: 'game-three', title: 'Fixture Game Three', developer: 'Studio C',
      status: 'on_hold', platform: 'Console', tags: ['action'], completion: 'personal_goal',
    },
  ],
};

const kinds = {
  book: { label: 'Book', detail: 'Author', record: 'Record' },
  movie: { label: 'Movie', detail: 'Director', record: 'Record' },
  series: { label: 'Series', detail: 'Season', record: 'Record' },
  game: { label: 'Game', detail: 'Studio', record: 'Record' },
} satisfies Record<MediaKind, { label: string; detail: string; record: string }>;

type ExpectedRow = {
  title: string;
  detail: string;
  status?: string;
  date?: string;
  rating?: number;
  review?: string;
};

const expectedRows = {
  book: [
    { title: 'Fixture Book One', detail: '—' },
    { title: 'Fixture Book Two (2024)', detail: 'Author B', status: 'Reading' },
    {
      title: 'Fixture Book Three', detail: 'Author C', status: 'Finished', date: '2026-01-02',
      rating: 5, review: 'First line.\nSecond line with <b>plain</b> & <i>text</i>.',
    },
    { title: 'Fixture Book Four', detail: 'Author D', status: 'Dropped' },
    { title: 'Fixture Book Five (2020)', detail: 'Author E', status: 'Finished', date: '2026-01-03' },
    { title: 'Fixture Book Six', detail: 'Author F', status: 'Finished' },
    { title: 'Fixture Book Seven', detail: 'Author G', rating: 4 },
  ],
  movie: [
    {
      title: 'Fixture Movie One (2021)', detail: 'Director A', status: 'Finished', date: '2026-02-03',
      rating: 4, review: longReview,
    },
    { title: 'Fixture Movie Two', detail: 'Director B', status: 'Wishlist' },
  ],
  series: [
    { title: 'Fixture Series One (2015)', detail: 'Whole series', status: 'Finished', date: '2026-03-04' },
    { title: 'Fixture Series Two (2016)', detail: 'Season 2', status: 'Watching' },
    { title: 'Fixture Series Three (2017)', detail: '—' },
  ],
  game: [
    { title: 'Fixture Game One (2020)', detail: 'Studio A', status: 'Playing' },
    { title: 'Fixture Game Two', detail: 'Studio B', status: 'Finished', date: '2026-04-05' },
    { title: 'Fixture Game Three', detail: 'Studio C', status: 'Paused' },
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

const router = createRouter({ history: createWebHistory(), routes: [{ path: '/media', component: MediaPage }] });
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
  await expect(table.getByRole('columnheader')).toHaveText([
    'Title', kinds[kind].detail, kinds[kind].record,
  ]);
  const rows = table.getByRole('row');
  await expect(rows).toHaveCount(fixture[kind].length + 1);
  for (const [index, expected] of expectedRows[kind].entries()) {
    const cells = rows.nth(index + 1).getByRole('cell');
    await expect(cells.nth(0).locator('.heading')).toHaveText(expected.title);
    const review = cells.nth(0).locator('.review');
    if (expected.review) {
      expect(await review.evaluate((element) => element.textContent)).toBe(expected.review);
      await expect(review).toHaveCSS('white-space', 'pre-wrap');
      expect(await review.evaluate((element) => element.childElementCount)).toBe(0);
    } else {
      await expect(review).toHaveCount(0);
    }
    await expect(cells.nth(1)).toHaveText(expected.detail);
    const record = cells.nth(2);
    if (expected.status) await expect(record.locator('.status')).toHaveText(expected.status);
    else await expect(record.locator('.status')).toHaveCount(0);
    if (expected.date) {
      await expect(record.locator('time')).toHaveText(expected.date);
      await expect(record.locator('time')).toHaveAttribute('datetime', expected.date);
    } else {
      await expect(record.locator('time')).toHaveCount(0);
    }
    if (expected.rating) {
      const rating = record.locator('.rating');
      await expect(rating.locator('.sr-only')).toHaveText(`Rating: ${expected.rating} out of 5`);
      await expect(rating.locator('[aria-hidden="true"]')).toHaveText(`${expected.rating}/5`);
    } else {
      await expect(record.locator('.rating')).toHaveCount(0);
    }
    if (!expected.status && !expected.date && !expected.rating) {
      await expect(record).toHaveText('—');
    } else {
      await expect(record).not.toContainText('—');
    }
  }
}

test('the Media fixture renders records, reviews and switches kinds in place', async ({ page }, info) => {
  const root = info.outputPath('browser-media');
  const { server, origin } = await startMediaSite(root);
  try {
    await page.setViewportSize({ width: 1366, height: 280 });
    await page.goto(`${origin}/media`);
    await expectFixtureMedia(page, 'book');
    await expect(page.locator('.media-page img')).toHaveCount(0);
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
    expect(before.cells).toHaveLength(3);
    expect(before.cells[1]!.x).toBeGreaterThan(before.cells[0]!.x);
    expect(before.cells[2]!.x).toBeGreaterThan(before.cells[1]!.x);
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
      expect(state.cells).toHaveLength(3);
      expect(state.cells[1]!.x, kind).toBeGreaterThan(state.cells[0]!.x);
      expect(state.cells[2]!.x, kind).toBeGreaterThan(state.cells[1]!.x);
      expect(state.cells.map(cell => ({ x: cell.x, width: cell.width })), kind)
        .toEqual(before.cells.map(cell => ({ x: cell.x, width: cell.width })));
    }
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

test('the Media fixture keeps reviews readable and Record in view at desktop, 390px and 320px', async ({ page }, info) => {
  const root = info.outputPath('browser-media-responsive');
  const { server, origin } = await startMediaSite(root);
  try {
    for (const width of [1366, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${origin}/media`);
      await expect(page.getByRole('navigation', { name: 'Kinds' })).toBeVisible();
      await expectFixtureMedia(page, 'book');
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const nav = page.getByRole('navigation', { name: 'Kinds' });
      let recordWidth: number | null = null;
      for (const kind of ['book', 'movie', 'series', 'game'] as const) {
        if (kind !== 'book') {
          await nav.getByRole('link', { name: new RegExp(kinds[kind].label, 'i') }).click();
          await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}$`));
        }
        await expectFixtureMedia(page, kind);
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
          expect(row.cells).toHaveLength(3);
          const [title, detail, record] = row.cells;
          expect(record!.x + record!.width).toBeLessThanOrEqual(width);
          expect(record!.width).toBeGreaterThan(60);
          expect(record!.scrollWidth).toBeLessThanOrEqual(record!.clientWidth + 1);
          if (recordWidth === null) recordWidth = record!.width;
          else expect(record!.width).toBeCloseTo(recordWidth, 0);
          if (width <= 720) {
            expect(detail!.x).toBeCloseTo(title!.x, 0);
            expect(detail!.y).toBeGreaterThan(title!.y);
            expect(record!.x).toBeGreaterThan(title!.x);
          } else {
            expect(detail!.x).toBeGreaterThan(title!.x);
            expect(record!.x).toBeGreaterThan(detail!.x);
          }
          const expected = expectedRows[kind][index]!;
          if (expected.review) {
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
          } else {
            expect(row.review).toBeNull();
          }
        }
        if (width <= 720) {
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
  } finally {
    await server.close();
  }
});
