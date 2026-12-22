import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { build } from 'vite';
import { footprints, readFootprints } from '../scripts/footprints';
import type { FootprintPlace } from '../src/footprints';

const file = 'content/footprints/places.json';

function writePlaces(root: string, source: string) {
  mkdirSync(join(root, 'footprints'), { recursive: true });
  writeFileSync(join(root, 'footprints', 'places.json'), source);
}

test('reads an explicit empty Footprints array as an empty list', ({}, info) => {
  const root = info.outputPath('footprints-empty');
  try {
    writePlaces(root, '[]\n');
    expect(readFootprints(root)).toEqual([]);
    expect(() => footprints(root)).not.toThrow();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('preserves Footprints place order, visit order, coordinates, dates and notes verbatim', ({}, info) => {
  const root = info.outputPath('footprints-valid');
  const places: FootprintPlace[] = [
    {
      name: '  First Place  ', lng: 121.5218, lat: 38.883,
      visits: [
        { date: '2026-01-02', note: '' },
        { date: '2015-08-10', note: '  note with spaces  ' },
      ],
    },
    {
      name: 'Second Place', lng: -180, lat: -90,
      visits: [
        { date: '2025-02-28' },
        { date: '2013-07-30', note: 'older visit' },
        { date: '2024-12-31' },
      ],
    },
    {
      name: 'Third Place', lng: 180, lat: 90,
      visits: [{ date: '2024-12-31', note: '' }],
    },
  ];
  try {
    writePlaces(root, JSON.stringify(places));
    const result = readFootprints(root);
    expect(result).toEqual(places);
    expect(result.map(place => place.name)).toEqual(['  First Place  ', 'Second Place', 'Third Place']);
    expect(result[0]!.visits.map(visit => visit.date)).toEqual(['2026-01-02', '2015-08-10']);
    expect(result[0]!.visits[0]).toHaveProperty('note', '');
    expect(result[1]!.visits[0]).not.toHaveProperty('note');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('reports missing files, unreadable files and JSON syntax errors with the file path', ({}, info) => {
  const root = info.outputPath('footprints-file-errors');
  try {
    expect(() => readFootprints(root)).toThrow(`${file}: missing file`);
    expect(() => footprints(root)).toThrow(`${file}: missing file`);

    mkdirSync(join(root, 'footprints', 'places.json'), { recursive: true });
    expect(() => readFootprints(root)).toThrow(`${file}: `);
    rmSync(join(root, 'footprints', 'places.json'), { recursive: true, force: true });

    const broken = '[{"name":"A"}] x';
    let parserMessage = '';
    try {
      JSON.parse(broken);
    } catch (error) {
      parserMessage = (error as Error).message;
    }
    writePlaces(root, broken);
    expect(parserMessage).toMatch(/position|line/);
    expect(() => readFootprints(root)).toThrow(`${file}: ${parserMessage}`);
    expect(() => footprints(root)).toThrow(`${file}: ${parserMessage}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('rejects invalid Footprints roots, places, visits, dates, notes and duplicate visit dates', ({}, info) => {
  const root = info.outputPath('footprints-invalid');
  const place = (extra: string) => `[{"name":"Place","lng":121.5,"lat":31.2,"visits":[{"date":"2025-01-01"}]${extra}}]`;
  const withVisits = (visits: string) => `[{"name":"Place","lng":121.5,"lat":31.2,"visits":${visits}}]`;
  const cases: [string, string][] = [
    ['{}', `${file}: expected an array of places`],
    ['null', `${file}: expected an array of places`],
    ['[1]', `${file}: places[0]: expected an object`],
    [place(',"country":"DE"'), `${file}: places[0]: unknown field "country"`],
    [place(',"":1'), `${file}: places[0]: unknown field ""`],
    ['[{"lng":121.5,"lat":31.2,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].name: expected a nonempty string`],
    ['[{"name":" ","lng":121.5,"lat":31.2,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].name: expected a nonempty string`],
    ['[{"name":12,"lng":121.5,"lat":31.2,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].name: expected a nonempty string`],
    ['[{"name":"Place","lng":"121.5","lat":31.2,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].lng: expected a finite number from -180 to 180`],
    ['[{"name":"Place","lng":181,"lat":31.2,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].lng: expected a finite number from -180 to 180`],
    ['[{"name":"Place","lng":-181,"lat":31.2,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].lng: expected a finite number from -180 to 180`],
    ['[{"name":"Place","lng":1e999,"lat":31.2,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].lng: expected a finite number from -180 to 180`],
    ['[{"name":"Place","lng":121.5,"lat":"31.2","visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].lat: expected a finite number from -90 to 90`],
    ['[{"name":"Place","lng":121.5,"lat":91,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].lat: expected a finite number from -90 to 90`],
    ['[{"name":"Place","lng":121.5,"lat":-91,"visits":[{"date":"2025-01-01"}]}]',
      `${file}: places[0].lat: expected a finite number from -90 to 90`],
    ['[{"name":"Place","lng":121.5,"lat":31.2}]',
      `${file}: places[0].visits: expected a non-empty array`],
    [withVisits('[]'), `${file}: places[0].visits: expected a non-empty array`],
    [withVisits('{}'), `${file}: places[0].visits: expected a non-empty array`],
    [withVisits('["bad"]'), `${file}: places[0].visits[0]: expected an object`],
    [withVisits('[{"date":"2025-01-01","time":"noon"}]'),
      `${file}: places[0].visits[0]: unknown field "time"`],
    [withVisits('[{"date":"2025-01-01","":1}]'),
      `${file}: places[0].visits[0]: unknown field ""`],
    [withVisits('[{"note":"No date"}]'),
      `${file}: places[0].visits[0].date: expected a valid YYYY-MM-DD date`],
    [withVisits('[{"date":"2025-02-29","note":"Rollover"}]'),
      `${file}: places[0].visits[0].date: expected a valid YYYY-MM-DD date`],
    [withVisits('[{"date":"2025-13-01"}]'),
      `${file}: places[0].visits[0].date: expected a valid YYYY-MM-DD date`],
    [withVisits('[{"date":"2025-1-01"}]'),
      `${file}: places[0].visits[0].date: expected a valid YYYY-MM-DD date`],
    [withVisits('[{"date":20250101}]'),
      `${file}: places[0].visits[0].date: expected a valid YYYY-MM-DD date`],
    [withVisits('[{"date":"2025-01-01"},{"date":"2025-01-01","note":"Again"}]'),
      `${file}: places[0].visits[1].date: duplicate date 2025-01-01`],
    [withVisits('[{"date":"2025-01-01","note":42}]'),
      `${file}: places[0].visits[0].note: expected a string`],
    [withVisits('[{"date":"2025-01-01","note":null}]'),
      `${file}: places[0].visits[0].note: expected a string`],
    [
      '[{"name":"A","lng":0,"lat":0,"visits":[{"date":"2025-01-01"}]},'
        + '{"name":"B","lng":0,"lat":0,"visits":[{"date":"2025-01-01"}]},'
        + '{"name":"C","lng":0,"lat":0,"visits":[{"date":"2025-02-29"}]}]',
      `${file}: places[2].visits[0].date: expected a valid YYYY-MM-DD date`,
    ],
  ];
  try {
    for (const [source, message] of cases) {
      writePlaces(root, source);
      expect(() => readFootprints(root), source).toThrow(message);
      expect(() => footprints(root), source).toThrow(message);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a Vite build fails on invalid Footprints data with the file and field in the diagnostic', async ({}, info) => {
  const root = info.outputPath('footprints-build');
  const content = join(root, 'content');
  const invalid = '[{"name":"A","lng":0,"lat":0,"visits":[{"date":"2025-01-01"}]},'
    + '{"name":"B","lng":0,"lat":0,"visits":[{"date":"2025-01-01"}]},'
    + '{"name":"C","lng":0,"lat":0,"visits":[{"date":"2025-02-29"}]}]';
  try {
    mkdirSync(root, { recursive: true });
    writeFileSync(join(root, 'main.js'), "import { places } from 'virtual:footprints'; console.log(places);\n");
    const configFile = join(root, 'vite.config.ts');
    writeFileSync(configFile, `
      import { footprints } from ${JSON.stringify(join(process.cwd(), 'scripts/footprints.ts'))};
      export default { plugins: [footprints(${JSON.stringify(content)})] };
    `);
    writePlaces(content, invalid);
    let failure: unknown;
    try {
      await build({
        root,
        configFile,
        logLevel: 'silent',
        build: { write: false, lib: { entry: join(root, 'main.js'), formats: ['es'] } },
      });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message)
      .toContain(`${file}: places[2].visits[0].date: expected a valid YYYY-MM-DD date`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
