import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import hljs from 'highlight.js';
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import type { Plugin } from 'vite';
import { parseDocument } from 'yaml';
import { kinds, tagPath, type Post, type Story } from '../src/post';
import { channels } from '../src/site';

function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value === value.trim();
}

function decorateCode(md: MarkdownIt) {
  for (const rule of ['fence', 'code_block'] as const) {
    const render = md.renderer.rules[rule]!;
    md.renderer.rules[rule] = (tokens, index, options, env, renderer) => {
      const language = md.utils.unescapeAll(tokens[index].info).trim().split(/\s+/, 1)[0];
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
    const { slug, date, title, kind, tags, excerpt } = data;
    if (!text(slug) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
      throw new Error(`${file}: invalid slug`);
    if (slugs.has(slug)) throw new Error(`${file}: duplicate slug ${slug}`);
    slugs.add(slug);
    if (data.status !== 'public') continue;

    if (!text(date) || !/^\d{4}-\d{2}-\d{2}$/.test(date)
      || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
      throw new Error(`${file}: invalid date (expected YYYY-MM-DD)`);
    if (!text(title) || !text(excerpt) || !match[2].trim())
      throw new Error(`${file}: title, excerpt and body must be nonempty`);
    if (!kinds.includes(kind)) throw new Error(`${file}: invalid kind`);
    if (!Array.isArray(tags) || !tags.every(text)) throw new Error(`${file}: invalid tags`);

    const md = new MarkdownIt({
      highlight(code, language) {
        return language && hljs.getLanguage(language)
          ? hljs.highlight(code, { language, ignoreIllegals: true }).value
          : '';
      },
    }).use(footnote);
    decorateCode(md);
    const image = md.renderer.rules.image!;
    md.renderer.rules.image = (tokens, index, options, env, renderer) => {
      const token = tokens[index];
      const src = token.attrGet('src');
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
      images.set(url, readFileSync(path));
      token.attrSet('src', `/${url}`);
      return image(tokens, index, options, env, renderer);
    };
    const env = {};
    const tokens = md.parse(match[2], env);
    const headings: Story['headings'] = [];
    const words: string[] = [];
    for (const [i, token] of tokens.entries()) {
      if (token.type === 'code_block' || token.type === 'fence') words.push(token.content);
      if (token.type !== 'inline') continue;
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
    posts.push({ slug, date, title, kind, tags: [...new Set<string>(tags)], excerpt });
  }
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug, 'en'));
  return { posts, bodies, images, search };
}

function feeds(posts: Post[], extraPaths: string[]) {
  const origin = new URL(process.env.SITE_URL ?? 'http://127.0.0.1:4173');
  if (!['https:', 'http:'].includes(origin.protocol) || origin.href !== `${origin.origin}/`)
    throw new Error('SITE_URL must be an HTTP(S) origin without credentials, path, query or hash');
  const escape = new MarkdownIt().utils.escapeHtml;
  const url = (path: string) => escape(new URL(path, origin).href);
  const paths = Object.values(channels).map(channel => channel.path).filter(path => !path.includes('#'));
  const items = posts.map(post => {
    const path = `${channels.blog.path}/${post.slug}`;
    paths.push(path);
    const link = url(path);
    return `<item><title>${escape(post.title)}</title><link>${link}</link><guid>${link}</guid>
<pubDate>${new Date(post.date).toUTCString()}</pubDate><description>${escape(post.excerpt)}</description></item>`;
  });
  for (const tag of new Set(posts.flatMap(post => post.tags))) paths.push(tagPath(tag));
  paths.push(...extraPaths);
  const xml = '<?xml version="1.0" encoding="UTF-8"?>';
  return new Map([
    ['rss.xml', `${xml}
<rss version="2.0"><channel><title>Kohsruhe</title><link>${url(channels.blog.path)}</link>
<description>Kohsruhe · Weekly, Essays &amp; Notes</description>
${items.join('\n')}
</channel></rss>`],
    ['sitemap.xml', `${xml}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `<url><loc>${url(path)}</loc></url>`).join('\n')}
</urlset>`],
  ]);
}

export function blog(root: string, extraPaths: string[] = []): Plugin {
  let catalog: ReturnType<typeof readBlog>;
  let xml: Map<string, string>;
  let build = false;
  return {
    name: 'public-blog',
    configResolved(config) {
      build = config.command === 'build' && !config.build.ssr;
    },
    buildStart() {
      catalog = readBlog(root);
      xml = feeds(catalog.posts, extraPaths);
      if (!build) return;
      for (const [fileName, source] of [...catalog.images, ...xml])
        this.emitFile({ type: 'asset', fileName, source });
    },
    configureServer(server) {
      server.watcher.add(root);
      server.watcher.on('all', (_, path) => {
        if (path.startsWith(`${root}/`)) void server.restart();
      });
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0].slice(1);
        if (url && xml.has(url)) {
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          return res.end(xml.get(url));
        }
        const image = url && catalog.images.get(url);
        if (!image) return next();
        res.setHeader('Content-Type', `image/${url.split('.').pop()?.toLowerCase().replace(/^jpg$/, 'jpeg')}`);
        res.end(image);
      });
    },
    resolveId(id) {
      if (id === 'virtual:blog' || id === 'virtual:blog-search' || id.startsWith('virtual:blog/')) return `\0${id}`;
    },
    load(id) {
      if (id === '\0virtual:blog-search')
        return `export default ${JSON.stringify(Object.fromEntries(catalog.search))};`;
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
