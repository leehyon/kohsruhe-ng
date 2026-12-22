/** What the Media page lists, kind by kind. Add entries here as they are confirmed; Anime is not kept here. */
export type MediaKind = 'book' | 'movie' | 'series' | 'game';

type MediaTitle = {
  name: string;
  releaseYear?: string;
  lang?: string;
};

type BookProgress =
  | { status: 'Reading' | 'Dropped'; finishedOn?: never }
  | { status: 'Finished'; finishedOn: string };

type GameProgress =
  | { status: 'Playing' | 'Paused' | 'Dropped'; finishedOn?: never }
  | { status: 'Finished'; finishedOn?: string };

type MediaLists = {
  book: (MediaTitle & { author: string; progress?: BookProgress })[];
  movie: (MediaTitle & { director: string; watchedOn?: string })[];
  series: (MediaTitle & { season: number | 'whole' | null; watchedOn?: string })[];
  game: (MediaTitle & { studio: string; progress?: GameProgress })[];
};

export const MEDIA_KINDS: MediaKind[] = ['book', 'movie', 'series', 'game'];

export const media: MediaLists = {
  book: [],
  movie: [],
  series: [],
  game: [],
};
