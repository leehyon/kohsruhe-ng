import { ViteSSG } from 'vite-ssg';
import { h, type Component } from 'vue';
import { START_LOCATION } from 'vue-router';

import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import { BLOG_POSTS, TAGS, type ArchivePost } from './archive';
import { tagPath } from './post';
import BlogPage from './blog-page.vue';
import BookmarksPage from './bookmarks-page.vue';
import HomePage from './home-page.vue';
import './homepage.css';
import LabPage from './lab-page.vue';
import MediaPage from './media-page.vue';
import MemosPage from './memos-page.vue';
import { waitForMemosLayout } from './moments';
import PhotosPage from './photos-page.vue';
import { albums, tags as photoTags } from 'virtual:photos';
import type { Album } from './photos';
import { ABOUT_HASH, ABOUT_ID, channels, initTheme, type ChannelId } from './site';
import SiteShell from './site-shell.vue';

declare module 'vue-router' {
  interface RouteMeta {
    channel: ChannelId;
    post?: ArchivePost;
    tag?: string;
    album?: Album;
    photoTag?: string;
  }
}

function page(channel: Exclude<ChannelId, 'about'>, component: Component) {
  return { path: channels[channel].path, component, meta: { channel } };
}

export const createApp = ViteSSG(SiteShell, {
  async scrollBehavior(to, from, savedPosition) {
    const toAbout = to.meta.channel === 'home' && to.hash === ABOUT_HASH;
    if (from !== START_LOCATION && to.meta.post && to.path !== from.path) {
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
    if (savedPosition && !(to.hash && from === START_LOCATION)) {
      if (to.meta.channel === 'memos' && savedPosition.top && await waitForMemosLayout() === false) return false;
      return savedPosition;
    }
    if (toAbout || (to.hash && (to.meta.post || to.meta.channel === 'bookmarks'))) {
      // On initial navigation the router can scroll before Vite SSG hydrates the target.
      if (from === START_LOCATION) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (window.location.pathname !== to.path || window.location.hash !== to.hash) return false;
      }
      const target = document.getElementById(toAbout ? ABOUT_ID : to.hash.slice(1));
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
    ...TAGS.map(([tag]) => ({
      path: tagPath(tag), component: BlogPage, meta: { channel: 'blog' as const, tag },
    })),
    ...BLOG_POSTS.map(post => ({
      path: post.path,
      meta: { channel: 'blog' as const, post },
      component: async () => {
        const { default: story } = await post.load();
        return { render: () => h(BlogPage, { story: { post, ...story } }) };
      },
    })),
    page('memos', MemosPage),
    page('photos', PhotosPage),
    ...albums.map(album => ({
      path: album.path, component: PhotosPage, meta: { channel: 'photos' as const, album },
    })),
    ...photoTags.map(({ path, tag }) => ({
      path, component: PhotosPage, meta: { channel: 'photos' as const, photoTag: tag },
    })),
    page('media', MediaPage),
    page('bookmarks', BookmarksPage),
    page('lab', LabPage),
  ],
}, ({ isClient }) => {
  if (isClient) initTheme();
});
