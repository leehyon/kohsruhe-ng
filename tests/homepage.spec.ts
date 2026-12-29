import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { readBlog } from '../scripts/blog';
import { BOOKMARKS } from '../src/bookmarks';
import { THEME_STORAGE_KEY } from '../src/site';

const blogCatalog = readBlog(resolve('content'));
const blogPosts = blogCatalog.posts;
const blogCount = blogPosts.length;
const recentCount = Math.min(8, blogCount);
const newsletterCount = blogPosts.filter(post => post.tags.includes('newsletter')).length;

async function clickChannel(page: Page, name: string) {
  const inline = page.locator('#desktop').getByRole('link', { name, exact: true });
  if (await inline.isVisible()) {
    await inline.click();
    return;
  }
  await page.locator('.channel-drawer summary').click();
  await page.locator('.channel-drawer nav').getByRole('link', { name, exact: true }).click();
}
const weeklyTitleCount = blogPosts.filter(post => post.title.includes('周报')).length;
const titlesMatching = (needle: string) => blogPosts
  .filter(post => [post.title, post.excerpt, ...post.tags]
    .some(field => field.toLowerCase().includes(needle)))
  .map(post => post.title);
const smartHomeTitles = titlesMatching('智能家居');
const aiFirstTitles = titlesMatching('ai-first');

test('the 40px masthead fits larger desktop labels without overflowing', async ({ page }) => {
  for (const width of [1280, 1101, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const header = (await page.locator('.status').boundingBox())!;
    const logo = page.getByRole('link', { name: 'Kohsruhe home' });
    const brand = (await logo.boundingBox())!;
    expect(header.height).toBe(40);
    if (width > 1100) {
      await expect(logo).toHaveCSS('font-size', '14px');
      await expect(page.locator('#desktop').getByRole('link', { name: 'Blog' })).toHaveCSS('font-size', '16px');
    }
    expect(Math.abs(brand.y + brand.height / 2 - (header.y + header.height / 2))).toBeLessThanOrEqual(1);
    const inset = await logo.evaluate(node => {
      const text = document.createRange();
      text.selectNodeContents(node);
      const bounds = text.getBoundingClientRect();
      const link = node.getBoundingClientRect();
      const icon = Number.parseFloat(getComputedStyle(node, '::before').width);
      const gap = Number.parseFloat(getComputedStyle(node).columnGap);
      return { left: bounds.left - icon - gap - link.left, right: link.right - bounds.right };
    });
    expect(inset.right).toBeGreaterThan(0);
    expect(Math.abs(inset.left - inset.right)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('switching day and night keeps the masthead controls in place', async ({ page }) => {
  for (const width of [1366, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const toggle = page.getByRole('button', { name: 'Night mode' });
    const search = page.getByRole('button', { name: 'Search channels and posts' });
    const positions = () => Promise.all([toggle.boundingBox(), search.boundingBox()]);
    const original = await positions();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(await positions(), `${width}px`).toEqual(original);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.evaluate(key => localStorage.removeItem(key), THEME_STORAGE_KEY);
  }
});

test('theme follows the system preference until the visitor chooses, then persists', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const site = page.locator('.site');
  const toggle = page.getByRole('button', { name: 'Night mode' });
  await expect(site).toHaveClass(/\bnight\b/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(site).not.toHaveClass(/\bnight\b/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'Night mode' }).click();
  await expect(site).toHaveClass(/\bnight\b/);
  expect(await page.evaluate(key => localStorage.getItem(key), THEME_STORAGE_KEY)).toBe('night');
  await page.reload();
  await expect(site).toHaveClass(/\bnight\b/);
  await expect(page.getByRole('button', { name: 'Night mode' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Night mode' }).click();
  await page.reload();
  await expect(site).not.toHaveClass(/\bnight\b/);
  await expect(page.locator('html')).not.toHaveClass(/\bnight\b/);
  await expect(page.getByRole('button', { name: 'Night mode' })).toHaveAttribute('aria-pressed', 'false');
});

test('clearing the stored theme in another tab falls back to the system preference', async ({ context, page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const site = page.locator('.site');
  const toggle = page.getByRole('button', { name: 'Night mode' });
  await expect(site).toHaveClass(/\bnight\b/);

  await toggle.click();
  await expect(site).not.toHaveClass(/\bnight\b/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');

  const other = await context.newPage();
  try {
    await other.goto('/');
    await other.evaluate(key => localStorage.removeItem(key), THEME_STORAGE_KEY);
    await expect(site).toHaveClass(/\bnight\b/);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await other.close();
  }
});

test('the stored theme is painted before the app bundle loads', async ({ page }) => {
  // The inline pre-paint script in index.html mirrors THEME_STORAGE_KEY and the initTheme rule.
  const template = readFileSync(resolve('dist/index.html'), 'utf8');
  expect(template).toContain(`localStorage.getItem('${THEME_STORAGE_KEY}')`);

  const html = page.locator('html');
  await page.goto('/');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(key => localStorage.setItem(key, 'night'), THEME_STORAGE_KEY);
  await page.route('**/assets/*.js', route => route.abort());
  await page.reload();
  // Without the app bundle only the inline script can have applied the stored choice.
  await expect(html).toHaveClass(/\bnight\b/);
  await expect(page.locator('.site')).not.toHaveClass(/\bnight\b/);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(18, 19, 20)');

  // An explicit day choice beats a dark system preference, as in initTheme.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(key => localStorage.setItem(key, 'day'), THEME_STORAGE_KEY);
  await page.reload();
  await expect(html).not.toHaveClass(/\bnight\b/);

  // With no stored choice the system preference decides.
  await page.evaluate(key => localStorage.removeItem(key), THEME_STORAGE_KEY);
  await page.reload();
  await expect(html).toHaveClass(/\bnight\b/);
});

test('without JavaScript the page keeps the default day appearance even when the system prefers dark', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, colorScheme: 'dark' });
  try {
    await page.goto('/');
    await expect(page.locator('.site')).not.toHaveClass(/\bnight\b/);
    await expect(page.getByRole('button', { name: 'Night mode' })).toHaveAttribute('aria-pressed', 'false');
  } finally {
    await page.close();
  }
});

test('loads the local IBM Plex Sans and Mono fonts', async ({ page }) => {
  await page.goto('/');
  const fonts = await page.evaluate(async () => {
    const sans = await document.fonts.load('400 16px "IBM Plex Sans"', 'The quick brown fox');
    const mono = await document.fonts.load('400 16px "IBM Plex Mono"', 'The quick brown fox');
    return {
      family: getComputedStyle(document.body).fontFamily,
      sans: sans.some(face => face.status === 'loaded'),
      mono: mono.some(face => face.status === 'loaded'),
    };
  });
  expect(fonts.family).toContain('"IBM Plex Sans"');
  expect(fonts.sans).toBe(true);
  expect(fonts.mono).toBe(true);
});

test('prerenders the homepage and five-city TRACE without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 900 },
  });
  try {
    await page.goto('/');
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveAccessibleName(
      'Leehyon, in Putuo, Shanghai, is posting daily weekly occasionally.',
    );
    await expect(heading.locator('s:visible').first()).toHaveCSS('text-decoration-line', 'line-through');
    await expect(heading.locator('s:visible')).toHaveText(['daily', 'weekly']);
    const trace = page.getByRole('img', { name: /places I lived for over a year/i });
    await expect(trace).toHaveAccessibleName(
      'Places I lived for over a year, in order: ' +
        'Shexian (Anhui), Guangzhou, Dalian, Karlsruhe, Shanghai.',
    );
    await expect(page.locator('#trace .city')).toHaveText([
      '01 SHX', '02 CAN', '03 DLC', '04 KAR', '05 SHA',
    ]);
    await expect(page.locator('.map-label')).toContainText('LAST STOP SHA');
    await expect(page.locator('#recent .entry')).toHaveCount(recentCount);
    const about = page.getByRole('region', { name: 'About' });
    await expect(about.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeVisible();
    const fields = about.locator('.identity-fields');
    await expect(fields.locator('dt')).toHaveText(['True name', 'Aliases', 'Location', 'Mail']);
    await expect(fields.getByRole('button', { name: 'Check access to true name' })).toBeDisabled();
    await expect(fields.getByRole('link', { name: 'leehyon@live.com' })).toHaveAttribute('href', 'mailto:leehyon@live.com');
    await expect(about.locator('.bio')).toContainText('Kohsruhe is my personal space for thoughts on tech');
    await expect(about.getByRole('heading', { name: 'Background' })).toBeVisible();
    await expect(about.getByRole('listitem')).toContainText([
      'KIT · Mechanical Engineering',
      'Automotive Engineering',
    ]);
    await expect(about.locator('.path .branch')).toHaveText([
      '├─ Thesis · Composite Materials',
      '└─ Internship · Fraunhofer ICT',
      '├─ Chassis Development Engineer',
      '└─ Embedded Software Engineer · Present',
    ]);
    await expect(page.getByText('Local time comes from your device')).toBeVisible();
    await page.setViewportSize({ width: 1050, height: 900 });
    await page.locator('.channel-drawer summary').press('Enter');
    await expect(page.locator('.channel-drawer nav a:visible')).toHaveText(['About']);
  } finally {
    await page.close();
  }
});

test('cycles all activities without moving TRACE or the CRT', async ({ page }) => {
  const lines = [
    'posting daily weekly occasionally.',
    'reading asking AI to read books.',
    'fixing shipping bugs.',
    'running playing video games.',
    'touching grass keycaps.',
    'going to bed early doomscrolling.',
    'talking to humans agents.',
    'writing reviewing AI-generated code.',
    'learning new things installing new tools.',
    'being productive customizing the terminal.',
    'living in the future debugging the present.',
  ];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 921, 1024, 1101, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const next = page.getByRole('heading', { level: 1 }).getByRole('button');
    const trace = page.locator('.chart');
    const crt = page.locator('.machine');
    await expect(next).toBeEnabled();
    const traceBounds = await trace.boundingBox();
    const crtBounds = await crt.boundingBox();
    for (const line of lines) {
      await expect(next).toHaveAccessibleName(line);
      await expect(next.locator('.activity-pair:visible')).toHaveText(line);
      expect(await next.evaluate((button) => {
        const pair = button.querySelector('.activity-pair:not([aria-hidden])')!;
        const range = document.createRange();
        range.selectNodeContents(pair);
        const box = button.getBoundingClientRect();
        return pair.getBoundingClientRect().height <= 2 * parseFloat(getComputedStyle(pair).lineHeight) &&
          button.scrollHeight <= button.clientHeight &&
          Array.from(range.getClientRects()).every(({ left, right }) =>
            left >= box.left - 1 && right <= box.right + 1,
          );
      }), `${width}px: ${line}`).toBe(true);
      expect(await trace.boundingBox()).toEqual(traceBounds);
      expect(await crt.boundingBox()).toEqual(crtBounds);
      await next.press('Enter');
    }
    await expect(next).toHaveAccessibleName(lines[0]);
    await expect(page.getByRole('button', { name: 'Pause rotation' })).toHaveCount(0);
  }
});

test('the TRACE frame ends on the CRT bottom edge above 920px', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [921, 1024, 1100, 1366, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const edges = await page.evaluate(() => {
      const bottom = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().bottom;
      return {
        trace: bottom('#trace'),
        crt: bottom('.hero .machine'),
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    expect(edges.scrollWidth, `${width}px`).toBe(width);
    expect(edges.trace, `${width}px`).toBeCloseTo(edges.crt, 0);
  }
});

test('the stacked intro uses the full row and TRACE matches the CRT width', async ({ page }) => {
  for (const width of [320, 390, 620, 768, 920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const crt = (await page.locator('.hero .machine').boundingBox())!;
    const trace = (await page.locator('#trace').boundingBox())!;
    const heading = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    expect(heading.width, `${width}px: intro width`).toBeCloseTo(crt.width, 0);
    expect.soft(trace.width, `${width}px: TRACE width`).toBeCloseTo(crt.width, 0);
    expect(trace.x, `${width}px: TRACE left edge`).toBeCloseTo(crt.x, 0);
    expect(trace.height).toBeGreaterThan(200);
    if (width >= 620) {
      const lines = await page.locator('.activity-intro').evaluate((intro) => {
        const range = document.createRange();
        range.selectNodeContents(intro);
        return new Set(Array.from(range.getClientRects(), ({ top }) => top)).size;
      });
      expect.soft(lines, `${width}px: intro fits on one line`).toBe(1);
    }
  }
});

test('locks, strikes and decodes the latest activity even after rapid clicks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.goto('/');
  const next = page.locator('.activity-next');
  const pair = next.locator('.activity-pair:visible');
  await expect(next).toBeEnabled();
  await expect(pair).toHaveText('posting daily.');
  await page.clock.runFor(900);
  await expect(pair.locator('s.struck')).toHaveText(['daily']);
  await expect(pair).toHaveText('posting daily.');
  await page.clock.runFor(420 + 34);
  await expect(pair.locator('s.decoding .noise')).toHaveText(/^[#%&/<>=+*01]{6}$/);
  await expect(pair.locator('s.struck')).toHaveText(['daily']);
  await expect(pair.locator('.activity-correction')).toHaveCount(0);
  await page.clock.runFor(11 * 34);
  await expect(pair).toHaveText('posting daily weekly.');
  await expect(pair.locator('.noise')).toHaveCount(0);
  await expect(pair.locator('s.struck')).toHaveText(['daily']);
  await page.clock.runFor(379);
  await expect(pair.locator('s.struck')).toHaveText(['daily']);
  await page.clock.runFor(1);
  await expect(pair.locator('s.struck')).toHaveText(['daily', 'weekly']);
  await expect(pair.locator('.activity-correction')).toHaveCount(0);
  await page.clock.runFor(420 + 34);
  await expect(pair.locator('.activity-correction .noise')).toHaveText(/^o[#%&/<>=+*01]{11}$/);
  await page.clock.runFor(11 * 34);
  await expect(pair).toHaveText('posting daily weekly occasionally.');
  await next.click();
  await expect(pair).toHaveText('reading books.');
  const books = await pair.locator('.activity-tail').elementHandle();
  await page.clock.runFor(850);
  expect(await books!.isVisible()).toBe(true);
  await expect(pair.locator('.noise').first()).toHaveText(/^a[#%&/<>=+*01]+$/);
  await next.click();
  await expect(pair).toHaveText('fixing bugs.');
  const bugs = await pair.locator('.activity-tail').elementHandle();
  await page.clock.runFor(379);
  await expect(pair.locator('s.struck')).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(pair.locator('s.struck')).toHaveText('fixing');
  expect(await bugs!.isVisible()).toBe(true);
  await page.clock.runFor(420 + 33);
  await expect(pair).toHaveText('fixing bugs.');
  await page.clock.runFor(35);
  expect(await bugs!.isVisible()).toBe(true);
  await expect(pair.locator('.noise').first()).toHaveText(/^s[#%&/<>=+*01]+$/);
  await page.clock.runFor(10 * 34);
  await expect(pair.locator('.noise')).toHaveCount(0);
  await expect(pair).toHaveText('fixing shipping bugs.');
  expect(await bugs!.isVisible()).toBe(true);

  for (let i = 0; i < 5; i++) await next.press('Enter');
  await expect(pair).toHaveText('writing code.');
  const code = await pair.locator('.activity-tail').elementHandle();
  await page.clock.runFor(850);
  await expect(pair.locator('s.struck')).toHaveText('writing');
  expect(await code!.isVisible()).toBe(true);
  await page.clock.runFor(400);
  await expect(pair).toHaveText('writing reviewing AI-generated code.');
  expect(await code!.isVisible()).toBe(true);
});

test('pauses rotation on hover, focus, offscreen and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.goto('/');
  const next = page.locator('.activity-next');
  await next.hover();
  await page.clock.fastForward(5300);
  await expect(next).toHaveAccessibleName('posting daily weekly occasionally.');
  await next.focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(5300);
  await expect(next).toHaveAccessibleName('posting daily weekly occasionally.');
  await next.blur();
  await page.clock.fastForward(5300);
  await expect(next).toHaveAccessibleName('reading asking AI to read books.');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(next).not.toBeInViewport();
  await page.clock.fastForward(5300);
  await expect(next).toHaveAccessibleName('reading asking AI to read books.');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(next).toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(next.locator('.noise')).toHaveCount(0);
  await page.clock.fastForward(14000);
  await expect(next).toHaveAccessibleName('reading asking AI to read books.');
  await next.click();
  await expect(next).toHaveAccessibleName('fixing shipping bugs.');
  await expect(next.locator('.activity-pair:visible')).toHaveCSS('animation-name', 'none');
  await expect(next.locator('.noise')).toHaveCount(0);
});

test('one follow frame tracks hover, presses, keyboard focus and changing labels', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  const frame = page.locator('.lockf.on');
  const next = page.locator('.activity-next');
  await expect(next).toBeEnabled();
  await page.locator('.location').hover();
  await expect(frame).toHaveCount(1);
  await expect(frame).toHaveText('Location');
  await expect(frame).toHaveCSS('pointer-events', 'none');
  await expect(frame).toHaveCSS('transition-duration', '0s');
  await next.hover();
  await expect(frame).toHaveText('Activity 1/11 · Click for another');
  const bounds = (await next.locator('.activity-pair:visible').boundingBox())!;
  await expect.poll(() => frame.boundingBox()).toEqual({
    x: bounds.x - 4, y: bounds.y - 4, width: bounds.width + 8, height: bounds.height + 8,
  });
  await page.mouse.down();
  expect((await frame.boundingBox())!.width).toBe(bounds.width + 2);
  await page.mouse.up();
  await expect(frame).toHaveText('Activity 2/11 · Click for another');
  await page.mouse.move(2, 2);
  await expect(frame).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('.lead a').first()).toBeFocused();
  await expect(frame).toHaveText('Channel 01');
  await page.keyboard.press('Tab');
  await expect(frame).toHaveText('Channel 02');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => {
    const box = await frame.boundingBox();
    const link = await page.locator('.lead a').nth(1).boundingBox();
    return box && link && Math.abs(box.y - link.y + 4);
  }).toBeLessThan(1);
  const year = page.getByRole('button', { name: 'Year: ALL' });
  await year.focus();
  await expect(frame).toHaveText('Year · ALL');
  await year.press('ArrowRight');
  await expect(frame).toHaveText('Year · 2026');
  await page.locator('#recent .entry').first().click();
  await expect(frame).toHaveCount(0);
});

test('latest posts use the lock frame without a row fill in either theme', async ({ page }) => {
  await page.goto('/');
  const recent = page.locator('#recent');
  const row = recent.locator('.entry').first();
  const frame = page.locator('.lockf.on');

  for (const theme of ['day', 'night']) {
    if (theme === 'night') {
      await page.getByRole('button', { name: 'Night mode' }).click();
    }
    await row.hover();
    await expect(frame).toHaveText(/Post 01/);
    await expect(row).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

    await page.mouse.move(2, 2);
    await recent.focus();
    await page.keyboard.press('Tab');
    await expect(recent.locator('.all-posts')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(row).toBeFocused();
    await expect(frame).toHaveText(/Post 01/);
    await expect(row).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
});

test('changes the page channel, CRT power and theme after hydration', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('Hydration')) {
      errors.push(message.text());
    }
  });
  await page.goto('/');
  await expect(page.locator('.status .clock time')).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  await clickChannel(page, 'Blog');
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('.channel-heading h2')).toHaveText('Blog');
  await expect(page.locator('#desktop a[href="/blog"]')).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Kohsruhe home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('CH 01 · TERM')).toBeVisible();

  const power = page.getByRole('button', { name: 'CRT power' });
  await power.click();
  await expect(power).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Year: ALL' })).toBeDisabled();
  await expect(page.locator('#screen')).toBeHidden();
  await page.getByRole('button', { name: 'Search channels and posts' }).click();
  await expect(power).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('dialog', { name: 'Search channels and posts' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Search' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(power).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#screen')).toBeHidden();

  const themeToggle = page.getByRole('button', { name: 'Night mode' });
  await themeToggle.click();
  await expect(themeToggle).toHaveAttribute('aria-pressed', 'true');
  await themeToggle.click();
  await expect(themeToggle).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('renders the Karlsruhe street map in both themes', async ({ page }) => {
  const resources: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/karlsruhe.svg' || url.hostname !== '127.0.0.1') {
      resources.push(request.url());
    }
  });
  for (const width of [320, 390, 621, 1366, 1550, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const map = page.locator('#surround');
    const streets = map.locator('.roads.major');
    await expect(streets).toBeVisible();
    const day = await streets.evaluate((layer) => getComputedStyle(layer).stroke);
    await page.getByRole('button', { name: 'Night mode' }).click();
    await page.evaluate(key => localStorage.removeItem(key), THEME_STORAGE_KEY);
    await expect(streets).not.toHaveCSS('stroke', day);
    const coordinates = page.locator('.map-key');
    await expect(coordinates).toHaveText('49° N 8° E');
    await expect(coordinates).toBeInViewport({ ratio: 1 });
    const key = (await coordinates.boundingBox())!;
    expect(width - key.x - key.width).toBeCloseTo(12, 0);
    expect(900 - key.y - key.height).toBeCloseTo(12, 0);
    const footer = page.locator('footer');
    await expect(footer).toContainText('© OpenStreetMap contributors');
    const osm = footer.getByRole('link', { name: '© OpenStreetMap contributors', exact: true });
    await expect(osm).toBeVisible();
    await expect(osm).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
    await expect(osm).toHaveAttribute('target', '_blank');
    await expect(osm).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(footer).toContainText('ODbL');
    const marker = map.locator('.karlsruhe');
    await expect(marker).toBeInViewport({ ratio: 1 });
    const city = (await marker.boundingBox())!;
    const lawnEdge = await map.locator('.green').evaluate((path: SVGPathElement) => {
      const { x, y } = new DOMPoint(1853, 1534).matrixTransform(path.getScreenCTM()!);
      return { x, y };
    });
    expect(city.x + city.width / 2).toBeCloseTo(lawnEdge.x, 1);
    expect(city.y + city.height / 2).toBeCloseTo(lawnEdge.y, 1);
    const palace = (await map.getByText('SCHLOSS', { exact: true }).boundingBox())!;
    expect(palace.x).toBeGreaterThan(city.x + city.width);
    expect(city.x + city.width / 2).toBeCloseTo(width / 2, 0);
    expect(city.y + city.height / 2).toBeCloseTo(450, 0);
    expect(await page.evaluate(() =>
      Boolean(document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.win')),
    )).toBe(true);
    const extent = (await map.locator('svg').boundingBox())!;
    expect(extent.x).toBeLessThanOrEqual(0);
    expect(extent.y).toBeLessThanOrEqual(0);
    expect(extent.x + extent.width).toBeGreaterThanOrEqual(width);
    expect(extent.y + extent.height).toBeGreaterThanOrEqual(900);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const rss = footer.getByRole('link', { name: 'KOHSRUHE / RSS' });
    await rss.focus();
    await page.keyboard.press('Tab');
    await expect(osm).toBeFocused();
  }
  expect(resources).toEqual([]);
});

test('dials intersect archive filters without changing the channel feed', async ({ browser }) => {
  const latestYear = Math.max(2026, ...blogPosts.map(post => Number(post.date.slice(0, 4))));
  const yearPosts = blogPosts.filter(post => post.date.startsWith(`${latestYear}-`));
  const tagCounts = new Map<string, number>();
  for (const { tags } of blogPosts) {
    for (const tag of tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  const dialTags = [...tagCounts].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([tag]) => tag);
  const firstTagAngles = ['-112.5deg', '-90deg'];

  const page = await browser.newPage({ viewport: { width: 320, height: 900 }, hasTouch: true });
  try {
    await page.goto('/');
    const hits = page.locator('#term-results .term-hit');
    await expect(hits).toHaveCount(0);
    await page.getByRole('button', { name: 'Year: ALL' }).tap();
    await expect(page.locator('.lockf.on')).toHaveCount(0);
    const year = page.getByRole('button', { name: `Year: ${latestYear}` });
    await expect(year).toBeVisible();
    await expect(year).toHaveCSS('--turn', '-112.5deg');
    await expect(hits).toHaveCount(yearPosts.length);
    const tag = page.getByRole('button', { name: /^Tag:/ });
    for (const [index, label] of dialTags.entries()) {
      if (index === 1) await tag.tap();
      else await tag.press('ArrowRight');
      await expect(tag).toHaveAccessibleName(`Tag: ${label}`);
      const angle = firstTagAngles[index];
      if (angle) await expect(tag).toHaveCSS('--turn', angle);
      await expect(hits).toHaveText(yearPosts.filter(post => post.tags.includes(label)).map(post => post.title));
    }
    await year.press('Home');
    await expect(tag).toHaveAccessibleName(`Tag: ${dialTags.at(-1) ?? 'ALL'}`);
    await tag.press('ArrowRight');
    await expect(tag).toHaveAccessibleName('Tag: ALL');
    await expect(hits).toHaveCount(blogCount);
    await expect(page.locator('#term-results')).not.toContainText('一段散步路线');
    await expect(page.locator('#recent .entry')).toHaveCount(recentCount);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await page.close();
  }
});

test('CRT boots as a point then a line, collapses, and reboots after rapid toggles', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    document.addEventListener('animationstart', (event) => {
      if (event.animationName !== 'tube-start' || !(event.target instanceof HTMLElement)) return;
      const boot = event.target.getAnimations().find(
        (animation) => animation instanceof CSSAnimation && animation.animationName === 'tube-start',
      );
      if (boot?.effect instanceof KeyframeEffect) {
        event.target.dataset.bootFrames = JSON.stringify(
          boot.effect.getKeyframes().map(({ transform }) => transform),
        );
      }
    });
    document.addEventListener('animationend', (event) => {
      if (event.animationName === 'tube-start' && event.target instanceof HTMLElement) {
        const screen = event.target;
        screen.dataset.bootCount = String(Number(screen.dataset.bootCount ?? 0) + 1);
      }
    });
  });
  await page.goto('/');
  await expect(page.locator('.status .clock time')).toBeVisible();
  const screen = page.locator('#screen');
  const caseBounds = await page.locator('.machine').boundingBox();
  await expect(screen).toHaveAttribute('data-boot-frames', /0\.01.*0\.008.*0\.94.*0\.008.*scale\(1\)/);
  await expect(screen).toHaveAttribute('data-boot-count', '1');
  await expect.poll(async () => (await screen.boundingBox())!.height).toBeGreaterThan(200);
  expect(await page.locator('.machine').boundingBox()).toEqual(caseBounds);
  await page.getByRole('button', { name: 'Year: ALL' }).press('End');
  const voyager = page.locator('.voyager');
  await expect(voyager).toHaveCSS('animation-play-state', 'running');
  expect(await voyager.evaluate((node) => node.getAnimations().length)).toBeGreaterThan(0);
  const power = page.getByRole('button', { name: 'CRT power' });
  await power.evaluate(async (button) => {
    button.click();
    await Promise.resolve();
    const picture = document.querySelector('#screen')!;
    const animation = picture.getAnimations()[0];
    animation.pause();
    animation.currentTime = 190;
  });
  await expect(screen).toHaveAttribute('inert', '');
  await expect(page.getByRole('button', { name: '02 LIVE' })).toBeDisabled();
  const line = (await screen.boundingBox())!;
  expect(line.width).toBeGreaterThan(100);
  expect(line.height).toBeLessThan(5);
  await screen.evaluate((node) => { node.getAnimations()[0].currentTime = 280; });
  expect((await screen.boundingBox())!.width).toBeLessThan(10);
  expect(await page.locator('.machine').boundingBox()).toEqual(caseBounds);
  await screen.evaluate((node) => { node.getAnimations()[0].finish(); });
  await expect(screen).toBeHidden();
  await expect(voyager).toBeHidden();
  await power.click();
  await expect(screen).toBeVisible();
  await expect(screen).not.toHaveAttribute('inert', '');
  await expect(screen).toHaveAttribute('data-boot-count', '2');
  await power.evaluate(async (button) => {
    for (let i = 0; i < 3; i++) {
      button.click();
      await new Promise(requestAnimationFrame);
    }
  });
  await expect(screen).toBeHidden();
  await expect(power).toHaveAttribute('aria-pressed', 'false');
  await power.click();
  await expect(screen).toHaveAttribute('data-boot-count', '3');
  await expect.poll(async () => (await screen.boundingBox())!.height).toBeGreaterThan(200);
});

const liveApi = 'https://ohai.social/api/v1/accounts/113175461650196839/statuses*';
const status = {
  id: '42', created_at: '2026-12-20T08:16:00.000Z', visibility: 'public',
  reblog: null, in_reply_to_id: null, content: '<p>First &amp; second<br>今天</p>',
  spoiler_text: '', sensitive: false, media_attachments: [],
};

test('LIVE scrolls out through the top edge without a visible scrollbar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(liveApi, route => route.fulfill({
    json: Array.from({ length: 20 }, (_, i) => ({ ...status, id: String(42 - i) })),
  }));
  await page.goto('/');
  await page.getByRole('button', { name: '02 LIVE' }).click();
  const feed = page.getByRole('region', { name: 'Mastodon updates' });
  const first = feed.locator('article').first();
  await expect(first).toBeVisible();
  await expect(feed).toHaveCSS('scrollbar-width', 'none');
  await expect(feed).toHaveCSS('mask-image', 'none');
  await feed.hover();
  await page.mouse.wheel(0, 350);
  await expect(first).not.toBeInViewport();
  await expect(feed).toHaveCSS('mask-image', /linear-gradient/);
  await feed.press('Home');
  await expect(first).toBeInViewport();
  await expect(feed).toHaveCSS('mask-image', 'none');
});

test('LIVE dials step between variable-height posts and resume after manual scrolling', async ({ page }) => {
  await page.route(liveApi, route => route.fulfill({
    json: Array.from({ length: 20 }, (_, i) => ({
      ...status, id: String(42 - i), content: i % 2 ? 'Short' : status.content,
    })),
  }));
  await page.goto('/');
  const termControls = page.getByRole('group', { name: 'Archive filters' });
  const termDials = termControls.getByRole('button');
  const readTicks = (group: typeof termControls) =>
    group.locator('.knob i').evaluateAll((els: HTMLElement[]) => els.map(el => el.style.transform));
  const termTicks = await readTicks(termControls);
  const startAngle = await termDials.first().evaluate(el => parseFloat(getComputedStyle(el).getPropertyValue('--turn')));
  const tickMarks = Array.from({ length: 13 }, (_, i) => `rotate(${(i - 6) * 22.5}deg)`);
  expect(termTicks).toEqual([...tickMarks, ...tickMarks]);
  expect(startAngle).toBe(-135);
  await page.getByRole('button', { name: '02 LIVE' }).click();
  expect(await readTicks(page.getByRole('group', { name: 'LIVE navigation' }))).toEqual(termTicks);
  const newer = page.getByRole('button', { name: 'Newer post' });
  const older = page.getByRole('button', { name: 'Older post' });
  const feed = page.getByRole('region', { name: 'Mastodon updates' });
  const offset = (i: number) => feed.locator('article').nth(i).evaluate((el: HTMLElement) =>
    el.offsetTop - el.parentElement!.scrollTop);
  await expect(newer).toHaveCSS('--turn', `${startAngle}deg`);
  await expect(older).toHaveCSS('--turn', `${startAngle}deg`);
  await newer.click();
  expect(await offset(0)).toBe(0);
  await expect(newer).toHaveCSS('--turn', `${startAngle}deg`);
  await older.click();
  await expect.poll(() => offset(1)).toBe(0);
  await expect(older).toHaveCSS('--turn', `${startAngle + 22.5}deg`);
  await older.click();
  await expect.poll(() => offset(2)).toBe(0);
  await feed.evaluate(el => { el.scrollTop += 25; });
  await older.press('Enter');
  await expect.poll(() => offset(3)).toBe(0);
  await newer.click();
  await expect.poll(() => offset(2)).toBe(0);
  await expect(newer).toHaveCSS('--turn', `${startAngle + 22.5}deg`);
  await feed.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await older.click();
  expect(await feed.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBe(0);
  await page.getByRole('button', { name: '01 TERM' }).click();
  await page.getByRole('button', { name: '02 LIVE' }).click();
  await expect(newer).toHaveCSS('--turn', `${startAngle}deg`);
  await expect(older).toHaveCSS('--turn', `${startAngle}deg`);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (let i = 0; i < 12; i++) await older.press('Enter');
  await expect(older).toHaveCSS('--turn', '135deg');
  await expect.poll(() => offset(12)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const passesThroughTop = await older.locator('.needle').evaluate(async (needle) => {
    const button = needle.closest('button')!;
    getComputedStyle(needle).transform;
    button.click();
    await Promise.resolve();
    const turn = needle.getAnimations().find(animation =>
      animation instanceof CSSTransition && animation.transitionProperty === 'transform');
    const duration = turn?.effect?.getComputedTiming().duration;
    if (!turn || typeof duration !== 'number') return false;
    turn.pause();
    turn.currentTime = duration / 2;
    // The counterclockwise path crosses the upper half, not the empty bottom arc.
    const throughTop = new DOMMatrixReadOnly(getComputedStyle(needle).transform).a > 0;
    turn.finish();
    return throughTop;
  });
  expect(passesThroughTop).toBe(true);
  await expect(older).toHaveCSS('--turn', `${startAngle}deg`);
  await expect.poll(() => offset(13)).toBe(0);
});

test('LIVE caches public originals for six hours across reloads and retries stale updates', async ({ page }) => {
  const start = Date.UTC(2026, 11, 20);
  await page.clock.setFixedTime(start);
  let calls = 0;
  await page.route(liveApi, route => {
    calls++;
    if (calls === 2) return route.fulfill({ status: 503 });
    if (calls === 3) return route.fulfill({ json: [] });
    return route.fulfill({ json: [
      status, { ...status, visibility: 'unlisted' }, { ...status, reblog: {} },
      { ...status, in_reply_to_id: '1' }, { ...status, visibility: 'private' },
    ] });
  });
  await page.goto('/');
  const live = page.getByRole('button', { name: '02 LIVE' });
  const feed = page.getByRole('region', { name: 'Mastodon updates' });
  await expect(live).toBeVisible();
  expect(calls).toBe(0);
  await live.click();
  await expect(feed.locator('article')).toHaveCount(1);
  await expect(feed).toContainText('First & second');
  await page.clock.setFixedTime(start + 6 * 3600000 - 1);
  await page.reload();
  await live.click();
  await expect(feed).toContainText('今天');
  expect(calls).toBe(1);
  await page.getByRole('button', { name: '01 TERM' }).click();
  await page.clock.setFixedTime(start + 6 * 3600000);
  await live.click();
  await expect(feed).toContainText('SIGNAL LOST');
  await expect(feed).toContainText('今天');
  await feed.getByText('RETRY').click();
  await expect(feed).toContainText('RADIO SILENCE');
  await expect(feed.locator('article')).toHaveCount(0);
  expect(calls).toBe(3);
});

test('CRT mounts only on the homepage and survives hash navigation without duplicating', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/api/moments', route => route.fulfill({ json: { moments: [] } }));
  let liveRequests = 0;
  await page.route(liveApi, route => {
    liveRequests += 1;
    return route.fulfill({ json: [status] });
  });
  await page.addInitScript(() => {
    document.addEventListener('animationstart', event => {
      if (event.animationName !== 'tube-start') return;
      const root = document.documentElement;
      root.dataset.crtBoots = String(Number(root.dataset.crtBoots ?? 0) + 1);
    });
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-crt-boots', '1');
  await expect(page.locator('.machine')).toHaveCount(1);
  const machine = await page.locator('.machine').elementHandle();
  expect(machine).not.toBeNull();
  expect(liveRequests).toBe(0);

  await page.locator('#screen').getByRole('button', { name: 'Open archive' }).click();
  const tagDial = page.getByRole('button', { name: /^Tag:/ });
  await tagDial.press('ArrowRight');
  const selectedTag = await tagDial.getAttribute('aria-label');
  await expect(page.getByRole('region', { name: 'Archive', exact: true })).toBeVisible();

  // Same-route hash navigation keeps the mounted CRT and its TERM state.
  await clickChannel(page, 'About');
  await expect(page).toHaveURL(/\/#whoami$/);
  expect(await machine!.evaluate(element => element.isConnected)).toBe(true);
  await expect(page.locator('.machine')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Tag:/ })).toHaveAccessibleName(selectedTag!);
  await expect(page.locator('html')).toHaveAttribute('data-crt-boots', '1');
  await page.getByRole('link', { name: 'Kohsruhe home' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await machine!.evaluate(element => element.isConnected)).toBe(true);
  await expect(page.getByRole('button', { name: /^Tag:/ })).toHaveAccessibleName(selectedTag!);
  await expect(page.locator('html')).toHaveAttribute('data-crt-boots', '1');

  // Leaving the homepage unmounts CRT; returning starts a fresh TERM instance.
  await clickChannel(page, 'Blog');
  await expect(page).toHaveURL(/\/blog$/);
  expect(await machine!.evaluate(element => element.isConnected)).toBe(false);
  await expect(page.locator('.machine')).toHaveCount(0);
  await expect(page.locator('#screen')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Expanded CRT' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Kohsruhe home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.machine')).toHaveCount(1);
  await expect(page.getByRole('button', { name: '01 TERM' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Archive', exact: true })).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-crt-boots', '2');

  // Repeated round trips leave one CRT and no extra requests.
  for (const [link, path] of [['Photos', /\/photos$/], ['Media', /\/media$/]] as const) {
    await clickChannel(page, link);
    await expect(page).toHaveURL(path);
    await expect(page.locator('.machine')).toHaveCount(0);
    await page.getByRole('link', { name: 'Kohsruhe home' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.machine')).toHaveCount(1);
  }
  await expect(page.locator('html')).toHaveAttribute('data-crt-boots', '4');
  expect(liveRequests).toBe(0);

  // Browser history unmounts an open FULL dialog cleanly.
  await page.getByRole('button', { name: 'Expand CRT' }).click();
  const full = page.getByRole('dialog', { name: 'Expanded CRT' });
  await expect(full).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/media$/);
  await expect(page.locator('.machine')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Expanded CRT' })).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.machine')).toHaveCount(1);
  await expect(page.locator('html')).toHaveAttribute('data-crt-boots', '5');

  await page.getByRole('button', { name: '02 LIVE' }).click();
  const feed = page.getByRole('region', { name: 'Mastodon updates' });
  await expect(feed.locator('article')).toHaveCount(1);
  expect(liveRequests).toBe(1);
  const power = page.getByRole('button', { name: 'CRT power' });
  await power.click();
  await expect(power).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#screen')).toBeHidden();
  await power.click();
  await expect(page.getByRole('button', { name: '01 TERM' })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

for (const exit of ['leaving the homepage', 'switching to TERM'] as const) {
  test(`${exit} cancels a pending LIVE request and a quick return loads fresh`, async ({ page }) => {
    let requests = 0;
    let firstRequest: Route | undefined;
    let cancelled = false;
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('requestfailed', request => {
      if (request === firstRequest?.request()) cancelled = true;
    });
    await page.route(liveApi, route => {
      requests += 1;
      if (requests === 1) {
        firstRequest = route;
        return;
      }
      return route.fulfill({ json: [{ ...status, id: '43', content: 'Fresh post' }] });
    });

    await page.goto('/');
    const live = page.getByRole('button', { name: '02 LIVE' });
    const term = page.getByRole('button', { name: '01 TERM' });
    const feed = page.getByRole('region', { name: 'Mastodon updates' });
    await live.click();
    await expect(feed).toContainText('TUNING IN...');
    await expect.poll(() => requests).toBe(1);

    if (exit === 'leaving the homepage') {
      await clickChannel(page, 'Blog');
      await expect(page).toHaveURL(/\/blog$/);
      await expect(page.locator('.machine')).toHaveCount(0);
    } else {
      await term.click();
      await expect(term).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(feed).toHaveCount(0);
    await expect.poll(() => cancelled).toBe(true);

    if (exit === 'leaving the homepage') {
      await page.getByRole('link', { name: 'Kohsruhe home' }).click();
    }
    await live.click();
    await expect(feed.locator('article')).toHaveCount(1);
    await expect(feed).toContainText('Fresh post');
    await expect(feed).not.toContainText('SIGNAL LOST');

    if (!firstRequest) throw new Error('Expected the first LIVE request to be intercepted');
    await firstRequest.fulfill({ json: [{ ...status, id: '1', content: 'Stale pending post' }] });
    await term.click();
    await live.click();
    await expect(feed.locator('article')).toHaveText(/Fresh post/);
    expect(requests).toBe(2);
    expect(errors).toEqual([]);
  });
}

test('TERM archive and LIVE work independently of page navigation', async ({ page }) => {
  await page.route(liveApi, route => route.fulfill({ json: [] }));
  await page.setViewportSize({ width: 1366, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  const nav = page.locator('#desktop');
  await expect(nav.getByRole('button', { name: /^(Now|Threads|LIVE)$/ })).toHaveCount(0);
  const about = nav.getByRole('link', { name: 'About' });
  await about.click();
  const records = page.locator('#records');
  await expect(page).toHaveURL(/\/#whoami$/);
  await expect(page.getByRole('heading', { name: 'About' })).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));
  const previous = await records.innerHTML();
  const screen = page.locator('#screen');
  const presets = page.getByRole('group', { name: 'Channel presets' });
  await expect(presets.getByRole('button')).toHaveText(['01TERM', '02LIVE']);
  const term = presets.getByRole('button', { name: '01 TERM' });
  const live = presets.getByRole('button', { name: '02 LIVE' });
  const now = screen.getByRole('region', { name: 'Mastodon updates' });
  await expect(term).toHaveAttribute('aria-pressed', 'true');
  await expect(screen).toContainText('K–01 / STANDBY');
  await expect(screen.getByRole('textbox', { name: 'Terminal input' })).toBeVisible();
  await expect(now).toHaveCount(0);

  const archive = screen.getByRole('button', { name: 'Open archive' });
  await expect(archive).toHaveCSS('border-top-width', '0px');
  await archive.press('Enter');
  const archiveRegion = screen.getByRole('region', { name: 'Archive' });
  await expect(archiveRegion).toBeFocused();
  await expect(archiveRegion).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
  const tag = page.getByRole('button', { name: /^Tag:/ });
  await tag.press('ArrowRight');
  const results = screen.locator('#term-results');
  await expect(results.getByRole('button')).toHaveCount(newsletterCount);
  const result = results.getByRole('button', { name: /周报 #10/ });
  await result.click();
  await expect(screen.locator('article')).toContainText('HomeKit');
  const back = screen.getByRole('button', { name: 'Back to results' });
  await expect(back).toBeFocused();
  await back.click();
  await expect(result).toBeFocused();
  await live.click();
  await expect(live).toHaveAttribute('aria-pressed', 'true');
  await expect(screen).toContainText('CH 02 · LIVE');
  await expect(now).toContainText('RADIO SILENCE.');
  await expect(results).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Older post' })).toBeDisabled();
  await term.click();
  await expect(now).toHaveCount(0);
  await expect(tag).toHaveAccessibleName('Tag: newsletter');
  await expect(results.getByRole('button')).toHaveCount(newsletterCount);
  await screen.getByRole('button', { name: 'Exit archive' }).click();
  await expect(archive).toBeFocused();
  await live.click();
  const power = page.getByRole('button', { name: 'CRT power' });
  await power.click();
  await power.click();
  await expect(term).toHaveAttribute('aria-pressed', 'true');
  await expect(now).toHaveCount(0);
  await expect(archive).toBeVisible();
  await expect(page).toHaveURL(/\/#whoami$/);
  expect(await records.innerHTML()).toBe(previous);
  await expect(about).toHaveAttribute('aria-current', 'location');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('TERM handles commands locally and narrows article matches with the dials', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', route => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  const screen = page.locator('#screen');
  const input = screen.getByRole('textbox', { name: 'Terminal input' });
  const requests: string[] = [];
  page.on('request', request => {
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url());
  });
  expect(aiFirstTitles.length).toBeGreaterThan(0);
  await expect(screen.getByRole('button', { name: 'Why is my AI-first strategy probably wrong?' })).toBeVisible();
  await expect(screen.getByRole('button', { name: 'Who is x1A?' })).toBeVisible();
  await screen.getByRole('button', { name: 'Why is my AI-first strategy probably wrong?' }).click();
  await expect(screen.locator('#term-results .term-hit')).toHaveText(aiFirstTitles);
  await screen.getByRole('button', { name: 'Exit archive' }).click();
  await screen.getByRole('button', { name: 'Who is x1A?' }).click();
  await expect(screen.getByRole('status')).toContainText('Leehyon');
  await expect(screen.getByRole('status')).toContainText('hexadecimal');
  await screen.getByRole('button', { name: 'Exit to standby' }).click();
  await screen.getByText('What is Kohsruhe?').click();
  await expect(screen.getByRole('status')).toContainText('personal site');
  await input.fill('clear');
  await input.press('Enter');
  await screen.getByRole('button', { name: 'Any posts about smart homes?' }).click();
  const hits = screen.locator('#term-results .term-hit');
  await expect(hits).toHaveText(smartHomeTitles);
  await page.getByRole('button', { name: /^Tag:/ }).press('End');
  await expect(screen).toContainText('No matches.');
  await page.getByRole('button', { name: /^Tag:/ }).press('Home');
  await expect(hits).toHaveText(smartHomeTitles);
  await input.fill('写过哪些智能家居文章？');
  await input.press('Enter');
  await expect(hits).toHaveText(smartHomeTitles);
  await input.fill('搜索 自托管');
  await input.press('Enter');
  await expect(hits).toContainText('Remark42');
  await input.fill('周报');
  await screen.getByRole('button', { name: 'Run command' }).click();
  await expect(hits).toHaveCount(weeklyTitleCount);
  await input.press('/');
  await expect(input).toHaveValue('/');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await input.fill('help');
  await input.press('Enter');
  await expect(screen.getByRole('status')).toContainText('Some commands are not listed.');
  await expect(screen.getByRole('status')).not.toContainText('origin');
  await expect(screen.getByRole('button', { name: 'Open archive' })).toHaveCount(0);
  await screen.getByRole('button', { name: 'Exit to standby' }).click();
  await expect(screen).toContainText('K–01 / STANDBY');
  await expect(screen.getByRole('button', { name: 'Open archive' })).toBeFocused();
  await input.fill('origin');
  await input.press('Enter');
  await expect(screen.getByRole('status')).toContainText('Origin point');
  await expect(screen.getByRole('status')).toContainText('30°03′13.3″N 118°51′28.3″E');
  await expect(screen.getByRole('status')).toContainText('30.053693, 118.857848');
  await expect(screen.getByRole('button', { name: 'Open archive' })).toHaveCount(0);
  const exitButton = screen.getByRole('button', { name: 'Exit to standby' });
  await expect(exitButton).toBeVisible();
  const [exitBox, readoutBox] = await Promise.all([
    exitButton.boundingBox(),
    screen.getByRole('status').locator('.readout').boundingBox(),
  ]);
  expect(exitBox?.x).toBe(readoutBox?.x);
  await expect(screen.locator('.term-standby')).toHaveCSS('scrollbar-width', 'none');
  await input.fill('老家');
  await input.press('Enter');
  await expect(screen.getByRole('status')).toContainText('30°03′13.3″N 118°51′28.3″E');
  await screen.getByRole('link', { name: 'View on travel map →' }).click();
  await expect(page).toHaveURL(/\?origin=1#whoami$/);
  await expect(page.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeInViewport();
  await input.fill('/ask hello');
  await input.press('Enter');
  await expect(screen.getByRole('status')).toContainText('AI is not connected');
  await expect(screen.getByRole('button', { name: 'Open archive' })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('the CRT origin link closes FULL and opens the travel map focused on the origin', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('https://webapi.amap.com/**', route => route.abort());
  await page.route('**/api/moments', route => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Expand CRT' }).click();
  const screen = page.locator('#screen');
  const input = screen.getByRole('textbox', { name: 'Terminal input' });
  await input.fill('origin');
  await input.press('Enter');
  await screen.getByRole('link', { name: 'View on travel map →' }).click();
  await expect(page).toHaveURL(/\?origin=1#whoami$/);
  await expect(page.getByRole('dialog', { name: 'Expanded CRT' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeInViewport();
});

test('FULL preserves the current channel, expands LIVE and returns focus on exit', async ({ page }) => {
  await page.route(liveApi, route => {
    if (new URL(route.request().url()).searchParams.get('max_id') === '42') {
      return route.fulfill({ json: [{ ...status, id: '41', content: 'Older post' }] });
    }
    return route.fulfill({
      headers: { Link: '<https://ohai.social/?max_id=42>; rel="next"', 'Access-Control-Expose-Headers': 'Link' },
      json: [{
        ...status, sensitive: true, spoiler_text: 'Warning',
        content: '<p><a href="javascript:void(0)">text</a><a href="https://example.org/">#tag</a></p>',
        media_attachments: [{ type: 'image', url: 'https://example.org/photo.jpg', description: 'Photo' }],
      }],
    });
  });
  let photoRequests = 0;
  await page.route('https://example.org/photo.jpg', route => {
    photoRequests++;
    return route.fulfill({ body: '', contentType: 'image/jpeg' });
  });
  await page.setViewportSize({ width: 390, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', route => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Expand CRT' });
  await toggle.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  const screen = page.locator('#screen');
  const input = screen.getByRole('textbox', { name: 'Terminal input' });
  await input.fill('周报');

  await toggle.press('Enter');
  const full = page.getByRole('dialog', { name: 'Expanded CRT' });
  const exit = full.getByRole('button', { name: 'Exit expanded CRT' });
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS('outline-style', 'none');
  expect(await screen.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 640 });
  await expect(full.locator('.hardware')).toBeHidden();
  await expect(full.locator('.controls')).toBeHidden();
  await expect(exit).toHaveText('esc');
  await expect(exit).toBeInViewport({ ratio: 1 });
  await expect(input).toHaveValue('周报');
  await input.press('Enter');
  await expect(full.locator('#term-results .term-hit')).toHaveCount(weeklyTitleCount);
  await page.keyboard.press('Escape');
  await expect(full).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await expect(screen.locator('#term-results .term-hit')).toHaveCount(weeklyTitleCount);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);

  await toggle.press('Enter');
  await expect(full.locator('#term-results .term-hit')).toHaveCount(weeklyTitleCount);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 640, height: 320 }]) {
    await page.setViewportSize(viewport);
    expect(await screen.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(exit).toBeInViewport({ ratio: 1 });
  }
  await exit.click();
  await expect(full).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByRole('button', { name: '02 LIVE' }).click();
  await screen.getByText(/Warning/).click();
  const timestamp = screen.getByRole('link', { name: '2026.12.20 08:16 UTC' });
  await expect(timestamp).toHaveText('2026.12.20 08:16 UTC');
  await expect(timestamp).toHaveAttribute('href', 'https://ohai.social/@leehyon/42');
  await expect(screen).toContainText('[ IMG × 1 ]');
  await expect(screen.locator('img')).toHaveCount(0);
  expect(photoRequests).toBe(0);
  await toggle.press('Enter');
  await expect(full.locator('#screen')).toContainText('CH 02 · LIVE');
  await expect(full.getByRole('region')).toBeFocused();
  await expect(full.getByAltText('Photo')).toBeVisible();
  await expect.poll(() => photoRequests).toBe(1);
  await expect(full.getByRole('link', { name: '#tag' })).toHaveAttribute('href', 'https://example.org/');
  await expect(full.locator('a[href^="javascript:"]')).toHaveCount(0);
  await full.getByText('LOAD MORE').click();
  await expect(full).toContainText('Older post');
  await exit.click();
  await expect(screen).toContainText('CH 02 · LIVE');
  await expect(screen).toContainText('[ IMG × 1 ]');
  await expect(screen.locator('img')).toHaveCount(0);
  await expect(page.locator('.controls')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('Ctrl+K opens one global search over channels and posts without touching the CRT', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ id: 'memos/1', createdAt: '2026-12-19T08:00:00Z', text: '傍晚的光留在屏幕里。' }] },
  }));
  await page.goto('/');
  const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
  const field = palette.getByRole('combobox', { name: 'Search' });
  const records = page.locator('#records');
  const screen = page.locator('#screen');
  const previous = await records.innerHTML();
  const previousScreen = await screen.innerHTML();

  await page.keyboard.press('Control+k');
  await expect(palette).toBeVisible();
  await expect(field).toBeFocused();
  await expect(palette.getByRole('option')).toHaveCount(13);
  await expect(palette.locator('li.group')).toHaveText(['Channels', 'Recent posts']);
  for (const channel of ['Bookmarks', 'Lab', 'About'])
    await expect(palette.getByRole('option').filter({ hasText: channel })).toHaveCount(1);
  await expect(palette).toContainText(`${blogCount + BOOKMARKS.length} records`);

  await field.fill('零散笔记');
  await expect(palette.locator('li')).toHaveText(['Memos零散笔记']);
  await expect(palette.locator('li mark')).toHaveText('零散笔记');
  for (const query of ['Now', '近况', 'Threads', 'LIVE']) {
    await field.fill(query);
    await expect(palette.locator('.t').filter({ hasText: /^(Now|近况|Threads|LIVE)$/ })).toHaveCount(0);
  }
  await field.fill('zqv-unmatched-archive-query');
  await expect(palette.locator('li:not([aria-disabled])')).toHaveCount(0);
  await expect(palette).toContainText('No matches.');
  await field.fill('vibe');
  const vibe = palette.getByRole('option', { name: /周报 #10.*Vibe Coding/ });
  await expect(vibe).toBeVisible();
  await expect(vibe.locator('.t mark')).toHaveText('Vibe');
  await expect(vibe.locator('.d')).toHaveText('2026');
  await expect(palette.locator('li.on')).toHaveCount(1);

  // Esc closes and hands the keyboard back
  await page.keyboard.press('Escape');
  await expect(palette).toHaveCount(0);
  expect(await records.innerHTML()).toBe(previous);
  expect(await screen.innerHTML()).toBe(previousScreen);

  // Enter on a channel switches the page channel; the archive dialog is gone with it.
  // A channel alias finds the channel and only posts whose own metadata or body contains it.
  const metadataHasAlias = (post: typeof blogPosts[number]) =>
    [post.title, post.excerpt, ...post.tags].some(field => field.toLowerCase().includes('博客'));
  const aliasMatches = [
    ...blogPosts.filter(metadataHasAlias),
    ...blogPosts.filter(post => !metadataHasAlias(post)
      && blogCatalog.search.get(post.slug)?.includes('博客')),
  ];
  await page.keyboard.press('Meta+k');
  await field.fill('博客');
  await expect(palette.locator('li').first()).toContainText('Blog');
  await expect(palette.locator('li .no')).toHaveCount(aliasMatches.length);
  if (aliasMatches.length) {
    await page.keyboard.press('ArrowDown');
    await expect(palette.locator('li.on')).toContainText(aliasMatches[0]!.title);
    await page.keyboard.press('ArrowUp');
    await expect(palette.locator('li.on')).toContainText('Blog');
  }
  await field.press('Enter');
  await expect(palette).toHaveCount(0);
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('.channel-heading h2')).toHaveText('Blog');

  // Enter on a post opens its permalink
  await page.keyboard.press('Control+k');
  await field.fill('嵌入式系统的可预测性');
  await field.press('Enter');
  await expect(palette).toHaveCount(0);
  await expect(page).toHaveURL(/\/blog\/embedded-predictability$/);
  await expect(page.locator('article h1')).toHaveText('嵌入式系统的可预测性');
  await expect(page.locator('#records')).toHaveCount(0);

  // The open button, backdrop click and Tab trap
  const openButton = page.getByRole('button', { name: 'Search channels and posts' });
  await openButton.click();
  await expect(palette).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(field).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(field).toBeFocused();
  await page.mouse.click(5, 5);
  await expect(palette).toHaveCount(0);
  await expect(openButton).toBeFocused();

  // Slash opens it from the page, but is just a character while typing in a field
  await page.getByRole('link', { name: '← Back to Blog' }).focus();
  await page.keyboard.press('/');
  await expect(field).toBeFocused();
  await page.keyboard.press('/');
  await expect(field).toHaveValue('/');
  await page.keyboard.press('Escape');
  await expect(palette).toHaveCount(0);
});

test('global search keeps focus inside the modal after clicking its shortcut hints', async ({ page }) => {
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  const opener = page.getByRole('button', { name: 'Search channels and posts' });
  await opener.click();
  const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
  await palette.getByText('choose').click();
  await page.keyboard.press('Tab');
  await expect(palette.getByRole('combobox', { name: 'Search' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('global search leaves the background scroll position unchanged and the opener border neutral', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 640 });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, 160));
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);
  const opener = page.getByRole('button', { name: 'Search channels and posts' });
  const border = await opener.evaluate((element) => getComputedStyle(element).borderColor);
  await opener.hover();
  const box = (await opener.boundingBox())!;
  await page.mouse.down();
  await expect.soft(opener).toHaveCSS('border-color', border);
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.move(20, box.y + box.height + 24);
  await page.mouse.wheel(0, 450);
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('global search does not shift or resize the homepage with a classic scrollbar', async ({ playwright, baseURL }) => {
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  try {
    const page = await browser.newPage({ baseURL, viewport: { width: 1024, height: 640 } });
    await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
    await page.goto('/');
    // The page hides the native scrollbar (scrollbar-width: none, for the ruler); reset that so the emulated classic
    // 16px scrollbar this geometry check needs actually appears.
    await page.addStyleTag({ content: 'html { scrollbar-width: auto !important; scrollbar-color: auto !important; } html::-webkit-scrollbar { width: 16px; display: block; }' });
    const layout = () => page.evaluate(() => {
      const { x, width } = document.querySelector('.win')!.getBoundingClientRect();
      return { x, width };
    });
    expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBe(16);
    const before = await layout();
    await page.getByRole('button', { name: 'Search channels and posts' }).click();
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    await expect(palette).toBeVisible();
    expect(await layout()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
    expect(await layout()).toEqual(before);
  } finally {
    await browser.close();
  }
});

test.describe('global search on a landscape phone', () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true });

  test('can scroll its last result fully into view and open it', async ({ page }) => {
    // An empty query lists the first five channels followed by the five most recent posts.
    const lastPost = blogPosts[4];
    expect(lastPost).toBeDefined();
    await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'Search channels and posts' });
    await opener.tap();
    const list = page.getByRole('listbox', { name: 'Results' });
    await list.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    const last = list.getByRole('option').last();
    await expect(last).toBeInViewport({ ratio: 1 });
    await last.tap();
    await expect(page).toHaveURL(new RegExp(`/blog/${lastPost!.slug}$`));
    await expect(page.locator('article h1')).toContainText(lastPost!.title);
    await opener.tap();
    await expect(list.getByRole('option').first()).toBeInViewport({ ratio: 1 });
  });
});

test('CRT results scroll with the wheel without showing a scrollbar', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open archive' }).click();
  const results = page.locator('#term-results');
  await expect(results).toHaveCSS('scrollbar-width', 'none');
  const last = results.getByRole('button').last();
  await expect(last).not.toBeInViewport();
  await results.hover();
  await page.mouse.wheel(0, await results.evaluate(node => node.scrollHeight));
  await expect(last).toBeInViewport({ ratio: 1 });
  const scrollTop = await results.evaluate((node) => node.scrollTop);
  expect(scrollTop).toBeGreaterThan(0);
  await last.click();
  await results.getByRole('button', { name: 'Back to results' }).click();
  await expect(last).toBeFocused();
  expect(await results.evaluate((node) => node.scrollTop)).toBe(scrollTop);
});

test('About plays decorative motion on entry and keeps the profile readable with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const profile = page.getByRole('region', { name: 'About' }).locator('.profile');
  const scan = profile.locator('.scan');
  await expect(scan).toHaveCSS('animation-name', 'none');
  await profile.scrollIntoViewIfNeeded();
  await expect(scan).not.toHaveCSS('animation-name', 'none');

  const rec = profile.locator('.rec i');
  await expect(rec).toHaveCSS('animation-name', /^rec-blink/);
  await expect(rec).toHaveCSS('animation-play-state', 'running');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(rec).toHaveCSS('animation-play-state', 'paused');
  await profile.scrollIntoViewIfNeeded();
  await expect(rec).toHaveCSS('animation-play-state', 'running');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(scan).toHaveCSS('animation-name', 'none');
  await expect(profile.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeInViewport();
});

test('holding the redacted name reports access denied; releasing early cancels the check', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/#whoami');
  const button = page.getByRole('button', { name: 'Check access to true name' });
  const result = page.locator('.identity-fields').getByRole('status');
  await expect(button).toBeEnabled();
  await button.hover();
  await page.mouse.down();
  await page.clock.runFor(300);
  await expect(result).toBeEmpty();
  await page.mouse.up();
  await page.clock.runFor(1000);
  await expect(result).toBeEmpty();

  await page.mouse.down();
  await page.clock.runFor(1000);
  await expect(result).toHaveText('Access denied');
  await page.mouse.up();
  await expect(result).toHaveText('Access denied');

  await button.press('Enter');
  await expect(result).toBeEmpty();
  await page.clock.runFor(1000);
  await expect(result).toHaveText('Access denied');
});

test('About stays on the homepage and supports mobile jumps, deep links and browser history', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.route('https://webapi.amap.com/**', (route) => route.abort());
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ id: 'memos/1', createdAt: '2026-12-19T08:00:00Z', text: '先记在这里。' }] },
  }));
  await page.goto('/');
  const about = page.getByRole('region', { name: 'About' });
  const title = about.getByRole('heading', { name: 'About', exact: true });
  await expect(page.locator('.more-channels')).toHaveCount(0);
  const aboutLink = page.locator('.channel-drawer nav a[href="/#whoami"]');
  const heading = about.locator('.channel-heading');
  async function jumpToAbout() {
    await page.getByRole('button', { name: 'Search channels and posts' }).click();
    const search = page.getByRole('dialog', { name: 'Search channels and posts' })
      .getByRole('combobox', { name: 'Search' });
    await search.fill('About');
    await search.press('Enter');
  }
  await expect(title).toBeAttached();
  await expect(title).not.toBeInViewport();
  await expect(aboutLink).not.toHaveAttribute('aria-current', 'location');
  await jumpToAbout();
  await expect(page).toHaveURL(/\/#whoami$/);
  await expect(about).toBeFocused();
  await expect(title).toBeInViewport();
  await expect(aboutLink).toHaveAttribute('aria-current', 'location');
  await expect(heading.locator('.number, .scale')).toHaveCount(0);
  await expect(about.locator('.profile-label[aria-hidden="true"]')).toHaveText('Personal statement');
  await expect(about.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeVisible();
  await expect(about.locator('.identity-fields')).toBeVisible();
  await expect(page.locator('.status .clock')).toBeHidden();
  const badgeBox = (await about.locator('.badge').boundingBox())!;
  const fieldsBox = (await about.locator('.identity-fields').boundingBox())!;
  expect(fieldsBox.x).toBeGreaterThan(badgeBox.x + badgeBox.width - 1);
  const identityWidth = fieldsBox.x + fieldsBox.width - badgeBox.x;
  expect(badgeBox.width / identityWidth).toBeGreaterThan(0.4);
  expect(badgeBox.width / identityWidth).toBeLessThan(0.5);
  expect(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(title).not.toBeInViewport();
  await jumpToAbout();
  await expect(title).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(title).not.toBeInViewport();
  await page.goForward();
  await expect(page).toHaveURL(/\/#whoami$/);
  await expect(title).toBeInViewport();
  await page.reload();
  await expect(title).toBeInViewport();
  await expect(page.locator('#recent .entry')).toHaveCount(recentCount);
});

test('keeps inline channels on wide screens and moves overflow into one right icon drawer', async ({ page }) => {
  const channels = ['Blog', 'Memos', 'Photos', 'Media', 'Bookmarks', 'Lab', 'About'];
  for (const width of [320, 380, 390, 450, 460, 539, 540, 579, 580, 620, 700, 768, 900, 975, 1050, 1051, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const inlineCount = width > 1050 ? 7 : width > 975 ? 6 : width > 900 ? 5
      : width > 800 ? 4 : width > 715 ? 3 : width > 620 ? 2 : 0;
    await expect(page.locator('#desktop a:visible')).toHaveText(channels.slice(0, inlineCount));
    await expect(page.locator('.more-channels')).toHaveCount(0);
    await expect(page.locator('summary[aria-label="More channels"]')).toHaveCount(0);
    const drawer = page.locator('.channel-drawer');
    const summary = drawer.locator('summary');
    if (inlineCount === channels.length) {
      await expect(summary).toBeHidden();
    } else {
      await expect(summary).toBeVisible();
      await expect(summary).toHaveAccessibleName('Channels');
      await expect(summary.locator('svg.drawer-icon')).toBeVisible();
      const themeBox = (await page.getByRole('button', { name: 'Night mode' }).boundingBox())!;
      const summaryBox = (await summary.boundingBox())!;
      expect(summaryBox.x).toBeGreaterThan(themeBox.x + themeBox.width - 1);
      expect(summaryBox.x + summaryBox.width).toBeLessThanOrEqual(width);
      await summary.click();
      await expect(drawer).toHaveAttribute('open', '');
      const links = drawer.locator('nav a:visible');
      await expect(links).toHaveText(channels.slice(inlineCount));
      for (const link of await links.all()) await expect(link).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await summary.click();
      await expect(drawer).not.toHaveAttribute('open', '');
    }
    await expect(page.locator('.win > nav')).toHaveCount(0);
    await expect(page.locator('.status')).toHaveCSS('height', '40px');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 320) {
      await expect.poll(() => page.locator('#trace').evaluate((trace) => {
        const map = trace.getBoundingClientRect();
        const labels = Array.from(trace.querySelectorAll('.city'), (label) =>
          label.getBoundingClientRect(),
        );
        return labels.every((label, index) =>
          label.width > 0 && label.height > 0 &&
          label.left >= map.left && label.right <= map.right &&
          label.top >= map.top && label.bottom <= map.bottom &&
          labels.slice(index + 1).every((other) =>
            label.right <= other.left || label.left >= other.right ||
            label.bottom <= other.top || label.top >= other.bottom,
          ),
        );
      })).toBe(true);
    }
  }

  await page.setViewportSize({ width: 390, height: 900 });
  await page.route('**/api/moments', (route) => route.fulfill({
    json: {
      moments: [
        { id: 'memos/1', createdAt: '2026-12-19T08:00:00Z', text: '先记在这里。' },
        { id: 'memos/2', createdAt: '2026-12-18T08:00:00Z', text: '傍晚的光。' },
        { id: 'memos/3', createdAt: '2026-12-17T08:00:00Z', text: '留一点空白。' },
      ],
    },
  }));
  await page.goto('/');
  await expect(page.locator('.timeline')).toHaveCount(0);
  await expect(page.locator('.more-channels')).toHaveCount(0);
  await expect(page.locator('.status .clock')).toBeHidden();
  const cellBorders = await page.locator('.status .cell').evaluateAll((cells) =>
    cells.filter((cell) => (cell as HTMLElement).offsetParent)
      .map((cell) => getComputedStyle(cell).borderTopWidth));
  expect(cellBorders.length).toBeGreaterThan(0);
  expect(cellBorders.every((border) => border === '0px')).toBe(true);
  await page.getByRole('button', { name: 'Search channels and posts' }).click();
  const search = page.getByRole('dialog', { name: 'Search channels and posts' })
    .getByRole('combobox', { name: 'Search' });
  await search.fill('Memos');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/memos$/);
  await expect(page.locator('.timeline')).toHaveCount(3);
  await expect(page.locator('.timeline p').first()).toHaveText('先记在这里。');
});

test('the scroll ruler marks every section and the screen span, and stays in the window margin', async ({ page }) => {
  // Short enough that each band can reach the reading line.
  await page.setViewportSize({ width: 1366, height: 600 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({
    json: { moments: [{ id: 'memos/1', createdAt: '2026-12-19T08:00:00Z', text: '先记在这里。' }] },
  }));
  await page.goto('/');
  const ruler = page.locator('.ruler');
  const marks = ruler.locator('.mark');
  const bracket = ruler.locator('.span');
  await expect(ruler).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe('none');
  await expect(marks).toHaveCount(3);
  await expect(marks.first()).toHaveClass(/on/);

  // The ruler rides the window's right edge, inside the map margin, and the page scrolls natively
  const windowBox = (await page.locator('.win').boundingBox())!;
  const rulerBox = (await ruler.boundingBox())!;
  expect(rulerBox.x).toBeCloseTo(windowBox.x + windowBox.width - 4, 0);
  expect(rulerBox.y).toBeGreaterThan(40);
  expect(rulerBox.y + rulerBox.height).toBeLessThanOrEqual(600);
  const key = (await page.locator('.map-key').boundingBox())!;
  expect(rulerBox.y + rulerBox.height).toBeLessThan(key.y);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe('none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1366);

  // The bracket spans the screen's share of the page; scrolling moves it and lights the last section passed by the
  // reading line (30% down the screen), the same rule pseudoyuOS uses
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const spanHeight = parseFloat(await bracket.evaluate((el) => el.style.height));
  expect(spanHeight).toBeCloseTo(600 / total * rulerBox.height, 0);
  const travel = (await bracket.boundingBox())!.y;
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(async () => (await bracket.boundingBox())!.y).toBeGreaterThan(travel);
  const expected = await page.evaluate(() => {
    const line = window.scrollY + window.innerHeight * 0.3;
    const tops = [...document.querySelectorAll<HTMLElement>('.hero, #records .band, #whoami')]
      .map((section) => section.getBoundingClientRect().top + window.scrollY);
    return tops.reduce((found, top, index) => (top <= line ? index : found), -1);
  });

  expect(expected).toBeGreaterThan(0);
  await expect(marks.nth(expected)).toHaveClass(/on/);
  await expect(marks.first()).not.toHaveClass(/on/);
  await expect(ruler.locator('.mark.on')).toHaveCount(1);
  // Nothing in the window column sits under the ruler's lane
  expect(await page.evaluate(() => {
    const lane = document.querySelector('.ruler')!.getBoundingClientRect();
    return [...document.querySelectorAll('.win button, .win a, .win h2, .win p')].every((el) => {
      const box = el.getBoundingClientRect();
      return !box.width || box.right <= lane.left;
    });
  })).toBe(true);

  // A phone has no map margin beside the window, so there is no ruler to collide with the page
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(ruler).toBeHidden();
  // The lane stays reserved while scrolling; only the marks' positions matter, not how many are held.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('the homepage window covers the map coordinates where they overlap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/moments', (route) => route.fulfill({ json: { moments: [] } }));
  await page.goto('/');
  const coordinates = page.locator('.map-key');
  const key = (await coordinates.boundingBox())!;
  const windowBox = (await page.locator('.win').boundingBox())!;
  expect(windowBox.y + windowBox.height).toBeGreaterThan(key.y + key.height);
  const withCoordinates = await page.screenshot({ clip: key });
  await coordinates.evaluate((element) => { element.style.visibility = 'hidden'; });
  expect((await page.screenshot({ clip: key })).equals(withCoordinates)).toBe(true);
});
