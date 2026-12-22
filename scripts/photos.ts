import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { parseDocument } from 'yaml';
import { photoTags, type Album, type PhotoEntry } from '../src/photos';
import { channels } from '../src/site';

export function photos(root: string) {
  const { albums, images } = readAlbums(root);
  const tags = photoTags(albums);
  let build = false;
  const plugin: Plugin = {
    name: 'public-photos',
    configResolved(config) {
      build = config.command === 'build' && !config.build.ssr;
    },
    buildStart() {
      if (!build) return;
      for (const [fileName, source] of images)
        this.emitFile({ type: 'asset', fileName, source });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0].slice(1);
        const image = url && images.get(url);
        if (!image) return next();
        const type = url.split('.').pop()?.toLowerCase().replace(/^jpg$/, 'jpeg');
        res.setHeader('Content-Type', type === 'svg' ? 'image/svg+xml' : `image/${type}`);
        res.end(image);
      });
    },
    resolveId(id) {
      if (id === 'virtual:photos') return `\0${id}`;
    },
    load(id) {
      if (id === '\0virtual:photos')
        return `export const albums = ${JSON.stringify(albums)}; export const tags = ${JSON.stringify(tags)};`;
    },
  };
  return { plugin, tags, paths: [...albums, ...tags].map(page => page.path) };
}

function readAlbums(root: string) {
  const folder = join(root, 'photos');
  const imageFolder = join(folder, 'images');
  const albums: Album[] = [];
  const images = new Map<string, Buffer>();
  for (const file of albumFiles(folder).filter(name => name.endsWith('.yaml')).sort()) {
    const slug = file.slice(0, -5);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`${file}: invalid album slug`);
    const doc = parseDocument(readFileSync(join(folder, file), 'utf8'));
    const issue = doc.errors[0] ?? doc.warnings[0];
    if (issue) throw new Error(`${file}: ${issue.message}`);
    const data = doc.toJS();
    if (data?.status === 'draft' || data?.status === 'private') continue;
    if (data?.status !== 'public') throw new Error(`${file}: expected public, draft or private status`);
    const { title, description, photos } = data;
    if (typeof title !== 'string' || !title.trim() || !Array.isArray(photos) || !photos.length)
      throw new Error(`${file}: expected a title and at least one photo`);
    if (description !== undefined && typeof description !== 'string')
      throw new Error(`${file}: expected description to be text`);
    const path = `${channels.photos.path}/${slug}`;
    const entries: PhotoEntry[] = [];
    for (const [i, photo] of photos.entries()) {
      const { file: src, caption, tags } = photo ?? {};
      const label = `${file}: photo ${i + 1}`;
      if (photo?.link !== undefined)
        throw new Error(`${label}: use file instead of link`);
      if (typeof src !== 'string' || !/^(?:\/photos\/[\w-]+\.(?:svg|png|jpe?g|webp|avif)|https:\/\/images\.kohsruhe\.com\/\S+)$/.test(src))
        throw new Error(`${label}: file must be a /photos/ image or an https://images.kohsruhe.com/ URL`);
      if (typeof caption !== 'string' || !caption.trim())
        throw new Error(`${label}: expected a caption`);
      if (!Array.isArray(tags) || !tags.every(t => typeof t === 'string' && t.trim() && t === t.trim()))
        throw new Error(`${label}: expected a list of tags`);
      if (src.startsWith('/photos/')) {
        const name = src.slice('/photos/'.length);
        const imagePath = join(imageFolder, name);
        if (!lstatSync(imageFolder, { throwIfNoEntry: false })?.isDirectory()
          || !lstatSync(imagePath, { throwIfNoEntry: false })?.isFile())
          throw new Error(`${label}: missing image ${imagePath}`);
        images.set(`photos/${name}`, readFileSync(imagePath));
      }
      entries.push({ file: src, caption,
        tags: [...new Set<string>(tags)], album: title, albumPath: path });
    }
    albums.push({ path, title, description: description?.trim() || undefined, photos: entries });
  }
  return { albums, images };
}

function albumFiles(folder: string) {
  try {
    return readdirSync(folder);
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') return [];
    throw error;
  }
}
