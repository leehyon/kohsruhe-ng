<script setup lang="ts">
defineProps<{ night: boolean }>();
</script>

<template>
  <svg id="surround" viewBox="0 0 1862 1336" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <use href="/karlsruhe.svg#wood" fill="var(--wood)" />
    <use href="/karlsruhe.svg#grass" fill="var(--grass)" />
    <use href="/karlsruhe.svg#water" fill="var(--water)" />
    <use href="/karlsruhe.svg#blocks" fill="var(--blocks)" />
    <g fill="none" stroke="var(--roads)" stroke-linejoin="round">
      <use href="/karlsruhe.svg#paths" stroke-width=".7" opacity=".38" />
      <use href="/karlsruhe.svg#streets" stroke-width="1.15" opacity=".72" />
      <use href="/karlsruhe.svg#avenues" stroke-width="2" />
      <use href="/karlsruhe.svg#tram" stroke="var(--rail)" stroke-dasharray="5 3" />
      <use href="/karlsruhe.svg#grid" stroke-dasharray="2 5" opacity=".6" />
    </g>
    <g class="landmarks" text-anchor="middle">
      <text transform="translate(88 956) rotate(-90)">HAYDNPLATZ</text>
      <text transform="translate(1778 943) rotate(-90)">SCHLOSS</text>
      <text transform="translate(1811 598) rotate(-90)">SCHLOSSGARTENSEE</text>
      <text transform="translate(949 833) rotate(-3)">MOLTKESTRASSE</text>
    </g>
  </svg>
  <div class="map-key">
    <span>Karlsruhe / {{ night ? 'Night' : 'Day' }}</span>
    <span class="coordinates">49.016° N &nbsp; 8.393° E</span>
    <span class="credits">
      <a href="https://openfreemap.org/">OpenFreeMap</a> ·
      <a href="https://openmaptiles.org/">© OpenMapTiles</a> ·
      <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
    </span>
  </div>
</template>

<style scoped>
#surround {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: -1;
  pointer-events: none;
  --wood: #666e60;
  --grass: #777b69;
  --blocks: #736f69;
  --rail: #403e39;
}
:global(.night #surround) {
  --wood: #202c29;
  --grass: #1c2321;
  --blocks: #28292c;
  --rail: #aaa899;
  --mark: #adae9f;
}
.landmarks {
  font: 600 14px var(--mono);
  letter-spacing: 0.1em;
  fill: var(--mark, var(--light));
  stroke: var(--map);
  stroke-width: 4px;
  paint-order: stroke;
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
  color: #f5f2e9;
}
.map-key > span {
  background: #19191de6;
  padding: 2px 5px;
}
.credits {
  margin-left: auto;
  text-transform: none;
}
.credits a {
  color: inherit;
  text-underline-offset: 2px;
}
@media (max-width: 820px) {
  .coordinates {
    display: none;
  }
}
@media (max-width: 620px) {
  /* The full-width window leaves the map visible only below the footer. */
  #surround {
    inset: auto auto -220px 50%;
    transform: translateX(-50%);
    width: 1040px;
    height: 746px;
  }
  .landmarks {
    font-size: 19px;
  }
  .map-key {
    inset: auto 0 6px;
    height: 138px;
    flex-direction: column;
    justify-content: space-between;
    font-size: 11px;
    text-align: center;
  }
  .credits {
    margin: 0 6px;
    text-wrap: balance;
  }
}
</style>
