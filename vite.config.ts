import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';

import { blog } from './scripts/blog';
import { photos } from './scripts/photos';
import { momentsEndpoint } from './worker/dev-server.js';

const content = resolve('content');
const gallery = photos(content);

export default defineConfig({
  plugins: [vue(), blog(content, gallery.paths), gallery.plugin, momentsEndpoint()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/content/**'] } },
});
