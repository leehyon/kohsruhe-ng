import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SOURCE_URL = 'https://raw.githubusercontent.com/leehyon/kohsmemo-summary/main/latest.json';
const LATEST_LIMIT = 20;

function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function createSnapshot(index) {
  if (!Array.isArray(index))
    throw new Error('The bookmarks source must contain an array.');

  return index.slice(0, LATEST_LIMIT).map((entry, position) => {
    if (typeof entry !== 'object' || entry === null)
      throw new Error(`Bookmark ${position + 1} is not an object.`);
    const url = typeof entry.url === 'string' && URL.canParse(entry.url) ? new URL(entry.url) : null;
    if (
      typeof entry.title !== 'string' || !entry.title.trim()
      || !url || !['http:', 'https:'].includes(url.protocol)
      || !isCalendarDate(entry.date) || typeof entry.tldr !== 'string'
    ) {
      throw new Error(`Bookmark ${position + 1} has an invalid title, URL, date, or TL;DR.`);
    }

    return {
      title: entry.title.trim(),
      url: url.href,
      date: entry.date,
      tldr: entry.tldr.trim(),
    };
  });
}

async function writeSnapshot(entries, outputPath) {
  const target = resolve(outputPath);
  const temporary = `${target}.${process.pid}.tmp`;
  await mkdir(dirname(target), { recursive: true });
  try {
    await writeFile(temporary, `export const BOOKMARK_DATA = ${JSON.stringify(entries, null, 2)} as const;\n`, 'utf8');
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

export async function runBookmarksRefresh({
  fetcher = fetch,
  outputPath = fileURLToPath(new URL('../src/bookmarks-data.ts', import.meta.url)),
} = {}) {
  let response;
  try {
    response = await fetcher(SOURCE_URL, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    throw new Error(`Could not fetch ${SOURCE_URL}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
  if (!response.ok)
    throw new Error(`GET ${SOURCE_URL} returned ${response.status}.`);

  let index;
  try {
    index = await response.json();
  } catch {
    throw new Error('The bookmarks source did not return valid JSON.');
  }
  const entries = createSnapshot(index);
  await writeSnapshot(entries, outputPath);
  console.log(`Bookmarks refreshed: ${entries.length} entries from latest.json.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runBookmarksRefresh().catch((error) => {
    console.error(`Bookmarks refresh failed: ${error.message}`);
    process.exitCode = 1;
  });
}
