import { ViteSSG } from 'vite-ssg';
import { RouterView, START_LOCATION } from 'vue-router';

import BlogPage from './blog-page.vue';
import BookmarksPage from './bookmarks-page.vue';
import HomePage from './home-page.vue';
import './homepage.css';
import LabPage from './lab-page.vue';
import MediaPage from './media-page.vue';
import MemosPage from './memos-page.vue';
import { waitForMemosLayout } from './moments';
import PhotosPage from './photos-page.vue';
import { ABOUT_HASH, ABOUT_ID } from './site';

export const createApp = ViteSSG(RouterView, {
  async scrollBehavior(to, from, savedPosition) {
    const toAbout = to.path === '/' && to.hash === ABOUT_HASH;
    if (savedPosition && !(toAbout && from === START_LOCATION)) {
      if (to.path === '/memos' && savedPosition.top && await waitForMemosLayout() === false) return false;
      return savedPosition;
    }
    if (toAbout) {
      // On initial navigation the router can scroll before Vite SSG hydrates the target.
      if (from === START_LOCATION) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (window.location.hash !== ABOUT_HASH) return false;
      }
      const target = document.getElementById(ABOUT_ID);
      if (target) {
        target.focus({ preventScroll: true });
        const top = Number.parseFloat(getComputedStyle(target).scrollMarginTop);
        return { el: target, top };
      }
    }
    if (from.hash === ABOUT_HASH && to.path === '/') return { top: 0, left: 0 };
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
