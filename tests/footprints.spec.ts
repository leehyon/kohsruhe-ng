import { expect, test } from '@playwright/test';
import { createServer } from 'vite';

test('Footprints keeps repeat visits and dates searchable without a map', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, hasTouch: true });
  try {
    const requests: string[] = [];
    await page.route('https://webapi.amap.com/**', (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    await page.goto('/');
    expect(requests).toHaveLength(0);
    await page.getByRole('navigation', { name: 'Channel shortcuts' })
      .getByRole('button', { name: 'Footprints' }).tap();
    await expect(page.locator('.notice')).toContainText(/Map not configured|Map failed to load/);
    const rows = page.locator('.places button');
    await expect(rows).toHaveCount(166);
    await expect(page.locator('.atlas')).toContainText('174 visits');
    const search = page.getByRole('searchbox', { name: 'Find a place or year' });
    await search.fill('2023');
    await rows.filter({ hasText: '广州' }).tap();
    await expect(page.locator('.visit time')).toHaveText(['2015-03-26', '2023-08-16']);
    await expect(page.locator('.visit').first()).toContainText('考德福');
    await search.fill('9999');
    await expect(page.locator('.places')).toContainText('No matching visits');
    await search.fill('大连');
    await rows.first().tap();
    await expect(page.locator('.visit')).toContainText('一年的交换生涯');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await page.close();
  }
});

test('loads AMap only in Footprints and links its markers to the log', async ({ page }) => {
  const server = await createServer({
    define: { 'import.meta.env.VITE_AMAP_KEY': JSON.stringify('test-only') },
    server: { host: '127.0.0.1', port: 0, hmr: false },
  });
  try {
    await server.listen();
    let requests = 0;
    await page.route('https://webapi.amap.com/**', async (route) => {
      requests++;
      if (requests === 1) return route.abort();
      await route.fulfill({
        contentType: 'text/javascript',
        body: `
          window.AMap = {
            Map: class {
              constructor(el, options) {
                this.el = el;
                el.dataset.service = window._AMapSecurityConfig.serviceHost;
                this.setMapStyle(options.mapStyle);
              }
              setMapStyle(style) { this.el.dataset.style = style; }
              add(markers) { markers.forEach(m => this.el.append(m.content)); }
              on(type, fn) { if (type === 'complete') setTimeout(fn, 0); }
              setFitView(markers) { this.el.dataset.view = String(markers.length); }
              setZoomAndCenter(zoom, center) { this.el.dataset.view = center.join(','); }
              destroy() { document.body.dataset.destroyed = 'yes'; }
            },
            Marker: class {
              constructor({content, title}) { this.content = content; content.title = title; }
              on(type, fn) { this.content.addEventListener(type, fn); }
              setTop(top) { this.content.dataset.top = top; }
            },
          };
          window.footprintsMapReady();`,
      });
    });
    const origin = server.resolvedUrls!.local[0];
    await page.goto(origin);
    const open = page.locator('#desktop').getByRole('button', { name: 'Footprints' });
    await expect(open).toBeVisible();
    expect(requests).toBe(0);
    await open.click();
    await expect(page.locator('.notice')).toContainText('Map failed to load');
    await expect(page.locator('.places button')).toHaveCount(166);
    const home = page.getByRole('button', { name: 'Kohsruhe home' });
    await home.click();
    await open.click();
    const canvas = page.locator('.canvas');
    await expect(canvas).toHaveAttribute('data-service', `${origin}_AMapService`);
    await expect(canvas).toHaveAttribute('data-view', '166');
    await expect(canvas).toHaveAttribute('data-style', 'amap://styles/grey');
    await canvas.locator('[title="广州"]').dispatchEvent('click');
    await expect(page.locator('.visit')).toHaveCount(2);
    await expect(page.locator('.places button[aria-pressed=true]')).toContainText('广州');
    await page.locator('.places button').first().click();
    await expect(canvas).toHaveAttribute('data-view', '121.5218,38.883');
    await expect(canvas.locator('.chosen')).toHaveAttribute('title', '大连');
    await page.getByRole('button', { name: 'Fit all' }).click();
    await expect(canvas).toHaveAttribute('data-view', '166');
    await page.getByRole('button', { name: 'Switch to night mode' }).click();
    await expect(canvas).toHaveAttribute('data-style', 'amap://styles/dark');
    await home.click();
    await expect(page.locator('body')).toHaveAttribute('data-destroyed', 'yes');
  } finally {
    await server.close();
  }
});
