<script setup lang="ts">
defineProps<{ night: boolean }>();
</script>

<template>
  <svg id="surround" viewBox="155 111 1552 1114" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <use href="/karlsruhe.svg#wood" fill="var(--wood)" />
    <use href="/karlsruhe.svg#grass" fill="var(--grass)" />
    <use href="/karlsruhe.svg#water" fill="var(--water)" />
    <use href="/karlsruhe.svg#blocks" fill="var(--blocks)" />
    <g fill="none" stroke="var(--roads)" stroke-linejoin="round">
      <use href="/karlsruhe.svg#paths" stroke-width=".75" stroke="var(--street)" />
      <use href="/karlsruhe.svg#streets" stroke="var(--linework)" />
      <use href="/karlsruhe.svg#avenues" stroke-width="1.5" />
      <use href="/karlsruhe.svg#tram" stroke="var(--linework)" stroke-dasharray="4 3" />
      <use
        href="/karlsruhe.svg#grid" stroke="var(--mark)" stroke-width=".5"
        stroke-dasharray="2 6" opacity=".3"
      />
    </g>
    <g class="landmarks" text-anchor="middle">
      <text transform="translate(949 833) rotate(-3)">MOLTKESTRASSE</text>
    </g>
  </svg>
  <div class="map-key">
    <span>Karlsruhe / {{ night ? 'Night' : 'Day' }}</span>
    <span class="coordinates">49.016° N &nbsp; 8.393° E</span>
  </div>
  <div class="credits">
    Map data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
    via <a href="https://openmaptiles.org/">OpenMapTiles</a>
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
  --wood: #c6c3ba;
  --grass: #ccc9c0;
  --blocks: #c2bfb6;
  --street: #bcb8ae;
  --linework: #a8a397;
  --mark: #46423a;
}
:global(.night #surround) {
  --wood: #191a1b;
  --grass: #161718;
  --blocks: #1d1e20;
  --street: #242628;
  --linework: #303335;
  --mark: #9a9da0;
}
.landmarks {
  font: 600 14px var(--mono);
  letter-spacing: 0.1em;
  fill: var(--mark);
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
  color: var(--ink);
}
.map-key > span,
.credits {
  background: var(--map);
  padding: 2px 5px;
}
.credits {
  position: absolute;
  right: 12px;
  bottom: 10px;
  font: 13px/1.5 system-ui, sans-serif;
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
    inset: auto auto -202px 50%;
    transform: translateX(-50%);
    width: 1040px;
    height: 746px;
  }
  .landmarks {
    font-size: 17px;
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
    inset: auto 6px 6px;
    justify-self: center;
    text-align: center;
    text-wrap: balance;
  }
}
</style>
