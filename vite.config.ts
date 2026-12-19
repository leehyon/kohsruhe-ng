import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

import { momentsEndpoint } from './worker/dev-server.js';

export default defineConfig({
  plugins: [vue(), momentsEndpoint()],
});
