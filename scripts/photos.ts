import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { parseDocument } from 'yaml';
import { photoTags, type Album, type PhotoEntry } from '../src/photos';
import { channels } from '../src/site';

export function photos(root: string) {
  const albums = readAlbums(root);
  const tags = photoTags(albums);
  const plugin: Plugin = {
    name: 'public-photos',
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

function readAlbums(root: string): Album[] {
  const folder = join(root, 'photos');
  const albums: Album[] = [];
  for (const file of readdirSync(folder).filter(name => name.endsWith('.yaml')).sort()) {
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
      entries.push({ file: src, caption,
        tags: [...new Set<string>(tags)], album: title, albumPath: path });
    }
    albums.push({ path, title, description: description?.trim() || undefined, photos: entries });
  }
  return albums;
}
