import { ViteSSG } from 'vite-ssg';
import { RouterView } from 'vue-router';

import BlogPage from './blog-page.vue';
import BookmarksPage from './bookmarks-page.vue';
import HomePage from './home-page.vue';
import './homepage.css';
import LabPage from './lab-page.vue';
import MediaPage from './media-page.vue';
import MemosPage from './memos-page.vue';
import { waitForMemosLayout } from './moments';
import PhotosPage from './photos-page.vue';

export const createApp = ViteSSG(RouterView, {
  async scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      if (to.path === '/memos' && savedPosition.top && await waitForMemosLayout() === false) return false;
      return savedPosition;
    }
    return to.path === from.path ? false : { top: 0, left: 0 };
  },
  routes: [
    { path: '/', component: HomePage },
    { path: '/blog', component: BlogPage },
    { path: '/memos', component: MemosPage },
    { path: '/photos', component: PhotosPage },
    { path: '/media', component: MediaPage },
    { path: '/bookmarks', component: BookmarksPage },
    { path: '/lab', component: LabPage },
  ],
});
