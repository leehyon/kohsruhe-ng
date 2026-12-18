import { expect, test } from '@playwright/test';

test('prerenders the homepage and five-city TRACE without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 900 },
  });
  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/five cities/);
    const trace = page.getByRole('img', { name: /places I lived for over a year/i });
    await expect(trace).toHaveAccessibleName(
      'Places I lived for over a year, in order: ' +
        'Shexian (Anhui), Guangzhou, Dalian, Karlsruhe, Shanghai.',
    );
    await expect(page.locator('#trace .city')).toHaveText([
      '01 SHX', '02 CAN', '03 DLC', '04 KAR', '05 SHA',
    ]);
    await expect(page.locator('.map-label')).toContainText('LAST STOP SHA');
    await expect(page.locator('#recent .entry')).toHaveCount(5);
    await expect(page.getByText('Sample posts · Clock shows your local time')).toBeVisible();
  } finally {
    await page.close();
  }
});

test('synchronizes channels, power and theme after hydration', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('Hydration')) {
      errors.push(message.text());
    }
  });
  await page.goto('/');
  await expect(page.locator('time')).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  const previous = page.getByRole('button', { name: 'Previous channel' });
  await previous.click();
  await expect(page.getByText('CH 09 · THREADS')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Channels', exact: true })
    .getByRole('button', { name: 'Threads' })).toHaveAttribute('aria-current', 'page');
  await previous.press('ArrowRight');
  await expect(page.getByText('CH 00 · HOME')).toBeVisible();

  const power = page.getByRole('button', { name: 'CRT power' });
  await power.click();
  await expect(power).toHaveAttribute('aria-pressed', 'false');
  await expect(previous).toBeDisabled();
  await expect(page.locator('#screen')).toBeHidden();
  await page.getByRole('button', { name: 'Search the public archive' }).click();
  await expect(power).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('searchbox')).toBeFocused();

  await page.getByRole('button', { name: 'Switch to night mode' }).click();
  const dayMode = page.getByRole('button', { name: 'Switch to day mode' });
  await expect(dayMode).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#surround text')).toHaveText('SCHEMATIC / NIGHT');
  await dayMode.click();
  await expect(page.locator('#surround text')).toHaveText('SCHEMATIC / DAY');
  expect(errors).toEqual([]);
});

test('excludes Moments from search and restores results after reading', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search the public archive' }).click();
  const prompt = page.getByRole('searchbox');
  await prompt.fill('  wEeKLy ');
  await expect(page.getByRole('heading', { name: 'Search results · 2' })).toBeVisible();
  await prompt.press('Enter');
  await expect(page.locator('#records')).toBeFocused();
  const result = page.locator('#records').getByRole('button', { name: /周报 #13/ });
  await result.click();
  await expect(page.getByText('Weekly · Sample excerpt')).toBeVisible();
  await page.getByRole('button', { name: '← Back to search results' }).click();
  await expect(result).toBeFocused();
  await prompt.fill('换一套评论系统');
  await expect(page.locator('#records .entry')).toContainText('从 Cusdis 到 Remark42');
  await prompt.fill('想把傍晚的光留在屏幕里');
  await expect(page.getByRole('heading', { name: 'Search results · 0' })).toBeVisible();
  await expect(page.locator('#records')).toContainText('No matches.');
  await page.getByRole('button', { name: 'Clear ×' }).click();
  await expect(page.getByRole('heading', { name: 'Latest posts' })).toBeVisible();
  await page.keyboard.press('/');
  await expect(prompt).toBeFocused();
});

test('exposes direct touch navigation without horizontal overflow', async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const shortcuts = page.getByRole('navigation', { name: 'Channel shortcuts' });
    if (width <= 1100) {
      await expect(shortcuts).toBeVisible();
    } else {
      await expect(shortcuts).toBeHidden();
    }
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
  await page.getByRole('navigation', { name: 'Channel shortcuts' })
    .getByRole('button', { name: 'Moments' }).click();
  await expect(page.locator('#records')).toBeFocused();
  await expect(page.locator('#records .timeline')).toHaveCount(3);
});
