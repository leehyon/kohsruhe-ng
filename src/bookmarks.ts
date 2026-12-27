import { BOOKMARK_DATA } from './bookmarks-data';

interface BookmarkEntry {
  date: string;
  title: string;
  url: string;
  tldr: string;
}

export const BOOKMARKS: readonly BookmarkEntry[] = BOOKMARK_DATA;

export function hostOf(url: string) {
  return new URL(url).hostname.replace(/^www\./, '');
}

// Anchor ids follow the URL instead of the list position, so inserting a new bookmark
// never redirects an older #bookmark-* link to a different entry.
export function bookmarkId(url: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < url.length; index++) {
    hash ^= url.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `bookmark-${(hash >>> 0).toString(36)}`;
}
