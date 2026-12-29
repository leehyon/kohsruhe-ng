<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { places } from 'virtual:footprints';
import { loadAMap, type TravelMap } from './amap';
import { HOMETOWN_ORIGIN } from './footprints';

const props = defineProps<{ night: boolean }>();
const route = useRoute();
const originRequested = computed(() => route.query.origin === '1');
const style = computed(() => `amap://styles/${props.night ? 'dark' : 'light'}`);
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
const state = ref<'idle' | 'loading' | 'ready' | 'failed'>('idle');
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
let showOrigin: (() => void) | undefined;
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
  timeout = undefined;
  updateMarkers = undefined;
  showOrigin = undefined;
  closeVisit();
  const instance = map;
  map = undefined;
  instance?.destroy();
}

function unavailable(instance?: TravelMap) {
  if (disposed || (instance && map !== instance)) return;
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
  if (state.value !== 'idle' && state.value !== 'failed') return;
  disposeMap();
  state.value = 'loading';
  await nextTick();
  if (disposed) return;
  try {
    const sdk = await loadAMap();
    if (disposed || !canvas.value) return;
    const instance = new sdk.Map(canvas.value, {
      viewMode: '2D', mapStyle: style.value, resizeEnable: true,
    });
    map = instance;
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
        if (disposed || map !== instance || !current || state.value !== 'ready') return;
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
    const originPin = document.createElement('button');
    originPin.type = 'button';
    originPin.className = 'pin origin';
    originPin.setAttribute('aria-label', 'Origin point');
    originPin.title = HOMETOWN_ORIGIN.name;
    const originMarker = new sdk.Marker({
      position: [HOMETOWN_ORIGIN.lng, HOMETOWN_ORIGIN.lat],
      anchor: 'center', content: originPin, title: HOMETOWN_ORIGIN.name,
    });
    let originAdded = false;
    showOrigin = () => {
      if (disposed || map !== instance || state.value !== 'ready') return;
      if (!originAdded) {
        map?.add([originMarker]);
        originAdded = true;
      }
      closeVisit();
      map?.setZoomAndCenter(11, [HOMETOWN_ORIGIN.lng, HOMETOWN_ORIGIN.lat]);
    };
    originPin.addEventListener('click', showOrigin);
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
    timeout = window.setTimeout(() => unavailable(instance), 15000);
    instance.on('error', () => unavailable(instance));
    instance.on('complete', () => {
      if (disposed || map !== instance || state.value !== 'loading') return;
      clearTimeout(timeout);
      timeout = undefined;
      state.value = 'ready';
      if (originRequested.value) showOrigin?.();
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

watch(originRequested, (requested) => {
  if (!requested) return;
  if (state.value === 'ready') showOrigin?.();
  else if (state.value === 'idle') void startMap();
});

onMounted(() => {
  if (!panel.value) return;
  canExpand.value = document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', syncFullscreen);
  observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer?.disconnect();
    void startMap();
  });
  observer.observe(panel.value);
  if (originRequested.value) void startMap();
});

onBeforeUnmount(() => {
  disposed = true;
  observer?.disconnect();
  document.removeEventListener('fullscreenchange', syncFullscreen);
  disposeMap();
});
</script>

<template>
  <section class="footprints" aria-label="Travel archive">
    <header class="archive-head">
      <div class="archive-label"><span aria-hidden="true">02 /</span> Travel archive</div>
      <p>Places I’ve been, by year.</p>
    </header>
    <div class="map-frame">
      <div class="map-bar">
        <div class="years" role="group" aria-label="Visit year">
          <button
            v-for="option in years" :key="option" type="button"
            :aria-pressed="option === year" @click="year = option"
          >{{ option }}</button>
        </div>
        <span class="count" aria-live="polite">
          {{ visible.length }} {{ visible.length === 1 ? 'place' : 'places' }}
        </span>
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
          <template v-if="state === 'failed'">
            Map failed to load. <button type="button" @click="retryMap">Retry</button>
          </template>
          <template v-else-if="state === 'idle'">Map loads when in view.</template>
          <template v-else>Loading AMap…</template>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.footprints {
  margin-top: clamp(28px, 4vw, 44px);
}
.archive-label {
  padding-bottom: 8px;
  border-bottom: 1px solid var(--rule);
  font: 600 11px/1.4 var(--mono);
  letter-spacing: .12em;
  text-transform: uppercase;
}
.archive-label span {
  color: var(--muted);
}
.archive-head p {
  margin: 12px 0;
  color: var(--muted);
}
.map-frame {
  border: 1px solid var(--rule);
}
.map-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--rule);
  background: var(--well);
}
.count {
  padding: 4px 12px;
  margin: 0;
  color: var(--muted);
  font: 500 11px/1.4 var(--mono);
  letter-spacing: .08em;
  text-transform: uppercase;
  white-space: nowrap;
}
.years {
  display: flex;
  font: 0.8125rem/1.4 var(--mono);
}
.years button {
  min-width: 0;
  min-height: 44px;
  padding: 0 12px;
  border-inline-end: 1px solid var(--rule);
}
.years button[aria-pressed="true"] {
  background: var(--yellow);
  color: #19191d;
  font-weight: bold;
}
.years button:is(:hover, :focus-visible) {
  text-decoration: underline;
  outline-offset: -4px;
}
@media (max-width: 440px) {
  .map-bar {
    display: block;
  }
  .years {
    display: grid;
    grid-template-columns: .85fr repeat(3, 1fr) 1.35fr;
    font-size: min(.8125rem, 4vw);
  }
  .years button {
    padding-inline: 3px;
  }
  .years button:last-child {
    border-inline-end: 0;
  }
  .count {
    display: block;
    border-top: 1px solid var(--rule);
    text-align: end;
  }
}
.atlas {
  position: relative;
  isolation: isolate;
  height: clamp(440px, 68svh, 760px);
  background: var(--map);
  background-image:
    linear-gradient(var(--rule) 1px, transparent 1px),
    linear-gradient(90deg, var(--rule) 1px, transparent 1px);
  background-size: 32px 32px;
  background-position: center;
  font: 13px/1.5 var(--mono);
}
.canvas {
  position: absolute;
  inset: 0;
  z-index: 0;
}
.canvas :deep(.amap-logo),
.canvas :deep(.amap-copyright) {
  display: flex;
  align-items: center;
  height: 20px;
  line-height: 20px;
  bottom: 2px;
  opacity: .2;
  filter: grayscale(1);
  transition: opacity .2s ease;
}
.canvas :deep(.amap-copyright) {
  left: auto;
  right: 4px;
  padding: 0;
}
.canvas :deep(.amap-logo:hover),
.canvas :deep(.amap-copyright:hover) {
  opacity: .6;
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
  border: 2px solid #19191d;
  outline: 1px solid #fff;
  border-radius: 50%;
  background: var(--yellow);
}
.canvas :deep(.pin.origin::before) {
  width: 10px;
  height: 10px;
  border-radius: 0;
  transform: rotate(45deg) scale(1.3);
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
.visit h3 {
  margin: 0 14px;
  font: 600 17px/1.4 var(--text-font);
}
.visit header button {
  font-size: 21px;
}
.visit p {
  margin: 0 14px;
  padding: 8px 0;
}
.visit p + p {
  border-top: 1px dashed var(--rule);
}
time {
  color: var(--muted);
  margin-right: 12px;
}
.visit p span {
  font: 15px/1.6 var(--text-font);
}
</style>
