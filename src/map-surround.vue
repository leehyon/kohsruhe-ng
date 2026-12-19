<script setup lang="ts">
// The map round the window: OpenStreetMap's streets, water, rail, tram, green and larger buildings over central
// Karlsruhe, fetched once and drawn from whole-metre paths. District level, nothing closer: no cameras, no addresses.
// © OpenStreetMap contributors (ODbL), credited in the footer.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

interface MapData {
  box: [number, number, number, number];
  size: [number, number];
  k: [number, number];
  roads: string[];
  rail: string;
  tram: string;
  water: string;
  green: string;
  buildings: string;
  labels: [string, number, number][];
}

// West edge of the Schlossgarten lawn, at (1853, 1534) in the projected map.
const ANCHOR = { lat: 49.01412694, lon: 8.39847904 };
// Graticule interval in degrees, about 550 m north to south.
const STEP = 0.005;

const map = ref<MapData | null>(null);
const frame = ref({ left: 0, top: 0, width: 0, height: 0, unit: 1 });

const city = computed(() => {
  const data = map.value;
  return data
    ? { x: (ANCHOR.lon - data.box[1]) * data.k[0], y: (data.box[2] - ANCHOR.lat) * data.k[1] }
    : { x: 0, y: 0 };
});

const graticule = computed(() => {
  const data = map.value;
  if (!data) return '';
  const [south, west, north, east] = data.box;
  const [kx, ky] = data.k;
  const [width, height] = data.size;
  const lines: string[] = [];
  for (let i = Math.ceil(west / STEP); i * STEP <= east; i++)
    lines.push(`M${Math.round((i * STEP - west) * kx)} 0V${height}`);
  for (let i = Math.ceil(south / STEP); i * STEP <= north; i++)
    lines.push(`M0 ${Math.round((north - i * STEP) * ky)}H${width}`);
  return lines.join('');
});

function place() {
  const data = map.value;
  if (!data) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const [width, height] = data.size;
  const { x, y } = city.value;
  const ax = vw / 2;
  const ay = vh / 2;
  // Cover all four viewport edges while keeping the lawn anchor at the center.
  const unit = Math.max((ax + 1) / x, (ax + 1) / (width - x), (ay + 1) / y, (ay + 1) / (height - y));
  frame.value = {
    left: ax - x * unit,
    top: ay - y * unit,
    width: width * unit,
    height: height * unit,
    unit,
  };
}

onMounted(async () => {
  window.addEventListener('resize', place);
  try {
    const response = await fetch('/map/karlsruhe.json');
    if (response.ok) map.value = await response.json();
  }
  catch {
    // The ground alone shows until the map arrives.
  }
  place();
});

onBeforeUnmount(() => window.removeEventListener('resize', place));
</script>

<template>
  <div id="surround" aria-hidden="true">
    <svg
      v-if="map"
      :viewBox="`0 0 ${map.size[0]} ${map.size[1]}`"
      :style="{
        left: `${frame.left}px`,
        top: `${frame.top}px`,
        width: `${frame.width}px`,
        height: `${frame.height}px`,
      }"
      fill="none"
      stroke-linejoin="round"
    >
      <path class="graticule" :d="graticule" />
      <path class="green" :d="map.green" />
      <path class="water" :d="map.water" />
      <path class="buildings" :d="map.buildings" />
      <path class="rail" :d="map.rail" />
      <path class="tram" :d="map.tram" />
      <path class="roads minor" :d="map.roads[2]" />
      <path class="roads" :d="map.roads[1]" />
      <path class="roads major" :d="map.roads[0]" />
      <text
        v-for="[name, x, y] in map.labels"
        :key="name"
        class="label"
        :x="x"
        :y="y"
        :font-size="11 / frame.unit"
      >{{ name }}</text>
      <g class="karlsruhe" :transform="`translate(${city.x} ${city.y}) scale(${1 / frame.unit})`">
        <circle r="8" fill="var(--map)" />
        <circle r="2.5" fill="var(--mark)" />
        <path d="M-12 0h6 M6 0h6 M0 -12v6 M0 6v6" />
      </g>
    </svg>
    <span class="map-key">49° N &nbsp; 8° E</span>
  </div>
</template>

<style scoped>
#surround {
  position: fixed;
  inset: 0;
  overflow: hidden;
  z-index: -1;
  pointer-events: none;
  --linework: #a8a397;
  --mark: #46423a;
  /* A little colour on the ground: green, building footprints and a cooler water tone. */
  --green: #c5d0b3;
  --building: #e3ded1;
  --water: #b5c4cd;
}
:global(.night #surround) {
  --linework: #303335;
  --mark: #9a9da0;
  --green: #172219;
  --building: #202122;
  --water: #0f181e;
}
svg {
  position: absolute;
}
path {
  /* Strokes stay in screen pixels whatever the metres-to-pixels scale is. */
  vector-effect: non-scaling-stroke;
}
.graticule {
  stroke: var(--mark);
  stroke-width: .5;
  stroke-dasharray: 2 6;
  opacity: .36;
}
.water {
  fill: var(--water);
  stroke: var(--linework);
  stroke-width: .5;
}
.green {
  fill: var(--green);
  stroke: none;
}
.buildings {
  fill: var(--building);
  stroke: var(--linework);
  stroke-width: .35;
}
.rail {
  stroke: var(--roads);
  stroke-width: 1.3;
  stroke-dasharray: 6 3;
}
.tram {
  stroke: var(--roads);
  stroke-width: .8;
  stroke-dasharray: 1.5 2.5;
}
.roads {
  stroke: var(--roads);
  stroke-width: .9;
}
.roads.major {
  stroke-width: 1.4;
}
.roads.minor {
  stroke-width: .7;
  opacity: .75;
}
.label {
  fill: var(--mark);
  font-family: var(--mono);
  font-weight: 600;
  letter-spacing: .08em;
}
.karlsruhe {
  stroke: var(--mark);
}
.map-key {
  position: absolute;
  right: 12px;
  bottom: 12px;
  pointer-events: none;
  font: 12px/1.4 var(--mono);
  color: var(--ink);
  background: var(--map);
  padding: 2px 5px;
}
</style>
