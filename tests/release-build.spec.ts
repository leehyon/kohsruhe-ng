import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
const preflight = resolve('scripts/require-site-origin.mjs');

function runPreflight(env: Record<string, string | undefined>) {
  return spawnSync(process.execPath, [preflight], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
}

test('build:release requires an explicit valid SITE_URL without changing ordinary build', () => {
  expect(pkg.scripts.build).toBe('vue-tsc --noEmit && vite-ssg build');
  expect(pkg.scripts['build:release']).toContain('scripts/require-site-origin.mjs');
  expect(pkg.scripts['build:release']).toContain('npm run build');

  const env = { ...process.env };
  delete env.SITE_URL;
  const missing = spawnSync(process.execPath, [preflight], { env, encoding: 'utf8' });
  expect(missing.status).not.toBe(0);
  expect(missing.stderr).toMatch(/SITE_URL.*required/i);

  for (const value of [
    '', '   ', 'not-a-url', 'ftp://example.test', 'https://user:pass@example.test',
    'https://example.test/path', 'https://example.test/?q=1', 'https://example.test/#x',
  ]) {
    const invalid = runPreflight({ SITE_URL: value });
    expect(invalid.status, value).not.toBe(0);
    expect(invalid.stderr, value).toMatch(/SITE_URL/);
  }

  const valid = runPreflight({ SITE_URL: 'https://example.invalid/' });
  expect(valid.status).toBe(0);
});
