<script setup lang="ts">
// Chip row, feed-on-hover and the print grid follow pseudoyuOS PhotoGrid.vue. See public/pseudoyuOS-LICENSE.txt.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { albums, tags } from 'virtual:photos';

import ChannelHeading from './channel-heading.vue';
import ImageViewer from './image-viewer.vue';
import { channels, formatNumber } from './site';

const { album, photoTag } = useRoute().meta;
const photos = album?.photos ?? (photoTag
  ? albums.flatMap(item => item.photos.filter(photo => photo.tags.includes(photoTag)))
  : []);
const gallery = album?.title ?? (photoTag ? `#${photoTag}` : undefined);

const view = ref<'cover' | 'contain'>('contain');
const open = ref(-1);
const shot = ref<HTMLElement>();
const feed = ref(-1);
const clock = ref('');
const dimensions = ref<string[]>([]);
let tick: number | undefined;
let coarseQuery: MediaQueryList | undefined;
let observer: IntersectionObserver | undefined;
let onCoarseChange: (() => void) | undefined;

function now() {
  clock.value = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(new Date());
}

function hover(event: PointerEvent, index: number) {
  if (event.pointerType === 'mouse') feed.value = index;
}

function measure(image: EventTarget | null) {
  if (image instanceof HTMLImageElement && image.naturalWidth)
    dimensions.value[Number(image.dataset.photoIndex)] = `${image.naturalWidth}×${image.naturalHeight}`;
}

function keep(index: number) {
  if (feed.value === index) feed.value = -1;
}

function press(event: KeyboardEvent) {
  event.preventDefault();
  (event.target as HTMLElement).click();
}

// A finger has no hover: the print under the middle of the screen takes the feed as it scrolls past
function observe(on: boolean) {
  observer?.disconnect();
  observer = undefined;
  if (!on || !shot.value) return;
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const index = Number((entry.target as HTMLElement).dataset.photoIndex);
      if (entry.isIntersecting) feed.value = index;
      else if (feed.value === index) feed.value = -1;
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  shot.value.querySelectorAll('img[data-photo-index]').forEach((img) => observer!.observe(img));
}

watch(feed, (index) => {
  window.clearInterval(tick);
  if (index < 0) return;
  now();
  tick = window.setInterval(now, 1000);
});

onMounted(() => {
  shot.value?.querySelectorAll('img[data-photo-index]').forEach(measure);
  coarseQuery = window.matchMedia('(hover: none)');
  onCoarseChange = () => observe(coarseQuery!.matches);
  coarseQuery.addEventListener('change', onCoarseChange);
  onCoarseChange();
});

onBeforeUnmount(() => {
  window.clearInterval(tick);
  observer?.disconnect();
  if (coarseQuery && onCoarseChange) coarseQuery.removeEventListener('change', onCoarseChange);
});
</script>

<template>
  <main class="photos-page">
    <section class="band">
      <ChannelHeading channel="photos">
        {{ gallery ? `${photos.length} ${photos.length === 1 ? 'print' : 'prints'}` : `${albums.length} ${albums.length === 1 ? 'album' : 'albums'}` }}
      </ChannelHeading>
      <nav class="filters" aria-label="Photo tags">
        <RouterLink :to="channels.photos.path">Albums</RouterLink>
        <RouterLink v-for="item in tags" :key="item.path" :to="item.path" lang="zh-CN">
          #{{ item.tag }} · {{ item.count }}
        </RouterLink>
      </nav>
      <div v-if="!gallery" class="albums">
        <RouterLink v-for="(item, index) in albums" :key="item.path" class="album-card" :to="item.path">
          <img :src="item.photos[0].file" alt="" loading="lazy">
          <span class="album-label">
            <span class="meta">{{ formatNumber(index + 1) }}</span>
            <strong lang="zh-CN">{{ item.title }}</strong>
            <span class="meta">{{ item.photos.length }} {{ item.photos.length === 1 ? 'print' : 'prints' }} →</span>
          </span>
        </RouterLink>
        <p v-if="!albums.length">No albums yet.</p>
      </div>
      <div v-if="gallery" class="head">
        <h3 lang="zh-CN">{{ gallery }}</h3>
        <span class="seg" role="group" aria-label="View">
          <button :class="{ on: view === 'cover' }" :aria-pressed="view === 'cover'" @click="view = 'cover'">Crop</button>
          <button :class="{ on: view === 'contain' }" :aria-pressed="view === 'contain'" @click="view = 'contain'">Whole</button>
        </span>
      </div>
      <p v-if="album?.description" class="description" lang="zh-CN">{{ album.description }}</p>
      <div v-if="gallery" ref="shot" class="prints">
        <figure v-for="(photo, index) in photos" :key="index">
          <span
            class="shot" :class="{ feed: feed === index }"
            @pointerenter="hover($event, index)" @pointerleave="keep(index)"
          >
            <img
              :src="photo.file"
              :alt="photo.caption"
              :data-photo-index="index"
              @load="measure($event.currentTarget)"
              loading="lazy"
              :class="view === 'cover' ? 'crop' : 'whole'"
              tabindex="0"
              role="button"
              aria-haspopup="dialog"
              :aria-label="`${photo.caption} — open large`"
              @focus="feed = index"
              @blur="keep(index)"
              @keydown.enter="press"
              @keydown.space="press"
              @click="open = index"
            >
            <span v-if="feed === index" class="hud" aria-hidden="true">
              <b>CAM {{ formatNumber(index + 1) }}/{{ formatNumber(photos.length) }}</b>
              <span class="tc">{{ clock }}</span>
              <span v-if="dimensions[index]" class="px">{{ dimensions[index] }}</span>
            </span>
          </span>
          <figcaption class="lbl">
            <span lang="zh-CN">{{ photo.caption }}</span>
            <RouterLink v-if="photoTag" class="link" :to="photo.albumPath" lang="zh-CN">{{ photo.album }} →</RouterLink>
          </figcaption>
        </figure>
      </div>
    </section>
    <ImageViewer v-if="open >= 0" :photos="photos" :index="open"
      @close="open = -1" @step="open = $event"
    />
  </main>
</template>

<style scoped>
.band {
  padding: 31px 39px 35px;
  overflow-wrap: anywhere;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}
.filters a {
  border: 1px solid var(--rule);
  color: inherit;
  padding: 6px 10px;
  text-decoration: none;
  font: 13px/1.5 var(--mono);
}
.filters a:is(:hover, [aria-current]), .album-card:is(:hover, :focus-visible) .album-label {
  background: var(--yellow);
  color: #191811;
}
.albums {
  display: grid;
  gap: 24px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
}
.album-card {
  color: inherit;
  text-decoration: none;
  background: var(--well);
  border: 1px solid var(--rule);
}
.album-card img {
  width: 100%;
  display: block;
  aspect-ratio: 3 / 2;
  object-fit: cover;
}
.album-label {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 12px;
}
.album-label strong {
  flex: 1;
}
.album-label .meta {
  color: inherit;
}
.head h3 {
  margin: 0 auto 0 0;
}
.description {
  max-width: 42rem;
  margin: 0 0 24px;
  color: var(--muted);
  white-space: pre-line;
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  margin: -4px 0 16px;
}
.seg {
  display: inline-flex;
}
.seg > * {
  height: 28px;
  padding: 0 12px;
  margin-left: -1px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 12px/1.4 var(--mono);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--case-ink);
  cursor: pointer;
  border: 1px solid var(--edge);
  background: linear-gradient(var(--light), var(--shell));
  box-shadow:
    inset 1px 1px var(--light),
    inset -1px -1px var(--rivet),
    0 1px var(--rivet);
}
.seg > :first-child {
  margin-left: 0;
}
.seg > .on {
  background: var(--paper);
  box-shadow: inset 1px 1px var(--line);
  font-weight: 600;
}
.seg > .on::before {
  content: '';
  width: 6px;
  height: 6px;
  background: var(--yellow);
  box-shadow: 0 0 0 1px var(--ink);
  flex: none;
}
.prints {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px 16px;
  align-items: start;
}
/* each print keeps its own shape, as on pseudoyuOS's wall: the grid rows are as tall as their tallest print */
.prints img {
  object-position: center;
}
figure {
  margin: 0;
  min-width: 0;
}
.shot {
  position: relative;
  display: block;
  cursor: zoom-in;
}
.shot img {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--rule);
  background: var(--well);
  cursor: zoom-in;
  transition: filter 120ms;
}
.shot img:focus-visible {
  outline: 2px solid #a17200;
  outline-offset: 2px;
}
.night .shot img:focus-visible {
  outline-color: var(--yellow);
}
.shot img.crop {
  aspect-ratio: 1;
  object-fit: cover;
}
figcaption {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.4;
}
figcaption .meta {
  font-size: 11px;
}
/* the feed: the print in grey under the picture's lines, its camera and frame on top, the clock and its size below;
   type over the picture keeps a dark plate, so it reads on any print */
.shot.feed img {
  filter: grayscale(1) contrast(1.15) brightness(0.9);
}
.shot.feed::after {
  content: '';
  position: absolute;
  inset: 1px;
  pointer-events: none;
  background: repeating-linear-gradient(180deg, transparent 0 2px, rgba(0, 0, 0, 0.22) 2px 3px);
}
.hud {
  position: absolute;
  inset: 1px;
  z-index: 4;
  pointer-events: none;
  font: 500 10px/14px var(--mono);
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
  color: #f4f4f2;
}
.hud > * {
  position: absolute;
  padding: 0 4px;
  background: rgba(10, 10, 10, 0.72);
  white-space: nowrap;
}
.hud b {
  left: 6px;
  top: 6px;
  font-weight: 600;
}
.hud .tc {
  left: 6px;
  bottom: 6px;
}
.hud .px {
  right: 6px;
  bottom: 6px;
}
@media (prefers-reduced-motion: reduce) {
  .shot img {
    transition: none;
  }
}
@media (max-width: 1100px) {
  .prints {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 920px) {
  .band {
    padding: 24px 23px;
  }
}
@media (max-width: 720px) {
  .prints {
    grid-template-columns: minmax(0, 1fr);
  }
  .seg > * {
    height: 44px;
    padding: 0 14px;
  }
}
@media (max-width: 620px) {
  .band {
    padding: 22px 13px;
  }
}
</style>
