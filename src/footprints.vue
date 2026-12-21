<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { loadAMap, mapKey, type TravelMap } from './amap';
import places from './footprints.json';

const props = defineProps<{ night: boolean }>();
const style = computed(() => `amap://styles/${props.night ? 'dark' : 'grey'}`);
const thisYear = new Date().getFullYear();
const years = ['All', String(thisYear), String(thisYear - 1), String(thisYear - 2), 'Earlier'];
const year = ref('All');

function matchesYear(date: string) {
  const visited = Number(date.slice(0, 4));
  if (year.value === 'Earlier') return visited <= thisYear - 3;
  return year.value === 'All' || visited === Number(year.value);
}

const visible = computed(() => places.flatMap((place, index) => {
  const visits = place.visits.filter(({ date }) => matchesYear(date));
  return visits.length ? [{ ...place, visits, index }] : [];
}));
const state = ref<'disabled' | 'idle' | 'loading' | 'ready' | 'failed'>(mapKey ? 'idle' : 'disabled');
const canvas = ref<HTMLElement>();
const panel = ref<HTMLElement>();
const closeButton = ref<HTMLButtonElement>();
const selected = ref<(typeof places)[number]>();
const fullscreen = ref(false);
const canExpand = ref(false);
const expandError = ref(false);
let map: TravelMap | undefined;
let timeout: number | undefined;
let disposed = false;
let observer: IntersectionObserver | undefined;
let fit: () => void;
let updateMarkers: (() => void) | undefined;
let deselect: (() => void) | undefined;

watch(style, (value) => map?.setMapStyle(value));
watch(year, () => updateMarkers?.());

function closeVisit() {
  deselect?.();
  deselect = undefined;
  selected.value = undefined;
}

function disposeMap() {
  clearTimeout(timeout);
  updateMarkers = undefined;
  closeVisit();
  map?.destroy();
  map = undefined;
}

function unavailable() {
  if (disposed) return;
  state.value = 'failed';
  disposeMap();
}

function syncFullscreen() {
  fullscreen.value = document.fullscreenElement === panel.value;
}

async function expand() {
  expandError.value = false;
  try {
    if (fullscreen.value) await document.exitFullscreen();
    else await panel.value?.requestFullscreen();
  } catch {
    expandError.value = true;
  }
}

async function startMap() {
  if (!mapKey || (state.value !== 'idle' && state.value !== 'failed')) return;
  state.value = 'loading';
  await nextTick();
  if (disposed) return;
  try {
    const sdk = await loadAMap();
    if (disposed || !canvas.value) return;
    map = new sdk.Map(canvas.value, {
      viewMode: '2D', mapStyle: style.value, resizeEnable: true,
    });
    const markers = places.map((place, index) => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'pin';
      pin.lang = 'zh-CN';
      pin.setAttribute('aria-label', place.name);
      const marker = new sdk.Marker({
        position: [place.lng, place.lat], anchor: 'center', content: pin, title: place.name,
      });
      function openVisit() {
        const current = visible.value.find((entry) => entry.index === index);
        if (!current || state.value !== 'ready') return;
        closeVisit();
        selected.value = current;
        pin.classList.add('chosen');
        marker.setTop(true);
        map?.setCenter([place.lng, place.lat]);
        deselect = () => {
          marker.setTop(false);
          pin.classList.remove('chosen');
          if (document.activeElement === closeButton.value) pin.focus({ preventScroll: true });
        };
        void nextTick(() => closeButton.value?.focus({ preventScroll: true }));
      }
      marker.on('click', openVisit);
      pin.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openVisit();
        }
      });
      return marker;
    });
    let active: typeof markers = [];
    fit = () => {
      closeVisit();
      if (active.length === 1) {
        const { lng, lat } = visible.value[0];
        map?.setZoomAndCenter(10, [lng, lat]);
      } else if (active.length) {
        map?.setFitView(active, true, [72, 32, 60, 32]);
      }
    };
    updateMarkers = () => {
      closeVisit();
      if (active.length) map?.remove(active);
      active = visible.value.map(({ index }) => markers[index]);
      if (active.length) map?.add(active);
      fit();
    };
    timeout = window.setTimeout(unavailable, 15000);
    map.on('error', unavailable);
    map.on('complete', () => {
      if (!map || state.value !== 'loading') return;
      clearTimeout(timeout);
      state.value = 'ready';
    });
    updateMarkers();
  } catch {
    unavailable();
  }
}

function retryMap() {
  panel.value?.focus({ preventScroll: true });
  void startMap();
}

onMounted(() => {
  if (!mapKey || !panel.value) return;
  canExpand.value = document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', syncFullscreen);
  observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer?.disconnect();
    void startMap();
  });
  observer.observe(panel.value);
});

onBeforeUnmount(() => {
  disposed = true;
  observer?.disconnect();
  document.removeEventListener('fullscreenchange', syncFullscreen);
  disposeMap();
});
</script>

<template>
  <div class="section-head">
    <h3>Footprints</h3>
    <span class="meta count" aria-live="polite">
      {{ visible.length }} {{ visible.length === 1 ? 'place' : 'places' }}
    </span>
  </div>
  <div class="years" role="group" aria-label="Visit year">
    <button
      v-for="option in years" :key="option" type="button"
      :aria-pressed="option === year" @click="year = option"
    >{{ option }}</button>
  </div>
  <div ref="panel" class="atlas" role="region" aria-label="Travel map" tabindex="-1" @keydown.esc="closeVisit">
    <div v-if="state === 'loading' || state === 'ready'" ref="canvas" class="canvas"></div>
    <template v-if="state === 'ready'">
      <div class="tools">
        <button type="button" aria-label="Zoom in" @click="map?.zoomIn()">+</button>
        <button type="button" aria-label="Zoom out" @click="map?.zoomOut()">−</button>
        <button type="button" :disabled="!visible.length" @click="fit()">
          {{ year === 'All' ? 'Fit all' : year === 'Earlier' ? 'Fit range' : 'Fit year' }}
        </button>
        <button v-if="canExpand" type="button" @click="expand">
          {{ fullscreen ? 'Exit' : 'Fullscreen' }}
        </button>
      </div>
      <div v-if="!visible.length" role="status">
        {{ year === 'Earlier' ? 'No earlier visits.' : `No visits in ${year}.` }}
      </div>
      <div v-else-if="expandError" role="status">Fullscreen unavailable.</div>
      <div v-if="selected" class="visit" role="dialog" aria-labelledby="destination">
        <header>
          <h3 id="destination" lang="zh-CN">{{ selected.name }}</h3>
          <button ref="closeButton" type="button" aria-label="Close visit" @click="closeVisit">×</button>
        </header>
        <p v-for="visit in selected.visits" :key="visit.date">
          <time>{{ visit.date }}</time>
          <span v-if="visit.note" lang="zh-CN">{{ visit.note }}</span>
        </p>
      </div>
    </template>
    <div v-else role="status">
      <template v-if="state === 'disabled'">Map not configured.</template>
      <template v-else-if="state === 'failed'">
        Map failed to load. <button type="button" @click="retryMap">Retry</button>
      </template>
      <template v-else-if="state === 'idle'">Map loads when in view.</template>
      <template v-else>Loading AMap…</template>
    </div>
  </div>
</template>

<style scoped>
.section-head {
  margin-top: 24px;
}
.section-head h3 {
  margin: 0;
}
.years {
  font: 0.8125rem/1.4 var(--mono);
  display: flex;
  margin: 16px 0;
}
.years button {
  flex: none;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 35px;
  min-width: 58px;
  padding: 0 13px;
  border: 1px solid var(--ink);
  background: linear-gradient(var(--well), var(--shell));
  box-shadow: inset 1px 1px var(--light), inset -1px -1px var(--rule);
}
.years button + button {
  margin-left: -1px;
}
.years button[aria-pressed="true"] {
  background: var(--shell);
  box-shadow: inset 1px 1px var(--rivet), inset -1px -1px var(--light);
  font-weight: bold;
}
.years button[aria-pressed="true"]::before {
  content: '';
  position: absolute;
  left: 3px;
  width: 6px;
  height: 6px;
  background: var(--yellow);
  border: 1px solid #19191d;
}
.years button:hover, .years button:focus-visible {
  color: var(--ink);
  text-decoration: underline;
  outline-offset: -4px;
}
@media (max-width: 1100px) {
  .years button {
    flex: 1 0 auto;
    min-height: 44px;
  }
  @media (max-width: 420px) {
    .years {
      display: grid;
      grid-template-columns: .85fr repeat(3, 1fr) 1.35fr;
      font-size: min(.8125rem, 4vw);
    }
    .years button {
      min-width: 0;
      padding-inline: 7px 3px;
    }
    .years button[aria-pressed="true"]::before {
      left: 2px;
      width: 5px;
      height: 5px;
    }
  }
}
.atlas {
  position: relative;
  isolation: isolate;
  height: clamp(440px, 68svh, 760px);
  border: 1px solid var(--rule);
  background: var(--map);
  font: 13px/1.5 var(--mono);
}
.canvas {
  position: absolute;
  inset: 0;
  z-index: 0;
}
.tools, .visit, [role="status"] {
  position: absolute;
  border: 1px solid var(--ink);
  background: var(--paper);
  box-shadow: 3px 3px var(--edge);
}
[role="status"] {
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  padding: 8px 14px;
}
.tools {
  display: flex;
  top: 12px;
  right: 12px;
}
button {
  min-width: 42px;
  min-height: 42px;
  padding: 0 10px;
}
.tools button + button {
  border-left: 1px solid var(--rule);
}
button:hover, button:focus-visible {
  background: var(--yellow);
  color: #19191d;
}
.canvas :deep(.pin) {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
}
.canvas :deep(.pin::before) {
  content: '';
  width: 8px;
  height: 8px;
  border: 2px solid var(--well);
  outline: 1px solid var(--ink);
  border-radius: 50%;
  background: var(--ink);
}
.canvas :deep(.pin.chosen::before), .canvas :deep(.pin:hover::before) {
  background: var(--yellow);
  border-color: #19191d;
  outline-color: #fff;
  border-radius: 0;
  transform: rotate(45deg) scale(1.3);
}
.visit {
  left: 50%;
  bottom: 56px;
  transform: translateX(-50%);
  width: min(330px, 100% - 26px);
  max-height: calc(50% - 74px);
  overflow-y: auto;
}
.visit header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--rule);
  background: var(--shell);
}
h3 {
  margin: 0 14px;
  font: 600 17px/1.4 var(--text-font);
}
.visit header button {
  font-size: 21px;
}
p {
  margin: 0 14px;
  padding: 8px 0;
}
p + p {
  border-top: 1px dashed var(--rule);
}
time {
  color: var(--muted);
  margin-right: 12px;
}
span {
  font: 15px/1.6 var(--text-font);
}
</style>
