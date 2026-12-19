// Local configuration for reading Memos (CLI script and the vite dev endpoint). The file lives
// outside the repository at ~/.config/kohsruhe/memos.env so the token never lands in git.
//
//   MEMOS_BASE_URL     default https://memos.kohsruhe.com
//   MEMOS_TOKEN        personal access token, optional: without it only public records are visible
//   MEMOS_PUBLISH_TAG  default kohsruhe
//   MEMOS_PAGE_SIZE    default 50
//
// Existing environment variables win over the file; MEMOS_ENV_FILE points at another file.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { DEFAULT_BASE_URL, DEFAULT_PUBLISH_TAG } from '../worker/moments.mjs';

export const ENV_FILE = process.env.MEMOS_ENV_FILE
  ?? path.join(os.homedir(), '.config', 'kohsruhe', 'memos.env');

/**
 * key=value lines, # comments
 * @param {string} file
 * @returns {Record<string, string>}
 */
export function readEnvFile(file) {
  if (!fs.existsSync(file))
    return {};
  /** @type {Record<string, string>} */
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#'))
      continue;
    const at = trimmed.indexOf('=');
    if (at < 0)
      continue;
    out[trimmed.slice(0, at).trim()] = trimmed.slice(at + 1).trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @param {string} [file]
 * @returns {import('../worker/moments.mjs').MemosConfig}
 */
export function memosConfigFromEnv(env = process.env, file = ENV_FILE) {
  const merged = { ...readEnvFile(file), ...env };
  const pageSize = Number(merged.MEMOS_PAGE_SIZE ?? 50);
  return {
    baseUrl: merged.MEMOS_BASE_URL ?? DEFAULT_BASE_URL,
    token: merged.MEMOS_TOKEN ?? '',
    tag: merged.MEMOS_PUBLISH_TAG ?? DEFAULT_PUBLISH_TAG,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 50,
  };
}
