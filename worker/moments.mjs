// The Memos rules that decide what kohsruhe publishes, in one module shared by the Worker, the dev
// server and scripts/memos-fetch.mjs so the three cannot drift apart.
//
// ADR-002: only top-level records (parent == null), with PUBLIC visibility, carrying the publish tag.
// Replies and non-public records are never returned, even when they carry the tag.
//
// Plain ESM with JSDoc types: it runs unchanged in Node 20, in Vite's config/preview server and in
// the Worker bundle, none of which all understand TypeScript the same way.

/** @typedef {{ name: string, content: string, visibility: string, parent?: string | null,
 *   tags: string[], createTime: string }} MemoRecord */
/** @typedef {{ id: string, createdAt: string, text: string }} PublicMoment */
/** @typedef {{ baseUrl: string, token?: string, tag: string, pageSize?: number }} MemosConfig */

export const DEFAULT_BASE_URL = 'https://memos.kohsruhe.com';
export const DEFAULT_PUBLISH_TAG = 'kohsruhe';

const TAG_PATTERN = /^[\p{L}\p{N}_-]+$/u;
const MAX_PAGES = 40; // Leave room for the KV write within the Workers Free subrequest limit.
const FETCH_TIMEOUT_MS = 5_000;

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** @param {unknown} memo @returns {memo is MemoRecord} */
function isMemoRecord(memo) {
  return isObject(memo)
    && typeof memo.name === 'string' && memo.name.length > 0
    && typeof memo.content === 'string'
    && typeof memo.visibility === 'string'
    && (memo.parent == null || typeof memo.parent === 'string')
    && Array.isArray(memo.tags) && memo.tags.every((tag) => typeof tag === 'string')
    && typeof memo.createTime === 'string' && Number.isFinite(Date.parse(memo.createTime));
}

/** @param {string} tag */
export function assertTag(tag) {
  if (!TAG_PATTERN.test(tag))
    throw new Error(`invalid publish tag: ${JSON.stringify(tag)}`);
}

/**
 * The CEL filter sent to Memos. Kept next to isPublishable so a change to the rules touches both.
 * @param {string} tag
 */
export function publishFilter(tag) {
  assertTag(tag);
  return `parent == null && visibility == "PUBLIC" && "${tag}" in tags`;
}

/**
 * Re-checked after Memos answers: the filter is the primary gate, this is the guarantee that
 * nothing else leaks if Memos ever returns more than asked.
 * @param {MemoRecord} memo
 * @param {string} tag
 */
export function isPublishable(memo, tag) {
  return memo.visibility === 'PUBLIC'
    && memo.parent == null
    && memo.tags.includes(tag);
}

/**
 * Drops the publish tag from the text shown to visitors: it is an internal publishing switch.
 * Only the tag token and the horizontal space that separated it from neighbouring words go;
 * line breaks and paragraphs stay as they were written.
 * @param {string} content
 * @param {string} tag
 */
export function displayText(content, tag) {
  assertTag(tag);
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const space = '[\\p{Zs}\\t]';
  const marker = new RegExp(`(^|(?<!${space})${space}+)#${escaped}(?:${space}+#${escaped})*(?=$|${space})${space}*`, 'gu');
  const lines = content.split(/\r\n?|\n/);
  /** @type {string[]} */
  const kept = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const cleaned = line.replace(marker, (match, before, offset) => {
      if (offset + match.length === line.length) return '';
      return offset === 0 ? before : ' ';
    });
    if (cleaned === line || cleaned.trim()) {
      kept.push(cleaned);
      continue;
    }
    // Drop a tag-only line and avoid doubling the usual blank line between paragraphs.
    if (kept.length && kept[kept.length - 1].trim() === '' && lines[index + 1]?.trim() === '')
      index++;
  }
  let start = 0;
  let end = kept.length;
  while (start < end && !kept[start].trim()) start++;
  while (end > start && !kept[end - 1].trim()) end--;
  return kept.slice(start, end).join('\n');
}

/**
 * @param {MemoRecord} memo
 * @param {string} tag
 * @returns {PublicMoment}
 */
export function toPublicMoment(memo, tag) {
  return {
    id: memo.name,
    createdAt: memo.createTime,
    text: displayText(memo.content, tag),
  };
}

/**
 * One paginated GET /api/memos for any CEL filter.
 * @param {MemosConfig} config
 * @param {string} filter
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<MemoRecord[]>}
 */
export async function listMemos(config, filter, fetchImpl = fetch) {
  const base = config.baseUrl.replace(/\/+$/, '');
  const pageSize = config.pageSize ?? 50;
  /** @type {MemoRecord[]} */
  const memos = [];
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  const seenTokens = new Set();
  /** @type {Record<string, string>} */
  const headers = { accept: 'application/json' };
  if (config.token)
    headers.authorization = `Bearer ${config.token}`;
  let pageToken = '';
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(`${base}/api/memos`);
    url.searchParams.set('page_size', String(pageSize));
    url.searchParams.set('filter', filter);
    url.searchParams.set('order_by', 'create_time desc');
    if (pageToken)
      url.searchParams.set('page_token', pageToken);
    const response = await fetchImpl(url, { headers, signal, redirect: 'manual', cache: 'no-store' });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`GET /api/memos ${response.status}`);
    }
    /** @type {unknown} */
    const body = await response.json().catch(() => {
      signal.throwIfAborted();
      throw new Error('GET /api/memos: invalid JSON');
    });
    if (!isObject(body) || !Array.isArray(body.memos) || !body.memos.every(isMemoRecord)
      || ('nextPageToken' in body && typeof body.nextPageToken !== 'string'))
      throw new Error('GET /api/memos: malformed listing');

    memos.push(...body.memos);
    pageToken = typeof body.nextPageToken === 'string' ? body.nextPageToken : '';
    if (!pageToken)
      return memos;
    if (seenTokens.has(pageToken))
      throw new Error('GET /api/memos: repeated page token');
    seenTokens.add(pageToken);
  }
  throw new Error(`GET /api/memos: exceeded ${MAX_PAGES} pages`);
}

/** @param {string} timestamp */
function fractionalSecond(timestamp) {
  const digits = /:\d{2}\.(\d+)(?:Z|[+-]\d{2}:?\d{2})$/i.exec(timestamp)?.[1];
  return digits ? Number(`0.${digits}`) : 0;
}

/**
 * @param {MemosConfig} config
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<PublicMoment[]>}
 */
export async function fetchPublishedMoments(config, fetchImpl = fetch) {
  const records = await listMemos(config, publishFilter(config.tag), fetchImpl);
  return records
    .filter((record) => isPublishable(record, config.tag))
    .map((record) => toPublicMoment(record, config.tag))
    // Date.parse handles UTC offsets but truncates to milliseconds.
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
      || fractionalSecond(b.createdAt) - fractionalSecond(a.createdAt));
}
