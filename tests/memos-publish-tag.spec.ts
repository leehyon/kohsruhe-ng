import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

import { memosConfigFromEnv } from '../scripts/memos-env.mjs';
import { DEFAULT_PUBLISH_TAG } from '../worker/moments.mjs';

test('Memos publish tag defaults agree with wrangler.jsonc', () => {
  const wrangler = JSON.parse(
    readFileSync(resolve('wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''),
  );
  const local = memosConfigFromEnv({}, '');
  expect({
    moduleDefault: DEFAULT_PUBLISH_TAG,
    localDefault: local.tag,
    wranglerVar: wrangler.vars.MEMOS_PUBLISH_TAG,
  }).toEqual({
    moduleDefault: 'post',
    localDefault: 'post',
    wranglerVar: 'post',
  });
});
