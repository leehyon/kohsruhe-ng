<script setup lang="ts">
import { useHead } from '@unhead/vue';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import ChannelLinks from './channel-links.vue';
import FollowFrame from './follow-frame.vue';
import MapSurround from './map-surround.vue';
import SearchPalette from './search-palette.vue';
import ScrollRuler from './scroll-ruler.vue';
import { ABOUT_HASH, channels, night, type ChannelId } from './site';

const clock = ref('');
const palette = ref<InstanceType<typeof SearchPalette>>();
const searchButton = ref<HTMLButtonElement>();
const moreChannels = ref<HTMLDetailsElement>();
function closeChannels(restoreFocus = false) {
  if (!moreChannels.value?.open) return;
  moreChannels.value.open = false;
  if (restoreFocus) moreChannels.value.querySelector('summary')?.focus();
}
const route = useRoute();
const channel = computed(() => route.meta.channel === 'home' && route.hash === ABOUT_HASH
  ? 'about' : route.meta.channel);
const section = computed(() => channels[channel.value]?.name ?? 'Not found');
const sections = computed(() => {
  if (route.meta.channel === 'home') return '.hero, #records .band, #whoami';
  return channel.value === 'photos' ? '.prints figure, .album-card' : '.band';
});
const descriptions: Record<ChannelId, string> = {
  home: "Kohsruhe, my journal from five cities I've called home.",
  about: 'About Kohsruhe and the places I have visited.',
  blog: '按年份和标签浏览 Kohsruhe 的周报、随笔与技术笔记。',
  memos: 'Kohsruhe 的公开速记，记录日常片段和零散想法。',
  photos: '按主题浏览生活和旅行相册，或按标签查看不同相册中的照片。',
  media: '读过的书、看过的电影和剧集，以及玩过的游戏。',
  bookmarks: '最近收藏的文章、来源与阅读摘要。',
  lab: '个人实验室，收录开发项目、工具与原型。',
};
const signalLost = ref(false);
const reacquired = ref(false);
let restoreTimer: number | undefined;

function restoreTitle() {
  window.clearTimeout(restoreTimer);
  reacquired.value = false;
}

function updateSignal() {
  if (document.hidden) {
    restoreTitle();
    signalLost.value = true;
  } else if (signalLost.value) {
    signalLost.value = false;
    reacquired.value = true;
    restoreTimer = window.setTimeout(restoreTitle, 2000);
  }
}

watch(() => route.fullPath, restoreTitle);
useHead(() => {
  const { post, tag, album, photoTag } = route.meta;
  const gallery = album?.title ?? (photoTag ? `#${photoTag}` : undefined);
  const pageTitle = post?.title ?? (gallery ? `${gallery} · Photos` : tag ? `#${tag} · Blog` : section.value);
  return {
    title: signalLost.value ? 'SIGNAL LOST'
      : reacquired.value ? 'REACQUIRED' : `${pageTitle} · Kohsruhe`,
    meta: [{ name: 'description', content: post?.excerpt ?? album?.description
      ?? (gallery ? `Kohsruhe 摄影集 · ${gallery}` : tag ? `Kohsruhe 中标记为「${tag}」的文章。` : descriptions[channel.value]) }],
    link: [
      { rel: 'alternate', type: 'application/rss+xml', title: 'Kohsruhe', href: '/rss.xml' },
      { key: 'favicon', rel: 'icon', href: signalLost.value ? '/signal-lost.svg' : '/favicon.ico',
        sizes: signalLost.value ? 'any' : '16x16 32x32 48x48' },
    ],
  };
});

let timer: number | undefined;
onMounted(() => {
  document.addEventListener('visibilitychange', updateSignal);
  updateSignal();
  const localTime = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hour12: false });
  const updateClock = () => { clock.value = localTime.format(new Date()); };
  updateClock();
  timer = window.setInterval(updateClock, 1000);
});
onUnmounted(() => {
  document.removeEventListener('visibilitychange', updateSignal);
  window.clearTimeout(restoreTimer);
  window.clearInterval(timer);
});
</script>

<template>
  <div class="site" :class="{ night }">
    <MapSurround />
    <FollowFrame />
    <ScrollRuler v-if="!route.meta.post" :sections="sections" />
    <SearchPalette ref="palette" />
    <header class="status">
      <RouterLink class="logo" :to="channels.home.path" aria-label="Kohsruhe home" data-lock="Home">KOHSRUHE</RouterLink>
      <nav id="desktop" aria-label="Channels">
        <ChannelLinks :current="channel" />
      </nav>
      <details ref="moreChannels" class="more-channels" @keydown.esc.stop="closeChannels(true)">
        <summary class="cell" aria-label="More channels">More</summary>
        <nav aria-label="More channels" @click="closeChannels()">
          <ChannelLinks :current="channel" />
        </nav>
      </details>
      <span class="preview cell push">PREVIEW</span>
      <button
        ref="searchButton" class="cell search" type="button" aria-label="Search channels and posts" aria-haspopup="dialog"
        @click="palette?.open(searchButton)"
      >
        <span class="hint" aria-hidden="true">CTRL K</span> &gt;#
      </button>
      <span class="cell"><span class="clock-label">LOCAL </span><time v-if="clock">{{ clock }}</time><span v-else>--:--:--</span></span>
      <button
        class="cell theme-toggle" type="button"
        :aria-label="night ? 'Switch to day mode' : 'Switch to night mode'"
        :aria-pressed="night" :data-lock="night ? 'Day mode' : 'Night mode'"
        @click="night = !night"
      >
        <span aria-hidden="true" :class="{ inactive: night }">☀ DAY</span>
        <span aria-hidden="true" :class="{ inactive: !night }">☾ NIGHT</span>
      </button>
    </header>
    <div class="win">
      <div class="caption"><span>{{ section }}</span><span>PREVIEW</span></div>
      <RouterView v-if="route.matched.length" :key="channel === 'photos' ? route.path : undefined" />
      <main v-else><section class="band"><h2>Page not found</h2></section></main>
      <footer>
        <a class="link" href="/rss.xml">KOHSRUHE / RSS</a><span>Clock shows your local time</span><span>Map data © OpenStreetMap contributors</span>
      </footer>
    </div>
  </div>
</template>
