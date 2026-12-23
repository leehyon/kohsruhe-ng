import { join } from 'node:path';
import type { Plugin } from 'vite';
import { GAME_PLATFORMS } from '../src/media';
import type { BookFormat, GameCompletion, MediaKind, MediaLists, MediaStatus } from '../src/media';
import { readYaml } from './yaml';

const files: Record<MediaKind, string> = {
  book: 'media/books.yaml',
  movie: 'media/movies.yaml',
  series: 'media/series.yaml',
  game: 'media/games.yaml',
};

const common = [
  'id', 'title', 'originalTitle', 'releaseYear', 'status',
  'startedAt', 'completedAt', 'rating', 'review', 'genres', 'cover', 'url',
];

const allowed: Record<MediaKind, string[]> = {
  book: [...common, 'author', 'translator', 'format', 'progress', 'isbn'],
  movie: [...common, 'director', 'platform'],
  series: [...common, 'language', 'season', 'episode', 'totalEpisodes', 'platform'],
  game: [...common, 'developer', 'platform', 'playtimeHours', 'completion'],
};

const statuses: MediaStatus[] = ['wishlist', 'in_progress', 'completed', 'on_hold', 'dropped'];
const formats: BookFormat[] = ['physical', 'ebook', 'audiobook'];
const completions: GameCompletion[] = ['main_story', 'full_completion', 'all_achievements', 'personal_goal'];

function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value === value.trim();
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function date(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !value.startsWith('0000-')
    && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

function completionDate(value: unknown): value is string {
  return date(value)
    || (typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) && date(`${value}-01`));
}

function integerIn(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function httpUrl(value: unknown): boolean {
  if (!text(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password;
  } catch {
    return false;
  }
}

function coverUrl(value: unknown): boolean {
  if (!text(value) || !/^https:\/\/images\.kohsruhe\.com\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === 'https://images.kohsruhe.com'
      && !url.username && !url.password && url.pathname.length > 1;
  } catch {
    return false;
  }
}

function validateEntry(value: Record<string, unknown>, kind: MediaKind, label: string, ids: Map<string, string>) {
  const {
    id, title, originalTitle, releaseYear, status, startedAt, completedAt,
    rating, review, genres, cover, url,
  } = value;

  if (!text(id)) throw new Error(`${label}: id is required`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
    throw new Error(`${label}: id must use lowercase letters, digits and single hyphens`);
  if (ids.has(id))
    throw new Error(`${label}: duplicate id ${id} (first defined at ${ids.get(id)})`);
  ids.set(id, label);

  if (!text(title)) throw new Error(`${label}: title must be nonempty text`);
  if (originalTitle !== undefined && !text(originalTitle))
    throw new Error(`${label}: originalTitle must be nonempty text`);
  if (releaseYear !== undefined && !integerIn(releaseYear, 1000, 9999))
    throw new Error(`${label}: releaseYear must be a four-digit integer`);
  if (status !== undefined && (typeof status !== 'string' || !statuses.includes(status as MediaStatus)))
    throw new Error(`${label}: status must be wishlist, in_progress, completed, on_hold or dropped`);
  if (startedAt !== undefined && !date(startedAt))
    throw new Error(`${label}: startedAt must be a YYYY-MM-DD date`);
  if (completedAt !== undefined && !completionDate(completedAt))
    throw new Error(`${label}: completedAt must be a YYYY-MM or YYYY-MM-DD date`);
  if (completedAt !== undefined && status !== 'completed')
    throw new Error(`${label}: completedAt is only allowed when status is completed`);
  if (startedAt !== undefined && completedAt !== undefined
    && (completedAt.length === 7 ? completedAt < startedAt.slice(0, 7) : completedAt < startedAt))
    throw new Error(`${label}: completedAt must not be earlier than startedAt`);
  if (rating !== undefined && !integerIn(rating, 1, 5))
    throw new Error(`${label}: rating must be an integer from 1 to 5`);
  if (review !== undefined && (typeof review !== 'string' || !review.trim()))
    throw new Error(`${label}: review must be nonempty text`);
  if (genres !== undefined) {
    if (!Array.isArray(genres) || !genres.every(text) || new Set(genres).size !== genres.length)
      throw new Error(`${label}: genres must be unique nonempty strings`);
  }
  if (cover !== undefined && !coverUrl(cover))
    throw new Error(`${label}: cover must be an https://images.kohsruhe.com/ URL`);
  if (url !== undefined && !httpUrl(url))
    throw new Error(`${label}: url must be an http(s) URL`);

  if (kind === 'book') {
    if (value.author !== undefined && !text(value.author))
      throw new Error(`${label}: author must be nonempty text`);
    if (value.translator !== undefined && !text(value.translator))
      throw new Error(`${label}: translator must be nonempty text`);
    if (value.format !== undefined
      && (typeof value.format !== 'string' || !formats.includes(value.format as BookFormat)))
      throw new Error(`${label}: format must be physical, ebook or audiobook`);
    if (value.progress !== undefined && !integerIn(value.progress, 0, 100))
      throw new Error(`${label}: progress must be an integer from 0 to 100`);
    if (value.isbn !== undefined && !text(value.isbn))
      throw new Error(`${label}: isbn must be a nonempty string`);
  } else if (kind === 'movie') {
    if (value.director !== undefined && !text(value.director))
      throw new Error(`${label}: director must be nonempty text`);
    if (value.platform !== undefined && !text(value.platform))
      throw new Error(`${label}: platform must be nonempty text`);
  } else if (kind === 'series') {
    if (value.language !== undefined && !text(value.language))
      throw new Error(`${label}: language must be nonempty text`);
    if (value.season !== undefined
      && !(value.season === 'whole' || integerIn(value.season, 1)))
      throw new Error(`${label}: season must be a positive integer or whole`);
    if (value.episode !== undefined && !integerIn(value.episode, 1))
      throw new Error(`${label}: episode must be a positive integer`);
    if (value.totalEpisodes !== undefined && !integerIn(value.totalEpisodes, 1))
      throw new Error(`${label}: totalEpisodes must be a positive integer`);
    if (value.episode !== undefined && value.totalEpisodes !== undefined
      && (value.episode as number) > (value.totalEpisodes as number))
      throw new Error(`${label}: episode must not exceed totalEpisodes`);
    if (value.platform !== undefined && !text(value.platform))
      throw new Error(`${label}: platform must be nonempty text`);
  } else {
    if (value.developer !== undefined && !text(value.developer))
      throw new Error(`${label}: developer must be nonempty text`);
    if (value.platform !== undefined
      && !GAME_PLATFORMS.some(platform => platform === value.platform))
      throw new Error(`${label}: platform must be ${GAME_PLATFORMS.slice(0, -1).join(', ')} or ${GAME_PLATFORMS.at(-1)}`);
    if (value.playtimeHours !== undefined
      && (typeof value.playtimeHours !== 'number' || !Number.isFinite(value.playtimeHours) || value.playtimeHours < 0))
      throw new Error(`${label}: playtimeHours must be a non-negative finite number`);
    if (value.completion !== undefined
      && (typeof value.completion !== 'string' || !completions.includes(value.completion as GameCompletion)))
      throw new Error(`${label}: completion must be main_story, full_completion, all_achievements or personal_goal`);
  }
}

function readEntries(root: string, kind: MediaKind, ids: Map<string, string>): unknown[] {
  const file = files[kind];
  const data = readYaml(join(root, file), file);
  if (!Array.isArray(data)) throw new Error(`${file}: expected a list`);
  return data.map((value, index) => {
    const label = `${file}: entry ${index + 1}`;
    if (!record(value)) throw new Error(`${label}: expected a mapping`);
    const unknown = Object.keys(value).find(key => !allowed[kind].includes(key));
    if (unknown) throw new Error(`${label}: unknown field ${unknown}`);
    validateEntry(value, kind, label, ids);
    return value;
  });
}

/** Read the four Media lists in book, movie, series, game order. */
export function readMedia(root: string): MediaLists {
  const ids = new Map<string, string>();
  return {
    book: readEntries(root, 'book', ids) as MediaLists['book'],
    movie: readEntries(root, 'movie', ids) as MediaLists['movie'],
    series: readEntries(root, 'series', ids) as MediaLists['series'],
    game: readEntries(root, 'game', ids) as MediaLists['game'],
  };
}

export function media(root: string): Plugin {
  const lists = readMedia(root);
  return {
    name: 'public-media',
    resolveId(id) {
      if (id === 'virtual:media') return `\0${id}`;
    },
    load(id) {
      if (id === '\0virtual:media') return `export const media = ${JSON.stringify(lists)};`;
    },
  };
}
