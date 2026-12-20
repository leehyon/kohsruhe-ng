import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';

import { blog } from './scripts/blog';
import { momentsEndpoint } from './worker/dev-server.js';

export default defineConfig({
  plugins: [vue(), blog(resolve('content')), momentsEndpoint()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/content/**'] } },
});
