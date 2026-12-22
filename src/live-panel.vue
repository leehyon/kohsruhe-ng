<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { cachedFeed, entries, fresh, loadFeed, profile } from './live';

defineProps<{ expanded: boolean }>();
const posts = ref<ReturnType<typeof entries>>([]);
const next = ref<string>();
const loading = ref(false);
const failed = ref(false);
const revealed = ref(new Set<string>());
const scrolled = ref(false);
const panel = ref<HTMLElement>();
let destination: number | undefined;

function step(direction: -1 | 1) {
  const feed = panel.value;
  if (!feed) return false;
  const current = destination ?? feed.scrollTop;
  const bottom = feed.scrollHeight - feed.clientHeight;
  // Layout offsets stay stable while the CRT boot animation scales the screen.
  const entries = feed.querySelectorAll<HTMLElement>('.live-entry');
  const stops = [0, ...Array.from(entries, entry => Math.min(entry.offsetTop, bottom)), bottom];
  const target = direction === 1
    ? stops.find(y => y > current + 1)
    : stops.reverse().find(y => y < current - 1);
  if (target === undefined) return false;
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  destination = smooth ? target : undefined;
  feed.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'instant' });
  return true;
}

defineExpose({ step, hasPosts: computed(() => posts.value.length > 0) });

function onScroll(event: Event) {
  if (event.currentTarget instanceof HTMLElement) {
    scrolled.value = event.currentTarget.scrollTop > 0;
  }
}

let request: AbortController | undefined;

async function load(cursor?: string) {
  const controller = new AbortController();
  request?.abort();
  request = controller;
  const { signal } = controller;
  loading.value = true;
  failed.value = false;
  try {
    const page = await loadFeed(signal, cursor);
    if (signal.aborted) return;
    const items = entries(page);
    posts.value = cursor ? posts.value.concat(items) : items;
    next.value = page.next;
  } catch (error) {
    if (signal.aborted) return;
    console.error('Cannot receive LIVE updates', error);
    failed.value = true;
  } finally {
    if (!signal.aborted) {
      loading.value = false;
      request = undefined;
    }
  }
}

onMounted(() => {
  const cache = cachedFeed();
  if (cache) {
    posts.value = entries(cache);
    if (fresh(cache)) {
      next.value = cache.next;
      return;
    }
  }
  load();
});

onBeforeUnmount(() => request?.abort());
</script>

<template>
  <section
    ref="panel" class="live-panel" :class="{ scrolled }" aria-label="Mastodon updates" tabindex="0"
    @scroll.passive="onScroll"
    @scrollend="destination = undefined" @wheel.passive="destination = undefined"
    @pointerdown="destination = undefined" @keydown="destination = undefined"
  >
    <div v-if="!next" role="status" class="readout">
      <template v-if="loading">TUNING IN...</template>
      <template v-else-if="failed">
        SIGNAL LOST. {{ posts.length ? 'CACHED FEED.' : '' }}
        <button type="button" class="term-command" @click="load()">RETRY</button>
      </template>
      <template v-else-if="!posts.length">RADIO SILENCE.</template>
    </div>
    <article v-for="post in posts" :key="post.id" class="live-entry">
      <a class="live-time" :href="`${profile}/${post.id}`" target="_blank" rel="noopener noreferrer">
        <time :datetime="post.date">{{ post.time }} UTC</time>
      </a>
      <button v-if="post.warning" class="readout" type="button" :aria-expanded="revealed.has(post.id)"
        @click="revealed.has(post.id) ? revealed.delete(post.id) : revealed.add(post.id)"
      >{{ post.warning }} [ {{ revealed.has(post.id) ? 'HIDE' : 'SHOW' }} ]</button>
      <template v-if="!post.warning || revealed.has(post.id)">
        <p class="live-body" :class="{ compact: !expanded }"><template v-for="(part, i) in post.body" :key="i">
          <a v-if="expanded && part.href" :href="part.href" target="_blank" rel="noopener noreferrer">{{ part.text }}</a>
          <template v-else>{{ part.text }}</template>
        </template></p>
        <div v-if="expanded && post.images.length" class="live-images">
          <a v-for="image in post.images" :key="image.url" :href="image.url" target="_blank" rel="noopener noreferrer">
            <img :src="image.preview" :alt="image.alt" loading="lazy" referrerpolicy="no-referrer">
          </a>
        </div>
        <span v-else-if="post.images.length" class="readout">[ IMG × {{ post.images.length }} ]</span>
        <a v-if="post.otherMedia" :href="`${profile}/${post.id}`" target="_blank" rel="noopener noreferrer">[ MEDIA ↗ ]</a>
      </template>
    </article>
    <div v-if="expanded && next" role="status">
      <span v-if="failed">SIGNAL LOST. </span>
      <button class="term-command" type="button" :disabled="loading" @click="load(next)">
        {{ loading ? 'RECEIVING TRANSMISSION...' : failed ? 'RETRY' : 'LOAD MORE' }}
      </button>
    </div>
  </section>
  <a class="live-source readout" :href="profile" target="_blank" rel="noopener noreferrer">
    <span>@leehyon@ohai.social ↗</span><span v-if="posts.length">{{ posts.length }} {{ posts.length === 1 ? 'POST' : 'POSTS' }}</span>
  </a>
</template>
