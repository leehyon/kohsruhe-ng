<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { loadAMap, mapKey, type TravelMap } from './amap';
import places from './footprints.json';

const props = defineProps<{ night: boolean }>();
const style = computed(() => `amap://styles/${props.night ? 'dark' : 'grey'}`);
const visits = places.flatMap((place) => place.visits);
const selected = ref(0);
const place = computed(() => places[selected.value]);
const query = ref('');
const results = computed(() => {
  const term = query.value.trim().toLowerCase();
  return places.flatMap(({ name, visits }, index) =>
    name.toLowerCase().includes(term) || visits.some(({ date }) => date.includes(term))
      ? [index] : [],
  );
});
const state = ref<'disabled' | 'loading' | 'ready' | 'failed'>(mapKey ? 'loading' : 'disabled');
const canvas = ref<HTMLElement>();
const panel = ref<HTMLElement>();
const list = ref<HTMLElement>();
const fullscreen = ref(false);
const canExpand = ref(false);
const expandError = ref(false);
let map: TravelMap | undefined;
let timeout: number | undefined;
let disposed = false;
let highlight: () => void;
let fit: () => void;

function select(index: number) {
  selected.value = index;
  if (map) {
    highlight();
    map.setZoomAndCenter(9, [place.value.lng, place.value.lat]);
  }
}

watch(style, (value) => map?.setMapStyle(value));

function disposeMap() {
  clearTimeout(timeout);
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
    const pins = places.map(({ name, lng, lat }, index) => {
      const pin = document.createElement('span');
      pin.className = 'pin';
      const marker = new sdk.Marker({
        position: [lng, lat], anchor: 'center', content: pin, title: name,
      });
      marker.on('click', async () => {
        query.value = '';
        select(index);
        await nextTick();
        const row = list.value?.querySelector<HTMLElement>(`[data-place="${index}"]`);
        if (row && list.value) list.value.scrollTop = row.offsetTop;
      });
      return { marker, pin };
    });
    const markers = pins.map(({ marker }) => marker);
    highlight = () => pins.forEach(({ pin, marker }, index) => {
      pin.classList.toggle('chosen', selected.value === index);
      marker.setTop(selected.value === index);
    });
    map.add(markers);
    highlight();
    fit = () => map?.setFitView(markers, true, [40, 32, 56, 32]);
    timeout = window.setTimeout(unavailable, 15000);
    map.on('error', unavailable);
    map.on('complete', () => {
      if (!map || state.value !== 'loading') return;
      clearTimeout(timeout);
      state.value = 'ready';
    });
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
  <div class="atlas">
    <div class="strip">
      <span>{{ places.length }} places · {{ visits.length }} visits</span>
      <span>{{ visits[0].date.slice(0, 4) }} — {{ visits.at(-1)?.date.slice(0, 4) }}</span>
    </div>
    <div class="layout">
      <div ref="panel" class="panel">
        <div v-if="state === 'loading' || state === 'ready'" class="map">
          <div ref="canvas" class="canvas" aria-label="Travel map"></div>
          <div v-if="state === 'ready'" class="tools">
            <button type="button" aria-label="Zoom in" @click="map?.zoomIn()">+</button>
            <button type="button" aria-label="Zoom out" @click="map?.zoomOut()">−</button>
            <button type="button" @click="fit()">Fit all</button>
            <button v-if="canExpand" type="button" @click="expand">
              {{ fullscreen ? 'Exit' : 'Fullscreen' }}
            </button>
          </div>
        </div>
        <div class="notice" role="status">
          <template v-if="state === 'disabled'">Map not configured. Browse the travel log instead.</template>
          <template v-else-if="state === 'failed'">Map failed to load. The travel log is still available.</template>
          <template v-else-if="state === 'loading'">Loading AMap…</template>
          <template v-else>
            <span class="pin"></span> Visited <span class="pin chosen"></span> Selected
            <span v-if="expandError">Fullscreen unavailable.</span>
          </template>
        </div>
        <article aria-live="polite">
          <div class="strip">
            <span>Place / {{ String(selected + 1).padStart(3, '0') }}</span>
            <span>{{ place.visits.length }} {{ place.visits.length === 1 ? 'visit' : 'visits' }}</span>
          </div>
          <h3 lang="zh-CN">{{ place.name }}</h3>
          <div v-for="visit in place.visits" :key="visit.date" class="visit">
            <time>{{ visit.date }}</time><span lang="zh-CN">{{ visit.note }}</span>
          </div>
        </article>
      </div>
      <section aria-label="Travel log" class="log">
        <input v-model="query" type="search" aria-label="Find a place or year" placeholder="Find a place or year">
        <div ref="list" class="places">
          <p v-if="!results.length" role="status">No matching visits.</p>
          <button
            v-for="index in results" :key="index" type="button"
            :aria-pressed="index === selected" :data-place="index" @click="select(index)"
          >
            <span>{{ String(index + 1).padStart(3, '0') }}</span>
            <strong lang="zh-CN">{{ places[index].name }}</strong>
            <span>{{ places[index].visits.map(({ date }) => date.slice(0, 4)).join(' · ') }}</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.atlas {
  border: 1px solid var(--rule);
  background: var(--well);
  font: 13px/1.5 var(--mono);
}
.strip, .notice, .tools, .visit {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 12px;
}
.strip {
  justify-content: space-between;
  text-transform: uppercase;
  color: var(--muted);
}
.atlas > .strip {
  background: var(--shell);
  color: var(--ink);
  padding: 9px 14px;
  border-bottom: 1px solid var(--rule);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(255px, 32%);
}
.panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.panel:fullscreen {
  overflow: auto;
  background: var(--well);
}
.map {
  position: relative;
  isolation: isolate;
  flex: 1 0 clamp(285px, 42vh, 480px);
}
.canvas {
  position: absolute;
  inset: 0;
  background: var(--map);
}
.tools {
  position: absolute;
  top: 10px;
  right: 10px;
  gap: 1px;
  background: var(--ink);
  border: 1px solid var(--ink);
}
.tools button {
  min-width: 40px;
  min-height: 40px;
  padding: 0 8px;
  background: var(--paper);
}
.notice {
  padding: 10px 14px;
  border-bottom: 1px dashed var(--rule);
  color: var(--muted);
}
.atlas :deep(.pin) {
  display: block;
  width: 13px;
  height: 13px;
  border: 3px solid var(--well);
  outline: 1px solid var(--ink);
  border-radius: 50%;
  background: var(--ink);
}
.atlas :deep(.pin.chosen), .canvas :deep(.pin:hover) {
  background: var(--yellow);
  border: 2px solid #19191d;
  outline: 1px solid #fff;
  border-radius: 0;
  transform: rotate(45deg) scale(1.15);
}
.canvas :deep(.pin) {
  cursor: pointer;
}
article {
  max-width: none;
  flex: 1;
  padding: clamp(14px, 2vw, 26px);
  background-image: radial-gradient(var(--line) .8px, transparent .9px);
  background-size: 15px 15px;
}
.map ~ article {
  flex: none;
}
h3 {
  margin: 18px 0;
  font: 600 clamp(24px, 3vw, 38px)/1.2 system-ui;
}
.visit {
  border-top: 1px solid var(--line);
  padding: 10px 0;
  font: 16px/1.6 system-ui;
}
time {
  font: 13px var(--mono);
  color: var(--muted);
}
.log {
  border-left: 1px solid var(--rule);
  display: flex;
  flex-direction: column;
  min-width: 0;
}
input {
  min-width: 0;
  padding: 12px;
  color: var(--ink);
  border: none;
  border-bottom: 1px solid var(--rule);
  background: var(--paper);
  font-size: 16px;
}
input::placeholder {
  color: var(--muted);
}
.places {
  position: relative;
  overflow-y: auto;
  flex: 1 1 0;
  min-height: 310px;
}
.places button {
  width: 100%;
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  text-align: left;
  gap: 12px;
  padding: 10px 14px;
  min-height: 46px;
  border-bottom: 1px solid var(--line);
}
.places p {
  padding-inline: 14px;
}
.places strong {
  font: 500 15px/1.6 system-ui;
}
.places button:hover {
  background: var(--shell);
}
.places button[aria-pressed="true"], .tools button:hover {
  background: var(--yellow);
  color: #19191d;
}
.places button:focus-visible, input:focus-visible {
  outline-offset: -3px;
}
@media (max-width: 720px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .log {
    border: none;
    border-top: 1px solid var(--rule);
  }
  .places {
    min-height: 255px;
  }
}
</style>
