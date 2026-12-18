<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';

import { CHANNELS, formatNumber, MOMENTS, NO_RESULTS, POSTS, searchArchive } from './archive';
import type { ArchivePost } from './archive';
import ArchiveFeed from './archive-feed.vue';
import CityTrace from './city-trace.vue';
import MapSurround from './map-surround.vue';

const channel = ref(0);
const powered = ref(true);
const night = ref(false);
const story = ref<ArchivePost>();
const search = ref('');
const clock = ref('');
const searchField = ref<HTMLInputElement>();
const records = ref<HTMLElement>();
const recent = ref<HTMLElement>();
const home = ref<HTMLButtonElement>();
const channelName = computed(() => CHANNELS[channel.value].name);
const hasQuery = computed(() => Boolean(search.value.trim()));
const matches = computed(() => searchArchive(search.value));
const frequency = computed(() =>
  `CH ${formatNumber(channel.value)} · ${channelName.value.toUpperCase()}`,
);
const path = computed(() => {
  if (story.value) return CHANNELS[story.value.channel].name;
  return hasQuery.value ? 'Search' : channelName.value;
});
const channelPosts = computed(() => POSTS.filter((post) => post.channel === channel.value));
const latestPosts = POSTS.slice(0, 5);
const presets = CHANNELS.slice(0, 4);
const dials = [
  { name: 'Previous', label: 'PREV', offset: -1 },
  { name: 'Next', label: 'NEXT', offset: 1 },
];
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
  search.value = '';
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

function step(offset: number) {
  void tune((channel.value + offset + CHANNELS.length) % CHANNELS.length);
}

async function showLatest() {
  await tune(0);
  await nextTick();
  reveal(recent.value);
}

async function openPost(post: ArchivePost) {
  story.value = post;
  await nextTick();
  reveal();
}

async function closePost() {
  const previous = story.value?.id;
  story.value = undefined;
  await nextTick();
  reveal(records.value?.querySelector<HTMLButtonElement>(`[data-post="${previous}"]`)
    ?? records.value, 'nearest');
}

async function clearSearch() {
  search.value = '';
  await nextTick();
  reveal();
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
    <MapSurround :night="night" />
    <header class="status">
      <button
        ref="home" class="logo" type="button" aria-label="Kohsruhe home" @click="tune(0, true)"
      >KOHSRUHE</button>
      <nav id="desktop" aria-label="Channels">
        <button
          v-for="(item, index) in CHANNELS.slice(1)"
          :key="item.name"
          type="button"
          :aria-current="current(index + 1)"
          @click="tune(index + 1, true)"
        >{{ item.name }}</button>
      </nav>
      <span class="preview cell push">PREVIEW</span>
      <button class="cell" type="button" aria-label="Search the public archive" @click="focusSearch">
        / &gt;_
      </button>
      <span class="cell">LOCAL <time v-if="clock">{{ clock }}</time><span v-else>--:--:--</span></span>
      <button
        class="cell"
        type="button"
        :aria-label="night ? 'Switch to day mode' : 'Switch to night mode'"
        :aria-pressed="night"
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
          @click="tune(index, true)"
        >{{ item.name }}</button>
      </nav>
      <main>
        <section class="hero" aria-label="Kohsruhe home">
          <div class="intro">
            <h1>Kohsruhe,<span>my journal from</span><em>five cities</em> I’ve<span>called home.</span></h1>
            <p class="lead">
              I’ve lived in each for over a year. Read my
              <button class="link" type="button" @click="tune(1, true)">moments</button>,
              <button class="link" type="button" @click="tune(2, true)">weekly updates</button>
              and <button class="link" type="button" @click="showLatest">latest posts</button>.
            </p>
            <CityTrace />
          </div>

          <aside class="machine" :class="{ off: !powered }" aria-label="CRT channel selector and search">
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
                <div id="screen" :inert="!powered">
                  <div class="frequency">
                    <span>KOHSRUHE · PREVIEW</span><span aria-live="polite">{{ frequency }}</span>
                  </div>
                  <p class="readout" aria-live="polite">
                    <template v-if="hasQuery">
                      {{ matches.length }} {{ matches.length === 1 ? 'match' : 'matches' }} · Moments excluded
                    </template>
                    <template v-else>Choose a channel or search the archive.</template>
                  </p>
                  <nav v-if="!hasQuery" class="term-list" aria-label="CRT channels">
                    <button
                      v-for="(item, index) in CHANNELS"
                      :key="item.name"
                      type="button"
                      :aria-current="current(index)"
                      @click="tune(index, true)"
                    >{{ item.name }}</button>
                  </nav>
                  <div v-else id="term-results">
                    <button
                      v-for="post in matches"
                      :key="post.id"
                      class="term-hit"
                      lang="zh-CN"
                      type="button"
                      @click="openPost(post)"
                    >{{ post.title }}</button>
                    <p v-if="!matches.length" class="readout">{{ NO_RESULTS }}</p>
                  </div>
                  <form class="prompt" @submit.prevent="hasQuery && reveal()">
                    <span aria-hidden="true">&gt;_</span>
                    <input
                      ref="searchField"
                      v-model="search"
                      type="search"
                      placeholder="Search the archive…"
                      aria-label="Search public posts, excluding Moments"
                      autocomplete="off"
                      :disabled="!powered"
                      @input="story = undefined"
                    >
                  </form>
                </div>
              </div>
            </div>
            <div class="controls">
              <div class="knobs" :style="{ '--turn': `${-137 + channel * 30}deg` }">
                <div v-for="dial in dials" :key="dial.label" class="knob">
                  <button
                    class="dial"
                    type="button"
                    :aria-label="`${dial.name} channel`"
                    :title="`${dial.name} channel`"
                    :disabled="!powered"
                    @click="step(dial.offset)"
                    @keydown.left.prevent="step(-1)"
                    @keydown.right.prevent="step(1)"
                  ><span class="needle"></span></button>
                  <span>{{ dial.label }}</span>
                </div>
              </div>
              <div class="presets" role="group" aria-label="Channel presets">
                <button
                  v-for="(item, index) in presets"
                  :key="item.name"
                  class="key"
                  type="button"
                  :aria-current="current(index)"
                  :disabled="!powered"
                  @click="tune(index, true)"
                ><b>{{ formatNumber(index) }}</b>{{ item.name }}</button>
              </div>
              <button
                id="power" class="key" type="button" aria-label="CRT power"
                :aria-pressed="powered" @click="powered = !powered"
              >PWR</button>
            </div>
          </aside>
        </section>

        <div id="records" ref="records" tabindex="-1">
          <section v-if="story" class="band">
            <button type="button" class="back link" @click="closePost">
              ← Back to {{ hasQuery ? 'search results' : channelName }}
            </button>
            <article>
              <span class="meta">{{ CHANNELS[story.channel].name }} · Sample excerpt</span>
              <h2 lang="zh-CN">{{ story.title }}</h2>
              <p lang="zh-CN">{{ story.excerpt }}</p>
            </article>
          </section>
          <section v-else-if="hasQuery" class="band">
            <div class="section-head">
              <h2>Search results · {{ matches.length }}</h2>
              <button type="button" class="link" @click="clearSearch">Clear ×</button>
            </div>
            <ArchiveFeed :posts="matches" @open="openPost" />
          </section>
          <template v-else-if="channel === 0">
            <section class="band">
              <div class="section-head">
                <h2>Moments</h2>
                <button type="button" class="link" @click="tune(1, true)">All moments →</button>
              </div>
              <div class="timeline">
                <span class="meta">Moments · Preview</span><p lang="zh-CN">{{ MOMENTS[0] }}</p>
              </div>
              <nav class="index" aria-label="Channel index">
                <button
                  v-for="(item, index) in CHANNELS"
                  :key="item.name" type="button" :aria-current="current(index)"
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
            <div class="section-head">
              <h2>Moments</h2><span class="meta">TIMELINE / PREVIEW</span>
            </div>
            <div v-for="moment in MOMENTS" :key="moment" class="timeline">
              <span class="meta">Moments · Preview</span><p lang="zh-CN">{{ moment }}</p>
            </div>
          </section>
          <section v-else class="band">
            <div class="section-head">
              <h2>{{ channelName }}</h2><span class="meta">PREVIEW</span>
            </div>
            <ArchiveFeed :posts="channelPosts" @open="openPost" />
          </section>
        </div>
      </main>
      <footer>
        <span>KOHSRUHE / OFFLINE PREVIEW</span><span>Sample posts · Clock shows your local time</span>
      </footer>
    </div>
  </div>
</template>
