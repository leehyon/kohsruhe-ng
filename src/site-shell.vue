<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';

import { CHANNELS, formatNumber } from './archive';
import type { ArchivePost } from './archive';
import FollowFrame from './follow-frame.vue';
import MapSurround from './map-surround.vue';
import SearchPalette from './search-palette.vue';
import ScrollRuler from './scroll-ruler.vue';
import { ABOUT_PATH, channelPath, night, pendingPost } from './site';

// The window the whole site lives in: the map round it, the status bar, the caption strip, the
// channel shortcuts, the footer and the global search. Home and the channel pages share it.
const props = withDefaults(defineProps<{
  channel: number;
  section: string;
  sections?: string;
}>(), {
  sections: '.hero, #records .band, #whoami',
});

const emit = defineEmits<{
  select: [index: number];
  post: [post: ArchivePost];
}>();

const clock = ref('');
const palette = ref<InstanceType<typeof SearchPalette>>();
const route = useRoute();
const router = useRouter();
let timer: number | undefined;

function isCurrentPage(path: string) {
  const target = router.resolve(path).matched.at(-1);
  return target !== undefined && route.matched.at(-1) === target;
}

function pick(index: number) {
  const path = channelPath(index);
  if (path === ABOUT_PATH) {
    void router.push(path);
    return;
  }
  if (path !== '/') {
    if (isCurrentPage(path)) emit('select', index);
    else void router.push(path);
    return;
  }
  emit('select', index);
}

async function pickPost(post: ArchivePost) {
  const path = channelPath(post.channel);
  if (isCurrentPage(path)) {
    emit('post', post);
    return;
  }
  pendingPost.value = post;
  if (await router.push(path) && pendingPost.value === post) pendingPost.value = undefined;
}

function toggleNight() {
  night.value = !night.value;
}

function openSearch(event: MouseEvent) {
  const trigger = event.currentTarget;
  palette.value?.open(trigger instanceof HTMLButtonElement ? trigger : undefined);
}

onMounted(() => {
  document.title = `Kohsruhe · ${props.section} preview`;
  const localTime = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hour12: false });
  const updateClock = () => { clock.value = localTime.format(new Date()); };
  updateClock();
  timer = window.setInterval(updateClock, 1000);
});

onUnmounted(() => {
  window.clearInterval(timer);
});
</script>

<template>
  <div class="site" :class="{ night }">
    <MapSurround />
    <FollowFrame />
    <ScrollRuler :sections="sections" />
    <SearchPalette ref="palette" @channel="pick" @post="pickPost" />
    <header class="status">
      <button
        class="logo" type="button" aria-label="Kohsruhe home" data-lock="Home"
        @click="pick(0)"
      >KOHSRUHE</button>
      <nav id="desktop" aria-label="Channels">
        <component
          v-for="(item, index) in CHANNELS.slice(1)"
          :key="item.name"
          :is="item.name === 'About' ? RouterLink : 'button'"
          :to="item.name === 'About' ? ABOUT_PATH : undefined"
          :type="item.name === 'About' ? undefined : 'button'"
          :aria-current="index + 1 === channel ? (item.name === 'About' ? 'location' : 'page') : null"
          :aria-current-value="item.name === 'About' ? 'location' : undefined"
          :data-lock="`Channel ${formatNumber(index + 1)}`"
          @click="item.name !== 'About' && pick(index + 1)"
        >{{ item.name }}</component>
      </nav>
      <span class="preview cell push">PREVIEW</span>
      <button
        class="cell search" type="button" aria-label="Search channels and posts" aria-haspopup="dialog"
        @click="openSearch"
      >
        <span class="hint" aria-hidden="true">CTRL K</span> &gt;#
      </button>
      <span class="cell">LOCAL <time v-if="clock">{{ clock }}</time><span v-else>--:--:--</span></span>
      <button
        class="cell"
        type="button"
        :aria-label="night ? 'Switch to day mode' : 'Switch to night mode'"
        :aria-pressed="night"
        :data-lock="night ? 'Day mode' : 'Night mode'"
        @click="toggleNight"
      >{{ night ? '☾ NIGHT' : '☀ DAY' }}</button>
    </header>

    <div class="win">
      <div class="caption"><span>{{ props.section }}</span><span>PREVIEW</span></div>
      <nav class="direct" aria-label="Channel shortcuts">
        <component
          v-for="(item, index) in CHANNELS"
          :key="item.name"
          :is="item.name === 'About' ? RouterLink : 'button'"
          :to="item.name === 'About' ? ABOUT_PATH : undefined"
          :type="item.name === 'About' ? undefined : 'button'"
          :aria-current="index === channel ? (item.name === 'About' ? 'location' : 'page') : null"
          :aria-current-value="item.name === 'About' ? 'location' : undefined"
          :data-lock="`Channel ${formatNumber(index)}`"
          @click="item.name !== 'About' && pick(index)"
        >{{ item.name }}</component>
      </nav>
      <slot />
      <footer>
        <span>KOHSRUHE / OFFLINE PREVIEW</span><span>Sample posts · Clock shows your local time</span><span>Map data © OpenStreetMap contributors</span>
      </footer>
    </div>
  </div>
</template>
