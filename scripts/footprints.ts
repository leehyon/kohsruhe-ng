import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { FootprintPlace } from '../src/footprints';

const file = 'content/footprints/places.json';
const placeFields = ['name', 'lng', 'lat', 'visits'];
const visitFields = ['date', 'note'];

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function date(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

/** Read and validate public Footprints places, preserving their order and text. */
export function readFootprints(root: string): FootprintPlace[] {
  let source: string;
  try {
    source = readFileSync(join(root, 'footprints', 'places.json'), 'utf8');
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') throw new Error(`${file}: missing file`);
    throw new Error(`${file}: ${(error as Error).message}`);
  }
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`);
  }
  if (!Array.isArray(data)) throw new Error(`${file}: expected an array of places`);

  data.forEach((value, placeIndex) => {
    const place = `${file}: places[${placeIndex}]`;
    if (!record(value)) throw new Error(`${place}: expected an object`);
    const unknownPlace = Object.keys(value).find(key => !placeFields.includes(key));
    if (unknownPlace !== undefined) throw new Error(`${place}: unknown field ${JSON.stringify(unknownPlace)}`);

    if (typeof value.name !== 'string' || !value.name.trim())
      throw new Error(`${place}.name: expected a nonempty string`);
    if (typeof value.lng !== 'number' || !Number.isFinite(value.lng)
      || value.lng < -180 || value.lng > 180)
      throw new Error(`${place}.lng: expected a finite number from -180 to 180`);
    if (typeof value.lat !== 'number' || !Number.isFinite(value.lat)
      || value.lat < -90 || value.lat > 90)
      throw new Error(`${place}.lat: expected a finite number from -90 to 90`);
    if (!Array.isArray(value.visits) || !value.visits.length)
      throw new Error(`${place}.visits: expected a non-empty array`);

    const dates = new Set<string>();
    value.visits.forEach((visitValue, visitIndex) => {
      const visit = `${place}.visits[${visitIndex}]`;
      if (!record(visitValue)) throw new Error(`${visit}: expected an object`);
      const unknownVisit = Object.keys(visitValue).find(key => !visitFields.includes(key));
      if (unknownVisit !== undefined) throw new Error(`${visit}: unknown field ${JSON.stringify(unknownVisit)}`);

      if (!date(visitValue.date))
        throw new Error(`${visit}.date: expected a valid YYYY-MM-DD date`);
      if (dates.has(visitValue.date))
        throw new Error(`${visit}.date: duplicate date ${visitValue.date}`);
      dates.add(visitValue.date);
      if (visitValue.note !== undefined && typeof visitValue.note !== 'string')
        throw new Error(`${visit}.note: expected a string`);
    });
  });

  return data as FootprintPlace[];
}

export function footprints(root: string): Plugin {
  const places = readFootprints(root);
  return {
    name: 'public-footprints',
    resolveId(id) {
      if (id === 'virtual:footprints') return `\0${id}`;
    },
    load(id) {
      if (id === '\0virtual:footprints') return `export const places = ${JSON.stringify(places)};`;
    },
  };
}
