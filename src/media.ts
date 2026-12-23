/** What the Media page lists, kind by kind. Entries live in content/media/*.yaml; Anime is not kept here. */
export type MediaKind = 'book' | 'movie' | 'series' | 'game';

export type MediaStatus = 'wishlist' | 'in_progress' | 'completed' | 'on_hold' | 'dropped';
export type BookFormat = 'physical' | 'ebook' | 'audiobook';
export type GameCompletion = 'main_story' | 'full_completion' | 'all_achievements' | 'personal_goal';
export const GAME_PLATFORMS = ['XSX', 'NS2', 'PS5', 'PC'] as const;
export type GamePlatform = (typeof GAME_PLATFORMS)[number];

export type MediaBase = {
  id: string;
  title: string;
  originalTitle?: string;
  releaseYear?: number;
  status?: MediaStatus;
  startedAt?: string;
  completedAt?: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  review?: string;
  genres?: string[];
  cover?: string;
  url?: string;
};

export type BookEntry = MediaBase & {
  author?: string;
  translator?: string;
  format?: BookFormat;
  progress?: number;
  isbn?: string;
};

export type MovieEntry = MediaBase & {
  director?: string;
  platform?: string;
};

export type SeriesEntry = MediaBase & {
  language?: string;
  season?: number | 'whole';
  episode?: number;
  totalEpisodes?: number;
  platform?: string;
};

export type GameEntry = MediaBase & {
  developer?: string;
  platform?: GamePlatform;
  playtimeHours?: number;
  completion?: GameCompletion;
};

export type MediaLists = {
  book: BookEntry[];
  movie: MovieEntry[];
  series: SeriesEntry[];
  game: GameEntry[];
};

export const MEDIA_KINDS: MediaKind[] = ['book', 'movie', 'series', 'game'];
