<script setup lang="ts">
defineProps<{ year: number }>();
</script>

<template>
  <div class="empty-year" role="status">
    <svg viewBox="0 0 320 140" aria-hidden="true" fill="none" stroke="currentColor">
      <path
        opacity=".65" stroke-width="1.6" stroke-linecap="round"
        d="M11 46h0M43 92h0M65 21h0M98 118h0M302 68h0M223 13h0M280 106h0M196 123h0
           M136 14h0M263 53h0M27 125h0M75 110h0M123 80h0M254 87h0M305 19h0M54 58h0"
      />
      <path d="M24 68h7m-3.5-3.5v7M258 97h5m-2.5-2.5v5M205 24h4m-2-2v4" />
      <g class="voyager" stroke-linejoin="round" stroke-width="1.25">
        <!-- Magnetometer boom and radio antennas -->
        <g transform="translate(123 85) rotate(-22)">
          <path d="M0-4H165V0H0Z" />
          <path
            v-for="n in 15" :key="n" :transform="`translate(${(n - 1) * 11} 0)`"
            d="M0 0l5.5-4L11 0" stroke-width=".8"
          />
          <path d="M113-6h5v8h-5zM165-6h6v8h-6z" fill="currentColor" />
        </g>
        <path d="M116 91L17 25M124 91L290 123" stroke-width=".85" />
        <g transform="translate(122 88) rotate(13)">
          <path d="M0-5H74V3H0M13 3l9-8 9 8 9-8 9 8 9-8 9 8" />
          <path fill="#11224a" d="M67-8h16V5H67zM70-8v-9h6v9M83-5h10v6H83z" />
          <path d="M69-16h8M90-5v6M72 5v5h8V5M70-4h8v5h-8z" />
        </g>
        <g transform="translate(121 87) rotate(-25)">
          <path d="M0-3H-28V2H0M-28-5h-41V4h41zM-28 0h-41" />
          <path v-for="n in 12" :key="n" :d="`M${-26 - n * 3.5} -7V6`" />
        </g>
        <!-- Equipment bus, reflector ribs and feed tripod -->
        <g transform="translate(138 54) rotate(30)" fill="#11224a">
          <path d="M-16 26h32v14l-8 4H-9l-7-4zM-9 28v16M8 28v16M-3 30v14M3 30v14" />
          <path d="M-44 0Q-38 29 0 31Q38 29 44 0Z" />
          <path d="M-38 5Q-31 24-10 30M38 5Q31 24 10 30M-25 12L-6 30M25 12L6 30" />
          <ellipse rx="44" ry="19" stroke-width="2" />
          <g opacity=".6" stroke-width=".8">
            <ellipse rx="36" ry="15" />
            <ellipse rx="24" ry="10" />
            <path d="M-43 0H43M0-18V18M-31-13L31 13M31-13L-31 13" />
          </g>
          <ellipse rx="8" ry="4" />
          <path d="M-37 8L0-32L37 8M0-32V14" fill="none" stroke-width="1.8" />
          <path d="M-4-35h8v7h-8zM-6-28H6M0-35v-6" fill="currentColor" />
        </g>
      </g>
    </svg>
    <span>NO SIGNAL · {{ year }}</span>
  </div>
</template>

<style scoped>
.empty-year {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  text-align: center;
  padding: 4px 0 8px;
}
svg {
  width: 100%;
  height: 100%;
}
@media (prefers-reduced-motion: no-preference) {
  .voyager {
    transform-origin: 160px 70px;
    animation: drift 12s ease-in-out infinite alternate;
  }
  @keyframes drift {
    from { transform: translate(-5px, 3px) rotate(-2deg); }
    to { transform: translate(5px, -3px) rotate(2deg); }
  }
}
</style>
