import { expect, test } from '@playwright/test';
import { createServer } from 'vite';

test('Footprints year controls work without the SDK on narrow screens', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, hasTouch: true });
  try {
    let requests = 0;
    await page.route('https://webapi.amap.com/**', (route) => {
      requests++;
      return route.abort();
    });
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto('/');
    expect(requests).toBe(0);
    await page.getByRole('navigation', { name: 'Channel shortcuts' })
      .getByRole('button', { name: 'Footprints' }).tap();
    const records = page.locator('#records');
    const map = records.getByRole('region', { name: 'Travel map' });
    await expect(map.getByRole('status')).toHaveText(/Map not configured|Map failed to load/);
    const years = records.getByRole('group', { name: 'Visit year' });
    await expect(years.getByRole('button')).toHaveText([
      'All', 'This year', 'Last year', '2024', '2023', '2021', '2020', '2019',
      '2018', '2017', '2016', '2015', '2014', '2013', '2012', '2011',
    ]);
    await expect(years.getByRole('button', { pressed: true })).toHaveText('All');
    await years.getByText('This year').tap();
    await expect(records.locator('.count')).toHaveText('30 places');
    await years.getByText('Last year').tap();
    await expect(records.locator('.count')).toHaveText('10 places');
    await years.getByText('2011').tap();
    await expect(records.locator('.count')).toHaveText('4 places');
    await expect(years.getByRole('button', { pressed: true })).toHaveText('2011');
    await expect(map.getByRole('status')).toBeVisible();
    await expect(records.locator('input, article, .feed, .places')).toHaveCount(0);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await years.getByText('All').tap();
      await expect(records.locator('.count')).toHaveText('166 places');
      await years.getByText('2011').tap();
      await expect(years.getByText('2011')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.addStyleTag({ content: ':root { font-size: 24px; }' });
    await years.getByText('All').focus();
    for (const button of (await years.getByRole('button').all()).slice(1)) {
      await page.keyboard.press('Tab');
      await expect(button).toBeFocused();
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    expect(await years.evaluate((bar) => bar.scrollLeft)).toBeGreaterThan(0);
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
              remove(markers) { markers.forEach(m => m.content.remove()); }
              on(type, fn) { if (type === 'complete') setTimeout(fn, 0); }
              setFitView(markers) { this.el.dataset.view = String(markers.length); }
              setCenter(center) { this.el.dataset.view = center.join(','); }
              setZoomAndCenter(zoom, center) { this.el.dataset.view = zoom + ':' + center; }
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
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
    await page.goto(origin);
    const open = page.locator('#desktop').getByRole('button', { name: 'Footprints' });
    await expect(open).toBeVisible();
    expect(requests).toBe(0);
    await open.click();
    const map = page.getByRole('region', { name: 'Travel map' });
    await expect(map.getByRole('status')).toHaveText('Map failed to load.');
    await expect(map.getByRole('button')).toHaveCount(0);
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
    const years = page.getByRole('group', { name: 'Visit year' });
    await years.getByText('2024').click();
    await expect(popup).toHaveCount(0);
    await expect(canvas.locator('.pin')).toHaveCount(24);
    await expect(canvas).toHaveAttribute('data-view', '24');
    await expect(pin).toHaveCount(0);
    const chengdu = canvas.getByRole('button', { name: '成都', exact: true });
    await chengdu.click();
    await expect(map.locator('time')).toHaveText(['2024-12-31']);
    await map.getByRole('button', { name: 'Fit year' }).click();
    await expect(canvas).toHaveAttribute('data-view', '24');
    await years.getByText('2013').press('Enter');
    await expect(canvas.locator('.pin')).toHaveCount(6);
    await chengdu.click();
    await expect(map.locator('time')).toHaveText(['2013-07-30']);
    await years.getByText('2023').click();
    await expect(map.getByRole('dialog')).toHaveCount(0);
    await expect(canvas.locator('.pin')).toHaveCount(8);
    await pin.click();
    await expect(popup.locator('time')).toHaveText(['2023-08-16']);
    await expect(popup).not.toContainText('考德福');
    await years.getByText('2015').click();
    await pin.click();
    await expect(popup.locator('time')).toHaveText(['2015-03-26']);
    await expect(popup).toContainText('考德福');
    await map.getByRole('button', { name: 'Fit year' }).click();
    await expect(canvas).toHaveAttribute('data-view', '5');
    await years.getByText('This year').click();
    await expect(canvas.locator('.pin')).toHaveCount(30);
    await years.getByText('Last year').click();
    await expect(canvas.locator('.pin')).toHaveCount(10);
    await years.getByText('All').click();
    await expect(canvas.locator('.pin')).toHaveCount(166);
    await pin.click();
    await expect(popup.locator('time')).toHaveCount(2);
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
    await page.clock.setFixedTime(new Date('2028-06-15T12:00:00Z'));
    await page.setViewportSize({ width: 1366, height: 900 });
    await open.click();
    await expect(years.getByText('2026')).toBeVisible();
    await years.getByText('This year').click();
    await expect(map.getByRole('status')).toHaveText('No visits in 2028.');
    await expect(canvas.locator('.pin')).toHaveCount(0);
    await expect(map.getByRole('button', { name: 'Fit year' })).toBeDisabled();
    await years.getByText('Last year').click();
    await expect(map.getByRole('status')).toHaveText('No visits in 2027.');
    await years.getByText('2026').click();
    await expect(canvas).toHaveAttribute('data-view', '30');
    await expect(map.getByRole('status')).toHaveCount(0);

    await page.route('**/footprints.json*', (route) => route.fulfill({
      contentType: 'text/javascript',
      body: `export default [{name:'Test', lng:100, lat:31, visits:[{date:'2020-01-01', note:''}]}]`,
    }));
    await page.reload();
    await open.click();
    await expect(years.getByRole('button')).toHaveText(['All', 'This year', 'Last year', '2020']);
    await years.getByText('2020').click();
    await expect(canvas).toHaveAttribute('data-view', '10:100,31');
    await expect(page.locator('#records .count')).toHaveText('1 place');
  } finally {
    await server.close();
  }
});
