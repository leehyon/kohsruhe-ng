<script setup lang="ts">
defineProps<{ night: boolean }>();

// Invented geometry: a palace hub, radial avenues and concentric promenades.
const spokes = Array.from({ length: 32 }, (_, index) => index * 11.25);
const rings = [83, 147, 232, 326, 438, 575, 734, 897];
</script>

<template>
  <svg
    id="surround" viewBox="155 111 1552 1114" preserveAspectRatio="xMidYMid slice"
    aria-hidden="true" fill="none"
  >
    <defs>
      <pattern id="city-blocks" width="144" height="114" patternUnits="userSpaceOnUse">
        <path
          fill="var(--blocks)" fill-rule="evenodd"
          d="M6 6h56v36H6z M15 13h36v20H15z M76 6h43v9H85v23h-9z M126 6h12v36h-12z
             M6 56h22v25H6z M36 56h26v52H6V90h39V68h-9z M76 56h62v52H76z M87 67h40v30H87z"
        />
        <path stroke="var(--street)" stroke-width=".8" d="M0 0H144V114H0Z M0 49H144 M69 0V114" />
      </pattern>
      <pattern id="graticule" width="186" height="172" patternUnits="userSpaceOnUse">
        <path stroke="var(--mark)" stroke-dasharray="2 6" d="M0 172V0H186" />
        <path stroke="var(--mark)" d="M0 6V0H6 M180 0H186V6 M0 166V172H6 M180 172H186V166" />
      </pattern>
    </defs>
    <g transform="translate(931 490) scale(.67)">
      <g fill="url(#city-blocks)">
        <path transform="rotate(12)" d="M-1600 -1100H0V1500H-1600Z" />
        <path transform="rotate(-17)" d="M0 -1100H1600V1500H0Z" />
        <path fill="var(--map)" d="M0 0L405 1200H-405Z" />
        <path d="M0 0L405 1200H-405Z" />
      </g>
      <path fill="var(--grass)" d="M-490 -840H585L360 -170Q330 64 0 93T-380 -220Z" />
      <path fill="var(--wood)" d="M-364 -650H392L287 -120Q0 84 -304 -86Z" />
      <path
        fill="var(--water)" stroke="var(--street)"
        d="M-87 -198q-34 -27 30 -71t109 -33q36 23 -34 64t-105 40Z"
      />
      <path fill="var(--grass)" d="M-355 1200V862Q-172 731 113 820L172 1200Z" />
      <path fill="var(--water)" d="M-224 947q-49 -83 76 -96t84 98l-78 95q-57 34 -82 -97Z" />
      <g stroke="var(--linework)">
        <circle v-for="r in rings" :key="r" :r="r" />
        <path d="M-1250 202H1250 M-1250 348H1250 M-1250 -405Q-180 -820 1250 -387" />
        <path stroke-dasharray="4 3" d="M-1250 214H1250 M-850 -730L-842 1200 M815 -720L726 1200" />
      </g>
      <g v-for="(angle, i) in spokes" :key="angle" :transform="`rotate(${angle})`">
        <path stroke="var(--map)" stroke-width="8" d="M0 32V1660" />
        <path
          :stroke="i % 2 ? 'var(--linework)' : 'var(--roads)'"
          :stroke-width="i % 2 ? 1 : 1.5" d="M0 32V1660"
        />
      </g>
      <g stroke="var(--roads)" stroke-width="1.5">
        <circle r="33" fill="var(--map)" />
        <circle r="21" />
        <path fill="var(--blocks)" d="M-14 -6H14V7H6V14H-6V7H-14Z" />
        <path d="M-1250 110H1250 M-1250 440H1250 M-1250 -32Q0 -370 1250 -32" />
        <path d="M-1260 755Q-630 224 -608 -760 M1260 755Q630 224 608 -760" />
        <path d="M-1250 604Q-850 656 -530 625T310 614L1250 886 M-1030 -750L-975 1200
                 M1120 -750L1040 550 875 1200" />
      </g>
    </g>
    <rect width="1862" height="1336" fill="url(#graticule)" opacity=".36" />
  </svg>
  <div class="map-key">
    <span>Karlsruhe / {{ night ? 'Night' : 'Day' }}</span>
    <span class="coordinates">49° N &nbsp; 8° E</span>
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
  #surround {
    inset: auto auto -397px 50%;
    transform: translateX(-50%);
    width: 1040px;
    height: 746px;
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
