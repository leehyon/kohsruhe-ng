<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { loadAMap, mapKey, type TravelMap } from './amap';
import places from './footprints.json';

const props = defineProps<{ night: boolean }>();
const style = computed(() => `amap://styles/${props.night ? 'dark' : 'grey'}`);
const state = ref<'disabled' | 'loading' | 'ready' | 'failed'>(mapKey ? 'loading' : 'disabled');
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
let fit: () => void;
let deselect: (() => void) | undefined;

watch(style, (value) => map?.setMapStyle(value));

function closeVisit() {
  deselect?.();
  deselect = undefined;
  selected.value = undefined;
}

function disposeMap() {
  clearTimeout(timeout);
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

onMounted(async () => {
  const records = document.getElementById('records');
  if (records === document.activeElement) records?.scrollIntoView();
  if (!mapKey) return;
  canExpand.value = document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', syncFullscreen);
  try {
    const sdk = await loadAMap();
    if (disposed || !canvas.value) return;
    map = new sdk.Map(canvas.value, {
      viewMode: '2D', mapStyle: style.value, resizeEnable: true,
    });
    const markers = places.map((place) => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'pin';
      pin.lang = 'zh-CN';
      pin.setAttribute('aria-label', place.name);
      const marker = new sdk.Marker({
        position: [place.lng, place.lat], anchor: 'center', content: pin, title: place.name,
      });
      function openVisit() {
        if (state.value !== 'ready') return;
        closeVisit();
        selected.value = place;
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
    fit = () => {
      closeVisit();
      map?.setFitView(markers, true, [72, 32, 60, 32]);
    };
    timeout = window.setTimeout(unavailable, 15000);
    map.on('error', unavailable);
    map.on('complete', () => {
      if (!map || state.value !== 'loading') return;
      clearTimeout(timeout);
      state.value = 'ready';
    });
    map.add(markers);
    fit();
  } catch {
    unavailable();
  }
});

onBeforeUnmount(() => {
  disposed = true;
  document.removeEventListener('fullscreenchange', syncFullscreen);
  disposeMap();
});
</script>

<template>
  <div ref="panel" class="atlas" role="region" aria-label="Travel map" @keydown.esc="closeVisit">
    <div v-if="state === 'loading' || state === 'ready'" ref="canvas" class="canvas"></div>
    <template v-if="state === 'ready'">
      <div class="tools">
        <button type="button" aria-label="Zoom in" @click="map?.zoomIn()">+</button>
        <button type="button" aria-label="Zoom out" @click="map?.zoomOut()">−</button>
        <button type="button" @click="fit()">Fit all</button>
        <button v-if="canExpand" type="button" @click="expand">
          {{ fullscreen ? 'Exit' : 'Fullscreen' }}
        </button>
      </div>
      <div v-if="expandError" role="status">Fullscreen unavailable.</div>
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
      <template v-else-if="state === 'failed'">Map failed to load.</template>
      <template v-else>Loading AMap…</template>
    </div>
  </div>
</template>

<style scoped>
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
button + button {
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
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--rule);
  background: var(--shell);
}
h3 {
  margin: 0 14px;
  font: 600 17px/1.4 system-ui;
}
header button {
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
  font: 15px/1.6 system-ui;
}
</style>
