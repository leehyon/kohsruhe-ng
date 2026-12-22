import { expect, test, type Locator } from '@playwright/test';

import { BOOKMARKS } from '../src/bookmarks';

test.describe('channel pages', () => {
  test.use({ viewport: { width: 1366, height: 1000 } });

  test('the tab loses and reacquires its signal without overwriting route titles', async ({ page }) => {
    await page.clock.install();
    await page.goto('/blog/cusdis-to-remark42');
    const icon = page.locator('link[rel="icon"]');
    const title = await page.title();
    await expect(icon).toHaveAttribute('href', '/favicon.ico');
    const setHidden = (hidden: boolean) => page.evaluate(value => {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);

    await setHidden(true);
    await expect(page).toHaveTitle('SIGNAL LOST');
    await expect(icon).toHaveAttribute('href', '/signal-lost.svg');
    await setHidden(false);
    await expect(page).toHaveTitle('REACQUIRED');
    await expect(icon).toHaveAttribute('href', '/favicon.ico');
    await page.clock.fastForward(2100);
    await expect(page).toHaveTitle(title);

    await setHidden(true);
    await setHidden(false);
    await expect(page).toHaveTitle('REACQUIRED');
    await page.locator('#desktop').getByRole('link', { name: 'Blog' }).click();
    await expect(page).toHaveTitle('Blog · Kohsruhe');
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
    await page.getByRole('button', { name: 'Switch to night mode' }).click();
    const entry = page.locator('#recent [data-post="inflation-beyond-money"]');
    await expect(entry).toHaveAttribute('href', '/blog/inflation-beyond-money');
    await entry.click();
    await expect(page).toHaveTitle(/聊聊通胀/);
    await expect(page.locator('#desktop [aria-current]')).toHaveText('Blog');
    await page.goBack();
    await expect(entry).toBeFocused();
    await page.goForward();
    await expect(page.locator('article')).toContainText('从供求关系理解通胀');
    await page.locator('#desktop').getByRole('link', { name: 'Photos' }).click();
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

    await page.getByRole('button', { name: 'Switch to night mode' }).click();
    await expect(content).not.toHaveCSS('background-color', dayContent);
    await expect(archive).not.toHaveCSS('background-color', dayArchive);
    await expect(archive).not.toHaveCSS('background-color', await background(content));
    await expect(tag).toHaveCSS('background-color', mastheadAccent);
    const row = archive.getByRole('link').first();
    await row.hover();
    await expect(row).toHaveCSS('background-color', mastheadAccent);
    await expect(channel).toHaveCSS('background-color', mastheadAccent);

    await page.getByRole('button', { name: 'Switch to day mode' }).click();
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
    await page.locator('#desktop').getByRole('link', { name: 'Blog' }).click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('01');
    await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
    await expect(page.locator('.channel-heading .count')).toHaveText('31 posts');
    await expect(page.locator('.feed .entry')).toHaveCount(31);
    await expect(page.locator('#desktop').getByRole('link', { name: 'Blog' }))
      .toHaveAttribute('aria-current', 'page');
    await expect(records).toHaveCount(0);
    await expect(page.locator('.machine')).toHaveCount(0);

    await page.locator('#desktop').getByRole('link', { name: 'Memos' }).click();
    await expect(page).toHaveURL(/\/memos$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('02');
    await expect(page.locator('.channel-heading h2')).toHaveText('Memos');
    await expect(page.locator('.channel-heading .count')).toHaveText('1 memo');
    await expect(page.locator('.timeline')).toHaveCount(1);
    await expect(page.locator('#desktop').getByRole('link', { name: 'Memos' }))
      .toHaveAttribute('aria-current', 'page');
    await expect(records).toHaveCount(0);
    await expect(page.locator('.machine')).toHaveCount(0);

    await page.locator('#desktop').getByRole('link', { name: 'Photos' }).click();
    await expect(page).toHaveURL(/\/photos$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('03');
    await expect(page.locator('.channel-heading h2')).toHaveText('Photos');
    await expect(page.locator('.channel-heading .count')).toHaveText('2 albums');
    await expect(page.locator('#desktop').getByRole('link', { name: 'Photos' }))
      .toHaveAttribute('aria-current', 'page');
    await expect(records).toHaveCount(0);

    await page.locator('#desktop').getByRole('link', { name: 'Media' }).click();
    await expect(page).toHaveURL(/\/media$/);
    await expect(page.locator('.channel-heading h2')).toHaveText('Media');

    await page.locator('#desktop').getByRole('link', { name: 'Bookmarks' }).click();
    await expect(page).toHaveURL(/\/bookmarks$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('05');
    await expect(page.locator('.channel-heading h2')).toHaveText('Bookmarks');

    await page.locator('#desktop').getByRole('link', { name: 'Lab' }).click();
    await expect(page).toHaveURL(/\/lab$/);
    await expect(page.locator('.channel-heading .number')).toHaveText('06');
    await expect(page.locator('.channel-heading h2')).toHaveText('Lab');

    const about = page.locator('#desktop').getByRole('link', { name: 'About' });
    await expect(about).toHaveAttribute('href', '/#whoami');
    await about.click();
    await expect(page).toHaveURL(/\/#whoami$/);
    const section = page.getByRole('region', { name: 'About' });
    await expect(section).toBeFocused();
    await expect(section.getByRole('heading', { name: 'About' })).toBeInViewport();
    await expect(section.getByRole('region', { name: 'Travel map' })).toBeVisible();
    await expect(page.locator('#recent .entry')).toHaveCount(8);
  });

  test('the Blog page lists every post, opens one in place, and the homepage previews the latest eight', async ({ page }) => {
    await page.goto('/');
    const recent = page.locator('#recent .entry');
    await expect(recent).toHaveCount(8);
    await expect(page.locator('.status')).not.toContainText('PREVIEW');
    await expect(page.locator('.caption')).toContainText('Home');
    await expect(page.locator('.caption')).not.toContainText('PREVIEW');
    await expect(page.locator('#recent .section-head h2')).toHaveText('Latest posts');
    await expect(page.locator('#recent .section-head .meta')).toHaveText('08');
    const previewLinks = await recent.evaluateAll(rows => rows.map(row => row.getAttribute('href')));
    await expect(recent.first()).toContainText('聊聊通胀');
    await expect(page.locator('#records .channel-heading')).toHaveCount(0);

    await page.locator('#desktop').getByRole('link', { name: 'Blog' }).click();
    await expect(page).toHaveURL(/\/blog$/);
    const entries = page.locator('.feed .entry');
    await expect(entries).toHaveCount(31);
    expect(await entries.evaluateAll(rows => rows.slice(0, 8).map(row => row.getAttribute('href')))).toEqual(previewLinks);
    await expect(page.locator('.status')).not.toContainText('PREVIEW');
    await expect(page.locator('.caption')).toHaveText('Blog');
    await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
    await expect(page.locator('.channel-heading .count')).toHaveText('31 posts');
    await expect(page.locator('.channel-heading')).not.toContainText('PREVIEW');

    // A permalink opens the article, and Back returns focus to the entry it came from.
    const entry = entries.filter({ hasText: '嵌入式系统的可预测性' });
    await entry.click();
    await expect(page).toHaveURL(/\/blog\/embedded-predictability$/);
    const article = page.locator('article');
    await expect(article.locator('h1')).toHaveText('嵌入式系统的可预测性');
    await expect(article).toContainText('最近在修 QAC');
    await expect(page.locator('.channel-heading')).toHaveCount(0);
    await expect(page.locator('article .meta')).toContainText('Notes');
    const back = page.getByRole('link', { name: '← Back to Blog' });
    await expect(back).toBeVisible();
    await expect(page.locator('.blog-page .band')).toBeFocused();
    await back.click();
    await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
    await expect(entry).toBeFocused();

    // Picking Blog from the nav returns to the list.
    await entries.first().click();
    await expect(page.locator('article h1')).toContainText('聊聊通胀');
    const blog = page.locator('#desktop').getByRole('link', { name: 'Blog' });
    await blog.click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.locator('.feed .entry')).toHaveCount(31);
    await expect(page.locator('article')).toHaveCount(0);
    await expect(blog).toBeFocused();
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
    const channels = page.getByRole('navigation', { name: 'Channels', exact: true });
    const blog = channels.getByRole('link', { name: 'Blog' });
    const field = page.getByRole('combobox', { name: 'Search' });
    const article = page.locator('main article');

    await page.getByRole('button', { name: 'Search channels and posts' }).click();
    await field.fill('第一性原理');
    await field.press('Enter');
    await expect(article.getByRole('heading', { level: 1 })).toHaveText('第一性原理理解 LLM');
    await expect(page).toHaveURL(/\/blog\/llm-first-principles$/);

    await blog.click();
    await expect(page.getByRole('heading', { name: 'Blog', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/blog$/);

    await channels.getByRole('link', { name: 'Photos' }).click();
    await expect(page).toHaveURL(/\/photos$/);
    await blog.click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByRole('heading', { name: 'Blog', exact: true })).toBeVisible();
    await expect(article).toHaveCount(0);
  });

  test('Photos starts with covers and tags collect only matching prints across albums', async ({ page }) => {
    const albumPage = await page.request.get('/photos/karlsruhe');
    expect(albumPage.status()).toBe(200);
    expect(await albumPage.text()).toContain('卡尔苏厄的午后');
    const image = await page.request.get('/photos/karlsruhe-afternoon.svg');
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/svg+xml');
    expect(await image.text()).toContain('<svg');
    await page.goto('/photos');
    await expect(page.locator('.album-card img')).toHaveCount(2);
    await expect(page.locator('.album-card img').last()).toHaveAttribute('src', '/photos/schlossgarten-morning.svg');
    await expect(page.locator('.photos-page .description')).toHaveCount(0);
    await expect(page.locator('.prints')).toHaveCount(0);
    await page.getByRole('link', { name: '#风景 · 2' }).click();
    await expect(page).toHaveTitle('#风景 · Photos · Kohsruhe');
    const sitemap = await (await page.request.get('/sitemap.xml')).text();
    expect(sitemap).toContain(`${new URL(page.url()).pathname}</loc>`);
    expect(sitemap).toContain('/photos/mornings</loc>');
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
  });

  test('the Photos page shows prints on a grid, and a print opens large with its neighbours', async ({ page }) => {
    await page.goto('/photos');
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
  });

  test('the Media page keeps books, films, series and games, and switches kinds in place', async ({ page }) => {
    await page.goto('/');
    await page.locator('#desktop').getByRole('link', { name: 'Media' }).click();
    await expect(page).toHaveURL(/\/media$/);
    const kinds = page.getByRole('navigation', { name: 'Kinds' });
    await expect(kinds.getByRole('link')).toHaveText(['Book5', 'Movie5', 'Series5', 'Game5']);
    await expect(kinds.getByText('Anime')).toHaveCount(0);
    await expect(page.locator('.channel-heading .count')).toHaveText('5 kept');

    const table = page.getByRole('table');
    const firstRow = table.getByRole('row').nth(1);
    for (const { kind, columns, cells } of [
      { kind: 'Book', columns: ['Author', 'Status'], cells: ['福格行为模型', 'B.J.福格', '—'] },
      { kind: 'Movie', columns: ['Director', 'Watched'], cells: ['爱情神话 (2021)', '邵艺辉', '—'] },
      { kind: 'Series', columns: ['Season', 'Watched'], cells: ['请回答1988 (2015)', 'Whole series', '—'] },
      { kind: 'Game', columns: ['Studio', 'Status'], cells: ['Factorio (2013)', 'Wube Software', '—'] },
    ]) {
      const link = kinds.getByRole('link', { name: new RegExp(kind) });
      if (kind !== 'Book') {
        await link.click();
        await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind.toLowerCase()}$`));
      }
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(table.getByRole('columnheader')).toHaveText(['Title', ...columns]);
      await expect(table.getByRole('row')).toHaveCount(6);
      await expect(firstRow.getByRole('cell')).toHaveText(cells);
    }

    // the back button leaves the page rather than walking back through the kinds
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);

    // a link straight to a kind opens on it; an unknown kind falls back to books
    await page.goto('/media?type=game');
    await expect(firstRow).toContainText('Factorio');
    await page.goto('/media?type=anime');
    await expect(firstRow).toContainText('福格行为模型');
    await expect(kinds.getByRole('link', { name: /Book/ })).toHaveAttribute('aria-current', 'page');
  });

  for (const width of [1366, 390, 320]) {
    test(`Media switches kinds without layout or scroll shifts at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 380 });
      await page.goto('/media');
      await page.evaluate(() => document.fonts.ready.then(() => window.scrollTo(0, 36)));
      const nav = page.getByRole('navigation', { name: 'Kinds' });
      const geometry = () => nav.evaluate((element) => {
        const links = Array.from(element.querySelectorAll('a'), (link) => {
          const { x, y, width, height } = link.getBoundingClientRect();
          return [x, y, width, height, getComputedStyle(link).fontWeight];
        });
        const cells = Array.from(document.querySelectorAll('.media-page .head + .tr [role="cell"]'), (cell) => {
          const { x, y, width } = cell.getBoundingClientRect();
          return { x, y, width };
        });
        return { links, cells, scrollX: element.scrollLeft, scrollY: window.scrollY, documentWidth: document.documentElement.scrollWidth };
      });
      const before = await geometry();
      expect(before.scrollY).toBe(36);
      expect(before.documentWidth).toBe(width);
      expect(before.cells).toHaveLength(3);
      const [title, detail, record] = before.cells;
      expect(record.x).toBeGreaterThan(title.x);
      if (width <= 720) {
        expect(detail.x).toBe(title.x);
        expect(detail.y).toBeGreaterThan(title.y);
      } else {
        expect(detail.x).toBeGreaterThan(title.x);
        expect(record.x).toBeGreaterThan(detail.x);
      }
      for (const kind of ['movie', 'book', 'series', 'book', 'game', 'movie', 'series', 'book']) {
        const link = nav.getByRole('link', { name: new RegExp(kind, 'i') });
        await link.click();
        await expect(link).toHaveAttribute('aria-current', 'page');
        await expect(page).toHaveURL(new RegExp(`/media\\?type=${kind}$`));
        expect(await geometry(), kind).toEqual(before);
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
    await expect(page.locator('.channel-heading .count')).toHaveText('6 projects');
    await expect(page.locator('.nums dt')).toHaveText(['Projects', 'Groups', 'With a link', 'Local']);
    await expect(page.locator('.nums dd')).toHaveText(['6', '3', '2', '4']);
    // one band per group, with its count beside the name rather than under the Where column
    await expect(page.locator('.tbl .tr.band')).toHaveText(['Maps 2', 'Writing 2', 'Tools 2']);
    const rows = page.locator('.tbl .tr:not(.head):not(.band)');
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toContainText('昼夜像素地图');
    // a project without a link stays on the page; one with a link leaves it
    await expect(page.locator('.tbl a.tr')).toHaveCount(2);
    await expect(page.locator('.tbl a.tr').first()).toHaveAttribute('href', 'https://example.com/migration');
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

    await page.locator('#desktop').getByRole('link', { name: 'Media' }).click();
    await expect(page).toHaveURL(/\/media$/);
    await page.keyboard.press('Control+k');
    await field.fill('嵌入式');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/blog\/embedded-predictability$/);
    await expect(page.locator('article h1')).toHaveText('嵌入式系统的可预测性');
  });

  test('photo viewer handles keys and swipes only when it is the top layer', async ({ page }) => {
    await page.goto('/photos/karlsruhe');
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
  });

  test('every page stands on its own without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto('/');
      await page.locator('#desktop').getByRole('link', { name: 'Blog' }).click();
      await page.locator('[data-post="cusdis-to-remark42"]').click();
      await expect(page).toHaveURL(/\/blog\/cusdis-to-remark42$/);
      await expect(page.locator('article')).toContainText('集成到 Hugo');
      await page.locator('.toc').getByText('整体架构').click();
      await expect(page.locator('article #section-3')).toBeInViewport();
      await expect(page.locator('article img')).toHaveCount(3);
      await expect(page).toHaveTitle(/从 Cusdis 到 Remark42/);
      await page.getByRole('link', { name: '← Back to Blog' }).click();
      await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
      await expect(page.locator('.channel-heading .count')).toHaveText('31 posts');
      await expect(page.locator('.feed .entry')).toHaveCount(31);
      await page.locator('#desktop').getByRole('link', { name: 'About' }).click();
      await expect(page).toHaveURL(/\/#whoami$/);
      await expect(page.getByRole('heading', { name: 'About' })).toBeInViewport();
      await expect(page.getByRole('region', { name: 'Travel archive' })).toBeVisible();
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.ico');
      await expect(page.locator('#recent .entry')).toHaveCount(8);
      await page.goto('/memos');
      await expect(page.locator('.channel-heading h2')).toHaveText('Memos');
      await expect(page.locator('.channel-heading .count')).toHaveText('LOADING');
      await expect(page.locator('.timeline')).toHaveCount(0);
      await page.goto('/photos');
      await expect(page.locator('.channel-heading h2')).toHaveText('Photos');
      await expect(page.locator('.album-card')).toHaveCount(2);
      await page.getByRole('link', { name: '#风景 · 2' }).click();
      await expect(page.locator('.prints img')).toHaveCount(2);
      await page.locator('figcaption a').first().click();
      await expect(page).toHaveTitle('卡尔苏厄街头 · Photos · Kohsruhe');
      await page.goto('/media');
      await expect(page.locator('.channel-heading h2')).toHaveText('Media');
      await expect(page.locator('.tbl .tr')).toHaveCount(6);
      await page.goto('/bookmarks');
      await expect(page.locator('.channel-heading h2')).toHaveText('Bookmarks');
      await expect(page.locator('.bookmark-entry')).toHaveCount(BOOKMARKS.length);
      await expect(page.locator('.channel-heading .count'))
        .toHaveText(`${BOOKMARKS.length} ${BOOKMARKS.length === 1 ? 'link' : 'links'}`);
      await expect(page.locator('.bookmark-tldr')).toHaveCount(BOOKMARKS.filter(({ tldr }) => tldr).length);
      await page.goto('/lab');
      await expect(page.locator('.channel-heading h2')).toHaveText('Lab');
      await expect(page.locator('.tbl .tr')).toHaveCount(10);
    } finally {
      await context.close();
    }
  });

  test('a phone shows one print per row, every kind in sight and no table overflowing', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/photos');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.locator('.album-card').first().click();
    await expect(page.locator('.prints figure')).toHaveCount(2);
    const boxes = await page.locator('.prints figure').evaluateAll((figures) =>
      figures.map((figure) => figure.getBoundingClientRect().x));
    expect(new Set(boxes.map((x) => Math.round(x))).size).toBe(1);

    await page.goto('/media');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const kinds = page.getByRole('navigation', { name: 'Kinds' });
    await expect(kinds).toBeVisible();
    for (const kind of ['Book', 'Movie', 'Series', 'Game']) {
      await expect(kinds.getByRole('link', { name: kind })).toBeVisible();
    }

    // on a phone the table header is dropped and each row stacks into one column
    for (const path of ['/bookmarks', '/lab']) {
      await page.goto(path);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      await expect(page.locator('.tbl .tr.head')).toBeHidden();
      const widths = await page.locator('.tbl .tr:not(.head)').evaluateAll((rows) =>
        rows.map((row) => row.getBoundingClientRect().width));
      expect(Math.max(...widths)).toBeLessThanOrEqual(390);
    }

    await page.route('**/api/moments', (route) => route.fulfill({
      json: { moments: [{ id: 'memos/1', createdAt: '2026-12-19T08:00:00Z', text: '先记在这里。' }] },
    }));
    await page.goto('/memos');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.locator('.timeline')).toHaveCount(1);
    await expect(page.locator('header summary[aria-label="More channels"]')).toBeVisible();
  });
});
