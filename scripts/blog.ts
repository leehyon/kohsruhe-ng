import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import hljs from 'highlight.js';
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import type { Plugin } from 'vite';
import { parseDocument } from 'yaml';
import { tagPath, type Post, type Story } from '../src/post';
import { channels } from '../src/site';
import { resolveSiteOrigin } from './site-origin';

function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value === value.trim();
}

function isoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function imageSize(data: Buffer) {
  if (data.length >= 24 && data.readUInt32BE(0) === 0x89504e47 && data.readUInt32BE(4) === 0x0d0a1a0a
    && data.toString('ascii', 12, 16) === 'IHDR') {
    const width = data.readUInt32BE(16);
    const height = data.readUInt32BE(20);
    if (width && height) return { width, height };
  }
  const head = data.toString('ascii', 0, 6);
  if ((head === 'GIF87a' || head === 'GIF89a') && data.length >= 10) {
    const width = data.readUInt16LE(6);
    const height = data.readUInt16LE(8);
    if (width && height) return { width, height };
  }
  if (data.length >= 4 && data[0] === 0xff && data[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= data.length) {
      if (data[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      while (offset < data.length && data[offset] === 0xff) offset += 1;
      if (offset >= data.length) break;
      const marker = data[offset]!;
      offset += 1;
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > data.length) break;
      const length = data.readUInt16BE(offset);
      if (length < 2) break;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        if (offset + 7 > data.length) break;
        const height = data.readUInt16BE(offset + 3);
        const width = data.readUInt16BE(offset + 5);
        if (width && height) return { width, height };
      }
      offset += length;
    }
  }
  if (data.length >= 30 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = data.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      const width = 1 + (data[24]! | (data[25]! << 8) | (data[26]! << 16));
      const height = 1 + (data[27]! | (data[28]! << 8) | (data[29]! << 16));
      if (width && height) return { width, height };
    }
    if (chunk === 'VP8L' && data.length >= 25 && data[20] === 0x2f) {
      const bits = data.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      if (width && height) return { width, height };
    }
    if (chunk === 'VP8 ' && data.length >= 30 && data[23] === 0x9d && data[24] === 0x01 && data[25] === 0x2a) {
      const width = data.readUInt16LE(26) & 0x3fff;
      const height = data.readUInt16LE(28) & 0x3fff;
      if (width && height) return { width, height };
    }
  }
  if (data.length >= 16 && data.toString('ascii', 4, 8) === 'ftyp') {
    const ispe = data.indexOf(Buffer.from('ispe'));
    if (ispe > 0 && ispe + 16 <= data.length) {
      const width = data.readUInt32BE(ispe + 8);
      const height = data.readUInt32BE(ispe + 12);
      if (width && height) return { width, height };
    }
  }
  return undefined;
}

function weakAltReason(alt: string, name: string) {
  const value = alt.trim();
  if (!value) return 'empty';
  if (/^\d+$/.test(value)) return 'numeric';
  const normalized = value.toLowerCase();
  const target = name.toLowerCase();
  const stem = target.replace(/\.[^.]+$/, '');
  if (normalized === target || normalized === stem) return 'matches filename';
  return undefined;
}

function altFilename(src: string | null) {
  if (!src) return undefined;
  if (src.startsWith('images/')) {
    const name = src.slice('images/'.length);
    return /^[\w-]+\.(?:png|jpe?g|webp|gif|avif)$/i.test(name) ? name : undefined;
  }
  if (!URL.canParse(src)) return undefined;
  const url = new URL(src);
  if (url.protocol !== 'https:' || url.origin !== 'https://images.kohsruhe.com' || url.username || url.password)
    return undefined;
  const segment = url.pathname.split('/').pop() ?? '';
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}


interface Diagram {
  file: string;
  path: string;
  source: string;
}

declare const mermaid: typeof import('mermaid').default;

async function renderDiagrams(diagrams: Diagram[], images: Map<string, Buffer>) {
  if (!diagrams.length) return;
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve('mermaid/dist/mermaid.min.js') });
    await page.evaluate(() => mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'strict' }));
    for (const { file, path, source } of diagrams) {
      try {
        const svg = await page.evaluate(async code => {
          const result = await mermaid.render('diagram', code);
          // Mermaid returns HTML fragments (including <br>); standalone SVG requires XML.
          const doc = new DOMParser().parseFromString(result.svg, 'text/html');
          const root = doc.querySelector('svg');
          if (!root) throw new Error('Missing SVG root');
          // Keep connectors visible over both dark paper and light subgraphs.
          const contrast = doc.createElementNS(root.namespaceURI, 'style');
          contrast.textContent = `@media (prefers-color-scheme: dark) {
            #diagram .flowchart-link, #diagram .marker { stroke: #888; }
            #diagram .marker { fill: #888; }
          }
          .night #diagram .flowchart-link, .night #diagram .marker,
          #diagram.night .flowchart-link, #diagram.night .marker { stroke: #888; }
          .night #diagram .marker, #diagram.night .marker { fill: #888; }`;
          root.append(contrast);
          const { width, height } = root.viewBox.baseVal;
          if (width && height) {
            root.setAttribute('width', String(width));
            root.setAttribute('height', String(height));
          }
          return new XMLSerializer().serializeToString(root);
        }, source);
        images.set(path, Buffer.from(svg));
      } catch (error) {
        throw new Error(`${file}: Mermaid ${path}: ${error}`, { cause: error });
      }
    }
  } finally {
    await browser.close();
  }
}

function decorateCode(md: MarkdownIt, file: string, slug: string, diagrams: Diagram[]) {
  let diagramNumber = 0;
  for (const rule of ['fence', 'code_block'] as const) {
    const render = md.renderer.rules[rule]!;
    md.renderer.rules[rule] = (tokens, index, options, env, renderer) => {
      const language = md.utils.unescapeAll(tokens[index].info).trim().split(/\s+/, 1)[0];
      if (rule === 'fence' && language === 'mermaid') {
        const path = `blog-images/${slug}/mermaid-${++diagramNumber}.svg`;
        const alt = tokens[index].info.trim().slice(language.length).trim() || `Mermaid diagram ${diagramNumber}`;
        diagrams.push({ file, path, source: tokens[index].content });
        return `<img class="mermaid-diagram" src="/${path}" alt="${md.utils.escapeHtml(alt)}">\n`;
      }
      const label = !language || language === 'text' ? 'Text' : md.utils.escapeHtml(language);
      return `<div class="code-panel">
<div class="code-toolbar"><span>Code</span><span class="code-language">${label}</span><span class="code-status" role="status"></span><button class="code-copy" type="button" aria-label="Copy code">Copy</button></div>
<div class="code-scroll" role="group" aria-label="${label} code" tabindex="0">${render(tokens, index, options, env, renderer)}</div>
</div>\n`;
    };
  }
}

export function readBlog(root: string) {
  const posts: Post[] = [];
  const bodies = new Map<string, Story>();
  const search = new Map<string, string>();
  const images = new Map<string, Buffer>();
  const diagrams: Diagram[] = [];
  const slugs = new Set<string>();
  const folder = join(root, 'blog');
  const imageFolder = join(folder, 'images');
  for (const file of readdirSync(folder).filter(name => name.endsWith('.md'))) {
    const source = readFileSync(join(folder, file), 'utf8').replaceAll('\r\n', '\n');
    const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
    if (!match) throw new Error(`${file}: expected YAML front matter`);
    const yaml = parseDocument(match[1]);
    const issue = yaml.errors[0] ?? yaml.warnings[0];
    if (issue) throw new Error(`${file}: ${issue.message}`);
    const data = yaml.toJS();
    if (!['public', 'private', 'draft'].includes(data?.status))
      throw new Error(`${file}: status must be public, private or draft`);
    const { slug, date, title, tags, excerpt, updated } = data;
    if (!text(slug) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
      throw new Error(`${file}: invalid slug`);
    if (slugs.has(slug)) throw new Error(`${file}: duplicate slug ${slug}`);
    slugs.add(slug);
    if (data.status !== 'public') continue;

    if (!isoDate(date))
      throw new Error(`${file}: invalid date (expected YYYY-MM-DD)`);
    if (updated !== undefined && (!isoDate(updated) || updated < date))
      throw new Error(`${file}: invalid updated date (expected YYYY-MM-DD not earlier than date)`);
    if (!text(title) || !text(excerpt) || !match[2].trim())
      throw new Error(`${file}: title, excerpt and body must be nonempty`);
    if (!Array.isArray(tags) || !tags.every(text)) throw new Error(`${file}: invalid tags`);

    const md = new MarkdownIt({
      highlight(code, language) {
        return language && hljs.getLanguage(language)
          ? hljs.highlight(code, { language, ignoreIllegals: true }).value
          : '';
      },
    }).use(footnote);
    decorateCode(md, file, slug, diagrams);
    const image = md.renderer.rules.image!;
    md.renderer.rules.image = (tokens, index, options, env, renderer) => {
      const token = tokens[index]!;
      const src = token.attrGet('src');
      token.attrSet('loading', 'lazy');
      if (src && URL.canParse(src)) {
        const url = new URL(src);
        if (url.protocol === 'https:' && url.origin === 'https://images.kohsruhe.com' && !url.username && !url.password)
          return image(tokens, index, options, env, renderer);
      }
      const name = src?.startsWith('images/') && src.slice('images/'.length);
      if (!name || !/^[\w-]+\.(?:png|jpe?g|webp|gif|avif)$/i.test(name))
        throw new Error(`${file}: invalid image ${src}; use images/<filename> or an HTTPS URL on images.kohsruhe.com`);
      const path = join(imageFolder, name);
      if (!lstatSync(imageFolder, { throwIfNoEntry: false })?.isDirectory()
        || !lstatSync(path, { throwIfNoEntry: false })?.isFile())
        throw new Error(`${file}: missing image ${path}`);
      const url = `blog-images/${slug}/${name}`;
      const data = readFileSync(path);
      images.set(url, data);
      const size = imageSize(data);
      if (size) {
        token.attrSet('width', String(size.width));
        token.attrSet('height', String(size.height));
      }
      token.attrSet('src', `/${url}`);
      return image(tokens, index, options, env, renderer);
    };
    const env = {};
    const tokens = md.parse(match[2], env);
    const headings: Story['headings'] = [];
    const words: string[] = [];
    const lineOffset = (source.slice(0, source.length - match[2].length).match(/\n/g) ?? []).length;
    for (const [i, token] of tokens.entries()) {
      if (token.type === 'code_block' || token.type === 'fence') words.push(token.content);
      if (token.type !== 'inline') continue;
      let line = lineOffset + (token.map?.[0] ?? 0) + 1;
      for (const child of token.children ?? []) {
        if (child.type.endsWith('break')) {
          line += 1;
          continue;
        }
        if (child.type !== 'image') continue;
        const src = child.attrGet('src');
        const name = altFilename(src);
        const reason = name ? weakAltReason(child.content, name) : undefined;
        if (reason)
          console.warn(`[blog] weak image alt at ${file}:${line} (${reason}): alt="${child.content}" src="${src}"`);
      }
      const label = token.children?.map(child =>
        child.type.endsWith('break') ? ' ' : child.content).join('').trim();
      if (!label) continue;
      words.push(label);
      const heading = tokens[i - 1];
      if (heading?.type !== 'heading_open') continue;
      const id = `section-${headings.length + 1}`;
      heading.attrSet('id', id);
      heading.attrSet('tabindex', '-1');
      headings.push({ id, title: label, level: Number(heading.tag.slice(1)) });
    }
    search.set(slug, words.join(' ').toLowerCase());
    bodies.set(slug, { html: md.renderer.render(tokens, md.options, env), headings });
    const post: Post = { slug, date, title, tags: [...new Set<string>(tags)], excerpt };
    if (updated) post.updated = updated;
    posts.push(post);
  }
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug, 'en'));
  return { posts, bodies, images, diagrams, search };
}

function feeds(posts: Post[], extraPaths: string[]) {
  const origin = new URL(`${resolveSiteOrigin()}/`);
  const escape = new MarkdownIt().utils.escapeHtml;
  const url = (path: string) => escape(new URL(path, origin).href);
  // lastmod comes only from content dates: a page that lists posts is as fresh as its newest
  // post (updated, else published). Pages without a content date omit lastmod rather than
  // claiming every build changed them, which crawlers learn to ignore.
  const stamp = (post: Post) => post.updated ?? post.date;
  const newest = (list: Post[]) => list.reduce<string | undefined>(
    (latest, post) => (latest === undefined || stamp(post) > latest ? stamp(post) : latest), undefined);
  const newestPost = newest(posts);
  const entries: { path: string; lastmod?: string }[] = [];
  for (const channel of Object.values(channels)) {
    if (channel.path.includes('#') || channel.path === channels.memos.path) continue;
    const lastmod = channel === channels.home || channel === channels.blog ? newestPost : undefined;
    entries.push({ path: channel.path, lastmod });
  }
  const items = posts.map(post => {
    const path = `${channels.blog.path}/${post.slug}`;
    entries.push({ path, lastmod: post.updated ?? post.date });
    const link = url(path);
    return `<item><title>${escape(post.title)}</title><link>${link}</link><guid>${link}</guid>\n<pubDate>${new Date(post.date).toUTCString()}</pubDate><description>${escape(post.excerpt)}</description></item>`;
  });
  for (const tag of new Set(posts.flatMap(post => post.tags)))
    entries.push({ path: tagPath(tag), lastmod: newest(posts.filter(post => post.tags.includes(tag))) });
  for (const path of extraPaths) {
    if (path === channels.memos.path) continue;
    entries.push({ path });
  }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>';
  const sitemap = new URL('/sitemap.xml', origin).href;
  return new Map([
    ['rss.xml', `${xml}\n<rss version="2.0"><channel><title>Kohsruhe</title><link>${url(channels.blog.path)}</link>\n<description>Kohsruhe Blog</description>\n${items.join('\n')}\n</channel></rss>`],
    ['sitemap.xml', `${xml}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(({ path, lastmod }) => `<url><loc>${url(path)}</loc>${lastmod === undefined ? '' : `<lastmod>${lastmod}</lastmod>`}</url>`).join('\n')}\n</urlset>`],
    // SITE_URL is the single source for every absolute address (ADR-006); robots.txt is an asset
    // emitted with the feeds, not a static file under public/, so a release build cannot inherit a
    // stale domain.
    ['robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`],
  ]);
}

export function blog(root: string, extraPaths: string[] = []): Plugin {
  let catalog: ReturnType<typeof readBlog>;
  let xml: Map<string, string>;
  let build = false;
  let ssr = false;
  let base = '/';
  let searchAsset = '';
  let searchSource = '';
  return {
    name: 'public-blog',
    configResolved(config) {
      build = config.command === 'build' && !config.build.ssr;
      ssr = !!config.build.ssr;
      base = config.base;
    },
    async buildStart() {
      catalog = readBlog(root);
      searchSource = JSON.stringify(Object.fromEntries(catalog.search));
      const digest = createHash('sha256').update(searchSource).digest('hex').slice(0, 16);
      searchAsset = `blog-search-${digest}.json`;
      if (!ssr) await renderDiagrams(catalog.diagrams, catalog.images);
      xml = feeds(catalog.posts, extraPaths);
      if (!build) return;
      for (const [fileName, source] of [...catalog.images, ...xml])
        this.emitFile({ type: 'asset', fileName, source });
      this.emitFile({ type: 'asset', fileName: searchAsset, source: searchSource });
    },
    configureServer(server) {
      server.watcher.add(root);
      server.watcher.on('all', (_, path) => {
        if (path.startsWith(`${root}/`)) void server.restart();
      });
      server.middlewares.use((req, res, next) => {
        const pathname = new URL(req.url ?? '/', 'http://vite.local').pathname;
        const basePath = new URL(base, 'http://vite.local').pathname;
        const url = (pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname).replace(/^\/+/, '');
        if (url === searchAsset) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          return res.end(searchSource);
        }
        if (url && xml.has(url)) {
          res.setHeader('Content-Type', url.endsWith('.txt')
            ? 'text/plain; charset=utf-8'
            : 'application/xml; charset=utf-8');
          return res.end(xml.get(url));
        }
        const image = url && catalog.images.get(url);
        if (!image) return next();
        const type = url.split('.').pop()?.toLowerCase().replace(/^jpg$/, 'jpeg');
        res.setHeader('Content-Type', type === 'svg' ? 'image/svg+xml' : `image/${type}`);
        res.end(image);
      });
    },
    resolveId(id) {
      if (id === 'virtual:blog' || id === 'virtual:blog-search' || id.startsWith('virtual:blog/')) return `\0${id}`;
    },
    load(id) {
      if (id === '\0virtual:blog-search')
        return `const searchUrl = import.meta.env.BASE_URL + ${JSON.stringify(searchAsset)};
export async function loadBlogSearch() {
  const response = await fetch(searchUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error(\`Blog search index request failed: \${response.status}\`);
  const data = await response.json();
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new Error('Invalid Blog search index');
  const index = {};
  for (const [slug, body] of Object.entries(data)) {
    if (typeof body !== 'string') throw new Error('Invalid Blog search index entry');
    index[slug] = body;
  }
  return index;
}`;
      if (id === '\0virtual:blog') {
        const entries = catalog.posts.map(post =>
          `{ ...${JSON.stringify(post)}, load: () => import("virtual:blog/${post.slug}") }`);
        return `export const posts = [${entries.join(',')}];`;
      }
      if (id.startsWith('\0virtual:blog/')) {
        const body = catalog.bodies.get(id.slice('\0virtual:blog/'.length));
        if (body === undefined) throw new Error('Unknown public post');
        return `export default ${JSON.stringify(body)};`;
      }
    },
  };
}
