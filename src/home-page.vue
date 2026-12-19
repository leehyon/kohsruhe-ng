<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import { CHANNELS, formatNumber, NO_RESULTS, POSTS, searchArchive } from './archive';
import type { ArchivePost } from './archive';
import ActivityHeading from './activity-heading.vue';
import ArchiveFeed from './archive-feed.vue';
import ChannelHeading from './channel-heading.vue';
import CityTrace from './city-trace.vue';
import EmptyYear from './empty-year.vue';
import FollowFrame from './follow-frame.vue';
import MapSurround from './map-surround.vue';
import {
  formatMomentTime, momentsNotice, useMoments,
} from './moments';

const Footprints = defineAsyncComponent(() => import('./footprints.vue'));
const { moments, state: momentsState } = useMoments();
const notice = computed(() => momentsNotice(momentsState.value, moments.value.length));
const channel = ref(0);
const powered = ref(true);
const screenReady = ref(false);
const night = ref(false);
const story = ref<ArchivePost>();
let storyTrigger: HTMLButtonElement | undefined;
const screenChannel = ref(0);
const screenStory = ref<ArchivePost>();
const screenResults = ref<HTMLElement>();
const screenBack = ref<HTMLButtonElement>();
let resultsScrollTop = 0;
const search = ref('');
const clock = ref('');
const yearIndex = ref(0);
const topicIndex = ref(0);
const searchField = ref<HTMLInputElement>();
const records = ref<HTMLElement>();
const recent = ref<HTMLElement>();
const home = ref<HTMLButtonElement>();
const channelName = computed(() => CHANNELS[channel.value].name);
const momentsCount = computed(() => {
  if (momentsState.value === 'idle' || momentsState.value === 'loading')
    return 'LOADING';
  if (momentsState.value === 'error')
    return 'UNAVAILABLE';
  return `${moments.value.length} ${moments.value.length === 1 ? 'moment' : 'moments'}`;
});
const hasQuery = computed(() => Boolean(search.value.trim()));
const publishedYears = new Set(POSTS.flatMap(({ year }) => year === undefined ? [] : [year]));
const years = [...new Set([2022, 2023, 2024, 2025, 2026, ...publishedYears])]
  .sort((a, b) => b - a);
const selectedYear = computed<number | undefined>(() => years[yearIndex.value - 1]);
const emptyYear = computed(() => {
  const year = selectedYear.value;
  return year !== undefined && !publishedYears.has(year) ? year : undefined;
});
const topics = [...new Set(POSTS.map(({ channel }) => channel))].sort((a, b) => a - b);
const dials = [
  { label: 'Year', index: yearIndex, options: ['ALL', ...years.map(String)] },
  { label: 'Topic', index: topicIndex, options: ['ALL', ...topics.map((id) => CHANNELS[id].name)] },
];
const showScreenMoments = computed(() => screenChannel.value === 1 && !hasQuery.value);
const matches = computed(() => searchArchive(
  search.value, selectedYear.value, topics[topicIndex.value - 1],
).filter((post) => screenChannel.value < 2 || post.channel === screenChannel.value));
const frequency = computed(() =>
  `CH ${formatNumber(screenChannel.value)} · ${CHANNELS[screenChannel.value].name.toUpperCase()}`,
);
const path = computed(() => story.value ? CHANNELS[story.value.channel].name : channelName.value);
const channelPosts = computed(() => POSTS.filter((post) => post.channel === channel.value));
const latestPosts = POSTS.slice(0, 5);
const presets = CHANNELS.slice(0, 4);
let timer: number | undefined;

function reveal(element = records.value, block: ScrollLogicalPosition = 'start') {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block });
}

function current(index: number) {
  return index === channel.value ? 'page' : undefined;
}

async function tune(index: number, revealChannel = false) {
  channel.value = index;
  story.value = undefined;
  if (!revealChannel) return;

  await nextTick();
  if (index === 0) {
    home.value?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } else {
    reveal();
  }
}

function tuneScreen(index: number) {
  screenChannel.value = index;
  search.value = '';
  screenStory.value = undefined;
  if (screenResults.value) screenResults.value.scrollTop = 0;
}

watch([screenChannel, search, yearIndex, topicIndex], () => {
  screenStory.value = undefined;
  if (screenResults.value) screenResults.value.scrollTop = 0;
});

async function openScreenPost(post: ArchivePost) {
  resultsScrollTop = screenResults.value?.scrollTop ?? 0;
  screenStory.value = post;
  await nextTick();
  if (screenResults.value) screenResults.value.scrollTop = 0;
  screenBack.value?.focus({ preventScroll: true });
}

async function closeScreenPost() {
  const id = screenStory.value?.id;
  screenStory.value = undefined;
  await nextTick();
  if (!screenResults.value) return;
  screenResults.value.scrollTop = resultsScrollTop;
  screenResults.value.querySelector<HTMLButtonElement>(`[data-post="${id}"]`)
    ?.focus({ preventScroll: true });
}

function dialAngle(index: number, count: number) {
  return -125 + (250 * index) / Math.max(1, count - 1);
}

function stepDial(dial: (typeof dials)[number], offset: number) {
  const count = dial.options.length;
  dial.index.value = (dial.index.value + offset + count) % count;
}

async function showLatest() {
  await tune(0);
  await nextTick();
  reveal(recent.value);
}

async function openPost(post: ArchivePost, trigger?: Event) {
  storyTrigger = trigger?.currentTarget instanceof HTMLButtonElement
    ? trigger.currentTarget
    : undefined;
  story.value = post;
  await nextTick();
  reveal();
}

async function closePost() {
  const previous = story.value?.id;
  story.value = undefined;
  await nextTick();
  reveal((storyTrigger?.isConnected && !storyTrigger.closest('[inert]') ? storyTrigger : undefined)
    ?? records.value?.querySelector<HTMLButtonElement>(`[data-post="${previous}"]`)
    ?? records.value, 'nearest');
}

async function focusSearch() {
  powered.value = true;
  await nextTick();
  searchField.value?.focus();
}

function handleShortcut(event: KeyboardEvent) {
  const editing = event.target instanceof Element
    && event.target.closest('input,textarea,[contenteditable]');
  const slash = !editing && event.key === '/' && !event.ctrlKey && !event.altKey && !event.metaKey;
  const command = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
  if (!event.defaultPrevented && (slash || command)) {
    event.preventDefault();
    void focusSearch();
  }
}

onMounted(() => {
  screenReady.value = true;
  const localTime = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hour12: false });
  const updateClock = () => { clock.value = localTime.format(new Date()); };
  updateClock();
  timer = window.setInterval(updateClock, 1000);
  window.addEventListener('keydown', handleShortcut);
});

onUnmounted(() => {
  window.clearInterval(timer);
  window.removeEventListener('keydown', handleShortcut);
});
</script>

<template>
  <div class="site" :class="{ night }">
    <MapSurround />
    <FollowFrame />
    <header class="status">
      <button
        ref="home" class="logo" type="button" aria-label="Kohsruhe home" data-lock="Home"
        @click="tune(0, true)"
      >KOHSRUHE</button>
      <nav id="desktop" aria-label="Channels">
        <button
          v-for="(item, index) in CHANNELS.slice(1)"
          :key="item.name"
          type="button"
          :aria-current="current(index + 1)"
          :data-lock="`Channel ${formatNumber(index + 1)}`"
          @click="tune(index + 1, true)"
        >{{ item.name }}</button>
      </nav>
      <span class="preview cell push">PREVIEW</span>
      <button
        class="cell" type="button" aria-label="Search the public archive" data-lock="Search · /"
        @click="focusSearch"
      >
        / &gt;_
      </button>
      <span class="cell">LOCAL <time v-if="clock">{{ clock }}</time><span v-else>--:--:--</span></span>
      <button
        class="cell"
        type="button"
        :aria-label="night ? 'Switch to day mode' : 'Switch to night mode'"
        :aria-pressed="night"
        :data-lock="night ? 'Day mode' : 'Night mode'"
        @click="night = !night"
      >{{ night ? '☾ NIGHT' : '☀ DAY' }}</button>
    </header>

    <div class="win">
      <div class="caption"><span>{{ path }}</span><span>PREVIEW</span></div>
      <nav class="direct" aria-label="Channel shortcuts">
        <button
          v-for="(item, index) in CHANNELS"
          :key="item.name"
          type="button"
          :aria-current="current(index)"
          :data-lock="`Channel ${formatNumber(index)}`"
          @click="tune(index, true)"
        >{{ item.name }}</button>
      </nav>
      <main>
        <section class="hero" aria-label="Kohsruhe home">
          <div class="intro">
            <ActivityHeading />
            <p class="lead">
              I’ve lived in each for over a year. Read my
              <button type="button" class="link" data-lock="Channel 01" @click="tune(1, true)">
                moments</button>,
              <button type="button" class="link" data-lock="Channel 02" @click="tune(2, true)">
                weekly updates
              </button>
              and <button type="button" class="link" data-lock="Latest posts" @click="showLatest">
                latest posts</button>.
            </p>
            <CityTrace />
          </div>

          <aside
            class="machine" :class="{ off: !powered, 'screen-ready': screenReady }"
            aria-label="CRT channel selector and search"
          >
            <div class="screws" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <div class="grille left" aria-hidden="true"></div>
            <div class="grille right" aria-hidden="true"></div>
            <div class="hardware">
              <div class="serial">
                <span class="plate">K / MONITOR · K–01</span>
                <small>OFFLINE ARCHIVE · PREVIEW</small>
              </div>
              <span class="vents" aria-hidden="true"></span>
              <span class="pilot" aria-hidden="true"></span>
            </div>
            <div class="hood">
              <div class="glass">
                <div id="screen" :inert="!powered" :aria-hidden="powered ? undefined : true">
                  <div class="frequency">
                    <span>KOHSRUHE · PREVIEW</span><span aria-live="polite">{{ frequency }}</span>
                  </div>
                  <div v-if="!showScreenMoments" class="filters" aria-live="polite">
                    <span v-for="dial in dials" :key="dial.label">
                      {{ dial.label }} <b>{{ dial.options[dial.index.value] }}</b>
                    </span>
                  </div>
                  <EmptyYear v-if="!showScreenMoments && emptyYear !== undefined" :year="emptyYear" />
                  <template v-else>
                    <p v-if="!showScreenMoments" class="readout" aria-live="polite">
                      {{ matches.length }} {{ matches.length === 1 ? 'match' : 'matches' }} · Moments excluded
                    </p>
                    <div id="term-results" ref="screenResults">
                      <template v-if="screenStory">
                        <button
                          ref="screenBack" class="term-hit" type="button" data-lock="Back to results"
                          @click="closeScreenPost"
                        >Back to results</button>
                        <article class="term-preview" lang="zh-CN">
                          <h2>{{ screenStory.title }}</h2>
                          <p>{{ screenStory.excerpt }}</p>
                        </article>
                      </template>
                      <template v-else-if="showScreenMoments">
                        <p v-for="moment in moments" :key="moment.id" class="term-moment" lang="zh-CN">
                          {{ moment.text }}
                        </p>
                        <p v-if="notice" class="readout">{{ notice }}</p>
                      </template>
                      <template v-else>
                        <button
                          v-for="post in matches"
                          :key="post.id"
                          class="term-hit"
                          :data-post="post.id"
                          :data-lock="`Post ${formatNumber(post.id)}`"
                          lang="zh-CN"
                          type="button"
                          @click="openScreenPost(post)"
                        >{{ post.title }}</button>
                        <p v-if="!matches.length" class="readout">{{ NO_RESULTS }}</p>
                      </template>
                    </div>
                  </template>
                  <form class="prompt" @submit.prevent>
                    <span aria-hidden="true">&gt;_</span>
                    <input
                      ref="searchField"
                      v-model="search"
                      type="search"
                      data-lock="Search archive"
                      placeholder="Search the archive…"
                      aria-label="Search public posts, excluding Moments"
                      autocomplete="off"
                      :disabled="!powered"
                    >
                  </form>
                </div>
              </div>
            </div>
            <div class="controls">
              <div class="knobs" role="group" aria-label="Archive filters">
                <div v-for="dial in dials" :key="dial.label" class="knob">
                  <svg class="ticks" viewBox="0 0 48 48" aria-hidden="true">
                    <line
                      v-for="(option, index) in dial.options"
                      :key="option"
                      x1="24" y1="1" x2="24" :y2="index === dial.index.value ? 6 : 4"
                      :transform="`rotate(${dialAngle(index, dial.options.length)} 24 24)`"
                    />
                  </svg>
                  <button
                    class="dial"
                    type="button"
                    :aria-label="`${dial.label}: ${dial.options[dial.index.value]}`"
                    :data-lock="`${dial.label} · ${dial.options[dial.index.value]}`"
                    :style="{ '--turn': `${dialAngle(dial.index.value, dial.options.length)}deg` }"
                    :disabled="!powered"
                    @click="stepDial(dial, 1)"
                    @keydown.left.prevent="stepDial(dial, -1)"
                    @keydown.right.prevent="stepDial(dial, 1)"
                    @keydown.home.prevent="dial.index.value = 0"
                    @keydown.end.prevent="dial.index.value = dial.options.length - 1"
                  ><span class="needle"></span></button>
                  <span>{{ dial.label }}</span>
                </div>
              </div>
              <div class="presets" role="group" aria-label="Channel presets">
                <button
                  v-for="(item, index) in presets"
                  :key="item.name"
                  class="key"
                  :data-lock="`Channel ${formatNumber(index)}`"
                  type="button"
                  :aria-pressed="screenChannel === index"
                  :disabled="!powered"
                  @click="tuneScreen(index)"
                ><b>{{ formatNumber(index) }}</b>{{ item.name }}</button>
              </div>
              <button
                id="power" class="key" type="button" aria-label="CRT power"
                :data-lock="powered ? 'Power off' : 'Power on'"
                :aria-pressed="powered" @click="powered = !powered"
              >PWR</button>
            </div>
          </aside>
        </section>

        <div id="records" ref="records" tabindex="-1">
          <section v-if="story" class="band">
            <button type="button" class="back link" data-lock="Back" @click="closePost">
              ← Back to {{ channelName }}
            </button>
            <article>
              <span class="meta">{{ CHANNELS[story.channel].name }} · Sample excerpt</span>
              <h2 lang="zh-CN">{{ story.title }}</h2>
              <p lang="zh-CN">{{ story.excerpt }}</p>
            </article>
          </section>
          <template v-else-if="channel === 0">
            <section class="band">
              <div class="section-head">
                <h2>Moments</h2>
                <button type="button" class="link" data-lock="Channel 01" @click="tune(1, true)">
                  All moments →
                </button>
              </div>
              <div v-if="moments.length" class="timeline">
                <span class="meta">{{ formatMomentTime(moments[0].createdAt) }}</span>
                <p lang="zh-CN">{{ moments[0].text }}</p>
              </div>
              <p v-else-if="notice" class="meta">{{ notice }}</p>
              <nav class="index" aria-label="Channel index">
                <button
                  v-for="(item, index) in CHANNELS"
                  :key="item.name" type="button" :aria-current="current(index)"
                  :data-lock="`Channel ${formatNumber(index)}`"
                  @click="tune(index, true)"
                >{{ item.name }}</button>
              </nav>
            </section>
            <section id="recent" ref="recent" class="band" tabindex="-1">
              <div class="section-head">
                <h2>Latest posts</h2><span class="meta">05 · PREVIEW</span>
              </div>
              <ArchiveFeed :posts="latestPosts" @open="openPost" />
            </section>
          </template>
          <section v-else-if="channel === 1" class="band">
            <ChannelHeading :channel="channel">{{ momentsCount }}</ChannelHeading>
            <p v-if="!moments.length && notice" class="meta" aria-live="polite">{{ notice }}</p>
            <div v-for="moment in moments" :key="moment.id" class="timeline">
              <span class="meta">{{ formatMomentTime(moment.createdAt) }}</span>
              <p lang="zh-CN">{{ moment.text }}</p>
            </div>
          </section>
          <section v-else-if="channelName === 'Footprints'" class="band">
            <Footprints :night="night" :channel="channel" />
          </section>
          <section v-else class="band">
            <ChannelHeading :channel="channel" />
            <ArchiveFeed :posts="channelPosts" @open="openPost" />
          </section>
        </div>
      </main>
      <footer>
        <span>KOHSRUHE / OFFLINE PREVIEW</span><span>Sample posts · Clock shows your local time</span><span>Map data © OpenStreetMap contributors</span>
      </footer>
    </div>
  </div>
</template>
