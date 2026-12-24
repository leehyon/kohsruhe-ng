<script setup lang="ts">
import { defineAsyncComponent, nextTick, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { BLOG_POSTS } from './archive';
import AboutProfile from './about-profile.vue';
import { mapKey } from './amap';
import ActivityHeading from './activity-heading.vue';
import ArchiveFeed from './archive-feed.vue';
import ChannelHeading from './channel-heading.vue';
import CityTrace from './city-trace.vue';
import CrtMonitor from './crt-monitor.vue';
import { ABOUT_ID, channelNumber, channels, night } from './site';

const Footprints = defineAsyncComponent(() => import('./footprints.vue'));
const route = useRoute();
const router = useRouter();
const recent = ref<HTMLElement>();
const latestPosts = BLOG_POSTS.slice(0, 8);

async function showLatest() {
  if (route.hash) await router.push(channels.home.path);
  await nextTick();
  recent.value?.focus({ preventScroll: true });
  recent.value?.scrollIntoView();
}
</script>

<template>
  <main>
    <section class="hero" aria-label="Kohsruhe home">
      <div class="intro">
        <ActivityHeading />
        <p class="lead">
          I’ve lived in each for over a year. Read my
          <RouterLink class="link" :data-lock="`Channel ${channelNumber('blog')}`" :to="channels.blog.path">
            blog</RouterLink>,
          <RouterLink class="link" :data-lock="`Channel ${channelNumber('memos')}`" :to="channels.memos.path">
            memos
          </RouterLink>
          and <button type="button" class="link" data-lock="Latest posts" @click="showLatest">
            latest posts</button>.
        </p>
        <CityTrace />
      </div>
      <CrtMonitor />
    </section>

    <div id="records">
      <section id="recent" ref="recent" class="band" tabindex="-1">
        <div class="section-head">
          <h2>Latest posts</h2>
          <RouterLink class="meta all-posts" :to="channels.blog.path" aria-label="All posts" data-lock="All posts">
            All →
          </RouterLink>
        </div>
        <ArchiveFeed :posts="latestPosts" numbered />
      </section>
    </div>
    <section :id="ABOUT_ID" class="band" tabindex="-1" aria-label="About">
      <ChannelHeading channel="about">WHOAMI</ChannelHeading>
      <AboutProfile />
      <Footprints v-if="mapKey" :night="night" />
    </section>
  </main>
</template>
