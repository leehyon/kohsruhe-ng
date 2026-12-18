<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

import { formatNumber } from './archive';

const CITIES = [
  { name: 'Shexian (Anhui)', label: 'SHX', lat: 29.87, lon: 118.42, dx: -30, dy: 16 },
  { name: 'Guangzhou', label: 'CAN', lat: 23.13, lon: 113.26, dx: -14, dy: 5 },
  { name: 'Dalian', label: 'DLC', lat: 38.91, lon: 121.61, dx: -14, dy: -17 },
  { name: 'Karlsruhe', label: 'KAR', lat: 49.01, lon: 8.40, dx: 14, dy: -5 },
  { name: 'Shanghai', label: 'SHA', lat: 31.23, lon: 121.47, dx: -32, dy: -9 },
] as const;
const LAST_STOP = CITIES[4];
const LONGITUDES = [20, 40, 60, 80, 100, 120];
const LATITUDES = [20, 30, 40, 50];
const trace = ref<SVGSVGElement>();
// Stable first render for SSG hydration; then project into the actual panel.
const width = ref(336);
const height = ref(242);
const x = (lon: number) => 30 + (width.value - 44) * (lon + 4) / 136;
const y = (lat: number) => 20 + (height.value - 32) * (54 - lat) / 36;
const route = computed(() => CITIES.map(({ lat, lon }) => `${x(lon)},${y(lat)}`).join(' '));
let observer: ResizeObserver | undefined;

function corners(w: number, h: number, n: number) {
  return `M0 ${n}V0h${n} M${w - n} 0h${n}v${n} M${w} ${h - n}v${n}h-${n} M${n} ${h}H0v-${n}`;
}

onMounted(() => {
  const element = trace.value;
  if (!element) return;

  const measure = () => {
    width.value = element.clientWidth;
    height.value = element.clientHeight;
  };
  measure();
  observer = new ResizeObserver(measure);
  observer.observe(element);
});
onUnmounted(() => observer?.disconnect());
</script>

<template>
  <figure class="chart">
    <figcaption class="map-label">
      <span>TRACE · 5 CITIES</span><span>LAST STOP <b>{{ LAST_STOP.label }}</b></span>
    </figcaption>
    <svg
      id="trace"
      ref="trace"
      role="img"
      aria-labelledby="trace-title"
      :viewBox="`0 0 ${width} ${height}`"
    >
      <title id="trace-title">
        Places I lived for over a year, in order: {{ CITIES.map(({ name }) => name).join(', ') }}.
      </title>
      <path transform="translate(.5 .5)" class="frame" :d="corners(width - 1, height - 1, 12)" />
      <template v-for="lon in LONGITUDES" :key="lon">
        <path class="grid" :d="`M${x(lon)} 0V${height}`" />
        <text text-anchor="end" :x="x(lon) - 3" y="13">{{ lon }}E</text>
      </template>
      <template v-for="lat in LATITUDES" :key="lat">
        <path class="grid" :d="`M0 ${y(lat)}H${width}`" />
        <text x="4" :y="y(lat) - 4">{{ lat }}N</text>
      </template>
      <polyline class="route" :points="route" />
      <g
        v-for="(city, index) in CITIES"
        :key="city.name"
        :transform="`translate(${x(city.lon)} ${y(city.lat)})`"
        :style="{ '--delay': `${index * .6}s` }"
      >
        <path v-if="index === 0" class="frame bracket" d="M-8 -3v-4h4M-8 3v4h4M4 7h4V3" />
        <path v-else-if="city === LAST_STOP" class="frame" d="M-7 -2v-5H7V7H2" />
        <g v-else transform="translate(-9 -9)">
          <path class="frame bracket" :d="corners(18, 18, 5)" />
        </g>
        <rect
          x="-3" y="-3" width="6" height="6"
          :fill="city === LAST_STOP ? 'var(--yellow)' : 'var(--well)'"
          :stroke="city === LAST_STOP ? '#12110b' : 'var(--ink)'"
        />
        <path
          v-if="index === 0 || city === LAST_STOP"
          class="frame"
          :d="`M-5 ${city === LAST_STOP ? -3 : 4}L${city.dx + 5} ${city.dy - 4}`"
        />
        <rect
          v-if="city === LAST_STOP"
          :x="city.dx - 45" :y="city.dy - 11" width="50" height="15"
          fill="var(--yellow)" stroke="#17150c"
        />
        <text
          class="city"
          :class="{ end: city === LAST_STOP }"
          :x="city.dx"
          :y="city.dy"
          :text-anchor="city.dx > 0 ? 'start' : 'end'"
        >{{ formatNumber(index + 1) }} {{ city.label }}</text>
      </g>
      <text x="34" :y="height - 24">LAST STOP</text>
      <text x="34" :y="height - 10">{{ LAST_STOP.lat.toFixed(1) }}°N {{ LAST_STOP.lon.toFixed(1) }}°E</text>
    </svg>
  </figure>
</template>
