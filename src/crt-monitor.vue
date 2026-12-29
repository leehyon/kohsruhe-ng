<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { BLOG_POSTS, filterArchive, TOP_TAGS } from './archive';
import { HOMETOWN_ORIGIN } from './footprints';
import { ABOUT_HASH, channels, formatNumber } from './site';
import type { ArchivePost } from './archive';
import EmptyYear from './empty-year.vue';
import LivePanel from './live-panel.vue';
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
const examples = [
  'What is Kohsruhe?',
  'Any posts about smart homes?',
  'Why is my AI-first strategy probably wrong?',
  'Who is x1A?',
];
const archiveView = ref<HTMLElement>();
const archiveCommand = ref<HTMLButtonElement>();
const screenStory = ref<ArchivePost>();
const screenResults = ref<HTMLElement>();
const screenBack = ref<HTMLButtonElement>();
let resultsScrollTop = 0;

const yearIndex = ref(0);
const tagIndex = ref(0);
const publishedYears = new Set(BLOG_POSTS.map(post => post.year));
const years = [...new Set([2022, 2023, 2024, 2025, 2026, ...publishedYears])]
  .sort((a, b) => b - a);
const selectedYear = computed<number | undefined>(() => years[yearIndex.value - 1]);
const emptyYear = computed(() => {
  const year = selectedYear.value;
  return year !== undefined && !publishedYears.has(year) ? year : undefined;
});
const dials = [
  { label: 'Year', index: yearIndex, options: ['ALL', ...years.map(String)] },
  { label: 'Tag', index: tagIndex, options: ['ALL', ...TOP_TAGS] },
];
const matches = computed(() => filterArchive(selectedYear.value, TOP_TAGS[tagIndex.value - 1], query.value));
const livePanel = ref<InstanceType<typeof LivePanel>>();
const dialDivisions = 16;
const dialTicks = 13;
const dialStep = 360 / dialDivisions;
const liveDials = [
  { label: 'Newer post', direction: -1, tick: ref(0) },
  { label: 'Older post', direction: 1, tick: ref(0) },
] as const;

function stepLive(dial: typeof liveDials[number]) {
  if (livePanel.value?.step(dial.direction)) dial.tick.value = (dial.tick.value + 1) % dialTicks;
}
const frequency = computed(() =>
  `CH ${formatNumber(presets.indexOf(screenChannel.value) + 1)} · ${screenChannel.value}`,
);

function tune(channel: ScreenChannel) {
  if (channel === 'LIVE' && screenChannel.value !== channel) {
    for (const dial of liveDials) dial.tick.value = 0;
  }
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
  dialog.showModal();
  expanded.value = true;
  await nextTick();
  (termInput.value ?? dialog.querySelector<HTMLElement>('.live-panel'))?.focus({ preventScroll: true });
}

function collapseFull() {
  if (!expanded.value) return;
  fullDialog.value?.close();
  expanded.value = false;
}

async function leaveFull() {
  collapseFull();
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

async function exitResponse() {
  run('exit');
  await nextTick();
  archiveCommand.value?.focus({ preventScroll: true });
}

watch([yearIndex, tagIndex], () => {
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
  const id = screenStory.value?.slug;
  screenStory.value = undefined;
  await nextTick();
  if (!screenResults.value) return;
  screenResults.value.scrollTop = resultsScrollTop;
  screenResults.value.querySelector<HTMLButtonElement>(`[data-post="${id}"]`)
    ?.focus({ preventScroll: true });
}

function dialAngle(tick: number) {
  return (tick - (dialTicks - 1) / 2) * dialStep;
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
          <LivePanel v-if="screenChannel === 'LIVE'" ref="livePanel" :expanded="expanded" />
          <div v-else-if="!archiveOpen" class="term-standby">
            <button
              v-if="response.kind === 'answer' || response.kind === 'coords'"
              type="button" class="term-command" data-lock="Exit to standby"
              aria-label="Exit to standby" @click="exitResponse"
            ><span aria-hidden="true">&gt; </span>exit</button>
            <div v-if="response.kind === 'answer'" role="status" class="term-answer">
              <p class="readout">&gt; {{ submitted }}</p>
              <p>{{ response.text }}</p>
            </div>
            <div v-else-if="response.kind === 'coords'" role="status" class="term-answer term-fix">
              <p class="readout">&gt; {{ submitted }}</p>
              <div class="fix">
                <span class="fix-reticle" aria-hidden="true"></span>
                <span class="fix-k">Origin point</span>
                <strong class="fix-deg">{{ HOMETOWN_ORIGIN.degrees }}</strong>
                <span class="fix-dec">{{ HOMETOWN_ORIGIN.decimal }}</span>
              </div>
              <p class="fix-note">Hometown. Where it all started.</p>
              <RouterLink
                class="link term-origin-link"
                :to="{ path: channels.home.path, query: { origin: '1' }, hash: ABOUT_HASH }"
                @click="collapseFull"
              >View on travel map →</RouterLink>
            </div>
            <template v-else>
              <p class="readout">K–01 / STANDBY</p>
              <p class="term-ready">Terminal ready.</p>
              <button
                v-for="example in examples" :key="example"
                type="button" class="term-hit" @click="run(example)"
              >{{ example }}</button>
              <button
                ref="archiveCommand" type="button" class="term-command" data-lock="Open archive"
                aria-label="Open archive" @click="toggleArchive"
              ><span aria-hidden="true">&gt; </span>archive</button>
            </template>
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
                  <article class="term-preview">
                    <h2>{{ screenStory.title }}</h2>
                    <p>{{ screenStory.excerpt }}</p>
                    <RouterLink class="link" :to="screenStory.path">Read post →</RouterLink>
                  </article>
                </template>
                <template v-else>
                  <button
                    v-for="post in matches"
                    :key="post.slug"
                    class="term-hit"
                    :data-post="post.slug"
                    :data-lock="`Post ${post.number}`"
                    type="button"
                    @click="openScreenPost(post)"
                  >{{ post.title }}</button>
                  <p v-if="!matches.length" class="readout">No matches. Try another keyword or adjust the dials.</p>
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
      <div v-if="screenChannel === 'TERM'" class="knobs" role="group" aria-label="Archive filters">
        <div v-for="dial in dials" :key="dial.label" class="knob">
          <i v-for="n in dialTicks" :key="n" aria-hidden="true"
            :style="{ transform: `rotate(${dialAngle(n - 1)}deg)` }"></i>
          <button
            class="dial"
            type="button"
            :aria-label="`${dial.label}: ${dial.options[dial.index.value]}`"
            :data-lock="`${dial.label} · ${dial.options[dial.index.value]}`"
            :style="{ '--turn': `${dialAngle(dial.index.value)}deg` }"
            :disabled="!powered"
            @click="stepDial(dial, 1)"
            @keydown.left.prevent="stepDial(dial, -1)"
            @keydown.right.prevent="stepDial(dial, 1)"
            @keydown.home.prevent="setDial(dial, 0)"
            @keydown.end.prevent="setDial(dial, dial.options.length - 1)"
          ><span class="needle"></span></button>
        </div>
      </div>
      <div v-else class="knobs" role="group" aria-label="LIVE navigation">
        <div v-for="dial in liveDials" :key="dial.label" class="knob">
          <i v-for="n in dialTicks" :key="n" aria-hidden="true"
            :style="{ transform: `rotate(${dialAngle(n - 1)}deg)` }"></i>
          <button
            class="dial" type="button" :aria-label="dial.label" :data-lock="dial.label"
            :style="{ '--turn': `${dialAngle(dial.tick.value)}deg` }"
            :disabled="!powered || !livePanel?.hasPosts"
            @click="stepLive(dial)"
            @keydown.left.prevent="stepLive(liveDials[0])"
            @keydown.right.prevent="stepLive(liveDials[1])"
          ><span class="needle"></span></button>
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
