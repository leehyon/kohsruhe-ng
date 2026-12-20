import { ViteSSG } from 'vite-ssg';
import { h, type Component } from 'vue';
import { START_LOCATION } from 'vue-router';

import { BLOG_POSTS, type ArchivePost } from './archive';
import BlogPage from './blog-page.vue';
import BookmarksPage from './bookmarks-page.vue';
import HomePage from './home-page.vue';
import './homepage.css';
import LabPage from './lab-page.vue';
import MediaPage from './media-page.vue';
import MemosPage from './memos-page.vue';
import { waitForMemosLayout } from './moments';
import PhotosPage from './photos-page.vue';
import { ABOUT_HASH, ABOUT_ID, channels, type ChannelId } from './site';
import SiteShell from './site-shell.vue';

declare module 'vue-router' {
  interface RouteMeta {
    channel: ChannelId;
    post?: ArchivePost;
  }
}

function page(channel: Exclude<ChannelId, 'about'>, component: Component) {
  return { path: channels[channel].path, component, meta: { channel } };
}

export const createApp = ViteSSG(SiteShell, {
  async scrollBehavior(to, from, savedPosition) {
    const toAbout = to.meta.channel === 'home' && to.hash === ABOUT_HASH;
    if (from !== START_LOCATION && to.meta.post) {
      document.querySelector<HTMLElement>('.blog-page .band')?.focus({ preventScroll: true });
    } else if (from.meta.post && !toAbout && (to.meta.channel === 'blog' || savedPosition)
      && !document.activeElement?.closest('nav')) {
      const entry = document.querySelector<HTMLElement>(`.feed [data-post="${from.meta.post.slug}"]`);
      entry?.focus({ preventScroll: true });
      if (entry && !savedPosition && to.meta.channel === 'blog') {
        entry.scrollIntoView({ block: 'nearest' });
        return false;
      }
    }
    if (savedPosition && !(toAbout && from === START_LOCATION)) {
      if (to.meta.channel === 'memos' && savedPosition.top && await waitForMemosLayout() === false) return false;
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
    if (to.meta.channel === 'home' && !to.hash) {
      if (from !== START_LOCATION) document.querySelector<HTMLElement>('.logo')?.focus({ preventScroll: true });
      return { top: 0, left: 0 };
    }
    return to.path === from.path ? false : { top: 0, left: 0 };
  },
  routes: [
    page('home', HomePage),
    page('blog', BlogPage),
    ...BLOG_POSTS.map(post => ({
      path: post.path,
      meta: { channel: 'blog' as const, post },
      component: async () => {
        const { default: html } = await post.load();
        return { render: () => h(BlogPage, { story: { post, html } }) };
      },
    })),
    page('memos', MemosPage),
    page('photos', PhotosPage),
    page('media', MediaPage),
    page('bookmarks', BookmarksPage),
    page('lab', LabPage),
  ],
});
