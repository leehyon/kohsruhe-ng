import { tagPath } from './post';
import { channels } from './site';

export interface PhotoEntry {
  file: string;
  caption: string;
  tags: string[];
  album: string;
  albumPath: string;
}

export interface Album {
  path: string;
  title: string;
  description?: string;
  photos: PhotoEntry[];
}

export function photoTags(albums: Album[]) {
  const tags = new Map<string, number>();
  for (const album of albums) {
    for (const photo of album.photos) {
      for (const tag of photo.tags) tags.set(tag, (tags.get(tag) ?? 0) + 1);
    }
  }
  return [...tags].map(([tag, count]) => ({ tag, count, path: tagPath(tag, channels.photos.path) }));
}
