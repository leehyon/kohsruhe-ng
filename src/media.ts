/** What the Media page lists, kind by kind. Anime is not kept here. */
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
  book: [
    { name: '福格行为模型', author: 'B.J.福格' },
    { name: '静寂工人：码头日与夜', author: '魏明毅' },
    { name: '我的职业是小说家', author: '村上春树' },
    { name: '悉达多', author: '赫尔曼·黑塞' },
    { name: '洞穴奇案', author: '彼得·萨伯' },
  ],
  movie: [
    { name: '爱情神话', director: '邵艺辉', releaseYear: '2021' },
    { name: '步履不停', director: '是枝裕和', releaseYear: '2008' },
    { name: '偶然与想象', director: '滨口龙介', releaseYear: '2021' },
    { name: '社交网络', director: '大卫·芬奇', releaseYear: '2010' },
    { name: '天堂电影院', director: '朱塞佩·托纳多雷', releaseYear: '1988' },
  ],
  series: [
    { name: '请回答1988', season: 'whole', releaseYear: '2015' },
    { name: '硅谷', season: null, releaseYear: '2014' },
    { name: '非自然死亡', season: 'whole', releaseYear: '2018' },
    { name: '西部世界', season: null, releaseYear: '2016' },
    { name: '琅琊榜', season: 'whole', releaseYear: '2015' },
  ],
  game: [
    { name: 'Factorio', studio: 'Wube Software', releaseYear: '2013' },
    { name: 'Disco Elysium', studio: 'ZA/UM', releaseYear: '2019' },
    { name: 'Honkai: Star Rail', studio: 'miHoYo', releaseYear: '2023' },
    { name: 'To the Moon', studio: 'Freebird Games', releaseYear: '2011' },
    { name: 'Zelda: Breath of the Wild', studio: 'Nintendo', releaseYear: '2017' },
  ],
};
