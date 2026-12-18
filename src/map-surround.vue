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
    <g transform="translate(931 775) scale(.9)">
      <path fill="var(--grass)" d="M-1020 -860H1020V-320L0 0 -1020 -210Z" />
      <path fill="var(--wood)" d="M-980 -810H980L820 -535 0 0 -780 -400Z" />
      <path
        fill="var(--water)" stroke="var(--street)"
        d="M555 -349q-34 -27 30 -71t109 -33q36 23 -34 64t-105 40Z"
      />
      <g fill="url(#city-blocks)">
        <path transform="rotate(12)" d="M-1080 -154H-173L-68 -30V760H-1080Z" />
        <path transform="rotate(-17)" d="M173 -154H1080V760H68V-30Z" />
        <path d="M-43 175H43L388 640H-388Z" />
      </g>
      <g stroke="var(--linework)">
        <circle v-for="r in rings" :key="r" :r="r" />
        <path d="M-1070 202H1070 M-1070 348H1070 M-1060 -485Q-180 -820 1050 -487" />
        <path stroke-dasharray="4 3" d="M-1070 214H1070 M-850 -730L-842 610 M815 -720L748 640" />
      </g>
      <g v-for="(angle, i) in spokes" :key="angle" :transform="`rotate(${angle})`">
        <path stroke="var(--map)" stroke-width="8" d="M0 32V1280" />
        <path
          :stroke="i % 2 ? 'var(--linework)' : 'var(--roads)'"
          :stroke-width="i % 2 ? 1 : 1.5" d="M0 32V1280"
        />
      </g>
      <g stroke="var(--roads)" stroke-width="1.5">
        <circle r="33" fill="var(--map)" />
        <circle r="21" />
        <path fill="var(--blocks)" d="M-14 -6H14V7H6V14H-6V7H-14Z" />
        <path d="M-1030 110H1030 M-1030 440H1030 M-1030 -32Q0 -370 1030 -32" />
        <path d="M-1040 505Q-630 224 -608 -760 M1040 505Q630 224 608 -760" />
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
    inset: auto auto -202px 50%;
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
