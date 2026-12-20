<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { CHANNELS, filterArchive, formatNumber, POSTS } from './archive';
import type { ArchivePost } from './archive';
import EmptyYear from './empty-year.vue';
import { liveUpdate } from './live';
import { interpretTerm } from './term';

const presets = ['TERM', 'LIVE'] as const;
type ScreenChannel = (typeof presets)[number];
const screenChannel = ref<ScreenChannel>('TERM');
const powered = ref(true);
const screenReady = ref(false);
const expanded = ref(false);
const fullDialog = ref<HTMLDialogElement>();
const fullButton = ref<HTMLButtonElement>();
const termInput = ref<HTMLInputElement>();
const monitorSlot = ref<HTMLElement>();
const inlineHeight = ref<number>();
const prompt = ref('');
const submitted = ref('clear');
const response = computed(() => interpretTerm(submitted.value));
const archiveOpen = computed(() => response.value.kind === 'archive');
const query = computed(() => response.value.kind === 'archive' ? response.value.query : '');
const examples = ['What is Kohsruhe?', 'Any posts about smart homes?'];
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
const matches = computed(() => filterArchive(selectedYear.value, topics[topicIndex.value - 1], query.value));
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
    run('clear');
  }
  powered.value = !powered.value;
}

async function openFull() {
  const dialog = fullDialog.value;
  if (!dialog || dialog.open || !powered.value) return;
  inlineHeight.value = monitorSlot.value?.offsetHeight;
  if (screenChannel.value !== 'TERM') tune('TERM');
  dialog.showModal();
  expanded.value = true;
  await nextTick();
  termInput.value?.focus({ preventScroll: true });
}

async function leaveFull() {
  fullDialog.value?.close();
  expanded.value = false;
  await nextTick();
  fullButton.value?.focus({ preventScroll: true });
}

function run(input: string) {
  if (!input.trim()) return;
  prompt.value = '';
  submitted.value = input.trim();
  screenStory.value = undefined;
  if (screenResults.value) screenResults.value.scrollTop = 0;
}

async function toggleArchive() {
  run(archiveOpen.value ? 'exit' : 'archive');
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
  if (!archiveOpen.value) run('archive');
  dial.index.value = index;
}

function stepDial(dial: (typeof dials)[number], offset: number) {
  const count = dial.options.length;
  setDial(dial, (dial.index.value + offset + count) % count);
}

onMounted(() => { screenReady.value = true; });
</script>

<template>
  <dialog ref="fullDialog" class="crt-full" aria-label="Expanded CRT" @cancel.prevent="leaveFull" />
  <div ref="monitorSlot" :style="expanded ? { minHeight: `${inlineHeight ?? 0}px` } : undefined">
  <Teleport :to="fullDialog ?? 'body'" :disabled="!expanded">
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
            <div v-if="response.kind === 'answer'" role="status" class="term-answer">
              <p class="readout">&gt; {{ submitted }}</p>
              <p>{{ response.text }}</p>
            </div>
            <template v-else>
              <p class="readout">K–01 / STANDBY</p>
              <p class="term-ready">Terminal ready.</p>
              <button
                v-for="example in examples" :key="example"
                type="button" class="term-hit" @click="run(example)"
              >{{ example }}</button>
            </template>
            <button
              ref="archiveCommand" type="button" class="term-command" data-lock="Open archive"
              aria-label="Open archive" @click="toggleArchive"
            ><span aria-hidden="true">&gt; </span>archive</button>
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
            <p v-if="emptyYear !== undefined && query" class="readout">&gt; {{ query }}</p>
            <EmptyYear v-if="emptyYear !== undefined" :year="emptyYear" />
            <template v-else>
              <p class="readout" aria-live="polite">
                {{ matches.length }} {{ matches.length === 1 ? 'record' : 'records' }}
                <span v-if="query"> · {{ query }}</span>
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
                  <p v-if="!matches.length" class="readout">No matches. Try another topic or reset the dials.</p>
                </template>
              </div>
            </template>
          </section>
          <form v-if="screenChannel === 'TERM'" class="term-prompt" @submit.prevent="run(prompt)">
            <label for="term-input">&gt;_</label>
            <input
              id="term-input" ref="termInput" v-model="prompt" aria-label="Terminal input" placeholder="Type help to start"
              maxlength="160" autocomplete="off" autocapitalize="off" spellcheck="false"
            >
            <button type="submit" aria-label="Run command" :disabled="!prompt.trim()">↵</button>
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
        ref="fullButton" class="key" type="button"
        aria-label="Expand CRT" data-lock="Expand CRT" :disabled="!powered" @click="openFull"
      >FULL</button>
      <button
        id="power" class="key" type="button" aria-label="CRT power"
        :data-lock="powered ? 'Power off' : 'Power on'"
        :aria-pressed="powered" @click="togglePower"
      >PWR</button>
    </div>
    <button
      v-if="expanded" class="full-exit" type="button" aria-label="Exit expanded CRT"
      @click="leaveFull"
    >esc</button>
  </aside>
  </Teleport>
  </div>
</template>
