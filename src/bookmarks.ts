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
