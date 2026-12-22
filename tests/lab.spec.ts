import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { createServer, type Plugin } from 'vite';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { LabEntry } from '../src/lab';

function labFixture(entries: Record<string, LabEntry[]>): Plugin {
  const moduleId = '\0lab-fixture';
  return {
    name: 'lab-fixture',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id === './lab' && importer?.replaceAll('\\', '/').endsWith('/src/lab-page.vue')) return moduleId;
    },
    load(id) {
      if (id !== moduleId) return;
      return `export const lab = ${JSON.stringify(entries)};\nexport { hostOf } from ${JSON.stringify(resolve('src/lab.ts'))};`;
    },
  };
}

async function renderLab(entries: Record<string, LabEntry[]>) {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    logLevel: 'silent',
    appType: 'custom',
    plugins: [labFixture(entries), vue()],
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { default: LabPage } = await server.ssrLoadModule('/src/lab-page.vue');
    return await renderToString(createSSRApp(LabPage));
  } finally {
    await server.close();
  }
}

test('the Lab fixture renders grouped entries, counts and link attributes', async ({ page }) => {
  const entries: Record<string, LabEntry[]> = {
    Maps: [
      { name: 'Fixture map', desc: 'A linked fixture project.', link: 'https://projects.test/map' },
      { name: 'Local tool', desc: 'An unlinked fixture project.' },
    ],
    Writing: [
      { name: 'Second tool', desc: 'Another linked fixture project.', link: 'https://www.docs.test/writing' },
    ],
    Empty: [],
  };
  await page.setContent(await renderLab(entries));

  await expect(page.locator('.channel-heading .count')).toHaveText('3 projects');
  await expect(page.locator('.nums dt')).toHaveText(['Projects', 'Groups', 'With a link', 'Local']);
  await expect(page.locator('.nums dd')).toHaveText(['3', '2', '2', '1']);
  await expect(page.getByText('No projects yet.')).toHaveCount(0);
  await expect(page.locator('.tbl .tr.head > span')).toHaveText(['Name', 'What it is', 'Where']);
  await expect(page.locator('.tbl .tr.band')).toHaveText(['Maps 2', 'Writing 1']);
  await expect(page.locator('.tbl .tr.band').filter({ hasText: 'Empty' })).toHaveCount(0);

  const rows = page.locator('.tbl .tr:not(.head):not(.band)');
  await expect(rows).toHaveCount(3);
  expect(await rows.evaluateAll(items => items.map(row => ({
    tag: row.tagName,
    title: row.querySelector('.title')?.textContent,
    desc: row.querySelector('.sec')?.textContent,
    where: row.querySelector(':scope > .mono')?.textContent,
    href: row.getAttribute('href'),
    target: row.getAttribute('target'),
    rel: row.getAttribute('rel'),
    lock: row.getAttribute('data-lock'),
  })))).toEqual([
    {
      tag: 'A',
      title: 'Fixture map',
      desc: 'A linked fixture project.',
      where: 'projects.test',
      href: 'https://projects.test/map',
      target: '_blank',
      rel: 'noopener',
      lock: 'projects.test',
    },
    {
      tag: 'DIV',
      title: 'Local tool',
      desc: 'An unlinked fixture project.',
      where: 'local',
      href: null,
      target: null,
      rel: null,
      lock: null,
    },
    {
      tag: 'A',
      title: 'Second tool',
      desc: 'Another linked fixture project.',
      where: 'docs.test',
      href: 'https://www.docs.test/writing',
      target: '_blank',
      rel: 'noopener',
      lock: 'docs.test',
    },
  ]);
});

test('the Lab fixture renders the empty state without a table or groups', async ({ page }) => {
  await page.setContent(await renderLab({}));

  await expect(page.locator('.channel-heading .count')).toHaveText('0 projects');
  await expect(page.locator('.nums dt')).toHaveText(['Projects', 'Groups', 'With a link', 'Local']);
  await expect(page.locator('.nums dd')).toHaveText(['0', '0', '0', '0']);
  await expect(page.getByText('No projects yet.')).toBeVisible();
  await expect(page.locator('.tbl')).toHaveCount(0);
  await expect(page.locator('.tr')).toHaveCount(0);
});
