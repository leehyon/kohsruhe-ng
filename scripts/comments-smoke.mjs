#!/usr/bin/env node
// Read-only smoke checks for the Remark42 comment integration.
// It only performs GET requests: no login, no comment submission and no writes.

const COMMENT_ORIGIN = 'https://comments.kohsruhe.com';
const SITE_ID = 'kohsruhe';
const SLUG = 'cusdis-to-remark42';
const REMARK_ID = `blog/${SLUG}`;
const THREAD_URL = `https://kohsruhe.com/blog/${SLUG}`;
const DEFAULT_ORIGINS = ['https://www.kohsruhe.com', 'https://kohsruhe.com'];
const TIMEOUT_MS = 15_000;

function parseOrigins(argv) {
  const values = argv.length ? argv : DEFAULT_ORIGINS;
  return values.map((value) => {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error(`Unsupported origin: ${value}`);
    }
    return url.origin;
  });
}

async function get(url, accept) {
  const response = await fetch(url, {
    headers: accept ? { accept } : undefined,
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return response;
}

function hasPreconnect(html) {
  return [...html.matchAll(/<link\b[^>]*>/gi)].some(([tag]) =>
    /\brel=(["'])preconnect\1/i.test(tag)
    && /\bhref=(["'])https:\/\/comments\.kohsruhe\.com\1/i.test(tag));
}

async function checkArticle(origin) {
  const response = await get(`${origin}/blog/${SLUG}`, 'text/html');
  const html = await response.text();
  if (response.status !== 200) {
    return { ok: false, detail: `article HTTP ${response.status}` };
  }
  const missing = [];
  if (!hasPreconnect(html)) missing.push('preconnect');
  if (!html.includes(`data-remark-id="${REMARK_ID}"`)) missing.push(`data-remark-id=${REMARK_ID}`);
  if (html.includes('embed.mjs')) missing.push('unexpected embed.mjs');
  if (missing.length) return { ok: false, detail: `HTML missing: ${missing.join(', ')}` };
  return { ok: true, detail: '200; preconnect + data-remark-id present; no embed.mjs' };
}

async function checkFind() {
  const url = `${COMMENT_ORIGIN}/api/v1/find?site=${SITE_ID}&format=tree&url=${encodeURIComponent(THREAD_URL)}`;
  const response = await get(url, 'application/json');
  const body = await response.text();
  if (response.status !== 200) {
    return { ok: false, detail: `HTTP ${response.status}` };
  }
  try {
    JSON.parse(body);
  } catch {
    return { ok: false, detail: '200 but response is not valid JSON' };
  }
  return { ok: true, detail: '200; JSON response' };
}

async function checkEmbedCache() {
  let last;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const response = await get(`${COMMENT_ORIGIN}/web/embed.mjs`, 'text/javascript');
    const status = response.status;
    const cache = response.headers.get('cf-cache-status');
    const age = response.headers.get('age');
    await response.arrayBuffer();
    last = { attempt, status, cache, age };
    if (status !== 200) break;
    if (cache === 'HIT') {
      const note = attempt === 1 ? '' : ' (cache warmed by first request)';
      return { ok: true, detail: `200; cf-cache-status: HIT${age ? `; age: ${age}` : ''}${note}` };
    }
    if (attempt === 2) break;
  }
  return {
    ok: false,
    detail: `${last.status}; cf-cache-status: ${last.cache ?? 'missing'} (after ${last.attempt} request${last.attempt > 1 ? 's' : ''})`,
  };
}

async function runCheck(label, fn) {
  try {
    const result = await fn();
    console.log(`  ${result.ok ? 'PASS' : 'FAIL'} ${label}: ${result.detail}`);
    return result.ok;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`  FAIL ${label}: ${message}`);
    return false;
  }
}

const origins = parseOrigins(process.argv.slice(2));
let failed = 0;
for (const origin of origins) {
  console.log(`comments smoke: ${origin}`);
  const checks = [
    await runCheck('article HTML', () => checkArticle(origin)),
    await runCheck('/api/v1/find', checkFind),
    await runCheck('/web/embed.mjs cache', checkEmbedCache),
  ];
  if (!checks.every(Boolean)) failed += 1;
}
console.log(`\n${origins.length - failed}/${origins.length} origins passed`);
if (failed) process.exitCode = 1;
