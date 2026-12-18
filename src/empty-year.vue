<script setup lang="ts">
defineProps<{ year: number }>();
</script>

<template>
  <div class="empty-year" role="status">
    <svg viewBox="0 0 320 140" aria-hidden="true">
      <path
        fill="none" stroke="#abbfef" stroke-width="2" stroke-linecap="round"
        d="M11 46h0M43 92h0M65 21h0M98 118h0M302 68h0M223 13h0M280 106h0M196 123h0
           M136 14h0M263 53h0M27 125h0M75 110h0M123 80h0M254 87h0M305 19h0M54 58h0"
      />
      <path
        fill="currentColor"
        d="M34 14l1 6 5 1-5 1-1 6-1-6-5-1 5-1zM261 109l1 8 6 1-6 1-1 8-1-8-6-1 6-1z
           M112 26l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM17 77l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"
      />
      <g transform="translate(279 29) rotate(-22)">
        <circle r="10" fill="#a9bde6" />
        <path fill="#607fb4" d="M-9 4Q4 6 8-6A10 10 0 0 1-9 4" />
        <path d="M-10-3C-38 2-6 7 13 3S18-2 10-3" fill="none" stroke="currentColor" />
      </g>
      <g fill="none" stroke="#a1b7e4" stroke-width="9" stroke-linejoin="bevel">
        <path d="M93 101V41H86L58 80H106M231 101V41H224L196 80H244" />
      </g>
      <g class="astronaut">
        <path
          d="M140 74C99 62 107 124 145 115S201 119 196 148"
          fill="none" stroke="#94abd5" stroke-width="2"
        />
        <g transform="rotate(19 160 70)" stroke="#101e40" stroke-width="2" fill="currentColor">
          <rect x="137" y="55" width="34" height="35" rx="5" fill="#91add5" />
          <path d="M146 64l-11-3-7-10-6 4 4 14 20 9M173 64l10 5 7-6 6 7-10 12-16-4" />
          <path d="M147 82l-5 12-11 4 3 10 17-4 9-13 5 15 16 3 2-10-9-3-2-14Z" />
          <path fill="#88a9d1" d="M136 96l4 11-8 2-4-10ZM177 97l-2 11 8 2 2-10Z" />
          <rect x="145" y="57" width="29" height="32" rx="7" />
          <path fill="var(--yellow)" d="M147 79h25v6h-25zM125 65l7-5 3 4-8 6zM181 70l5-4 6 8-4 5z" />
          <rect x="151" y="67" width="16" height="9" rx="2" fill="#668ac1" />
          <path stroke="var(--yellow)" d="M154 71h3m2 0h2" />
          <path fill="none" stroke="#a9bde6" d="M140 53V28" />
          <circle cx="140" cy="27" r="3" fill="var(--yellow)" />
          <rect x="139" y="25" width="43" height="39" rx="17" />
          <rect x="146" y="32" width="34" height="25" rx="11" fill="#152957" />
          <path fill="#416399" stroke="none" d="M148 47Q161 53 178 42Q177 59 155 55Z" />
          <path fill="none" stroke="white" stroke-linecap="round" d="M151 42q1-6 8-6m4 0h1" />
          <rect x="136" y="41" width="7" height="12" rx="3" fill="#91add5" />
        </g>
      </g>
    </svg>
    <span>No posts in {{ year }} yet.</span>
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
  .astronaut {
    transform-origin: 160px 70px;
    animation: drift 6s ease-in-out infinite alternate;
  }
  @keyframes drift {
    from { transform: translate(-4px, 6px) rotate(-8deg); }
    to { transform: translate(4px, -6px) rotate(6deg); }
  }
}
</style>
