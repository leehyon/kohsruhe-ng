<script setup lang="ts">
import { countries, lakes, regions, rhine, rivers } from './karlsruhe-region';

defineProps<{ night: boolean }>();
</script>

<template>
  <div id="surround" aria-hidden="true">
    <svg viewBox="-600 -550 2400 1100" fill="none" stroke-linejoin="round">
      <defs>
        <!-- Half-degree intervals, aligned to 8.5 E / 49 N. -->
        <pattern id="graticule" x="23.6" y="3.6" width="118" height="180" patternUnits="userSpaceOnUse">
          <path stroke="var(--mark)" stroke-dasharray="2 6" d="M0 180V0H118" />
          <path stroke="var(--mark)" d="M0 6V0H6 M112 0H118V6 M0 174V180H6 M112 180H118V174" />
        </pattern>
      </defs>
      <rect x="-600" y="-550" width="2400" height="1100" fill="url(#graticule)" opacity=".36" />
      <path :d="regions" stroke="var(--linework)" stroke-dasharray="4 3" />
      <path :d="countries" stroke="var(--roads)" stroke-width="1.6" stroke-dasharray="8 3 2 3" />
      <path :d="rivers" stroke="var(--linework)" stroke-width="2" />
      <path class="rhine" :d="rhine" stroke="var(--roads)" stroke-width="3.5" />
      <path :d="lakes" fill="var(--water)" stroke="var(--linework)" />
      <g class="karlsruhe" stroke="var(--mark)">
        <circle r="8" fill="var(--map)" />
        <circle r="2.5" fill="var(--mark)" />
        <path d="M-12 0h6 M6 0h6 M0 -12v6 M0 6v6" />
      </g>
    </svg>
  </div>
  <div class="map-key">
    <span>Karlsruhe / {{ night ? 'Night' : 'Day' }}</span>
    <span class="coordinates">49° N &nbsp; 8° E</span>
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
}
:global(.night #surround) {
  --linework: #303335;
  --mark: #9a9da0;
}
svg {
  position: absolute;
  /* Karlsruhe lies one quarter of the way across the full regional extent. */
  left: clamp(16px, 25% - 290px, 12%);
  top: 50%;
  transform: translate(-25%, -50%);
  --projection-unit: max(.06vw, .1vh);
  width: calc(2400 * var(--projection-unit));
  height: calc(1100 * var(--projection-unit));
}
.map-key {
  position: absolute;
  inset: 40px 12px auto;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 20px;
  font: 12px/1.4 var(--mono);
  text-transform: uppercase;
  color: var(--ink);
}
.map-key > span {
  background: var(--map);
  padding: 2px 5px;
}
@media (max-width: 820px) {
  .coordinates {
    display: none;
  }
}
@media (max-width: 620px) {
  /* The full-width window leaves the map visible only below the footer. */
  svg {
    left: 50%;
    top: calc(100% - 78px);
    --projection-unit: max(.76px, .11vh);
  }
  .map-key {
    inset: auto 0 6px;
    height: 138px;
    flex-direction: column;
    font-size: 11px;
    text-align: center;
  }
}
</style>
