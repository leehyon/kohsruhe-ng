import { expect, test } from '@playwright/test';
import { createServer } from 'vite';

test('Footprints shows only the map and an inline status without the SDK', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, hasTouch: true });
  try {
    let requests = 0;
    await page.route('https://webapi.amap.com/**', (route) => {
      requests++;
      return route.abort();
    });
    await page.goto('/');
    expect(requests).toBe(0);
    await page.getByRole('navigation', { name: 'Channel shortcuts' })
      .getByRole('button', { name: 'Footprints' }).tap();
    const records = page.locator('#records');
    const map = records.getByRole('region', { name: 'Travel map' });
    await expect(map.getByRole('status')).toHaveText(/Map not configured|Map failed to load/);
    await expect(records).toHaveText(/^FootprintsMap (not configured|failed to load)\.$/);
    await expect(records.locator('input, button, article, .feed')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await page.close();
  }
});

test('Footprints opens repeat visits inside the map and clears them on close or fit', async ({ page }) => {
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
              setCenter(center) { this.el.dataset.view = center.join(','); }
              destroy() { document.body.dataset.destroyed = 'yes'; }
            },
            Marker: class {
              constructor({content}) { this.content = content; }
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
    const map = page.getByRole('region', { name: 'Travel map' });
    await expect(map.getByRole('status')).toHaveText('Map failed to load.');
    await expect(page.locator('#records button')).toHaveCount(0);
    const home = page.getByRole('button', { name: 'Kohsruhe home' });
    await home.click();
    await open.click();
    const canvas = map.locator('.canvas');
    await expect(canvas).toHaveAttribute('data-service', `${origin}_AMapService`);
    await expect(canvas).toHaveAttribute('data-view', '166');
    await expect(canvas).toHaveAttribute('data-style', 'amap://styles/grey');
    await expect(map.getByRole('button', { name: 'Fit all' })).toBeVisible();
    await expect(map.getByRole('dialog')).toHaveCount(0);
    const pin = canvas.getByRole('button', { name: '广州', exact: true });
    await pin.click();
    const popup = map.getByRole('dialog', { name: '广州' });
    await expect(popup.locator('time')).toHaveText(['2015-03-26', '2023-08-16']);
    await expect(popup).toContainText('考德福');
    await expect(pin).toHaveClass(/chosen/);
    await popup.getByRole('button', { name: 'Close visit' }).click();
    await expect(popup).toHaveCount(0);
    await expect(pin).toBeFocused();
    await pin.press('Enter');
    await expect(popup).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await page.getByRole('button', { name: 'Switch to night mode' }).click();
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
    await expect(canvas).toHaveAttribute('data-view', '166');
    await home.click();
    await expect(page.locator('body')).toHaveAttribute('data-destroyed', 'yes');
  } finally {
    await server.close();
  }
});
