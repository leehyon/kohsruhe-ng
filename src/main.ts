import { ViteSSG } from 'vite-ssg';
import { RouterView } from 'vue-router';

import BookmarksPage from './bookmarks-page.vue';
import HomePage from './home-page.vue';
import './homepage.css';
import LabPage from './lab-page.vue';
import MediaPage from './media-page.vue';
import PhotosPage from './photos-page.vue';

export const createApp = ViteSSG(RouterView, {
  routes: [
    { path: '/', component: HomePage },
    { path: '/photos', component: PhotosPage },
    { path: '/media', component: MediaPage },
    { path: '/bookmarks', component: BookmarksPage },
    { path: '/lab', component: LabPage },
  ],
});
