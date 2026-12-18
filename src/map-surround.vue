<script setup lang="ts">
defineProps<{ night: boolean }>();

const verticalRoads = Array.from({ length: 45 }, (_, i) => {
  const x = (i - 6) * 38;
  return `M${x} 0L${x - 72} 210L${x - 230} 440L${x - 128} 690L${x - 200} 900`;
}).join(' ');
const horizontalRoads = Array.from({ length: 31 }, (_, i) => {
  const y = i * 34;
  return `M0 ${y}L220 ${y - 38}L570 ${y + 53}L940 ${y - 46}L1440 ${y + 23}`;
}).join(' ');
</script>

<template>
  <svg id="surround" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
    <g fill="none" stroke="var(--roads)" stroke-opacity=".25">
      <path :d="verticalRoads" />
      <path :d="horizontalRoads" />
    </g>
    <path
      d="M1304 0C1353 155 1390 263 1348 373S1180 592 1320 725Q1396 794 1440 883V742Q1377 700 1338 629C1294 549 1369 448 1405 364Q1452 265 1366 0Z"
      fill="var(--water)" opacity=".85"
    />
    <g opacity=".46">
      <path
        d="M8 61V45h16m1392 0h16v16m0 817v14h-16M24 892H8v-14"
        fill="none" stroke="var(--roads)"
      />
      <text x="30" y="60" fill="var(--roads)" font-size="11" font-family="monospace">
        SCHEMATIC / {{ night ? 'NIGHT' : 'DAY' }}
      </text>
    </g>
  </svg>
</template>
