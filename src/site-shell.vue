<script setup lang="ts">
import { useHead } from '@unhead/vue';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import ChannelLinks from './channel-links.vue';
import FollowFrame from './follow-frame.vue';
import MapSurround from './map-surround.vue';
import { buildPageHead } from './page-meta';
import { REMARK42_HOST } from './remark42';
import SearchPalette from './search-palette.vue';
import ScrollRuler from './scroll-ruler.vue';
import { ABOUT_HASH, channels, night, toggleNight } from './site';

const clock = ref('');
const palette = ref<InstanceType<typeof SearchPalette>>();
const searchButton = ref<HTMLButtonElement>();
const channelDrawer = ref<HTMLDetailsElement>();
function closeDrawer(restoreFocus = false) {
  const drawer = channelDrawer.value;
  if (!drawer?.open) return;
  const hadFocus = drawer.contains(document.activeElement);
  drawer.open = false;
  if (restoreFocus || hadFocus) drawer.querySelector('summary')?.focus();
}
function dismissDrawer() {
  const drawer = channelDrawer.value;
  if (drawer?.open) drawer.open = false;
}
function onDrawerFocusOut(event: FocusEvent) {
  const drawer = channelDrawer.value;
  if (!drawer?.open || !(event.relatedTarget instanceof Node)) return;
  if (!drawer.contains(event.relatedTarget)) dismissDrawer();
}
function onDrawerOutsidePointer(event: PointerEvent) {
  const drawer = channelDrawer.value;
  if (!drawer?.open || !(event.target instanceof Node)) return;
  if (!drawer.contains(event.target)) dismissDrawer();
}
const route = useRoute();
const channel = computed(() => route.meta.channel === 'home' && route.hash === ABOUT_HASH
  ? 'about' : route.meta.channel);
const section = computed(() => channels[channel.value]?.name ?? 'Not found');
const sections = computed(() => {
  if (route.meta.channel === 'home') return '.hero, #records .band, #whoami';
  return channel.value === 'photos' ? '.prints figure, .album-card' : '.band';
});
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

watch(() => route.fullPath, () => {
  restoreTitle();
  closeDrawer();
});
useHead(() => {
  const { post, tag, album, photoTag } = route.meta;
  const head = buildPageHead({
    channel: channel.value,
    path: route.path,
    post,
    tag,
    album,
    photoTag,
  }, __SITE_ORIGIN__);
  return {
    title: signalLost.value ? 'SIGNAL LOST'
      : reacquired.value ? 'REACQUIRED' : head.title,
    meta: head.meta,
    link: [
      ...head.link,
      // The comments widget is fetched from the comments origin only when a reader opens it;
      // warm the connection while an article is parsed, nowhere else.
      ...(post
        ? [{ key: 'remark42-preconnect', rel: 'preconnect' as const, href: REMARK42_HOST, crossorigin: 'anonymous' as const }]
        : []),
      { key: 'favicon', rel: 'icon', href: signalLost.value ? '/signal-lost.svg' : '/favicon.ico',
        sizes: signalLost.value ? 'any' : '16x16 32x32 48x48' },
    ],
  };
});

let timer: number | undefined;
onMounted(() => {
  document.addEventListener('visibilitychange', updateSignal);
  document.addEventListener('pointerdown', onDrawerOutsidePointer, true);
  updateSignal();
  const localTime = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hour12: false });
  const updateClock = () => { clock.value = localTime.format(new Date()); };
  updateClock();
  timer = window.setInterval(updateClock, 1000);
});
onUnmounted(() => {
  document.removeEventListener('visibilitychange', updateSignal);
  document.removeEventListener('pointerdown', onDrawerOutsidePointer, true);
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
      <button
        ref="searchButton" class="cell search push" type="button" aria-label="Search channels and posts" aria-haspopup="dialog"
        @click="palette?.open(searchButton)"
      >
        <span class="hint" aria-hidden="true">CTRL K</span> &gt;#
      </button>
      <span class="cell clock"><span class="clock-label">LOCAL </span><time v-if="clock">{{ clock }}</time><span v-else>--:--:--</span></span>
      <button
        class="cell theme-toggle" type="button"
        aria-label="Night mode"
        :aria-pressed="night" :data-lock="night ? 'Day mode' : 'Night mode'"
        @click="toggleNight()"
      >
        <span aria-hidden="true" :class="{ inactive: night }">☀ DAY</span>
        <span aria-hidden="true" :class="{ inactive: !night }">☾ NIGHT</span>
      </button>
      <details ref="channelDrawer" class="channel-drawer" @keydown.esc.stop="closeDrawer(true)" @focusout="onDrawerFocusOut">
        <summary class="cell" aria-label="Channels">
          <svg class="drawer-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="M2 4h12M2 8h12M2 12h12" />
          </svg>
        </summary>
        <nav aria-label="Channels" @click="closeDrawer()">
          <ChannelLinks :current="channel" />
        </nav>
      </details>
    </header>
    <div class="win">
      <div class="caption"><span>{{ section }}</span></div>
      <RouterView v-if="route.matched.length" :key="channel === 'photos' ? route.path : undefined" />
      <main v-else><section class="band"><h2>Page not found</h2></section></main>
      <footer>
        <a class="link" href="/rss.xml">KOHSRUHE / RSS</a><span>Local time comes from your device</span><span>Map data <a class="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> · ODbL</span>
      </footer>
    </div>
  </div>
</template>
