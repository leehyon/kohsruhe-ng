import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

import { readBlog } from '../scripts/blog';
import { readLab } from '../scripts/lab';
import { readMedia } from '../scripts/media';
import { photos } from '../scripts/photos';
import { BOOKMARKS, bookmarkId } from '../src/bookmarks';
import { hostOf } from '../src/lab';
import { tagPath } from '../src/post';
import { MEDIA_KINDS, type MediaKind, type MediaStatus } from '../src/media';

const gallery = photos(resolve('content'));
const blogCatalog = readBlog(resolve('content'));
const blogPosts = blogCatalog.posts;
const recentPosts = blogPosts.slice(0, Math.min(8, blogPosts.length));
const blogHrefs = blogPosts.map(post => `/blog/${post.slug}`);
const recentHrefs = recentPosts.map(post => `/blog/${post.slug}`);
const postCountText = (count: number) => `${count} ${count === 1 ? 'post' : 'posts'}`;
const blogCountText = postCountText(blogPosts.length);
const lab = readLab(resolve('content'));
const media = readMedia(resolve('content'));
const mediaHasCovers = MEDIA_KINDS.some(kind => media[kind].some(row => Boolean(row.cover)));
const albumPaths = gallery.paths.filter(path => !path.startsWith('/photos/tag/'));
const albumCount = albumPaths.length;
const albumCountText = `${albumCount} ${albumCount === 1 ? 'album' : 'albums'}`;
const labGroups = Object.entries(lab).filter(([, entries]) => entries.length);
const labEntries = labGroups.flatMap(([group, entries]) => entries.map(entry => ({ group, ...entry })));
const labCountText = `${labEntries.length} ${labEntries.length === 1 ? 'project' : 'projects'}`;
const mediaConfig = {
  book: { label: 'Book', detail: 'Author', empty: 'No books yet.' },
  movie: { label: 'Movie', detail: 'Director', empty: 'No movies yet.' },
  series: { label: 'Series', detail: undefined, empty: 'No series yet.' },
  game: { label: 'Game', detail: 'On', empty: 'No games yet.' },
} satisfies Record<MediaKind, { label: string; detail?: string; empty: string }>;
const mediaStatusLabels = {
  book: { wishlist: 'Wishlist', in_progress: 'Reading', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  movie: { wishlist: 'Wishlist', in_progress: 'Watching', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  series: { wishlist: 'Wishlist', in_progress: 'Watching', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  game: { wishlist: 'Wishlist', in_progress: 'Playing', completed: 'Finished', on_hold: 'Paused', dropped: 'Dropped' },
} satisfies Record<MediaKind, Record<MediaStatus, string>>;
const mediaRows = {
  book: media.book.map(row => ({
    title: row.title,
    releaseYear: row.releaseYear,
    detail: row.author,
    status: row.status ? mediaStatusLabels.book[row.status] : undefined,
    date: row.completedAt,
    rating: row.rating,
    review: row.review,
  })),
  movie: media.movie.map(row => ({
    title: row.title,
    originalTitle: row.originalTitle,
    releaseYear: row.releaseYear,
    detail: row.director,
    status: row.status ? mediaStatusLabels.movie[row.status] : undefined,
    date: row.completedAt,
    rating: row.rating,
    review: row.review,
  })),
  series: media.series.map(row => ({
    title: row.title,
    originalTitle: row.originalTitle,
    releaseYear: row.releaseYear,
    detail: undefined,
    status: row.status ? mediaStatusLabels.series[row.status] : undefined,
    date: row.completedAt,
    rating: row.rating,
    review: row.review,
  })),
  game: media.game.map(row => ({
    title: row.title,
    originalTitle: row.originalTitle,
    releaseYear: row.releaseYear,
    detail: row.platform,
    status: row.status ? mediaStatusLabels.game[row.status] : undefined,
    date: row.completedAt,
    rating: row.rating,
    review: row.review,
  })),
};

async function expectPhotosIndex(page: Page) {
  await expect(page.locator('.channel-heading h2')).toHaveText('Photos');
  await expect(page.locator('.channel-heading .count')).toHaveText(albumCountText);
  const tags = page.getByRole('navigation', { name: 'Photo tags' }).getByRole('link');
  await expect(tags).toHaveCount(gallery.tags.length + 1);
  await expect(tags.first()).toHaveText('Albums');
  await expect(page.locator('.prints')).toHaveCount(0);
  if (albumCount) {
    const cards = page.locator('.album-card');
    await expect(cards).toHaveCount(albumCount);
    expect(await cards.evaluateAll(items => items.map(item => item.getAttribute('href')))).toEqual(albumPaths);
    await expect(page.getByText('No albums yet.')).toHaveCount(0);
  } else {
    await expect(page.locator('.album-card')).toHaveCount(0);
    await expect(page.getByText('No albums yet.')).toBeVisible();
  }
}

async function expectMediaIndex(page: Page, kind: MediaKind = 'book') {
  await expect(page.locator('.channel-heading h2')).toHaveText('Media');
  await expect(page.locator('.channel-heading .count')).toHaveText(`${mediaRows[kind].length} kept`);
  const kinds = page.getByRole('navigation', { name: 'Kinds' });
  await expect(kinds.getByRole('link')).toHaveText(
    MEDIA_KINDS.map(item => `${mediaConfig[item].label}${mediaRows[item].length}`),
  );
  await expect(kinds.getByText('Anime')).toHaveCount(0);
  await expect(kinds.getByRole('link', { name: new RegExp(mediaConfig[kind].label) }))
    .toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.media-page .cover img')).toHaveCount(0);
  await expect(page.locator('.cards')).toHaveCount(0);
  const views = page.getByRole('navigation', { name: 'Views' });
  if (mediaHasCovers) {
    await expect(views).toBeVisible();
    await expect(views.getByRole('link', { name: 'List' })).toHaveAttribute('aria-current', 'page');
  } else {
    await expect(views).toHaveCount(0);
  }
  const expected = mediaRows[kind];
  if (!expected.length) {
    await expect(page.getByText(mediaConfig[kind].empty)).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.locator('.tbl')).toHaveCount(0);
    return;
  }
  await expect(page.getByText(mediaConfig[kind].empty)).toHaveCount(0);
  const table = page.getByRole('table', { name: mediaConfig[kind].label });
  await expect(table).toBeVisible();
  const compact = await page.evaluate(() => matchMedia('(max-width: 45em)').matches);
  const headers = ['Title'];
  const detail = mediaConfig[kind].detail;
  if (!compact && detail) headers.push(detail);
  headers.push('Status', 'Rating');
  if (!compact) headers.push('Review');
  await expect(table.getByRole('columnheader')).toHaveText(headers);
  const tableRows = table.getByRole('row');
  await expect(tableRows).toHaveCount(expected.length + 1);
  for (const [index, row] of expected.entries()) {
    const cells = tableRows.nth(index + 1).getByRole('cell');
    await expect(cells.nth(0).locator('.heading'))
      .toHaveText(`${row.title}${row.releaseYear ? ` (${row.releaseYear})` : ''}`);
    const review = tableRows.nth(index + 1).locator('.review');
    if (compact) {
      await expect(review).not.toBeVisible();
    } else if (row.review) {
      await expect(cells.last().locator('.review')).toBeVisible();
      expect(await review.evaluate((element) => element.textContent)).toBe(row.review);
      await expect(review).toHaveCSS('white-space', 'pre-wrap');
      expect(await review.evaluate((element) => element.childElementCount)).toBe(0);
    } else {
      await expect(review).toHaveCount(0);
    }
    await expect(cells).toHaveCount(headers.length);
    if (!compact && detail) {
      await expect(cells.nth(1)).toHaveText(row.detail ?? '—');
    }
    const record = cells.nth(headers.indexOf('Status'));
    if (row.status) await expect(record.locator('.record-status')).toHaveText(row.status);
    else await expect(record.locator('.record-status')).toHaveCount(0);
    if (row.date) {
      await expect(record.locator('time')).toHaveText(row.date);
      await expect(record.locator('time')).toHaveAttribute('datetime', row.date);
    } else {
      await expect(record.locator('time')).toHaveCount(0);
    }
    const rating = cells.nth(headers.indexOf('Rating'));
    await expect(record.locator('.rating')).toHaveCount(0);
    if (row.rating) {
      await expect(rating.locator('.sr-only')).toHaveText(`Rating: ${row.rating} out of 5`);
      await expect(rating.locator('[aria-hidden="true"]')).toHaveText(`${row.rating}/5`);
    } else {
      await expect(rating).toHaveText('—');
    }
    if (!row.status && !row.date) await expect(record).toHaveText('—');
  }
}

async function expectLabIndex(page: Page) {
  await expect(page.locator('.channel-heading h2')).toHaveText('Lab');
  await expect(page.locator('.channel-heading .count')).toHaveText(labCountText);
  await expect(page.locator('.nums dt')).toHaveText(['Projects', 'Groups', 'With a link', 'Local']);
  await expect(page.locator('.nums dd')).toHaveText([
    String(labEntries.length),
    String(labGroups.length),
    String(labEntries.filter(entry => entry.link).length),
    String(labEntries.filter(entry => !entry.link).length),
  ]);
  if (!labEntries.length) {
    await expect(page.getByText('No projects yet.')).toBeVisible();
    await expect(page.locator('.tbl')).toHaveCount(0);
    await expect(page.locator('.tr')).toHaveCount(0);
    return;
  }
  await expect(page.getByText('No projects yet.')).toHaveCount(0);
  await expect(page.locator('.tbl .tr.head > span')).toHaveText(['Name', 'What it is', 'Where']);
  await expect(page.locator('.tbl .tr.band')).toHaveText(
    labGroups.map(([group, entries]) => `${group} ${entries.length}`),
  );
  const rows = page.locator('.tbl .tr:not(.head):not(.band)');
  await expect(rows).toHaveCount(labEntries.length);
  expect(await rows.evaluateAll(items => items.map(row => ({
    tag: row.tagName,
    title: row.querySelector('.title')?.textContent,
    desc: row.querySelector('.sec')?.textContent,
    where: row.querySelector(':scope > .mono')?.textContent,
    href: row.getAttribute('href'),
    target: row.getAttribute('target'),
    rel: row.getAttribute('rel'),
    lock: row.getAttribute('data-lock'),
  })))).toEqual(labEntries.map(entry => ({
    tag: entry.link ? 'A' : 'DIV',
    title: entry.name,
    desc: entry.desc,
    where: entry.link ? hostOf(entry.link) : 'local',
    href: entry.link ?? null,
    target: entry.link ? '_blank' : null,
    rel: entry.link ? 'noopener' : null,
    lock: entry.link ? hostOf(entry.link) : null,
  })));
}

async function clickChannel(page: Page, name: string) {
  const inline = page.locator('#desktop').getByRole('link', { name, exact: true });
  if (await inline.isVisible()) {
    await inline.click();
    return;
  }
  await page.locator('.channel-drawer summary').click();
  await page.locator('.channel-drawer nav').getByRole('link', { name, exact: true }).click();
}

test.describe('channel pages', () => {
  test.use({ viewport: { width: 1366, height: 1000 } });

  test('the tab loses and reacquires its signal without overwriting route titles', async ({ page }) => {
    await page.clock.install();
    await page.goto('/blog/cusdis-to-remark42');
    const icon = page.locator('link[rel="icon"]');
    const shareTitle = page.locator('meta[property="og:title"]');
    const title = await page.title();
    await expect(icon).toHaveAttribute('href', '/favicon.ico');
    await expect(shareTitle).toHaveAttribute('content', title);
    const setHidden = (hidden: boolean) => page.evaluate(value => {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);

    await setHidden(true);
    await expect(page).toHaveTitle('SIGNAL LOST');
    await expect(shareTitle).toHaveAttribute('content', title);
    await expect(icon).toHaveAttribute('href', '/signal-lost.svg');
    await setHidden(false);
    await expect(page).toHaveTitle('REACQUIRED');
    await expect(shareTitle).toHaveAttribute('content', title);
    await expect(icon).toHaveAttribute('href', '/favicon.ico');
    await page.clock.fastForward(2100);
    await expect(page).toHaveTitle(title);

    await setHidden(true);
    await setHidden(false);
    await expect(page).toHaveTitle('REACQUIRED');
    await expect(shareTitle).toHaveAttribute('content', title);
    await clickChannel(page, 'Blog');
    await expect(page).toHaveTitle('Blog · Kohsruhe');
    await expect(shareTitle).toHaveAttribute('content', 'Blog · Kohsruhe');
    await page.clock.fastForward(2100);
    await expect(page).toHaveTitle('Blog · Kohsruhe');
  });

  test('article history keeps the shell, theme and a single surrounding map', async ({ page }) => {
    let maps = 0;
    page.on('request', request => {
      if (request.url().endsWith('/map/karlsruhe.json')) maps++;
    });
    await page.route('**/api/**', route => route.abort());
    await page.goto('/');
    const shell = await page.locator('.site').elementHandle();
    await page.getByRole('button', { name: 'Night mode' }).click();
    const entry = page.locator('#recent [data-post="inflation-beyond-money"]');
    await expect(entry).toHaveAttribute('href', '/blog/inflation-beyond-money');
    await entry.click();
    await expect(page).toHaveTitle(/聊聊通胀/);
    await expect(page.locator('#desktop [aria-current]')).toHaveText('Blog');
    await page.goBack();
    await expect(entry).toBeFocused();
    await page.goForward();
    await expect(page.locator('article')).toContainText('从供求关系理解通胀');
    await clickChannel(page, 'Photos');
    await expect(page.locator('.photos-page')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/blog\/inflation-beyond-money$/);
    await expect(page.locator('.site')).toHaveClass(/night/);
    expect(await shell.evaluate(node => node.isConnected)).toBe(true);
    expect(maps).toBe(1);
    await page.reload();
    await expect(page.locator('article')).toContainText('从供求关系理解通胀');
    await expect(page.locator('.caption')).toContainText('Blog');
  });

  test('night mode changes the Blog surfaces but keeps yellow highlights', async ({ page }) => {
    await page.goto('/blog');
    const content = page.locator('.win');
    const archive = content.locator('.feed').first();
    const tag = content.getByRole('navigation', { name: 'Tags' }).getByRole('link', { name: 'All' });
    const channel = page.locator('#desktop').getByRole('link', { name: 'Blog' });
    const background = (element: Locator) => element.evaluate(node => getComputedStyle(node).backgroundColor);
    const [dayContent, dayArchive, mastheadAccent] = await Promise.all([content, archive, channel].map(background));
    await expect(tag).toHaveCSS('background-color', mastheadAccent);

    await page.getByRole('button', { name: 'Night mode' }).click();
    await expect(content).not.toHaveCSS('background-color', dayContent);
    await expect(archive).not.toHaveCSS('background-color', dayArchive);
    await expect(archive).not.toHaveCSS('background-color', await background(content));
    await expect(tag).toHaveCSS('background-color', mastheadAccent);
    const row = archive.getByRole('link').first();
    await row.hover();
    await expect(row).toHaveCSS('background-color', mastheadAccent);
    await expect(channel).toHaveCSS('background-color', mastheadAccent);

    await page.getByRole('button', { name: 'Night mode' }).click();
    await expect(content).toHaveCSS('background-color', dayContent);
    await expect(archive).toHaveCSS('background-color', dayArchive);
    await expect(tag).toHaveCSS('background-color', mastheadAccent);
  });

  test('Blog, Memos, Photos, Media, Bookmarks and Lab open as pages of their own, and leave the homepage bands to the rest', async ({ page }) => {
    await page.route('**/api/moments', (route) => route.fulfill({
      json: { moments: [{ id: 'memos/1', createdAt: '2026-12-19T08:00:00Z', text: '先记在这里。' }] },
    }));
    await page.goto('/');
    const records = page.locator('#records');
    await expect(records.locator('.channel-heading')).toHaveCount(0);

    // the top nav and the channel shortcuts both leave the homepage
    await clickChannel(page, 'Blog');
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('01');
    await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
    await expect(page.locator('.channel-heading .count')).toHaveText(blogCountText);
    await expect(page.locator('.feed .entry')).toHaveCount(blogPosts.length);
    await expect(page.locator('#desktop').getByRole('link', { name: 'Blog' }))
      .toHaveAttribute('aria-current', 'page');
    await expect(records).toHaveCount(0);
    await expect(page.locator('.machine')).toHaveCount(0);

    await clickChannel(page, 'Memos');
    await expect(page).toHaveURL(/\/memos$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('02');
    await expect(page.locator('.channel-heading h2')).toHaveText('Memos');
    await expect(page.locator('.channel-heading .count')).toHaveText('1 memo');
    await expect(page.locator('.timeline')).toHaveCount(1);
    await expect(page.locator('#desktop').getByRole('link', { name: 'Memos' }))
      .toHaveAttribute('aria-current', 'page');
    await expect(records).toHaveCount(0);
    await expect(page.locator('.machine')).toHaveCount(0);

    await clickChannel(page, 'Photos');
    await expect(page).toHaveURL(/\/photos$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('03');
    await expectPhotosIndex(page);
    await expect(page.locator('#desktop').getByRole('link', { name: 'Photos' }))
      .toHaveAttribute('aria-current', 'page');
    await expect(records).toHaveCount(0);

    await clickChannel(page, 'Media');
    await expect(page).toHaveURL(/\/media$/);
    await expect(page.locator('.channel-heading h2')).toHaveText('Media');

    await clickChannel(page, 'Bookmarks');
    await expect(page).toHaveURL(/\/bookmarks$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('05');
    await expect(page.locator('.channel-heading h2')).toHaveText('Bookmarks');

    await clickChannel(page, 'Lab');
    await expect(page).toHaveURL(/\/lab$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('06');
    await expectLabIndex(page);

    const about = page.locator('#desktop').getByRole('link', { name: 'About' });
    await expect(about).toHaveAttribute('href', '/#whoami');
    await about.click();
    await expect(page).toHaveURL(/\/#whoami$/);
    const section = page.getByRole('region', { name: 'About' });
    await expect(section).toBeFocused();
    await expect(section.getByRole('heading', { name: 'About' })).toBeInViewport();
    await expect(section.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeVisible();
    await expect(section.locator('.identity-fields')).toBeVisible();
    await expect(page.locator('#recent .entry')).toHaveCount(recentPosts.length);
  });

  test('the Blog page lists every post, opens one in place, and the homepage previews the latest eight', async ({ page }) => {
    await page.goto('/');
    const recent = page.locator('#recent .entry');
    await expect(recent).toHaveCount(recentPosts.length);
    await expect(page.locator('.status')).not.toContainText('PREVIEW');
    await expect(page.locator('.caption')).toContainText('Home');
    await expect(page.locator('.caption')).not.toContainText('PREVIEW');
    await expect(page.locator('#recent .section-head h2')).toHaveText('Latest posts');
    await expect(page.locator('#recent .section-head').getByRole('link', { name: 'All posts' }))
      .toHaveAttribute('href', '/blog');
    const previewLinks = await recent.evaluateAll(rows => rows.map(row => row.getAttribute('href')));
    expect(previewLinks).toEqual(recentHrefs);
    await expect(recent.first()).toContainText(recentPosts[0]!.title);
    await expect(page.locator('#records .channel-heading')).toHaveCount(0);

    await clickChannel(page, 'Blog');
    await expect(page).toHaveURL(/\/blog$/);
    const entries = page.locator('.feed .entry');
    await expect(entries).toHaveCount(blogPosts.length);
    expect(await entries.evaluateAll(rows => rows.map(row => row.getAttribute('href')))).toEqual(blogHrefs);
    await expect(page.locator('.status')).not.toContainText('PREVIEW');
    await expect(page.locator('.caption')).toHaveText('Blog');
    await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
    await expect(page.locator('.channel-heading .count')).toHaveText(blogCountText);
    await expect(page.locator('.channel-heading')).not.toContainText('PREVIEW');

    // A permalink opens the article, and Back returns focus to the entry it came from.
    const entry = entries.filter({ hasText: '嵌入式系统的可预测性' });
    await entry.click();
    await expect(page).toHaveURL(/\/blog\/embedded-predictability$/);
    const article = page.locator('article');
    await expect(article.locator('h1')).toHaveText('嵌入式系统的可预测性');
    await expect(article).toContainText('最近在修 QAC');
    await expect(page.locator('.channel-heading')).toHaveCount(0);
    const embeddedDate = blogPosts.find(post => post.slug === 'embedded-predictability')!.date;
    await expect(page.locator('article .meta')).toHaveText(embeddedDate);
    await expect(page.locator('article .meta time')).toHaveAttribute('datetime', embeddedDate);
    await expect(page.locator('article .meta')).not.toContainText('Notes');
    const back = page.getByRole('link', { name: '← Back to Blog' });
    await expect(back).toBeVisible();
    await expect(page.locator('.blog-page .band')).toBeFocused();
    await back.click();
    await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
    await expect(entry).toBeFocused();

    // Picking Blog from the nav returns to the list.
    await entries.first().click();
    await expect(page.locator('article h1')).toHaveText(blogPosts[0]!.title);
    const blog = page.locator('#desktop').getByRole('link', { name: 'Blog' });
    await blog.click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.locator('.feed .entry')).toHaveCount(blogPosts.length);
    await expect(page.locator('article')).toHaveCount(0);
    await expect(blog).toBeFocused();
  });

  test('Blog archive lists drop the category column without overflow on desktop and phones', async ({ page }) => {
    for (const width of [1366, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const recent = page.locator('#recent');
      await expect(recent.locator('.table-head > span')).toHaveText(['No.', 'Date', 'Title']);
      await expect(recent.locator('.entry')).toHaveCount(Math.min(8, blogPosts.length));
      const recentRow = recent.locator('.entry').first();
      await expect(recentRow.locator(':scope > *')).toHaveCount(4);
      await expect(recentRow.locator('.meta')).toHaveCount(2);
      await expect(recentRow.locator('time')).toHaveAttribute('datetime', recentPosts[0]!.date);
      expect(await recentRow.evaluate(row => getComputedStyle(row).gridTemplateColumns.trim().split(/\s+/).length)).toBe(width > 620 ? 4 : 3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

      await page.goto('/blog');
      await expect(page.locator('.channel-heading .count')).toHaveText(blogCountText);
      const feed = page.locator('.blog-page .feed').first();
      await expect(feed.locator('.table-head > span')).toHaveText(['Date', 'Title']);
      await expect(feed.locator('.table-head')).not.toContainText('Channel');
      const row = feed.locator('.entry').first();
      await expect(row.locator(':scope > *')).toHaveCount(3);
      await expect(row.locator('.meta')).toHaveCount(1);
      expect(await row.evaluate(item => getComputedStyle(item).gridTemplateColumns.trim().split(/\s+/).length)).toBe(3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const boxes = await row.locator(':scope > *').evaluateAll(children => children.map(child => {
        const box = child.getBoundingClientRect();
        return { x: box.x, y: box.y, right: box.right };
      }));
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(width + 0.5);
      }
      if (width > 620) {
        expect(boxes[0]!.x).toBeLessThan(boxes[1]!.x);
        expect(boxes[1]!.x).toBeLessThan(boxes[2]!.x);
      } else {
        expect(boxes[1]!.y).toBeLessThan(boxes[0]!.y);
        expect(boxes[2]!.x).toBeGreaterThan(boxes[1]!.x);
      }
    }
  });

  test('the home and channel content share the same frame and inset', async ({ page }) => {
    const geometry = () => page.locator('.win').evaluate(frame => {
      const band = frame.querySelector('main section.band')!;
      const box = frame.getBoundingClientRect();
      const style = getComputedStyle(band);
      return [box.left, box.width, style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft];
    });
    for (const width of [1366, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const home = await geometry();
      for (const path of ['/blog', '/blog/tag/llm', '/blog/llm-first-principles', '/memos', '/photos', '/media', '/bookmarks', '/lab']) {
        await page.goto(path);
        expect(await geometry(), path).toEqual(home);
      }
    }
  });

  test('the Blog channel reaches /blog from the search palette on any page', async ({ page }) => {
    await page.goto('/photos');
    await page.keyboard.press('Control+k');
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    const field = palette.getByRole('combobox', { name: 'Search' });
    await field.fill('Blog');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.locator('.channel-heading h2')).toHaveText('Blog');

    await page.keyboard.press('Control+k');
    await field.fill('第一性原理');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/blog\/llm-first-principles$/);
    await expect(page.locator('article h1')).toHaveText('第一性原理理解 LLM');

    await page.getByRole('link', { name: '← Back to Blog' }).focus();
    await page.keyboard.press('Control+k');
    await field.fill('Blog');
    await field.press('Enter');
    await expect(page.locator('.feed .entry').filter({ hasText: '第一性原理理解 LLM' })).toBeFocused();
  });

  test('search opens a post on /blog/ without reopening it on a later Blog visit', async ({ page }) => {
    await page.goto('/blog/');
    const field = page.getByRole('combobox', { name: 'Search' });
    const article = page.locator('main article');

    await page.getByRole('button', { name: 'Search channels and posts' }).click();
    await field.fill('第一性原理');
    await field.press('Enter');
    await expect(article.getByRole('heading', { level: 1 })).toHaveText('第一性原理理解 LLM');
    await expect(page).toHaveURL(/\/blog\/llm-first-principles$/);

    await clickChannel(page, 'Blog');
    await expect(page.getByRole('heading', { name: 'Blog', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/blog$/);

    await clickChannel(page, 'Photos');
    await expect(page).toHaveURL(/\/photos$/);
    await clickChannel(page, 'Blog');
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByRole('heading', { name: 'Blog', exact: true })).toBeVisible();
    await expect(article).toHaveCount(0);
  });

  test('Photos lists the current public collection, with its routes and assets in sync', async ({ page }) => {
    await page.goto('/photos');
    await expectPhotosIndex(page);
    const sitemap = await (await page.request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/photos</loc>');
    if (albumCount === 0) {
      expect(sitemap).not.toMatch(/\/photos\/[^<]+<\/loc>/);
      expect(existsSync(join(process.cwd(), 'dist', 'photos'))).toBe(false);
    } else {
      for (const path of albumPaths) expect(sitemap).toContain(`${path}</loc>`);
      for (const { path } of gallery.tags) expect(sitemap).toContain(`${path}</loc>`);
    }
  });

  test('the Media page keeps books, films, series and games, and switches kinds in place', async ({ page }) => {
    await page.goto('/');
    await clickChannel(page, 'Media');
    await expect(page).toHaveURL(/\/media$/);
    const kinds = page.getByRole('navigation', { name: 'Kinds' });
    await expectMediaIndex(page, 'book');
    for (const kind of MEDIA_KINDS) {
      if (kind !== 'book') {
        await kinds.getByRole('link', { name: new RegExp(mediaConfig[kind].label) }).click();
        await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}$`));
      }
      await expectMediaIndex(page, kind);
    }

    // the back button leaves the page rather than walking back through the kinds
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);

    // a link straight to a kind opens on it; an unknown kind falls back to books
    await page.goto('/media?type=game');
    await expectMediaIndex(page, 'game');
    await page.goto('/media?type=anime');
    await expectMediaIndex(page, 'book');

    // without any configured cover, the gallery switch stays hidden and its URL falls back to the list
    if (!mediaHasCovers) {
      await page.goto('/media?view=gallery');
      await expectMediaIndex(page, 'book');
      await page.reload();
      await expectMediaIndex(page, 'book');
      await page.goto('/media?type=movie&view=gallery');
      await expectMediaIndex(page, 'movie');
      await page.reload();
      await expectMediaIndex(page, 'movie');
      await page.goto('/media?type=game&view=not-a-view');
      await expectMediaIndex(page, 'game');
    }
  });

  for (const width of [1366, 390, 320]) {
    test(`Media switches kinds without layout or scroll shifts at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 380 });
      await page.goto('/media');
      await page.evaluate(() => document.fonts.ready);
      const scrolled = await page.evaluate(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, Math.min(36, max));
        return { max, y: window.scrollY };
      });
      expect(scrolled.max).toBeGreaterThan(0);
      expect(scrolled.y).toBeGreaterThan(0);
      const nav = page.getByRole('navigation', { name: 'Kinds' });
      const geometry = () => nav.evaluate((element) => {
        const scrollY = window.scrollY;
        const links = Array.from(element.querySelectorAll('a'), (link) => {
          const { x, y, width, height } = link.getBoundingClientRect();
          return [x, y + scrollY, width, height, getComputedStyle(link).fontWeight];
        });
        const cells = Array.from(document.querySelectorAll('.media-page .head + .tr [role="cell"]'), (cell) => {
          const { x, y, width } = cell.getBoundingClientRect();
          return { x, y: y + scrollY, width };
        });
        return {
          links,
          cells,
          scrollX: element.scrollLeft,
          scrollY,
          maxScroll: document.documentElement.scrollHeight - window.innerHeight,
          documentWidth: document.documentElement.scrollWidth,
        };
      });
      const checkLayout = (cells: { x: number; y: number; width: number }[], kind: MediaKind) => {
        if (!cells.length) return;
        expect(cells).toHaveLength(kind === 'series' ? 4 : 5);
        const title = cells[0]!;
        const record = cells.at(-3)!;
        const rating = cells.at(-2)!;
        const review = cells.at(-1)!;
        expect(rating.x).toBeGreaterThan(record.x);
        if (width <= 720) {
          expect(record.y).toBe(title.y);
          expect(title.x + title.width).toBeLessThanOrEqual(record.x);
          expect(review.width).toBe(0);
        } else {
          expect(review.x).toBeGreaterThan(rating.x);
        }
        for (const cell of cells.slice(1, -3)) {
          if (width <= 720) {
            expect(cell.width).toBe(0);
          } else {
            expect(cell.x).toBeGreaterThan(title.x);
            expect(record.x).toBeGreaterThan(cell.x);
          }
        }
      };
      const before = await geometry();
      expect(before.scrollY).toBe(scrolled.y);
      expect(before.documentWidth).toBe(width);
      checkLayout(before.cells, 'book');
      let previousScroll = before.scrollY;
      for (const kind of ['movie', 'book', 'series', 'book', 'game', 'movie', 'series', 'book'] as const) {
        const link = nav.getByRole('link', { name: new RegExp(mediaConfig[kind].label, 'i') });
        await link.click();
        await expect(link).toHaveAttribute('aria-current', 'page');
        await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}$`));
        if (!mediaRows[kind].length) await expect(page.getByText(mediaConfig[kind].empty)).toBeVisible();
        else await expect(page.getByRole('table')).toBeVisible();
        const state = await geometry();
        expect(state.links, kind).toEqual(before.links);
        expect(state.scrollX, kind).toBe(before.scrollX);
        // Content height can differ by a pixel between an empty state and a table; a scroll at the bottom is
        // clamped by the browser, which must not reset the page to the top.
        expect(state.scrollY, kind).toBe(Math.min(previousScroll, state.maxScroll));
        previousScroll = state.scrollY;
        expect(state.documentWidth, kind).toBe(before.documentWidth);
        checkLayout(state.cells, kind);
      }
    });
  }

  test('the Bookmarks page shows the latest summaries, and the Lab page counts what it lists', async ({ page }) => {
    await page.goto('/bookmarks');
    const entries = page.locator('.bookmark-entry');
    const links = entries.getByRole('link');
    await expect(entries).toHaveCount(BOOKMARKS.length);
    await expect(page.locator('.bookmark-overview')).toContainText('LATEST 20 · AI-SUMMARIZED');
    const archive = page.getByRole('link', { name: 'Browse older bookmarks' });
    await expect(archive)
      .toHaveAttribute('href', 'https://github.com/leehyon/kohsmemo-summary');
    if (BOOKMARKS.length) {
      await expect(page.locator('.bookmark-list + .bookmark-more').getByRole('link')).toHaveText(/Browse older bookmarks/);
      await expect(links.first()).toHaveAttribute('target', '_blank');
      await expect(links.first()).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(links.first()).toHaveAttribute('href', BOOKMARKS[0].url);
      await expect(entries.locator('time')).toHaveCount(BOOKMARKS.length);
      expect(await entries.locator('time').evaluateAll((dates) =>
        dates.map((date) => date.getAttribute('datetime')),
      )).toEqual(BOOKMARKS.map(({ date }) => date));
      const fullDate = new Intl.DateTimeFormat('en-US', {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
      });
      expect(await entries.locator('time').allTextContents())
        .toEqual(BOOKMARKS.map(({ date }) => fullDate.format(new Date(date))));
      expect(await entries.evaluateAll(nodes => nodes.map(node => node.id)))
        .toEqual(BOOKMARKS.map(({ url }) => bookmarkId(url)));
      await expect(entries.locator('.bookmark-tldr')).toHaveText(BOOKMARKS.flatMap(({ tldr }) => tldr ? [tldr] : []));
      if (BOOKMARKS.some(({ tldr }) => tldr)) {
        const rightGap = await entries.locator('.bookmark-tldr').first().evaluate((summary) => {
          const row = summary.closest('.bookmark-entry')!;
          return row.getBoundingClientRect().right - summary.getBoundingClientRect().right;
        });
        expect(rightGap).toBeCloseTo(0, 0);
      }
    } else {
      await expect(page.locator('.bookmark-empty')).toBeVisible();
    }

    await page.goto('/lab');
    await expectLabIndex(page);
    const sitemap = await (await page.request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/lab</loc>');
  });

  test('the Bookmarks reading list fits a phone viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/bookmarks');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.locator('.bookmark-overview')).toBeVisible();
    const entries = page.locator('.bookmark-entry');
    for (let index = 0; index < await entries.count(); index++) {
      const box = await entries.nth(index).boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect(box && box.x + box.width).toBeLessThanOrEqual(390);
    }
  });

  test('direct channel, post and tag pages never mount CRT or request LIVE', async ({ page }) => {
    const liveRequests: string[] = [];
    await page.route('https://ohai.social/**', route => {
      liveRequests.push(route.request().url());
      return route.fulfill({ json: [] });
    });
    await page.route('**/api/moments', route => route.fulfill({ json: { moments: [] } }));
    await page.addInitScript(() => {
      document.addEventListener('animationstart', event => {
        if (event.animationName === 'tube-start') document.documentElement.dataset.crtBoots = 'yes';
      });
    });
    const paths = ['/blog', '/memos', '/photos', '/media', '/bookmarks', '/lab'];
    const tagged = blogPosts.find(post => post.tags.length);
    const post = tagged ?? blogPosts[0];
    if (post) paths.push(`/blog/${post.slug}`);
    if (tagged) paths.push(tagPath(tagged.tags[0]));
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('.status time'), path).toBeVisible();
      await expect(page.locator('.machine'), path).toHaveCount(0);
      await expect(page.locator('#screen'), path).toHaveCount(0);
      await expect(page.getByRole('textbox', { name: 'Terminal input' }), path).toHaveCount(0);
      await expect(page.getByRole('region', { name: 'Mastodon updates' }), path).toHaveCount(0);
      await expect(page.getByRole('dialog', { name: 'Expanded CRT' }), path).toHaveCount(0);
      expect(await page.locator('html').getAttribute('data-crt-boots'), path).toBeNull();
    }
    expect(liveRequests).toEqual([]);
  });

  test('global search shortcuts, theme and history stay independent of CRT off the homepage', async ({ page }) => {
    let liveRequests = 0;
    await page.route('https://ohai.social/**', route => {
      liveRequests += 1;
      return route.fulfill({ json: [] });
    });
    await page.goto('/photos');
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    const field = palette.getByRole('combobox', { name: 'Search' });
    const openButton = page.getByRole('button', { name: 'Search channels and posts' });
    const site = page.locator('.site');
    await expect(page.locator('.machine')).toHaveCount(0);

    await openButton.click();
    await expect(palette).toBeVisible();
    for (const post of blogPosts) {
      const metadata = [post.title, post.excerpt, ...post.tags].map(text => text.toLowerCase());
      const keyword = blogCatalog.search.get(post.slug)?.match(/[a-z]{6,}/g)
        ?.find(word => metadata.every(text => !text.includes(word)));
      if (!keyword) continue;
      await field.fill(keyword);
      await expect(palette.locator('li:has(.no)').getByText(post.title, { exact: true }).first()).toBeVisible();
      break;
    }
    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);

    await page.keyboard.press('/');
    await expect(palette).toBeVisible();
    await field.fill('实验室');
    await expect(palette.locator('li').first().locator('.t')).toHaveText('Lab');
    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);

    await page.keyboard.press('Control+k');
    await expect(palette).toBeVisible();
    const bookmark = BOOKMARKS[0];
    if (bookmark) {
      await field.fill(bookmark.title);
      await expect(palette.getByRole('option').getByText(bookmark.title, { exact: true }).first()).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);

    await page.keyboard.press('Meta+k');
    await expect(palette).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);

    await page.getByRole('button', { name: 'Night mode' }).click();
    await expect(site).toHaveClass(/night/);
    await clickChannel(page, 'Media');
    await expect(page).toHaveURL(/\/media$/);
    await expect(site).toHaveClass(/night/);
    await expect(page.locator('.machine')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/photos$/);
    await expect(site).toHaveClass(/night/);
    await page.goForward();
    await expect(page).toHaveURL(/\/media$/);
    await expect(site).toHaveClass(/night/);
    await openButton.click();
    await expect(palette).toBeVisible();
    await expect(field).toBeFocused();
    await page.keyboard.press('Escape');
    expect(liveRequests).toBe(0);
  });

  test('global search on a channel page returns to the homepage with the pick', async ({ page }) => {
    await page.goto('/photos');
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    const field = palette.getByRole('combobox', { name: 'Search' });

    await page.keyboard.press('Control+k');
    await expect(palette).toBeVisible();
    await field.fill('Footprints');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/#whoami$/);
    await expect(page.getByRole('heading', { name: 'About' })).toBeInViewport();

    await clickChannel(page, 'Media');
    await expect(page).toHaveURL(/\/media$/);
    await page.keyboard.press('Control+k');
    await field.fill('嵌入式');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/blog\/embedded-predictability$/);
    await expect(page.locator('article h1')).toHaveText('嵌入式系统的可预测性');
  });

  test('every page stands on its own without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto('/');
      await clickChannel(page, 'Blog');
      await page.locator('[data-post="cusdis-to-remark42"]').click();
      await expect(page).toHaveURL(/\/blog\/cusdis-to-remark42$/);
      await expect(page.locator('article')).toContainText('集成到 Hugo');
      await page.locator('.toc').getByText('整体架构').click();
      await expect(page.locator('article #section-3')).toBeInViewport();
      await expect(page.locator('article img')).toHaveCount(3);
      await expect(page).toHaveTitle(/从 Cusdis 到 Remark42/);
      const cusdis = blogPosts.find(post => post.slug === 'cusdis-to-remark42')!;
      await expect(page.locator('article .meta')).toHaveText(cusdis.date);
      await expect(page.locator('article .meta time')).toHaveAttribute('datetime', cusdis.date);
      await page.getByRole('link', { name: '← Back to Blog' }).click();
      await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
      await expect(page.locator('.channel-heading .count')).toHaveText(blogCountText);
      await expect(page.locator('.feed .entry')).toHaveCount(blogPosts.length);
      await expect(page.locator('.feed .entry time').first()).toHaveAttribute('datetime', blogPosts[0]!.date);
      const tag = cusdis.tags[0]!;
      const tagPosts = blogPosts.filter(post => post.tags.includes(tag));
      await page.getByRole('navigation', { name: 'Tags' }).getByRole('link')
        .filter({ hasText: `#${tag}` }).first().click();
      await expect(page).toHaveURL(new RegExp(`${tagPath(tag).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
      await expect(page.locator('.channel-heading .count')).toHaveText(postCountText(tagPosts.length));
      await expect(page.locator('.feed .entry')).toHaveCount(tagPosts.length);
      await expect(page.locator('.feed .entry time').first()).toHaveAttribute('datetime', tagPosts[0]!.date);
      await clickChannel(page, 'About');
      await expect(page).toHaveURL(/\/#whoami$/);
      await expect(page.getByRole('heading', { name: 'About' })).toBeInViewport();
      await expect(page.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeVisible();
      await expect(page.locator('.identity-fields')).toBeVisible();
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.ico');
      await expect(page.locator('#recent .entry')).toHaveCount(recentPosts.length);
      await page.goto('/memos');
      await expect(page.locator('.channel-heading h2')).toHaveText('Memos');
      await expect(page.locator('.channel-heading .count')).toHaveText('LOADING');
      await expect(page.locator('.timeline')).toHaveCount(0);
      await page.goto('/photos');
      await expectPhotosIndex(page);
      await page.goto('/media');
      await expectMediaIndex(page, 'book');
      await page.goto('/bookmarks');
      await expect(page.locator('.channel-heading h2')).toHaveText('Bookmarks');
      await expect(page.locator('.bookmark-entry')).toHaveCount(BOOKMARKS.length);
      await expect(page.locator('.channel-heading .count'))
        .toHaveText(`${BOOKMARKS.length} ${BOOKMARKS.length === 1 ? 'link' : 'links'}`);
      await expect(page.locator('.bookmark-tldr')).toHaveCount(BOOKMARKS.filter(({ tldr }) => tldr).length);
      await page.goto('/lab');
      await expectLabIndex(page);
    } finally {
      await context.close();
    }
  });

  test('a phone shows one print per row, every kind in sight and no table overflowing', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/photos');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expectPhotosIndex(page);

    await page.goto('/media');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expectMediaIndex(page, 'book');
    const kinds = page.getByRole('navigation', { name: 'Kinds' });
    await expect(kinds).toBeVisible();
    for (const kind of MEDIA_KINDS) {
      await expect(kinds.getByRole('link', { name: mediaConfig[kind].label })).toBeVisible();
    }

    // on a phone the table header is dropped and each row stacks into one column
    for (const path of ['/bookmarks', '/lab']) {
      await page.goto(path);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      if (path === '/lab') {
        await expectLabIndex(page);
        if (!labEntries.length) continue;
        await expect(page.locator('.tbl .tr:not(.head)')).toHaveCount(labEntries.length + labGroups.length);
      }
      await expect(page.locator('.tbl .tr.head')).toBeHidden();
      const widths = await page.locator('.tbl .tr:not(.head)').evaluateAll((items) =>
        items.map((row) => row.getBoundingClientRect().width));
      if (path === '/lab') expect(widths.length).toBeGreaterThan(0);
      expect(Math.max(...widths)).toBeLessThanOrEqual(390);
    }

    await page.route('**/api/moments', (route) => route.fulfill({
      json: { moments: [{ id: 'memos/1', createdAt: '2026-12-19T08:00:00Z', text: '先记在这里。' }] },
    }));
    await page.goto('/memos');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.locator('.timeline')).toHaveCount(1);
  });

  test('every channel has a visible entry in the top bar or overflow drawer across widths', async ({ page }) => {
    const channelLinks = ['Blog', 'Memos', 'Photos', 'Media', 'Bookmarks', 'Lab', 'About'];
    for (const width of [320, 390, 460, 560, 600, 700, 900, 1050, 1051, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const inlineCount = width > 1050 ? 7 : width > 975 ? 6 : width > 900 ? 5
        : width > 800 ? 4 : width > 715 ? 3 : width > 620 ? 2 : 0;
      await expect(page.locator('#desktop a:visible')).toHaveText(channelLinks.slice(0, inlineCount));
      await expect(page.locator('.more-channels')).toHaveCount(0);
      await expect(page.locator('summary[aria-label="More channels"]')).toHaveCount(0);
      const drawer = page.locator('.channel-drawer');
      const summary = drawer.locator('summary');
      if (inlineCount === channelLinks.length) {
        await expect(summary).toBeHidden();
      } else {
        await expect(summary).toBeVisible();
        await expect(summary).toHaveAccessibleName('Channels');
        await summary.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(summary).toBeFocused();
        expect(await summary.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none');
        await summary.click();
        await expect(drawer).toHaveAttribute('open', '');
        const overflowLinks = drawer.locator('nav a:visible');
        await expect(overflowLinks).toHaveText(channelLinks.slice(inlineCount));
        for (const link of await overflowLinks.all()) await expect(link).toBeVisible();
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          width: window.innerWidth,
        }));
        expect(overflow.scrollWidth, `${width}px drawer`).toBeLessThanOrEqual(overflow.width);
        await page.keyboard.press('Escape');
        await expect(drawer).not.toHaveAttribute('open', '');
        await expect(summary).toBeFocused();

        await summary.click();
        await drawer.locator('nav').getByRole('link', { name: 'About', exact: true }).click();
        await expect(page).toHaveURL(/\/#whoami$/);
        await expect(drawer).not.toHaveAttribute('open', '');
        await summary.click();
        await expect(drawer.locator('nav').getByRole('link', { name: 'About', exact: true }))
          .toHaveAttribute('aria-current', 'location');
        await expect(drawer.locator('nav a:visible')).toHaveText(channelLinks.slice(inlineCount));
        await page.keyboard.press('Escape');
      }
    }
  });

  test('the channel drawer closes on an outside pointerdown or when focus leaves it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const drawer = page.locator('.channel-drawer');
    const summary = drawer.locator('summary');

    await summary.click();
    await expect(drawer).toHaveAttribute('open', '');
    await page.mouse.click(5, 240);
    await expect(drawer).not.toHaveAttribute('open', '');

    await summary.click();
    await expect(drawer).toHaveAttribute('open', '');
    await drawer.locator('nav a').last().focus();
    await expect(drawer).toHaveAttribute('open', '');
    await page.locator('.logo').focus();
    await expect(drawer).not.toHaveAttribute('open', '');
  });

  test('the narrow channel drawer opens and reaches Media, Bookmarks and Lab without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    try {
      const page = await context.newPage();
      const targets = [
        ['Media', '/media'],
        ['Bookmarks', '/bookmarks'],
        ['Lab', '/lab'],
      ] as const;
      for (const [name, path] of targets) {
        await page.goto('/');
        const drawer = page.locator('.channel-drawer');
        await drawer.locator('summary').click();
        await expect(drawer).toHaveAttribute('open', '');
        await expect(drawer.locator('nav a')).toHaveText(
          ['Blog', 'Memos', 'Photos', 'Media', 'Bookmarks', 'Lab', 'About'],
        );
        await drawer.locator('nav').getByRole('link', { name, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`${path}$`));
      }
    } finally {
      await context.close();
    }
  });
});
