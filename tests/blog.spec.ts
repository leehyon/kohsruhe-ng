import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, createServer, preview } from 'vite';
import { blog, readBlog } from '../scripts/blog';
import { BOOKMARKS, bookmarkId } from '../src/bookmarks';

const publicBlog = readBlog(resolve('content'));
const llmPostCount = publicBlog.posts.filter(post => post.tags.includes('llm')).length;

type PostData = {
  slug: string;
  title?: string;
  date?: string;
  kind?: string;
  tags?: string;
  excerpt?: string;
  status?: string;
  body?: string;
};

function writePost(root: string, file: string, data: PostData) {
  mkdirSync(join(root, 'blog'), { recursive: true });
  const lines = [
    '---',
    `slug: ${data.slug}`,
    `title: ${JSON.stringify(data.title ?? data.slug)}`,
    `date: ${data.date ?? '2026-01-01'}`,
  ];
  if (data.kind) lines.push(`kind: ${data.kind}`);
  lines.push(
    `tags: ${data.tags ?? '[example]'}`,
    `excerpt: ${JSON.stringify(data.excerpt ?? 'Sample')}`,
    `status: ${data.status ?? 'public'}`,
    '---',
    data.body ?? 'Body',
  );
  writeFileSync(join(root, 'blog', file), lines.join('\n'));
}

function fixture(root: string) {
  mkdirSync(join(root, 'blog'), { recursive: true });
  return (file: string, slug: string, status = 'public', date = '2026-01-01', body = 'Body', tags = '[example]') => {
    writePost(root, file, { slug, status, date, body, tags });
  };
}

function writeBlogApp(root: string) {
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'index.html'), `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body><div id="app"></div><script type="module" src="/main.ts"></script></body>
</html>`);
  writeFileSync(join(root, 'main.ts'), `import { createApp, defineComponent, h, ref } from 'vue';
import { createRouter, createWebHistory, RouterView } from 'vue-router';
import '@repo/src/homepage.css';
import BlogPage from '@repo/src/blog-page.vue';
import CrtMonitor from '@repo/src/crt-monitor.vue';
import SearchPalette from '@repo/src/search-palette.vue';
import { posts } from 'virtual:blog';

const Home = defineComponent({
  setup() {
    const palette = ref();
    return () => h('div', { class: 'win' }, [
      h('button', { id: 'open-search', type: 'button', onClick: () => palette.value?.open() }, 'Search'),
      h(SearchPalette, { ref: palette }),
      h(CrtMonitor),
    ]);
  },
});
const router = createRouter({ history: createWebHistory(import.meta.env.BASE_URL), routes: [
  { path: '/', component: Home },
  { path: '/blog', component: BlogPage },
  ...posts.map(post => ({
    path: '/blog/' + post.slug,
    component: () => post.load().then(module => ({
      render: () => h('main', { class: 'blog-page' }, [
        h('article', { class: 'reading' }, [
          h('h1', post.title),
          h('div', { class: 'prose', innerHTML: module.default.html }),
        ]),
      ]),
    })),
  })),
] });
const app = createApp({ render: () => h(RouterView) });
app.use(router);
router.isReady().then(() => app.mount('#app'));
`);
}

function projectAliases() {
  const projectRequire = createRequire(join(process.cwd(), 'package.json'));
  return [
    { find: /^vue$/, replacement: projectRequire.resolve('vue/dist/vue.runtime.esm-bundler.js') },
    { find: /^vue-router$/, replacement: projectRequire.resolve('vue-router/dist/vue-router.mjs') },
    { find: /^@repo/, replacement: process.cwd() },
  ];
}

async function startBlogSite(root: string, content: string, base = '/') {
  writeBlogApp(root);
  const server = await createServer({
    root,
    base,
    cacheDir: join(root, '.vite-cache'),
    optimizeDeps: { noDiscovery: true },
    configFile: false,
    logLevel: 'silent',
    resolve: { alias: projectAliases() },
    plugins: [blog(content), vue()],
    server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [root, process.cwd()] } },
  });
  await server.listen();
  const address = server.httpServer.address();
  if (!address || typeof address === 'string') throw new Error('Expected a local dev server address');
  return { server, origin: `http://127.0.0.1:${address.port}` };
}

async function startBuiltBlogSite(root: string, content: string, base = '/') {
  const dist = join(root, 'dist');
  writeBlogApp(root);
  await build({
    root,
    base,
    configFile: false,
    logLevel: 'silent',
    resolve: { alias: projectAliases() },
    plugins: [blog(content), vue()],
    build: { outDir: dist, emptyOutDir: true },
  });
  const server = await preview({
    root,
    base,
    configFile: false,
    preview: { host: '127.0.0.1', port: 0 },
  });
  const address = server.httpServer.address();
  if (!address || typeof address === 'string') throw new Error('Expected a local preview address');
  return { server, origin: `http://127.0.0.1:${address.port}`, dist };
}

test('catalog identity survives insertion; invalid publishing data stops the build', ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  post('a.md', 'original');
  post('b.md', 'newer', 'public', '2026-01-02');
  expect(readBlog(root).posts.map(item => item.slug)).toEqual(['newer', 'original']);
  post('b.md', 'original');
  expect(() => readBlog(root)).toThrow('duplicate slug');
  post('b.md', 'newer', 'public', '2026-02-29');
  expect(() => readBlog(root)).toThrow('invalid date');
  post('b.md', 'newer', '');
  expect(() => readBlog(root)).toThrow('status');
  post('b.md', 'newer', 'public', '2026-01-02', '![missing](images/photo.png)');
  expect(() => readBlog(root)).toThrow('missing image');
});

test('only the configured HTTPS image origin and flat local paths are allowed', ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  for (const src of [
    'http://images.kohsruhe.com/photo.png',
    'https://example.com/photo.png',
    'blob:https://images.kohsruhe.com/photo.png',
    'images/nested/photo.png',
  ]) {
    post('a.md', 'original', 'public', '2026-01-01', `![](${src})`);
    expect(() => readBlog(root)).toThrow(`a.md: invalid image ${src}`);
  }
});

test('Markdown keeps inline code and unsupported fences as plain text', ({}, info) => {
  const root = info.outputPath('content');
  fixture(root)('code.md', 'code', 'public', '2026-01-01', [
    'Run `npm run dev`.',
    '',
    '```',
    '<span>literal HTML</span>',
    '```',
    '',
    '```not-a-real-language',
    '<span>still literal HTML</span>',
    '```',
  ].join('\n'));
  const html = readBlog(root).bodies.get('code')?.html;
  expect(html).toContain('<p>Run <code>npm run dev</code>.</p>');
  expect(html).toContain('<span class="code-language">Text</span>');
  expect(html).toContain('<pre><code>&lt;span&gt;literal HTML&lt;/span&gt;\n</code></pre>');
  expect(html).toContain('<pre><code class="language-not-a-real-language">&lt;span&gt;still literal HTML&lt;/span&gt;\n</code></pre>');
});

test('only public metadata, lazy bodies and referenced images reach Vite output', async ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  const folder = join(root, 'blog', 'images');
  mkdirSync(folder);
  writeFileSync(join(folder, 'unused.png'), 'unused-marker');
  for (const status of ['private', 'draft', 'public']) {
    const slug = `${status}-marker`;
    writeFileSync(join(folder, `${slug}.png`), `${slug}-image`);
    post(`${slug}.md`, slug, status, '2026-01-01', `**${slug}-body** ![example](images/${slug}.png)`);
  }
  const remote = 'https://images.kohsruhe.com/blog/remote.webp';
  post('shared.md', 'shared', 'public', '2026-01-01', `![shared](images/public-marker.png) ![remote](${remote})`);
  post('empty-tags.md', 'empty-tags', 'public', '2024-05-01', '**empty-tags-body**', '[]');
  const catalog = readBlog(root);
  expect(catalog.posts.find(item => item.slug === 'empty-tags')).toEqual({
    slug: 'empty-tags', date: '2024-05-01', title: 'empty-tags', tags: [], excerpt: 'Sample',
  });
  expect(catalog.posts.every(item => !('kind' in item))).toBe(true);
  writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.js"></script>');
  writeFileSync(join(root, 'main.js'), "import { posts } from 'virtual:blog'; console.log(posts, import('virtual:blog-search'));");
  const result = await build({
    root, plugins: [blog(root)], configFile: false, logLevel: 'error', build: { write: false },
  });
  if (Array.isArray(result) || !('output' in result)) throw new Error('Expected a single Vite build');
  const files = result.output.map(file => `${file.fileName}: ${file.type === 'asset' ? file.source : file.code}`);
  const output = files.join('\n');
  expect(output).not.toMatch(/(?:draft|private|unused)-marker/);
  expect(output).toContain('blog-images/public-marker/public-marker.png: public-marker-image');
  expect(output).toContain('blog-images/shared/public-marker.png: public-marker-image');
  expect(output).toContain(`src="${remote}"`);
  expect(result.output.some(file => file.type === 'asset' && file.fileName.endsWith('remote.webp'))).toBe(false);
  expect(output).toContain('<strong>public-marker-body</strong>');
  const entry = result.output.find(file => file.type === 'chunk' && file.isEntry);
  expect(entry?.type === 'chunk' && entry.code).toContain('public-marker');
  expect(entry?.type === 'chunk' && entry.code).not.toContain('public-marker-body');
  expect(files.find(file => file.startsWith('rss.xml:'))).toContain('/blog/public-marker</link>');
  expect(files.find(file => file.startsWith('rss.xml:'))).toContain('/blog/empty-tags</link>');
  expect(files.find(file => file.startsWith('rss.xml:'))).toContain('<description>Kohsruhe Blog</description>');
  expect(files.find(file => file.startsWith('sitemap.xml:'))).toContain('/blog/public-marker</loc>');
  expect(files.find(file => file.startsWith('sitemap.xml:'))).toContain('/blog/empty-tags</loc>');
  expect(files.find(file => file.includes('blog-search') && file.includes('public-marker-body'))).toBeDefined();
});

test('body search opens a readable post with mobile anchors and static tag archives', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/blog');
  await page.keyboard.press('Control+k');
  const field = page.getByRole('combobox');
  await field.fill('胎压');
  await expect(page.getByRole('option').first()).toContainText('第一性原理理解 LLM');
  await field.press('Enter');
  await expect(page.locator('.footnotes li')).toHaveCount(5);
  await page.locator('.toc').getByText('从 RNN 到 Transformer').click();
  await expect(page.locator('#section-2')).toBeInViewport();
  await page.reload();
  await expect(page.locator('#section-2')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.locator('.tags').getByText('#llm').click();
  await expect(page).toHaveURL(/\/blog\/tag\/llm$/);
  await expect(page.locator('.entry')).toHaveCount(llmPostCount);
  await expect(page).toHaveTitle('#llm · Blog · Kohsruhe');
  await page.reload();
  await expect(page.locator('.entry')).toHaveCount(llmPostCount);
});

test('archive tags fit two rows and can be expanded without losing the active filter', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/blog');
  await page.evaluate(() => document.fonts.ready);
  const tags = page.getByRole('navigation', { name: 'Tags' });
  const toggle = tags.getByRole('button');
  const links = tags.getByRole('link');
  const longTailTag = tags.getByRole('link', { name: /^#chatgpt/ });
  const rows = () => tags.locator(':is(a, button):visible').evaluateAll(items =>
    new Set(items.map(item => item.getBoundingClientRect().top)).size,
  );

  for (const width of [1366, 768, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(rows).toBe(2);
    await expect(longTailTag).toBeHidden();
  }
  const visibleCount = await links.count();
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(longTailTag).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(links.nth(visibleCount)).toBeFocused();
  await toggle.press('Enter');
  await expect.poll(rows).toBe(2);
  await expect(longTailTag).toBeHidden();

  await toggle.press('Enter');
  await longTailTag.click();
  await expect(page).toHaveURL(/\/blog\/tag\/chatgpt$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(longTailTag).toHaveAttribute('aria-current', 'page');
  await expect(longTailTag).toBeVisible();
  await expect.poll(rows).toBe(2);
});

test('Mermaid fences only render for public posts and report invalid diagrams at build time', async ({}, info) => {
  const root = info.outputPath('content');
  const post = fixture(root);
  const broken = '```mermaid\nnot-a-diagram\n```';
  post('draft.md', 'draft', 'draft', '2026-01-01', broken);
  post('diagram.md', 'diagram', 'public', '2026-01-01', '```mermaid\nflowchart LR\n  A --> B\n```');
  const catalog = readBlog(root);
  expect(catalog.diagrams).toHaveLength(1);
  expect(catalog.bodies.get('diagram')?.html).toContain('src="/blog-images/diagram/mermaid-1.svg"');
  post('diagram.md', 'diagram', 'public', '2026-01-01', broken);
  await expect(build({
    root, plugins: [blog(root)], configFile: false, logLevel: 'silent', build: { write: false },
  })).rejects.toThrow(/diagram\.md: Mermaid .*mermaid-1\.svg/);
});

test('migrated diagrams and galleries render without Hugo or client scripts', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.route('https://images.kohsruhe.com/**', route => route.abort());
    await page.goto('/blog/how-to-read-autosar-specifications');
    const diagrams = page.locator('article img.mermaid-diagram[src$=".svg"]');
    await expect(diagrams).toHaveCount(3);
    expect(await diagrams.evaluateAll(images => images.every(
      image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0,
    ))).toBe(true);
    await expect(page.locator('article .code-language').filter({ hasText: /^mermaid$/ })).toHaveCount(0);
    await page.goto('/blog/hulunbuir-in-autumn');
    await expect(page.locator('article img[src^="https://images.kohsruhe.com/"]')).toHaveCount(12);
    await expect(page.locator('article')).not.toContainText('load-photoswipe');
  } finally {
    await page.close();
  }
});

test('Markdown tables have one visible frame and stay scrollable on phones', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/blog/how-to-read-autosar-specifications');
  const table = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: '英文全称' }) });
  const heading = table.getByRole('columnheader', { name: '缩写', exact: true });
  const firstGridLine = () => table.evaluate((element) => {
    const cell = element.querySelector('th')!;
    const start = element.getBoundingClientRect();
    const grid = cell.getBoundingClientRect();
    return Math.max(grid.left - start.left, grid.top - start.top);
  });
  await expect.poll(firstGridLine).toBeLessThanOrEqual(1);
  await expect(heading).toHaveCSS('border-top-style', 'solid');
  await expect(heading).not.toHaveCSS('border-top-width', '0px');

  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator('article').evaluate(() => document.fonts.ready.then(() => undefined));
  await expect.poll(firstGridLine).toBeLessThanOrEqual(1);
  await page.addStyleTag({ content: '.prose :is(th, td) { white-space: nowrap; }' });
  await expect.poll(() => table.evaluate(element => {
    element.scrollLeft = element.scrollWidth;
    return element.scrollLeft;
  })).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('article keeps TREE beneath the title with working progress on mobile and desktop', async ({ page }) => {
  for (const width of [390, 1000, 1100, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/blog/llm-first-principles');
    const toc = page.getByRole('navigation', { name: 'Table of contents' });
    const meter = page.getByRole('progressbar', { name: 'Reading progress' });
    const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    const tree = (await toc.boundingBox())!;
    const first = (await page.locator('.prose > p').first().boundingBox())!;
    expect(tree.y).toBeGreaterThan(title.y + title.height);
    if (width === 390) expect(first.width).toBeGreaterThanOrEqual(360);
    if (width === 1000) expect(first.width).toBeGreaterThanOrEqual(860);
    if (width === 1366) {
      expect(first.width).toBeGreaterThanOrEqual(820);
      expect(first.width).toBeLessThanOrEqual(880);
    }
    if (width >= 1100) {
      expect(tree.width).toBeLessThan(first.width / 3);
      expect(tree.x).toBeGreaterThanOrEqual(first.x + first.width);
      expect(Math.abs(tree.y - first.y)).toBeLessThanOrEqual(1);
    } else {
      expect(tree.y).toBeLessThan(first.y);
    }
    await expect(toc).toContainText('TREE');
    await expect(page.locator('.prose h2').first()).toHaveCSS('border-bottom-width', '0px');
    await expect(meter).toHaveAttribute('value', '0');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(meter).toHaveAttribute('value', '100');
    await expect(meter).toBeInViewport();
  }
});

test('fenced code scrolls locally on mobile and copies the complete snippet', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/blog/cusdis-to-remark42');
  const panel = page.locator('.code-panel').filter({ has: page.getByLabel('yaml code', { exact: true }) });
  const scroll = panel.getByRole('group', { name: 'yaml code' });
  expect(await scroll.evaluate(node => node.scrollWidth)).toBeGreaterThan(await scroll.evaluate(node => node.clientWidth));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  const snippet = await scroll.locator('code').textContent();
  await panel.getByRole('button', { name: 'Copy code' }).click();
  await expect(panel.getByRole('status')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(snippet);
});

test('syntax highlighting is present without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto('/blog/cusdis-to-remark42');
    const code = page.getByRole('group', { name: 'html code' });
    await expect(code.locator('pre > code')).toContainText('<div class="comments">');
    await expect(code.locator('.hljs-name').first()).toHaveText('div');
    await expect(code.locator('.hljs-string').first()).toHaveText('"comments"');
    await expect(page.getByRole('button', { name: 'Copy code' })).toHaveCount(0);
  } finally {
    await page.close();
  }
});

test('empty years show no signal without changing the selected filters', async ({ page }, info) => {
  const root = info.outputPath('term-empty-year');
  const content = join(root, 'content');
  writePost(content, 'older.md', {
    slug: 'older-newsletter', title: 'Older newsletter', date: '2023-05-01', tags: '[newsletter]',
  });
  writePost(content, 'newer.md', {
    slug: 'newer-newsletter', title: 'Newer newsletter', date: '2024-06-01', tags: '[newsletter]',
  });
  writePost(content, 'other.md', {
    slug: 'other-post', title: 'Other post', date: '2023-06-01', tags: '[example]',
  });

  const { server, origin } = await startBlogSite(join(root, 'site'), content);
  try {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(origin);
    const dial = page.getByRole('button', { name: /^Year:/ });
    const scene = page.locator('#screen .empty-year');
    const tag = page.getByRole('button', { name: /^Tag:/ });
    const hits = page.locator('#term-results .term-hit');
    await tag.press('ArrowRight');
    await dial.press('End');
    await expect(dial).toHaveAccessibleName('Year: 2022');
    await expect(scene).toHaveText('NO SIGNAL · 2022');
    expect(await scene.ariaSnapshot()).not.toContain('404');
    await expect(page.locator('#screen .filters')).toContainText('2022');
    await dial.press('ArrowLeft');
    await expect(dial).toHaveAccessibleName('Year: 2023');
    await expect(scene).toHaveCount(0);
    await expect(hits).toHaveText(['Older newsletter']);
    await dial.press('End');
    await expect(scene.locator('.voyager')).toHaveCSS('animation-name', 'none');
    const power = page.getByRole('button', { name: 'CRT power' });
    await power.click();
    await expect(scene).toBeHidden();
    await power.click();
    await expect(page.getByText('K–01 / STANDBY')).toBeVisible();
    await page.getByRole('button', { name: 'Open archive' }).click();
    await expect(scene).toBeVisible();
    await expect(tag).toHaveAccessibleName('Tag: newsletter');
    await dial.press('Home');
    await expect(hits).toHaveText(['Newer newsletter', 'Older newsletter']);
  } finally {
    await server.close();
  }
});

test('isolated Blog fixture archives empty tags, isolates statuses and ignores legacy categories in search and TERM', async ({ page }, info) => {
  const root = info.outputPath('blog-isolated');
  const content = join(root, 'content');
  writePost(content, 'empty-tags.md', {
    slug: 'empty-tags', title: 'Empty tags article', date: '2024-05-01', tags: '[]',
    excerpt: 'Public without categories', body: 'This body contains uniquebodyonlytoken and no old labels.',
  });
  writePost(content, 'stale-weekly.md', {
    slug: 'stale-weekly', title: 'First metadata sample', date: '2024-06-01', kind: 'Weekly',
    tags: '[alpha]', excerpt: 'Plain excerpt one', body: 'Plain body one.',
  });
  writePost(content, 'stale-essays.md', {
    slug: 'stale-essays', title: 'Second metadata sample', date: '2025-03-02', kind: 'Essays',
    tags: '[alpha]', excerpt: 'Plain excerpt two', body: 'Plain body two.',
  });
  writePost(content, 'stale-notes.md', {
    slug: 'stale-notes', title: 'Third metadata sample', date: '2025-04-03', kind: 'Notes',
    tags: '[beta]', excerpt: 'Plain excerpt three', body: 'Plain body three.',
  });
  writePost(content, 'draft.md', {
    slug: 'draft-hidden', title: 'Draft hidden marker', date: '2025-05-01', status: 'draft',
    tags: '[]', body: 'draftbodytoken',
  });
  writePost(content, 'private.md', {
    slug: 'private-hidden', title: 'Private hidden marker', date: '2025-06-01', status: 'private',
    tags: '[]', body: 'privatebodytoken',
  });
  const { server, origin } = await startBlogSite(join(root, 'site'), content);
  try {
    // The public post without kind and with tags: [] still builds into the year archive.
    await page.goto(`${origin}/blog`);
    await expect(page.locator('.channel-heading .count')).toHaveText('4 posts');
    await expect(page.locator('.blog-page h3')).toHaveText(['2025', '2024']);
    const entries = page.locator('.feed .entry');
    await expect(entries).toHaveCount(4);
    expect(await entries.evaluateAll(rows => rows.map(row => row.getAttribute('href')))).toEqual([
      '/blog/stale-notes', '/blog/stale-essays', '/blog/stale-weekly', '/blog/empty-tags',
    ]);
    await expect(page.locator('.feed .table-head > span').first()).toHaveText('Date');
    await expect(page.locator('.feed .table-head').first()).not.toContainText('Channel');
    await expect(page.locator('body')).not.toContainText('hidden marker');
    await expect(page.locator('body')).not.toContainText('draftbodytoken');
    await expect(page.locator('body')).not.toContainText('privatebodytoken');

    // Metadata-only legacy kind values never create global search hits; the subtitle is only the year.
    await page.goto(`${origin}/`);
    await page.locator('#open-search').click();
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    const field = palette.getByRole('combobox', { name: 'Search' });
    await field.fill('uniquebodyonlytoken');
    const bodyHit = palette.getByRole('option').filter({ hasText: 'Empty tags article' });
    await expect(bodyHit).toHaveCount(1);
    await expect(bodyHit.locator('.d')).toHaveText('2024');
    for (const [query, title] of [
      ['Weekly', 'First metadata sample'],
      ['Essays', 'Second metadata sample'],
      ['Notes', 'Third metadata sample'],
    ] as const) {
      await field.fill(query);
      await expect(palette.getByRole('option').filter({ hasText: title })).toHaveCount(0);
    }
    await field.fill('uniquebodyonlytoken');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/blog\/empty-tags$/);
    await expect(page.locator('article h1')).toHaveText('Empty tags article');
    await expect(page.locator('article')).toContainText('uniquebodyonlytoken');

    // TERM combines year and tag filters and opens the article body; legacy kinds do not match.
    await page.goto(`${origin}/`);
    const screen = page.locator('#screen');
    await screen.getByRole('button', { name: 'Open archive' }).click();
    const hits = screen.locator('#term-results .term-hit');
    await expect(hits).toHaveCount(4);
    const year = page.getByRole('button', { name: /^Year:/ });
    const tag = page.getByRole('button', { name: /^Tag:/ });
    for (let i = 0; i < 3; i++) await year.press('ArrowRight');
    await expect(year).toHaveAccessibleName('Year: 2024');
    await expect(hits).toHaveCount(2);
    await tag.press('ArrowRight');
    await expect(tag).toHaveAccessibleName('Tag: alpha');
    await expect(hits).toHaveText(['First metadata sample']);
    await hits.first().click();
    await expect(screen.locator('.term-preview')).toContainText('Plain excerpt one');
    await screen.getByRole('link', { name: 'Read post →' }).click();
    await expect(page).toHaveURL(/\/blog\/stale-weekly$/);
    await expect(page.locator('article h1')).toHaveText('First metadata sample');
    await expect(page.locator('article')).toContainText('Plain body one.');

    await page.goto(`${origin}/`);
    const termScreen = page.locator('#screen');
    const input = termScreen.getByRole('textbox', { name: 'Terminal input' });
    for (const query of ['Weekly', 'Essays', 'Notes']) {
      await input.fill(query);
      await input.press('Enter');
      await expect(termScreen.locator('#term-results .term-hit')).toHaveCount(0);
      await expect(termScreen).toContainText('No matches. Try another keyword or adjust the dials.');
    }
  } finally {
    await server.close();
  }
});

test('isolated Blog fixture shares keyword matching across TERM and global search and keeps search lazy', async ({ page }, info) => {
  const root = info.outputPath('blog-shared-search');
  const content = join(root, 'content');
  writePost(content, 'shared.md', {
    slug: 'shared-filters',
    title: 'Sharedtitleword article',
    date: '2024-04-02',
    tags: '[sharedtagword, alpha]',
    excerpt: 'Excerpt with sharedexcerptword',
    body: 'This body repeats sharedtitleword and also has uniquebodyonlytoken.',
  });
  writePost(content, 'blog-mention.md', {
    slug: 'blog-mention',
    title: 'Alias mention sample',
    date: '2025-02-03',
    tags: '[beta]',
    excerpt: 'Only this excerpt mentions 博客.',
    body: 'Plain alias body and crossmatchtoken.',
  });
  writePost(content, 'other.md', {
    slug: 'other-post',
    title: 'Other metadata post',
    date: '2024-07-04',
    tags: '[alpha]',
    excerpt: 'Crossmatchtoken metadata excerpt',
    body: 'Other body mentions crossmatchtoken too.',
  });
  writePost(content, 'draft.md', {
    slug: 'draft-hidden',
    title: 'Draft hidden marker',
    date: '2026-01-01',
    tags: '[drafttagword]',
    excerpt: 'Draft excerpt',
    status: 'draft',
    body: 'draftbodytoken sharedtitleword',
  });
  writePost(content, 'private.md', {
    slug: 'private-hidden',
    title: 'Private hidden marker',
    date: '2026-01-02',
    tags: '[privatetagword]',
    excerpt: 'Private excerpt',
    status: 'private',
    body: 'privatebodytoken sharedtitleword',
  });
  const { server, origin } = await startBlogSite(join(root, 'site'), content);
  try {
    const indexRequests: string[] = [];
    page.on('request', (request) => {
      if (/blog-search-[^/]+\.json(?:\?|$)/.test(decodeURIComponent(request.url())))
        indexRequests.push(request.url());
    });

    await page.goto(origin + '/');
    const screen = page.locator('#screen');
    const termInput = screen.getByRole('textbox', { name: 'Terminal input' });
    const termHits = screen.locator('#term-results .term-hit');
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    const field = palette.getByRole('combobox', { name: 'Search' });

    // Fixed Q&A and natural-language parsing stay inside TERM.
    await termInput.fill('What is Kohsruhe?');
    await termInput.press('Enter');
    await expect(screen.getByRole('status')).toContainText('personal site');
    await termInput.fill('写过哪些 sharedtitleword 文章？');
    await termInput.press('Enter');
    await expect(termHits).toHaveText(['Sharedtitleword article']);

    // Title, excerpt and tags share the same rule in TERM: trim, ignore case, substring.
    for (const keyword of ['  SHAREDTITLEWORD  ', 'sharedexcerptword', 'sharedtagword']) {
      await termInput.fill(keyword);
      await termInput.press('Enter');
      await expect(termHits).toHaveText(['Sharedtitleword article']);
    }
    await termInput.fill('uniquebodyonlytoken');
    await termInput.press('Enter');
    await expect(termHits).toHaveCount(0);
    await expect(screen).toContainText('No matches. Try another keyword or adjust the dials.');

    // The channel alias only matches posts whose own content contains it.
    await termInput.fill('博客');
    await termInput.press('Enter');
    await expect(termHits).toHaveText(['Alias mention sample']);
    await termInput.fill('Blog');
    await termInput.press('Enter');
    await expect(termHits).toHaveCount(0);

    // Year and tag dials intersect the keyword filter.
    await termInput.fill('sharedtagword');
    await termInput.press('Enter');
    const yearDial = page.getByRole('button', { name: /^Year:/ });
    const tagDial = page.getByRole('button', { name: /^Tag:/ });
    for (let i = 0; i < 3; i++) await yearDial.press('ArrowRight');
    await expect(yearDial).toHaveAccessibleName('Year: 2024');
    for (let i = 0; i < 3; i++) await tagDial.press('ArrowRight');
    await expect(tagDial).toHaveAccessibleName('Tag: sharedtagword');
    await expect(termHits).toHaveText(['Sharedtitleword article']);
    await yearDial.press('ArrowLeft');
    await expect(yearDial).toHaveAccessibleName('Year: 2025');
    await expect(termHits).toHaveCount(0);
    await expect(screen).toContainText('No matches. Try another keyword or adjust the dials.');
    await yearDial.press('Home');
    await tagDial.press('Home');
    await expect(termHits).toHaveText(['Sharedtitleword article']);
    await termHits.first().click();
    await expect(screen.locator('.term-preview')).toContainText('Excerpt with sharedexcerptword');
    await screen.getByRole('link', { name: 'Read post →' }).click();
    await expect(page).toHaveURL(/\/blog\/shared-filters$/);
    await expect(page.locator('article')).toContainText('uniquebodyonlytoken');

    // Unanswerable questions, missing matches and hidden statuses never load the full index or open global search.
    await page.goto(origin + '/');
    const termScreen = page.locator('#screen');
    const termField = termScreen.getByRole('textbox', { name: 'Terminal input' });
    await termField.fill('/ask Can you plan my next trip?');
    await termField.press('Enter');
    await expect(termScreen.getByRole('status')).toContainText('AI is not connected');
    for (const query of [
      'zqv-no-results-token', 'drafttagword', 'privatetagword',
      'draftbodytoken', 'privatebodytoken', 'Draft hidden marker', 'Private hidden marker',
    ]) {
      await termField.fill(query);
      await termField.press('Enter');
      await expect(termScreen.locator('#term-results .term-hit')).toHaveCount(0);
      await expect(termScreen).toContainText('No matches. Try another keyword or adjust the dials.');
    }
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(indexRequests).toEqual([]);

    // Opening from the top bar ignores the TERM prompt and lazily loads the body index.
    await termField.fill('term-only-prompt');
    await page.locator('#open-search').click();
    await expect(palette).toBeVisible();
    await expect(field).toHaveValue('');
    await expect.poll(() => indexRequests.length).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);

    // The keyboard shortcut also opens an empty independent search.
    await page.keyboard.press('Control+k');
    await expect(palette).toBeVisible();
    await expect(field).toHaveValue('');
    await expect(termField).toHaveValue('term-only-prompt');

    const postOptions = palette.locator('li:has(.no)');
    // Title, excerpt and tags hit the same article in global search, without duplicate results.
    for (const keyword of ['SHAREDTITLEWORD', '  sharedexcerptword  ', 'sharedtagword']) {
      await field.fill(keyword);
      await expect(postOptions).toHaveCount(1);
      await expect(postOptions).toContainText('Sharedtitleword article');
      await expect(postOptions.locator('.d')).toHaveText('2024');
    }
    // Year and article-number shortcuts still work alongside shared keyword metadata.
    await field.fill('2024');
    await expect(postOptions.locator('.t')).toHaveText(['Other metadata post', 'Sharedtitleword article']);
    await field.fill('01');
    await expect(palette.locator('li').first().locator('.t')).toHaveText('Blog');
    await expect(postOptions.locator('.t')).toHaveText(['Alias mention sample']);
    // Metadata hits precede body-only hits, and a metadata+body match appears once.
    await field.fill('  CROSSMATCHTOKEN  ');
    await expect(postOptions.locator('.t'))
      .toHaveText(['Other metadata post', 'Alias mention sample']);
    // The channel alias finds the channel first and only articles whose own text mentions it.
    await field.fill('博客');
    await expect(palette.locator('li').first().locator('.t')).toHaveText('Blog');
    await expect(postOptions.locator('.t')).toHaveText(['Alias mention sample']);
    await field.fill('Blog');
    await expect(palette.locator('li').first().locator('.t')).toHaveText('Blog');
    await expect(postOptions).toHaveCount(0);
    for (const query of [
      'drafttagword', 'privatetagword', 'draftbodytoken', 'privatebodytoken',
      'Draft hidden marker', 'Private hidden marker',
    ]) {
      await field.fill(query);
      await expect(palette.locator('li:not([aria-disabled])')).toHaveCount(0);
    }

    // A body-only word only matches in global search and opens the article body.
    await field.fill('uniquebodyonlytoken');
    await expect(postOptions).toHaveCount(1);
    await expect(postOptions).toContainText('Sharedtitleword article');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/blog\/shared-filters$/);
    await expect(page.locator('article')).toContainText('uniquebodyonlytoken');
  } finally {
    await server.close();
  }
});

test('global Blog search retries a failed body index request against the production build', async ({ page }, info) => {
  const root = info.outputPath('blog-search-retry');
  const content = join(root, 'content');
  writePost(content, 'retry.md', {
    slug: 'retry-post',
    title: 'Retry metadata article',
    date: '2025-02-03',
    tags: '[retrytag]',
    excerpt: 'Retry excerpt',
    body: 'This body contains uniquebodyretrytoken.',
  });
  const { server, origin } = await startBuiltBlogSite(join(root, 'site'), content);
  const indexRequests: string[] = [];
  let attempts = 0;
  await page.route('**/blog-search-*.json', async route => {
    attempts += 1;
    if (attempts === 1) await route.abort();
    else await route.continue();
  });
  page.on('request', request => {
    if (/blog-search-[^/]+\.json(?:\?|$)/.test(decodeURIComponent(request.url())))
      indexRequests.push(request.url());
  });

  try {
    await page.goto(`${origin}/`);
    const palette = page.getByRole('dialog', { name: 'Search channels and posts' });
    const field = palette.getByRole('combobox', { name: 'Search' });
    const postOptions = palette.locator('li:has(.no)');
    expect(indexRequests).toEqual([]);

    await page.locator('#open-search').click();
    await expect(palette.getByRole('alert')).toContainText('Reopen search to retry');
    await expect.poll(() => indexRequests.length).toBe(1);
    await field.fill('retrytag');
    await expect(postOptions).toContainText('Retry metadata article');
    await field.fill('uniquebodyretrytoken');
    await expect(postOptions).toHaveCount(0);

    await page.keyboard.press('Escape');
    await page.locator('#open-search').click();
    await expect.poll(() => indexRequests.length).toBe(2);
    await expect(palette.getByRole('alert')).toHaveCount(0);
    await field.fill('uniquebodyretrytoken');
    await expect(postOptions).toHaveCount(1);
    await expect(postOptions).toContainText('Retry metadata article');

    await page.keyboard.press('Escape');
    await page.locator('#open-search').click();
    await expect(palette).toBeVisible();
    expect(indexRequests).toHaveLength(2);
  } finally {
    await server.close();
  }
});

test('Blog search index URL respects the Vite base path in dev and production', async ({ page }, info) => {
  const root = info.outputPath('blog-search-base');
  const content = join(root, 'content');
  const base = '/mounted/';
  writePost(content, 'base.md', {
    slug: 'base-path',
    title: 'Base path article',
    body: 'This body contains basepathbodytoken.',
  });

  const dev = await startBlogSite(join(root, 'dev'), content, base);
  try {
    const indexRequests: string[] = [];
    page.on('request', request => {
      if (/blog-search-[^/]+\.json(?:\?|$)/.test(decodeURIComponent(request.url())))
        indexRequests.push(request.url());
    });
    await page.goto(`${dev.origin}${base}`);
    expect(indexRequests).toEqual([]);
    await page.locator('#open-search').click();
    await expect.poll(() => indexRequests.length).toBe(1);
    expect(new URL(indexRequests[0]!).pathname).toMatch(/^\/mounted\/blog-search-[^/]+\.json$/);
    await page.getByRole('combobox', { name: 'Search' }).fill('basepathbodytoken');
    await expect(page.getByRole('option').filter({ hasText: 'Base path article' })).toHaveCount(1);
  } finally {
    await dev.server.close();
  }

  const production = await startBuiltBlogSite(join(root, 'production'), content, base);
  try {
    const asset = readdirSync(production.dist).find(file => /^blog-search-[^/]+\.json$/.test(file));
    expect(asset).toBeDefined();
    const bundle = readdirSync(join(production.dist, 'assets'))
      .filter(file => file.endsWith('.js'))
      .map(file => readFileSync(join(production.dist, 'assets', file), 'utf8'))
      .join('\n');
    expect(bundle).toContain(`/mounted/${asset}`);
  } finally {
    await production.server.close();
  }
});

test('bookmark search targets the matching static entry', async ({ page }) => {
  test.skip(!BOOKMARKS.length, 'No bookmarks in snapshot');
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill(BOOKMARKS[0].tldr || BOOKMARKS[0].title);
  await page.getByRole('option').filter({ hasText: BOOKMARKS[0].title }).first().click();
  await expect(page.locator(`#${bookmarkId(BOOKMARKS[0].url)}`)).toBeFocused();
});

test('Mermaid diagrams invert in night mode under both system color schemes', async ({ page }) => {
  const svg = readFileSync(resolve('dist/blog-images/how-to-read-autosar-specifications/mermaid-1.svg'), 'utf8');
  expect(svg).not.toContain('.night');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/blog/how-to-read-autosar-specifications');
    const diagram = page.locator('article img.mermaid-diagram').first();
    await expect(diagram).toHaveCSS('filter', 'none');
    await page.getByRole('button', { name: 'Switch to night mode' }).click();
    await expect(page.locator('.site')).toHaveClass(/\bnight\b/);
    await expect(diagram).toHaveCSS('filter', 'invert(1) hue-rotate(180deg)');
    await page.getByRole('button', { name: 'Switch to day mode' }).click();
    await expect(diagram).toHaveCSS('filter', 'none');
  }
});
