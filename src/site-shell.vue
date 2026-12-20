<script setup lang="ts">
import { useHead } from '@unhead/vue';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import ChannelLinks from './channel-links.vue';
import FollowFrame from './follow-frame.vue';
import MapSurround from './map-surround.vue';
import SearchPalette from './search-palette.vue';
import ScrollRuler from './scroll-ruler.vue';
import { ABOUT_HASH, channels, night } from './site';

const clock = ref('');
const palette = ref<InstanceType<typeof SearchPalette>>();
const searchButton = ref<HTMLButtonElement>();
const route = useRoute();
const channel = computed(() => route.meta.channel === 'home' && route.hash === ABOUT_HASH
  ? 'about' : route.meta.channel);
const section = computed(() => channels[channel.value]?.name ?? 'Not found');
const sections = computed(() => {
  if (route.meta.channel === 'home') return '.hero, #records .band, #whoami';
  return channel.value === 'photos' ? '.prints figure' : '.band';
});
useHead(() => ({
  title: route.meta.post ? `${route.meta.post.title} · Kohsruhe` : `Kohsruhe · ${section.value} preview`,
  meta: [{ name: 'description', content: route.meta.post?.excerpt
    ?? (channel.value === 'home' ? "Kohsruhe, my journal from five cities I've called home." : `Kohsruhe · ${section.value}`) }],
}));

let timer: number | undefined;
onMounted(() => {
  const localTime = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hour12: false });
  const updateClock = () => { clock.value = localTime.format(new Date()); };
  updateClock();
  timer = window.setInterval(updateClock, 1000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <div class="site" :class="{ night }">
    <MapSurround />
    <FollowFrame />
    <ScrollRuler :sections="sections" />
    <SearchPalette ref="palette" />
    <header class="status">
      <RouterLink class="logo" :to="channels.home.path" aria-label="Kohsruhe home" data-lock="Home">KOHSRUHE</RouterLink>
      <nav id="desktop" aria-label="Channels">
        <ChannelLinks :current="channel" desktop />
      </nav>
      <span class="preview cell push">PREVIEW</span>
      <button
        ref="searchButton" class="cell search" type="button" aria-label="Search channels and posts" aria-haspopup="dialog"
        @click="palette?.open(searchButton)"
      >
        <span class="hint" aria-hidden="true">CTRL K</span> &gt;#
      </button>
      <span class="cell">LOCAL <time v-if="clock">{{ clock }}</time><span v-else>--:--:--</span></span>
      <button
        class="cell" type="button"
        :aria-label="night ? 'Switch to day mode' : 'Switch to night mode'"
        :aria-pressed="night" :data-lock="night ? 'Day mode' : 'Night mode'"
        @click="night = !night"
      >{{ night ? '☾ NIGHT' : '☀ DAY' }}</button>
    </header>
    <div class="win">
      <div class="caption"><span>{{ section }}</span><span>PREVIEW</span></div>
      <nav class="direct" aria-label="Channel shortcuts">
        <ChannelLinks :current="channel" />
      </nav>
      <RouterView v-if="route.matched.length" />
      <main v-else><section class="band"><h2>Page not found</h2></section></main>
      <footer>
        <span>KOHSRUHE / OFFLINE PREVIEW</span><span>Sample posts · Clock shows your local time</span><span>Map data © OpenStreetMap contributors</span>
      </footer>
    </div>
  </div>
</template>
