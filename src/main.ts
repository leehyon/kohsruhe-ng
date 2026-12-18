import { ViteSSG } from 'vite-ssg';
import { RouterView } from 'vue-router';

import HomePage from './home-page.vue';
import './homepage.css';

export const createApp = ViteSSG(RouterView, {
  routes: [{ path: '/', component: HomePage }],
});
