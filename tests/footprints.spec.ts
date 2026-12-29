import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createServer, type Plugin } from 'vite';
import { readBlog } from '../scripts/blog';
import type { FootprintPlace } from '../src/footprints';

declare global {
  interface Window {
    __maps: { destroyed: boolean; emit(type: 'complete' | 'error'): void }[];
    __mapAttempts: number;
    __throwNextMap?: boolean;
  }
}

const recentPostCount = Math.min(8, readBlog(resolve('content')).posts.length);

async function clickChannel(page: Page, name: string) {
  const inline = page.locator('#desktop').getByRole('link', { name, exact: true });
  if (await inline.isVisible()) {
    await inline.click();
    return;
  }
  await page.locator('.channel-drawer summary').click();
  await page.locator('.channel-drawer nav').getByRole('link', { name, exact: true }).click();
}

function placeCount(places: FootprintPlace[], year: string, thisYear: number) {
  return places.filter(place => place.visits.some(({ date }) => {
    const visited = Number(date.slice(0, 4));
    if (year === 'Earlier') return visited <= thisYear - 3;
    return year === 'All' || visited === Number(year);
  })).length;
}

function countLabel(count: number) {
  return `${count} ${count === 1 ? 'place' : 'places'}`;
}

const fixturePlaces: FootprintPlace[] = [
  {
    name: 'Fixture North', lng: 121.5, lat: 31.2,
    visits: [
      { date: '2015-08-10', note: '' },
      { date: '2023-04-01', note: 'First visit note' },
    ],
  },
  {
    name: 'Fixture Middle', lng: 120.1, lat: 30.2,
    visits: [
      { date: '2013-07-30', note: 'Old trip' },
      { date: '2024-12-31', note: 'Year end' },
    ],
  },
  {
    name: 'Fixture South', lng: 119.2, lat: 29.1,
    visits: [
      { date: '2024-06-15' },
      { date: '2026-01-02', note: 'Current year' },
    ],
  },
  {
    name: 'Fixture East', lng: 118.3, lat: 28.3,
    visits: [{ date: '2025-05-05', note: 'Last year' }],
  },
];

function footprintsFixture(places: FootprintPlace[]): Plugin {
  const moduleId = '\0footprints-fixture';
  return {
    name: 'footprints-fixture',
    enforce: 'pre',
    resolveId(id) {
      if (id === 'virtual:footprints') return moduleId;
    },
    load(id) {
      if (id !== moduleId) return;
      return `export const places = ${JSON.stringify(places)};`;
    },
  };
}

async function startServer(key: string | undefined) {
  const server = await createServer({
    define: {
      'import.meta.env.VITE_AMAP_KEY': key === undefined ? 'undefined' : JSON.stringify(key),
    },
    plugins: [footprintsFixture(fixturePlaces)],
    server: { host: '127.0.0.1', port: 0, hmr: false },
  });
  await server.listen();
  return { server, origin: server.resolvedUrls!.local[0]! };
}

function autoSdk() {
  return `
    window.__mapCreated = 0;
    window.AMap = {
      Map: class {
        constructor(el, options) {
          window.__mapCreated++;
          this.el = el;
          el.dataset.service = window._AMapSecurityConfig.serviceHost;
          this.setMapStyle(options.mapStyle);
        }
        setMapStyle(style) { this.el.dataset.style = style; }
        add(markers) { markers.forEach(m => this.el.append(m.content)); }
        remove(markers) { markers.forEach(m => m.content.remove()); }
        on(type, fn) { if (type === 'complete') setTimeout(fn, 0); }
        setFitView(markers) { this.el.dataset.view = String(markers.length); }
        setCenter(center) { this.el.dataset.view = center.join(','); }
        setZoomAndCenter(zoom, center) { this.el.dataset.view = zoom + ':' + center; }
        destroy() { document.body.dataset.destroyed = 'yes'; }
      },
      Marker: class {
        constructor({ content }) { this.content = content; }
        on(type, fn) { this.content.addEventListener(type, fn); }
        setTop(top) { this.content.dataset.top = top; }
      },
    };
    window.footprintsMapReady();`;
}

function manualSdk() {
  return `
    window.__maps = [];
    window.__mapAttempts = 0;
    window.AMap = {
      Map: class {
        constructor(el, options) {
          window.__mapAttempts++;
          if (window.__throwNextMap) {
            window.__throwNextMap = false;
            throw new Error('map init failed');
          }
          this.el = el;
          this.handlers = {};
          this.destroyed = false;
          window.__maps.push(this);
          this.setMapStyle(options.mapStyle);
        }
        on(type, fn) { (this.handlers[type] ||= []).push(fn); }
        emit(type) { (this.handlers[type] || []).forEach(fn => fn()); }
        setMapStyle(style) { this.el.dataset.style = style; }
        add(markers) { markers.forEach(m => this.el.append(m.content)); }
        remove(markers) { markers.forEach(m => m.content.remove()); }
        setFitView(markers) { this.el.dataset.view = String(markers.length); }
        setCenter(center) { this.el.dataset.view = center.join(','); }
        setZoomAndCenter(zoom, center) { this.el.dataset.view = zoom + ':' + center; }
        destroy() {
          if (this.destroyed) throw new Error('map destroyed twice');
          this.destroyed = true;
          this.emit('error');
        }
      },
      Marker: class {
        constructor({ content }) { this.content = content; }
        on(type, fn) { this.content.addEventListener(type, fn); }
        setTop(top) { this.content.dataset.top = top; }
      },
    };
    window.footprintsMapReady();`;
}

async function blockAMap(page: Page) {
  const state = { requests: 0 };
  await page.route('https://webapi.amap.com/**', (route) => {
    state.requests++;
    return route.abort();
  });
  return state;
}

test('Footprints year controls work without the SDK on narrow screens', async ({ browser }) => {
  const { server, origin } = await startServer('test-only');
  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, hasTouch: true });
  try {
    const amap = await blockAMap(page);
    const now = new Date('2026-06-15T12:00:00Z');
    await page.clock.setFixedTime(now);
    await page.goto(origin);
    expect(amap.requests).toBe(0);
    await expect(page.locator('.more-channels')).toHaveCount(0);
    await page.getByRole('button', { name: 'Search channels and posts' }).tap();
    const search = page.getByRole('dialog', { name: 'Search channels and posts' })
      .getByRole('combobox', { name: 'Search' });
    await search.fill('About');
    await search.press('Enter');
    const records = page.getByRole('region', { name: 'About' });
    const archive = records.getByRole('region', { name: 'Travel archive' });
    const map = archive.getByRole('region', { name: 'Travel map' });
    await map.scrollIntoViewIfNeeded();
    await expect(map.getByRole('status')).toContainText('Map failed to load.');
    const years = archive.getByRole('group', { name: 'Visit year' });
    await expect(years.getByRole('button')).toHaveText([
      'All', '2026', '2025', '2024', 'Earlier',
    ]);
    await expect(years.getByRole('button', { pressed: true })).toHaveText('All');
    const count = archive.locator('.count');
    await expect(count).toHaveText(countLabel(placeCount(fixturePlaces, 'All', now.getFullYear())));
    await years.getByText('2026').tap();
    await expect(count).toHaveText(countLabel(placeCount(fixturePlaces, '2026', now.getFullYear())));
    await years.getByText('2025').tap();
    await expect(count).toHaveText(countLabel(placeCount(fixturePlaces, '2025', now.getFullYear())));
    await years.getByText('Earlier').tap();
    await expect(count).toHaveText(countLabel(placeCount(fixturePlaces, 'Earlier', now.getFullYear())));
    await expect(map.getByRole('status')).toBeVisible();
    await expect(records.locator('input, article, .feed, .places')).toHaveCount(0);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await years.evaluate((bar) => bar.scrollWidth <= bar.clientWidth)).toBe(true);
      expect(await years.locator('button').evaluateAll((buttons) =>
        new Set(buttons.map((button) => button.getBoundingClientRect().top)).size,
      )).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.addStyleTag({ content: ':root { font-size: 24px; }' });
    await years.getByText('All').focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    await expect(years.getByText('Earlier')).toBeFocused();
    const earlier = (await years.getByText('Earlier').boundingBox())!;
    expect(earlier.x).toBeGreaterThanOrEqual(0);
    expect(earlier.x + earlier.width).toBeLessThanOrEqual(320);
    expect(await years.evaluate((bar) => bar.scrollWidth <= bar.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await page.close();
    await server.close();
  }
});

test('Footprints stays unmounted when VITE_AMAP_KEY is missing, empty or whitespace', async ({ browser }) => {
  for (const [label, key] of [['empty', ''], ['whitespace', '   '], ['missing', undefined]] as const) {
    const { server, origin } = await startServer(key);
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    try {
      const amap = await blockAMap(page);
      await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
      await page.goto(origin);
      const about = page.getByRole('region', { name: 'About' });
      await expect(page.locator('#recent .entry')).toHaveCount(recentPostCount);
      await expect(about.getByRole('heading', { name: 'About', exact: true })).toBeAttached();
      await clickChannel(page, 'About');
      await expect(page).toHaveURL(/\/#whoami$/);
      await expect(about).toBeFocused();
      await expect(about.getByRole('heading', { name: 'About', exact: true })).toBeInViewport();
      await expect(about.getByRole('heading', { name: /Hey, I am Leehyon/ })).toBeVisible();
      await expect(about.locator('.identity-fields')).toBeVisible();
      await about.scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await expect(page.getByRole('region', { name: 'Travel archive' })).toHaveCount(0);
      await expect(page.getByRole('region', { name: 'Travel map' })).toHaveCount(0);
      await expect(page.getByRole('group', { name: 'Visit year' })).toHaveCount(0);
      await expect(page.locator('.footprints, .atlas, .map-frame, .archive-label')).toHaveCount(0);
      await expect(page.getByText(/Travel archive|Places I’ve been, by year\./)).toHaveCount(0);
      await expect(page.getByText('Map not configured.')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
      expect(amap.requests, label).toBe(0);
      expect(await page.evaluate(() => typeof window.AMap), label).toBe('undefined');
    } finally {
      await page.close();
      await server.close();
    }
  }
});

test('Footprints opens repeat visits inside the map and clears them on close or fit', async ({ page }) => {
  const { server, origin } = await startServer('test-only');
  try {
    let requests = 0;
    await page.route('https://webapi.amap.com/**', async (route) => {
      requests++;
      if (requests === 1) return route.abort();
      await route.fulfill({
        contentType: 'text/javascript',
        body: autoSdk(),
      });
    });
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto(origin);
    const nav = page.locator('#desktop');
    const open = nav.getByRole('link', { name: 'About' });
    const map = page.getByRole('region', { name: 'Travel map' });
    await expect(open).toBeVisible();
    await expect(map.getByRole('status')).toHaveText('Map loads when in view.');
    await expect(map).not.toBeInViewport();
    expect(requests).toBe(0);
    await open.click();
    await map.scrollIntoViewIfNeeded();
    await expect(map.getByRole('status')).toContainText('Map failed to load.');
    await map.getByRole('button', { name: 'Retry' }).click();
    const canvas = map.locator('.canvas');
    await expect(canvas).toHaveAttribute('data-service', `${origin}_AMapService`);
    await expect(canvas).toHaveAttribute('data-view', '4');
    await expect(canvas).toHaveAttribute('data-style', 'amap://styles/light');
    await expect(map.getByRole('button', { name: 'Fit all' })).toBeVisible();
    await expect(map.getByRole('dialog')).toHaveCount(0);
    const pin = canvas.getByRole('button', { name: 'Fixture North', exact: true });
    await pin.click();
    const popup = map.getByRole('dialog', { name: 'Fixture North' });
    await expect(popup.locator('time')).toHaveText(['2015-08-10', '2023-04-01']);
    await expect(popup.locator('span')).toHaveText(['First visit note']);
    await expect(pin).toHaveClass(/chosen/);
    const years = page.getByRole('group', { name: 'Visit year' });
    await years.getByText('2024').click();
    await expect(popup).toHaveCount(0);
    await expect(canvas.locator('.pin')).toHaveCount(2);
    await expect(canvas).toHaveAttribute('data-view', '2');
    await expect(pin).toHaveCount(0);
    const middle = canvas.getByRole('button', { name: 'Fixture Middle', exact: true });
    await middle.click();
    await expect(map.locator('time')).toHaveText(['2024-12-31']);
    await map.getByRole('button', { name: 'Fit year' }).click();
    await expect(canvas).toHaveAttribute('data-view', '2');
    await years.getByText('Earlier').press('Enter');
    await expect(canvas.locator('.pin')).toHaveCount(2);
    await middle.click();
    await expect(map.locator('time')).toHaveText(['2013-07-30']);
    await pin.click();
    await expect(popup.locator('time')).toHaveText(['2015-08-10', '2023-04-01']);
    await expect(popup.locator('span')).toHaveText(['First visit note']);
    await map.getByRole('button', { name: 'Fit range' }).click();
    await expect(canvas).toHaveAttribute('data-view', '2');
    await years.getByText('All').click();
    await expect(canvas.locator('.pin')).toHaveCount(4);
    await pin.click();
    await expect(popup.locator('time')).toHaveCount(2);
    await popup.getByRole('button', { name: 'Close visit' }).click();
    await expect(popup).toHaveCount(0);
    await expect(pin).toBeFocused();
    await pin.press('Enter');
    await expect(popup).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await page.getByRole('button', { name: 'Night mode' }).click();
    await expect(canvas).toHaveAttribute('data-style', 'amap://styles/dark');
    await page.setViewportSize({ width: 320, height: 844 });
    await pin.dispatchEvent('click');
    const bounds = (await map.boundingBox())!;
    const detail = (await popup.boundingBox())!;
    expect(detail.x).toBeGreaterThan(bounds.x);
    expect(detail.x + detail.width).toBeLessThan(bounds.x + bounds.width);
    expect(detail.y + detail.height).toBeLessThan(bounds.y + bounds.height - 48);
    await map.getByRole('button', { name: 'Fit all' }).click();
    await expect(popup).toHaveCount(0);
    await expect(canvas).toHaveAttribute('data-view', '4');
    await page.getByRole('link', { name: 'Kohsruhe home' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(canvas).toBeAttached();
    await expect(page.locator('body')).not.toHaveAttribute('data-destroyed', 'yes');
    await page.locator('.lead').getByRole('link', { name: 'blog' }).click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.locator('body')).toHaveAttribute('data-destroyed', 'yes');
    await page.clock.setFixedTime(new Date('2028-06-15T12:00:00Z'));
    await page.setViewportSize({ width: 1366, height: 900 });
    await open.click();
    await map.scrollIntoViewIfNeeded();
    await expect(years.getByRole('button')).toHaveText(['All', '2028', '2027', '2026', 'Earlier']);
    await years.getByText('2028').click();
    await expect(map.getByRole('status')).toHaveText('No visits in 2028.');
    await expect(canvas.locator('.pin')).toHaveCount(0);
    await expect(map.getByRole('button', { name: 'Fit year' })).toBeDisabled();
  } finally {
    await server.close();
  }
});

test('Retry after a failed load keeps the selected year and restores its pins', async ({ page }) => {
  const { server, origin } = await startServer('test-only');
  try {
    let requests = 0;
    await page.route('https://webapi.amap.com/**', async (route) => {
      requests++;
      if (requests === 1) return route.abort();
      await route.fulfill({ contentType: 'text/javascript', body: autoSdk() });
    });
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto(origin);
    await clickChannel(page, 'About');
    const archive = page.getByRole('region', { name: 'Travel archive' });
    const map = archive.getByRole('region', { name: 'Travel map' });
    await map.scrollIntoViewIfNeeded();
    await expect(map.getByRole('status')).toContainText('Map failed to load.');
    await expect(archive.locator('.archive-label')).toContainText('Travel archive');
    const years = archive.getByRole('group', { name: 'Visit year' });
    const count = archive.locator('.count');
    await expect(years).toBeVisible();
    await expect(count).toHaveText(countLabel(placeCount(fixturePlaces, 'All', 2026)));
    await expect(archive.locator('.canvas')).toHaveCount(0);
    await expect(archive.locator('.pin')).toHaveCount(0);
    await years.getByText('2024').click();
    await expect(count).toHaveText(countLabel(placeCount(fixturePlaces, '2024', 2026)));
    await expect(archive.locator('.pin')).toHaveCount(0);
    await map.getByRole('button', { name: 'Retry' }).click();
    const canvas = map.locator('.canvas');
    await expect(canvas.locator('.pin')).toHaveCount(2);
    await expect(canvas.getByRole('button', { name: 'Fixture Middle', exact: true })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Fixture South', exact: true })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Fixture North', exact: true })).toHaveCount(0);
    await expect(canvas).toHaveAttribute('data-view', '2');
    await expect(count).toHaveText(countLabel(placeCount(fixturePlaces, '2024', 2026)));
    await expect(years.getByRole('button', { pressed: true })).toHaveText('2024');
    await expect(map.getByRole('button', { name: 'Fit year' })).toBeVisible();
    await expect(map.getByRole('dialog')).toHaveCount(0);
    expect(requests).toBe(2);
  } finally {
    await server.close();
  }
});

test('Map instance errors fail over to Retry and stale events cannot poison the next attempt', async ({ page }) => {
  const { server, origin } = await startServer('test-only');
  try {
    await page.route('https://webapi.amap.com/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: manualSdk() }));
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto(origin);
    await clickChannel(page, 'About');
    const map = page.getByRole('region', { name: 'Travel map' });
    await map.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => window.__maps?.length ?? 0)).toBe(1);
    await expect(map.getByRole('status')).toHaveText('Loading AMap…');
    await page.evaluate(() => window.__maps[0].emit('error'));
    await expect(map.getByRole('status')).toContainText('Map failed to load.');
    expect(await page.evaluate(() => window.__maps[0].destroyed)).toBe(true);
    await map.getByRole('button', { name: 'Retry' }).click();
    await expect.poll(() => page.evaluate(() => window.__maps.length)).toBe(2);
    await expect(map.getByRole('status')).toHaveText('Loading AMap…');
    await page.evaluate(() => window.__maps[0].emit('complete'));
    await expect(map.getByRole('status')).toHaveText('Loading AMap…');
    await expect(map.getByRole('button', { name: 'Fit all' })).toHaveCount(0);
    await page.evaluate(() => window.__maps[0].emit('error'));
    await expect(map.getByRole('status')).toHaveText('Loading AMap…');
    await page.evaluate(() => window.__maps[1].emit('complete'));
    const canvas = map.locator('.canvas');
    await expect(canvas.locator('.pin')).toHaveCount(4);
    await expect(canvas).toHaveAttribute('data-view', '4');
    await expect(map.getByRole('button', { name: 'Fit all' })).toBeVisible();
    expect(await page.evaluate(() => window.__maps.map(map => map.destroyed))).toEqual([true, false]);
    await expect(page.locator('.canvas')).toHaveCount(1);
    await expect(page.locator('.pin')).toHaveCount(4);
  } finally {
    await server.close();
  }
});

test('a map constructor failure can be retried without leaving duplicate instances', async ({ page }) => {
  const { server, origin } = await startServer('test-only');
  try {
    await page.route('https://webapi.amap.com/**', async (route) => {
      const body = manualSdk();
      await route.fulfill({ contentType: 'text/javascript', body });
    });
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto(origin);
    await page.evaluate(() => { window.__throwNextMap = true; });
    await clickChannel(page, 'About');
    const map = page.getByRole('region', { name: 'Travel map' });
    await map.scrollIntoViewIfNeeded();
    const status = map.getByRole('status');
    await expect(status).toContainText('Map failed to load.');
    expect(await page.evaluate(() => window.__mapAttempts)).toBe(1);
    expect(await page.evaluate(() => window.__maps.length)).toBe(0);
    await expect(map.locator('.canvas')).toHaveCount(0);
    await map.getByRole('button', { name: 'Retry' }).click();
    await expect.poll(() => page.evaluate(() => window.__maps.length)).toBe(1);
    expect(await page.evaluate(() => window.__mapAttempts)).toBe(2);
    await page.evaluate(() => window.__maps[0].emit('complete'));
    const canvas = map.locator('.canvas');
    await expect(canvas.locator('.pin')).toHaveCount(4);
    await expect(page.locator('.canvas')).toHaveCount(1);
    await expect(page.locator('.pin')).toHaveCount(4);
  } finally {
    await server.close();
  }
});

test('a map that never completes times out to a retryable failure', async ({ page }) => {
  const { server, origin } = await startServer('test-only');
  try {
    await page.clock.install({ time: new Date('2026-06-15T12:00:00Z') });
    await page.route('https://webapi.amap.com/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: manualSdk() }));
    await page.goto(origin);
    await clickChannel(page, 'About');
    const map = page.getByRole('region', { name: 'Travel map' });
    await map.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => window.__maps?.length ?? 0)).toBe(1);
    await expect(map.getByRole('status')).toHaveText('Loading AMap…');
    await page.clock.runFor(15000);
    await expect(map.getByRole('status')).toContainText('Map failed to load.');
    expect(await page.evaluate(() => window.__maps[0].destroyed)).toBe(true);
    await map.getByRole('button', { name: 'Retry' }).click();
    await expect.poll(() => page.evaluate(() => window.__maps.length)).toBe(2);
    await expect(map.getByRole('status')).toHaveText('Loading AMap…');
    await page.evaluate(() => window.__maps[1].emit('complete'));
    await expect(map.locator('.canvas .pin')).toHaveCount(4);
  } finally {
    await server.close();
  }
});

test('the CRT origin link locks the map onto the hometown coordinate', async ({ page }) => {
  const { server, origin } = await startServer('test-only');
  try {
    await page.route('https://webapi.amap.com/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: autoSdk() }));
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto(origin);
    const screen = page.locator('#screen');
    const input = screen.getByRole('textbox', { name: 'Terminal input' });
    await input.fill('origin');
    await input.press('Enter');
    await screen.getByRole('link', { name: 'View on travel map →' }).click();
    await expect(page).toHaveURL(/\?origin=1#whoami$/);
    const map = page.getByRole('region', { name: 'Travel map' });
    await map.scrollIntoViewIfNeeded();
    await expect(map.getByRole('button', { name: 'Fit all' })).toBeVisible();
    const canvas = map.locator('.canvas');
    await expect(canvas).toHaveAttribute('data-view', '11:118.857848,30.053693');
    const originPin = canvas.getByRole('button', { name: 'Origin point' });
    await expect(originPin).toBeVisible();
    await expect(canvas.locator('.pin')).toHaveCount(5);
    await map.getByRole('button', { name: 'Fit all' }).click();
    await expect(canvas).toHaveAttribute('data-view', '4');
    await originPin.click();
    await expect(canvas).toHaveAttribute('data-view', '11:118.857848,30.053693');
  } finally {
    await server.close();
  }
});

test('leaving the homepage while the SDK is loading creates no map for the unmounted component', async ({ page }) => {
  const { server, origin } = await startServer('test-only');
  try {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let requests = 0;
    await page.route('https://webapi.amap.com/**', async (route) => {
      requests++;
      await gate;
      await route.fulfill({ contentType: 'text/javascript', body: manualSdk() });
    });
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto(origin);
    await clickChannel(page, 'About');
    const map = page.getByRole('region', { name: 'Travel map' });
    await map.scrollIntoViewIfNeeded();
    await expect.poll(() => requests).toBe(1);
    await expect(map.getByRole('status')).toHaveText('Loading AMap…');
    await clickChannel(page, 'Blog');
    await expect(page).toHaveURL(/\/blog$/);
    await expect(map).toHaveCount(0);
    release();
    await expect.poll(() => page.evaluate(() => typeof window.AMap)).toBe('object');
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await page.evaluate(() => window.__maps?.length ?? 0)).toBe(0);
    await clickChannel(page, 'About');
    await expect(page).toHaveURL(/\/#whoami$/);
    const returnedMap = page.getByRole('region', { name: 'Travel map' });
    await returnedMap.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => window.__maps?.length ?? 0)).toBe(1);
    await page.evaluate(() => window.__maps[0].emit('complete'));
    await expect(returnedMap.locator('.canvas .pin')).toHaveCount(4);
    expect(requests).toBe(1);
  } finally {
    await server.close();
  }
});
