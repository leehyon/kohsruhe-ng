import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';

import { blog } from './scripts/blog';
import { footprints } from './scripts/footprints';
import { lab } from './scripts/lab';
import { media } from './scripts/media';
import { photos } from './scripts/photos';
import { momentsEndpoint } from './worker/dev-server.js';

const content = resolve('content');
const gallery = photos(content);
const projects = lab(content);
const library = media(content);
const travel = footprints(content);

export default defineConfig({
  plugins: [vue(), blog(content, gallery.paths), gallery.plugin, projects, library, travel, momentsEndpoint()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/content/**'] } },
});
