import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import MarkdownIt from 'markdown-it';
import type { Plugin } from 'vite';
import { parseDocument } from 'yaml';
import { kinds, type Post } from '../src/post';

function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value === value.trim();
}

export function readBlog(root: string) {
  const posts: Post[] = [];
  const bodies = new Map<string, string>();
  const images = new Map<string, Buffer>();
  const slugs = new Set<string>();
  const folder = join(root, 'posts');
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

    const md = new MarkdownIt();
    const image = md.renderer.rules.image!;
    md.renderer.rules.image = (tokens, index, options, env, renderer) => {
      const token = tokens[index];
      const name = token.attrGet('src');
      if (!name || !/^[\w-]+\.(?:png|jpe?g|webp|gif|avif)$/i.test(name))
        throw new Error(`${file}: invalid image ${name}; use a local image filename`);
      const dir = join(root, 'images', slug);
      const path = join(dir, name);
      if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()
        || !lstatSync(path, { throwIfNoEntry: false })?.isFile())
        throw new Error(`${file}: missing image ${path}`);
      const url = `blog-images/${slug}/${name}`;
      images.set(url, readFileSync(path));
      token.attrSet('src', `/${url}`);
      return image(tokens, index, options, env, renderer);
    };
    bodies.set(slug, md.render(match[2]));
    posts.push({ slug, date, title, kind, tags, excerpt });
  }
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug, 'en'));
  return { posts, bodies, images };
}

export function blog(root: string): Plugin {
  let catalog: ReturnType<typeof readBlog>;
  let build = false;
  return {
    name: 'public-blog',
    configResolved(config) {
      build = config.command === 'build' && !config.build.ssr;
    },
    buildStart() {
      catalog = readBlog(root);
      if (!build) return;
      for (const [fileName, source] of catalog.images)
        this.emitFile({ type: 'asset', fileName, source });
    },
    configureServer(server) {
      server.watcher.add(root);
      server.watcher.on('all', (_, path) => {
        if (path.startsWith(`${root}/`)) void server.restart();
      });
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0].slice(1);
        const image = url && catalog.images.get(url);
        if (!image) return next();
        res.setHeader('Content-Type', `image/${url.split('.').pop()?.toLowerCase().replace(/^jpg$/, 'jpeg')}`);
        res.end(image);
      });
    },
    resolveId(id) {
      if (id === 'virtual:blog' || id.startsWith('virtual:blog/')) return `\0${id}`;
    },
    load(id) {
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
