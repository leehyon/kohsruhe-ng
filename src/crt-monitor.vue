<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { CHANNELS, filterArchive, formatNumber, POSTS } from './archive';
import type { ArchivePost } from './archive';
import EmptyYear from './empty-year.vue';
import { liveUpdate } from './live';

const presets = ['TERM', 'LIVE'] as const;
type ScreenChannel = (typeof presets)[number];
const screenChannel = ref<ScreenChannel>('TERM');
const powered = ref(true);
const screenReady = ref(false);
const archiveOpen = ref(false);
const archiveView = ref<HTMLElement>();
const archiveCommand = ref<HTMLButtonElement>();
const screenStory = ref<ArchivePost>();
const screenResults = ref<HTMLElement>();
const screenBack = ref<HTMLButtonElement>();
let resultsScrollTop = 0;

const yearIndex = ref(0);
const topicIndex = ref(0);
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
const matches = computed(() => filterArchive(selectedYear.value, topics[topicIndex.value - 1]));
const frequency = computed(() =>
  `CH ${formatNumber(presets.indexOf(screenChannel.value) + 1)} · ${screenChannel.value}`,
);
const liveEntries = [
  { label: 'Reading', text: liveUpdate.reading },
  { label: 'Doing', text: liveUpdate.doing },
  { label: 'Thinking', text: liveUpdate.thinking },
].filter(({ text }) => text?.trim());

function tune(channel: ScreenChannel) {
  screenChannel.value = channel;
  screenStory.value = undefined;
}

function togglePower() {
  if (!powered.value) {
    tune('TERM');
    archiveOpen.value = false;
  }
  powered.value = !powered.value;
}

async function toggleArchive() {
  archiveOpen.value = !archiveOpen.value;
  screenStory.value = undefined;
  await nextTick();
  (archiveOpen.value ? archiveView.value : archiveCommand.value)?.focus({ preventScroll: true });
}

watch([yearIndex, topicIndex], () => {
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

function setDial(dial: (typeof dials)[number], index: number) {
  archiveOpen.value = true;
  dial.index.value = index;
}

function stepDial(dial: (typeof dials)[number], offset: number) {
  const count = dial.options.length;
  setDial(dial, (dial.index.value + offset + count) % count);
}

onMounted(() => { screenReady.value = true; });
</script>

<template>
  <aside
    class="machine" :class="{ off: !powered, 'screen-ready': screenReady }"
    aria-label="CRT monitor"
  >
    <div class="screws" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="grille left" aria-hidden="true"></div>
    <div class="grille right" aria-hidden="true"></div>
    <div class="hardware">
      <div class="serial">
        <span class="plate">K / MONITOR · K–01</span>
        <small>TWO-CHANNEL RECEIVER</small>
      </div>
      <span class="vents" aria-hidden="true"></span>
      <span class="pilot" aria-hidden="true"></span>
    </div>
    <div class="hood">
      <div class="glass">
        <div id="screen" :inert="!powered" :aria-hidden="powered ? undefined : true">
          <div class="frequency">
            <span>KOHSRUHE · K–01</span><span aria-live="polite">{{ frequency }}</span>
          </div>
          <section
            v-if="screenChannel === 'LIVE'" class="live-panel" aria-labelledby="live-title"
            :tabindex="liveEntries.length ? 0 : undefined"
          >
            <p class="readout">MANUAL UPDATES</p>
            <h2 id="live-title">Now</h2>
            <p v-if="liveEntries.length && liveUpdate.updatedAt" class="readout">
              Updated <time :datetime="liveUpdate.updatedAt">{{ liveUpdate.updatedAt }}</time>
            </p>
            <dl v-if="liveEntries.length">
              <div v-for="{ label, text } in liveEntries" :key="label" class="live-entry">
                <dt>{{ label }}</dt><dd>{{ text }}</dd>
              </div>
            </dl>
            <p v-else class="readout">No updates yet.</p>
          </section>
          <div v-else-if="!archiveOpen" class="term-standby">
            <p class="readout">K–01 / STANDBY</p>
            <p class="term-ready">Terminal ready.</p>
            <button
              ref="archiveCommand" type="button" class="term-command" data-lock="Open archive"
              aria-label="Open archive" @click="toggleArchive"
            ><span aria-hidden="true">&gt; </span>archive</button>
            <p class="readout">Turn YEAR or TOPIC to browse the archive.</p>
          </div>
          <section
            v-else ref="archiveView" class="term-archive" aria-label="Archive" tabindex="-1"
          >
            <button type="button" class="term-command" data-lock="Exit archive"
              aria-label="Exit archive" @click="toggleArchive"
            ><span aria-hidden="true">&gt; </span>exit</button>
            <div class="filters" aria-live="polite">
              <span v-for="dial in dials" :key="dial.label">
                {{ dial.label }} <b>{{ dial.options[dial.index.value] }}</b>
              </span>
            </div>
            <EmptyYear v-if="emptyYear !== undefined" :year="emptyYear" />
            <template v-else>
              <p class="readout" aria-live="polite">
                {{ matches.length }} {{ matches.length === 1 ? 'record' : 'records' }}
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
                  <p v-if="!matches.length" class="readout">No matches. Set the dials to ALL.</p>
                </template>
              </div>
            </template>
          </section>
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
            :disabled="!powered || screenChannel !== 'TERM'"
            @click="stepDial(dial, 1)"
            @keydown.left.prevent="stepDial(dial, -1)"
            @keydown.right.prevent="stepDial(dial, 1)"
            @keydown.home.prevent="setDial(dial, 0)"
            @keydown.end.prevent="setDial(dial, dial.options.length - 1)"
          ><span class="needle"></span></button>
          <span>{{ dial.label }}</span>
        </div>
      </div>
      <div class="presets" role="group" aria-label="Channel presets">
        <button
          v-for="(preset, index) in presets"
          :key="preset"
          class="key"
          :data-lock="`Tune ${preset}`"
          type="button"
          :aria-pressed="screenChannel === preset"
          :disabled="!powered"
          @click="tune(preset)"
        ><b>{{ formatNumber(index + 1) }}</b>{{ preset }}</button>
      </div>
      <button
        id="power" class="key" type="button" aria-label="CRT power"
        :data-lock="powered ? 'Power off' : 'Power on'"
        :aria-pressed="powered" @click="togglePower"
      >PWR</button>
    </div>
  </aside>
</template>
