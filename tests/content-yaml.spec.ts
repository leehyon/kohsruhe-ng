import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { build, createServer } from 'vite';
import { lab, readLab } from '../scripts/lab';
import { media, readMedia } from '../scripts/media';

function writeContent(root: string, files: Record<string, string>) {
  for (const [name, source] of Object.entries(files)) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
}

const emptyMedia = {
  'media/books.yaml': '[]\n',
  'media/movies.yaml': '[]\n',
  'media/series.yaml': '[]\n',
  'media/games.yaml': '[]\n',
};

test('reads empty Lab and Media YAML lists without adding entries', async ({}, info) => {
  const root = info.outputPath('content-yaml-empty');
  try {
    writeContent(root, { 'lab/projects.yaml': '{}\n', ...emptyMedia });
    expect(readLab(root)).toEqual({});
    expect(readMedia(root)).toEqual({ book: [], movie: [], series: [], game: [] });

    writeContent(root, { 'lab/projects.yaml': 'Tools: []\n' });
    expect(readLab(root)).toEqual({ Tools: [] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('preserves Lab group and entry order and validates optional fields', async ({}, info) => {
  const root = info.outputPath('content-yaml-lab-order');
  try {
    writeContent(root, {
      'lab/projects.yaml': [
        'Writing:',
        '  - name: First',
        '    desc: One',
        'Tools:',
        '  - name: Second',
        '    desc: Two',
        '  - name: Third',
        '    desc: Three',
        '    link: https://example.test/third',
        '',
      ].join('\n'),
    });
    const groups = readLab(root);
    expect(Object.keys(groups)).toEqual(['Writing', 'Tools']);
    expect(groups.Writing?.map(entry => entry.name)).toEqual(['First']);
    expect(groups.Tools?.map(entry => entry.name)).toEqual(['Second', 'Third']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('preserves a Lab group named __proto__ through the virtual module', async ({}, info) => {
  const root = info.outputPath('content-yaml-lab-proto');
  try {
    writeContent(root, {
      'lab/projects.yaml': '__proto__:\n  - name: Project\n    desc: Description\n',
      'main.js': "export { lab } from 'virtual:lab';\n",
    });
    expect(Object.keys(readLab(root))).toEqual(['__proto__']);

    const server = await createServer({
      configFile: false, plugins: [lab(root)], logLevel: 'silent',
      server: { middlewareMode: true, hmr: false },
    });
    try {
      const { lab: groups } = await server.ssrLoadModule('virtual:lab');
      expect(Object.keys(groups)).toEqual(['__proto__']);
      expect(groups.__proto__[0].name).toBe('Project');
    } finally {
      await server.close();
    }

    const result = await build({
      root, configFile: false, plugins: [lab(root)], logLevel: 'silent',
      build: { write: false, lib: { entry: join(root, 'main.js'), formats: ['es'] } },
    });
    const outputs = Array.isArray(result) ? result : [result];
    if (outputs.length !== 1 || !('output' in outputs[0])) throw new Error('Expected a single Vite build');
    const chunk = outputs[0].output.find(file => file.type === 'chunk' && file.isEntry);
    if (!chunk || chunk.type !== 'chunk') throw new Error('Missing entry chunk');
    const { lab: groups } = await import(`data:text/javascript;base64,${Buffer.from(chunk.code).toString('base64')}`);
    expect(Object.keys(groups)).toEqual(['__proto__']);
    expect(groups.__proto__[0].name).toBe('Project');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('reads minimal Media entries, list order, multiline reviews and valid optional fields', async ({}, info) => {
  const root = info.outputPath('content-yaml-media-valid');
  try {
    writeContent(root, {
      'media/books.yaml': [
        '- id: minimal-book',
        '  title: Minimal Book',
        '- id: detailed-book',
        '  title: Detailed Book',
        '  originalTitle: Original Book',
        '  releaseYear: 2024',
        '  status: completed',
        '  startedAt: 2026-01-01',
        '  completedAt: 2026-01-02',
        '  rating: 5',
        '  review: |-',
        '    First line.',
        '    Second line.',
        '  genres: [fiction, favorite]',
        '  cover: https://images.kohsruhe.com/media/detailed.webp',
        '  url: https://example.org/books/detailed',
        '  author: Author Name',
        '  translator: Translator Name',
        '  format: audiobook',
        '  progress: 100',
        '  isbn: "9780000000000"',
        '',
      ].join('\n'),
      'media/movies.yaml': [
        '- id: minimal-movie',
        '  title: Minimal Movie',
        '- id: wish-movie',
        '  title: Wish Movie',
        '  status: wishlist',
        '  director: Director Name',
        '  platform: Cinema',
        '',
      ].join('\n'),
      'media/series.yaml': [
        '- id: whole-series',
        '  title: Whole Series',
        '  language: Korean',
        '  season: whole',
        '  status: completed',
        '  startedAt: 2026-02-18',
        '  completedAt: 2026-02',
        '  episode: 10',
        '  totalEpisodes: 10',
        '  platform: Streaming',
        '- id: unknown-series',
        '  title: Unknown Series',
        '',
      ].join('\n'),
      'media/games.yaml': [
        '- id: game-one',
        '  title: Game One',
        '  originalTitle: Game Original',
        '  status: in_progress',
        '  startedAt: 2026-03-01',
        '  rating: 4',
        '  review: |',
        '    Game line one.',
        '    Game line two.',
        '  genres: []',
        '  developer: Developer Name',
        '  platform: XSX',
        '  playtimeHours: 12.5',
        '  completion: full_completion',
        '- id: completed-game',
        '  title: Completed Game',
        '  status: completed',
        '  platform: NS2',
        '  playtimeHours: 0',
        '  completion: personal_goal',
        '- id: ps5-game',
        '  title: PS5 Game',
        '  platform: PS5',
        '- id: pc-game',
        '  title: PC Game',
        '  platform: PC',
        '',
      ].join('\n'),
    });

    const lists = readMedia(root);
    expect(Object.keys(lists)).toEqual(['book', 'movie', 'series', 'game']);
    expect(lists.book.map(entry => entry.title)).toEqual(['Minimal Book', 'Detailed Book']);
    expect(lists.movie.map(entry => entry.title)).toEqual(['Minimal Movie', 'Wish Movie']);
    expect(lists.series.map(entry => entry.title)).toEqual(['Whole Series', 'Unknown Series']);
    expect(lists.game.map(entry => entry.title)).toEqual(['Game One', 'Completed Game', 'PS5 Game', 'PC Game']);
    expect(lists).toEqual({
      book: [
        { id: 'minimal-book', title: 'Minimal Book' },
        {
          id: 'detailed-book',
          title: 'Detailed Book',
          originalTitle: 'Original Book',
          releaseYear: 2024,
          status: 'completed',
          startedAt: '2026-01-01',
          completedAt: '2026-01-02',
          rating: 5,
          review: 'First line.\nSecond line.',
          genres: ['fiction', 'favorite'],
          cover: 'https://images.kohsruhe.com/media/detailed.webp',
          url: 'https://example.org/books/detailed',
          author: 'Author Name',
          translator: 'Translator Name',
          format: 'audiobook',
          progress: 100,
          isbn: '9780000000000',
        },
      ],
      movie: [
        { id: 'minimal-movie', title: 'Minimal Movie' },
        { id: 'wish-movie', title: 'Wish Movie', status: 'wishlist', director: 'Director Name', platform: 'Cinema' },
      ],
      series: [
        {
          id: 'whole-series',
          title: 'Whole Series',
          language: 'Korean',
          season: 'whole',
          status: 'completed',
          startedAt: '2026-02-18',
          completedAt: '2026-02',
          episode: 10,
          totalEpisodes: 10,
          platform: 'Streaming',
        },
        { id: 'unknown-series', title: 'Unknown Series' },
      ],
      game: [
        {
          id: 'game-one',
          title: 'Game One',
          originalTitle: 'Game Original',
          status: 'in_progress',
          startedAt: '2026-03-01',
          rating: 4,
          review: 'Game line one.\nGame line two.\n',
          genres: [],
          developer: 'Developer Name',
          platform: 'XSX',
          playtimeHours: 12.5,
          completion: 'full_completion',
        },
        {
          id: 'completed-game',
          title: 'Completed Game',
          status: 'completed',
          platform: 'NS2',
          playtimeHours: 0,
          completion: 'personal_goal',
        },
        { id: 'ps5-game', title: 'PS5 Game', platform: 'PS5' },
        { id: 'pc-game', title: 'PC Game', platform: 'PC' },
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('rejects duplicate Media ids across files and points to the first definition', async ({}, info) => {
  const root = info.outputPath('content-yaml-media-duplicates');
  try {
    writeContent(root, {
      ...emptyMedia,
      'media/books.yaml': '- id: shared-id\n  title: First Book\n',
      'media/movies.yaml': '- id: shared-id\n  title: Duplicate Movie\n',
    });
    const crossFile = 'media/movies.yaml: entry 1: duplicate id shared-id (first defined at media/books.yaml: entry 1)';
    expect(() => readMedia(root)).toThrow(crossFile);
    expect(() => media(root)).toThrow(crossFile);

    writeContent(root, {
      ...emptyMedia,
      'media/books.yaml': '- id: repeat\n  title: First\n- id: repeat\n  title: Second\n',
    });
    const sameFile = 'media/books.yaml: entry 2: duplicate id repeat (first defined at media/books.yaml: entry 1)';
    expect(() => readMedia(root)).toThrow(sameFile);
    expect(() => media(root)).toThrow(sameFile);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('rejects invalid YAML and invalid Lab fields with the file and entry', async ({}, info) => {
  const root = info.outputPath('content-yaml-invalid-lab');
  const base = {
    'lab/projects.yaml': 'Tools:\n  - name: Project\n    desc: Description\n',
    ...emptyMedia,
  };
  try {
    const labCases: [string, string | RegExp][] = [
      ['Tools:\n  - name: [broken\n', /^lab\/projects\.yaml:\d+:\d+: /],
      ['- name: Project\n', 'lab/projects.yaml: expected a mapping of groups to project lists'],
      ['Tools: Project\n', 'lab/projects.yaml: group Tools: expected a list of projects'],
      ['Tools:\n  - name: Only\n', 'lab/projects.yaml: group Tools entry 1: desc must be nonempty text'],
      ['Tools:\n  - name: Project\n    desc: Description\n    url: https://example.test\n',
        'lab/projects.yaml: group Tools entry 1: unknown field url'],
      ['Tools:\n  - name: Project\n    desc: Description\n    link: ftp://example.test\n',
        'lab/projects.yaml: group Tools entry 1: link must be an http(s) URL'],
    ];
    for (const [source, message] of labCases) {
      writeContent(root, { ...base, 'lab/projects.yaml': source });
      expect(() => readLab(root), source).toThrow(message);
      expect(() => lab(root), source).toThrow(message);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('rejects invalid Media YAML, values and status combinations with the file and entry', async ({}, info) => {
  const root = info.outputPath('content-yaml-invalid-media');
  try {
    const mediaCases: [string, string, string | RegExp][] = [
      ['media/movies.yaml', '- id: movie\n  title: [broken\n', /^media\/movies\.yaml:\d+:\d+: /],
      ['media/movies.yaml', 'id: movie\n', 'media/movies.yaml: expected a list'],
      ['media/movies.yaml', '- title: Movie\n', 'media/movies.yaml: entry 1: id is required'],
      ['media/movies.yaml', '- id: Bad_ID\n  title: Movie\n',
        'media/movies.yaml: entry 1: id must use lowercase letters, digits and single hyphens'],
      ['media/movies.yaml', '- id: movie\n', 'media/movies.yaml: entry 1: title must be nonempty text'],
      ['media/movies.yaml', '- id: movie\n  title: " "\n', 'media/movies.yaml: entry 1: title must be nonempty text'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  name: Legacy\n',
        'media/movies.yaml: entry 1: unknown field name'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  watchedOn: 2026-01-01\n',
        'media/movies.yaml: entry 1: unknown field watchedOn'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  rewatchCount: 2\n',
        'media/movies.yaml: entry 1: unknown field rewatchCount'],
      ['media/games.yaml', '- id: game\n  title: Game\n  studio: Studio\n',
        'media/games.yaml: entry 1: unknown field studio'],
      ['media/games.yaml', '- id: game\n  title: Game\n  genre: rpg\n',
        'media/games.yaml: entry 1: unknown field genre'],
      ['media/games.yaml', '- id: game\n  title: Game\n  progress:\n    status: Playing\n',
        'media/games.yaml: entry 1: unknown field progress'],
      ['media/games.yaml', '- id: game\n  title: Game\n  platform: Xbox\n',
        'media/games.yaml: entry 1: platform must be XSX, NS2, PS5 or PC'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  releaseYear: "2024"\n',
        'media/movies.yaml: entry 1: releaseYear must be a four-digit integer'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  releaseYear: 999\n',
        'media/movies.yaml: entry 1: releaseYear must be a four-digit integer'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  lang: en\n',
        'media/movies.yaml: entry 1: unknown field lang'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  originalLang: ko\n',
        'media/movies.yaml: entry 1: unknown field originalLang'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  status: finished\n',
        'media/movies.yaml: entry 1: status must be wishlist, in_progress, completed, on_hold or dropped'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  startedAt: 2026-02-30\n',
        'media/movies.yaml: entry 1: startedAt must be a YYYY-MM-DD date'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  status: completed\n  completedAt: 2026-13-01\n',
        'media/movies.yaml: entry 1: completedAt must be a YYYY-MM or YYYY-MM-DD date'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  status: completed\n  completedAt: 2026-13\n',
        'media/movies.yaml: entry 1: completedAt must be a YYYY-MM or YYYY-MM-DD date'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  status: in_progress\n  completedAt: 2026-01-02\n',
        'media/movies.yaml: entry 1: completedAt is only allowed when status is completed'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  completedAt: 2026-01-02\n',
        'media/movies.yaml: entry 1: completedAt is only allowed when status is completed'],
      ['media/movies.yaml',
        '- id: movie\n  title: Movie\n  status: completed\n  startedAt: 2026-01-03\n  completedAt: 2026-01-02\n',
        'media/movies.yaml: entry 1: completedAt must not be earlier than startedAt'],
      ['media/movies.yaml',
        '- id: movie\n  title: Movie\n  status: completed\n  startedAt: 2026-02-01\n  completedAt: 2026-01\n',
        'media/movies.yaml: entry 1: completedAt must not be earlier than startedAt'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  rating: 6\n',
        'media/movies.yaml: entry 1: rating must be an integer from 1 to 5'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  rating: 4.5\n',
        'media/movies.yaml: entry 1: rating must be an integer from 1 to 5'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  review: "  "\n',
        'media/movies.yaml: entry 1: review must be nonempty text'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  review: [text]\n',
        'media/movies.yaml: entry 1: review must be nonempty text'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  genres: [a, a]\n',
        'media/movies.yaml: entry 1: genres must be unique nonempty strings'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  genres: [""]\n',
        'media/movies.yaml: entry 1: genres must be unique nonempty strings'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  genres: tag\n',
        'media/movies.yaml: entry 1: genres must be unique nonempty strings'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  cover: http://images.kohsruhe.com/a.webp\n',
        'media/movies.yaml: entry 1: cover must be an https://images.kohsruhe.com/ URL'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  cover: https://example.org/a.webp\n',
        'media/movies.yaml: entry 1: cover must be an https://images.kohsruhe.com/ URL'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  cover: https:images.kohsruhe.com/a.webp\n',
        'media/movies.yaml: entry 1: cover must be an https://images.kohsruhe.com/ URL'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  url: ftp://example.org/movie\n',
        'media/movies.yaml: entry 1: url must be an http(s) URL'],
      ['media/books.yaml', '- id: book\n  title: Book\n  format: pdf\n',
        'media/books.yaml: entry 1: format must be physical, ebook or audiobook'],
      ['media/books.yaml', '- id: book\n  title: Book\n  progress: 101\n',
        'media/books.yaml: entry 1: progress must be an integer from 0 to 100'],
      ['media/books.yaml', '- id: book\n  title: Book\n  progress:\n    status: Reading\n',
        'media/books.yaml: entry 1: progress must be an integer from 0 to 100'],
      ['media/books.yaml', '- id: book\n  title: Book\n  isbn: 9780000000000\n',
        'media/books.yaml: entry 1: isbn must be a nonempty string'],
      ['media/books.yaml', '- id: book\n  title: Book\n  author: ""\n',
        'media/books.yaml: entry 1: author must be nonempty text'],
      ['media/movies.yaml', '- id: movie\n  title: Movie\n  director: ""\n',
        'media/movies.yaml: entry 1: director must be nonempty text'],
      ['media/series.yaml', '- id: series\n  title: Series\n  season: null\n',
        'media/series.yaml: entry 1: season must be a positive integer or whole'],
      ['media/series.yaml', '- id: series\n  title: Series\n  language: " "\n',
        'media/series.yaml: entry 1: language must be nonempty text'],
      ['media/series.yaml', '- id: series\n  title: Series\n  language: 42\n',
        'media/series.yaml: entry 1: language must be nonempty text'],
      ['media/series.yaml', '- id: series\n  title: Series\n  season: 0\n',
        'media/series.yaml: entry 1: season must be a positive integer or whole'],
      ['media/series.yaml', '- id: series\n  title: Series\n  episode: 0\n',
        'media/series.yaml: entry 1: episode must be a positive integer'],
      ['media/series.yaml', '- id: series\n  title: Series\n  totalEpisodes: 0\n',
        'media/series.yaml: entry 1: totalEpisodes must be a positive integer'],
      ['media/series.yaml', '- id: series\n  title: Series\n  episode: 11\n  totalEpisodes: 10\n',
        'media/series.yaml: entry 1: episode must not exceed totalEpisodes'],
      ['media/games.yaml', '- id: game\n  title: Game\n  playtimeHours: -1\n',
        'media/games.yaml: entry 1: playtimeHours must be a non-negative finite number'],
      ['media/games.yaml', '- id: game\n  title: Game\n  playtimeHours: "5"\n',
        'media/games.yaml: entry 1: playtimeHours must be a non-negative finite number'],
      ['media/games.yaml', '- id: game\n  title: Game\n  completion: 100\n',
        'media/games.yaml: entry 1: completion must be main_story, full_completion, all_achievements or personal_goal'],
      ['media/games.yaml', '- id: game\n  title: Game\n  developer: ""\n',
        'media/games.yaml: entry 1: developer must be nonempty text'],
    ];
    for (const [file, source, message] of mediaCases) {
      writeContent(root, { ...emptyMedia, [file]: source });
      const label = `${file}\n${source}`;
      expect(() => readMedia(root), label).toThrow(message);
      expect(() => media(root), label).toThrow(message);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
