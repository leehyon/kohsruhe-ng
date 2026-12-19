<script setup lang="ts">
import { computed } from 'vue';
import { CHANNELS, formatNumber } from './archive';

const props = defineProps<{ channel: number }>();
const name = computed(() => CHANNELS[props.channel].name);
const drawings: Partial<Record<(typeof CHANNELS)[number]['name'], string>> = {
  Moments: 'M8 13H18L20 9H28L30 13H40V34H8Z M30 23a7 7 0 1 1-14 0a7 7 0 1 1 14 0 M34 17h3',
  Weekly: 'M10 11H38V35H10Z M10 18H38 M17 8V14 M31 8V14 M15 23h3m4 0h3m4 0h3 M15 29h3m4 0h3m4 0h3',
  Essays: 'M11 7H28L36 15V37H11Z M28 7V15H36 M16 20H31 M16 25H31 M16 30H24',
  Notes: 'M13 8H36V29L29 36H13Z M29 36V29H36 M9 14H16 M9 22H16 M9 30H16 M21 15H30 M21 21H28',
  Bookmarks: 'M12 11H30V36L21 29L12 36Z M18 7H36V31 M17 16H25',
  Lab: 'M17 7H31 M20 7V18L9 34V36H39V34L28 18V7 M16 24H32 M21 29h2 M26 32h2 M24 13h4',
  Footprints: 'M8 12L18 8L30 12L40 8V32L30 36L18 32L8 36Z M18 8V32 M30 12V36 M12 28l3-3m6-2 4-4m7-4 5 5m0-5-5 5',
  Now: 'M38 22a14 14 0 1 1-28 0a14 14 0 1 1 28 0 M24 12V22L31 26 M14 22h2 M24 30v2 M32 22h2',
  Threads: 'M8 9H32V25H19L13 31V25H8Z M36 16H40V32H35V37L29 32H22V29 M13 15H27 M13 20H22',
};
</script>

<template>
  <header class="channel-heading">
    <span class="number">{{ formatNumber(channel) }}</span>
    <h2>{{ name }}</h2>
    <span class="scale" aria-hidden="true"></span>
    <span class="count" aria-live="polite"><slot>PREVIEW</slot></span>
    <svg viewBox="0 0 48 44" width="48" height="44" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M1 7V1H7 M41 1H47V7 M47 37V43H41 M7 43H1V37" />
      <path :d="drawings[name]" stroke-width="1.5" stroke-linejoin="round" />
    </svg>
  </header>
</template>

<style scoped>
.channel-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
h2 {
  font-size: 20px;
  line-height: 24px;
  font-weight: 600;
  letter-spacing: -.01em;
}
.number {
  padding: 4px 6px;
  border: 1px solid var(--rule);
  color: var(--muted);
  font: 500 11px/1 var(--mono);
  letter-spacing: .08em;
}
.scale {
  flex: 1;
  /* The ruler keeps a floor, so a long count squeezes the text instead of
     collapsing the line to nothing on a narrow screen with a wide face. */
  min-width: 16px;
  height: 7px;
  background:
    linear-gradient(var(--ink), var(--ink)) left bottom / min(34px, 100%) 1px no-repeat,
    linear-gradient(var(--rule), var(--rule)) bottom / 100% 1px no-repeat,
    repeating-linear-gradient(90deg, var(--rule) 0 1px, transparent 1px 16px);
}
.count {
  display: flex;
  align-items: center;
  gap: 6px;
  font: 600 11px/1.4 var(--mono);
  letter-spacing: .04em;
  text-transform: uppercase;
  color: var(--muted);
  /* Wraps on its longest word rather than overflowing when the ruler holds its floor. */
  white-space: normal;
}
.count::before {
  content: '';
  width: 6px;
  height: 6px;
  background: var(--ink);
}
svg {
  color: var(--muted);
}
@media (max-width: 620px) {
  .channel-heading {
    gap: 8px;
    margin-bottom: 14px;
  }
  h2 {
    font-size: 18px;
    line-height: 22px;
  }
  svg {
    width: 34px;
    height: 32px;
  }
}
@media (max-width: 380px) {
  .channel-heading {
    gap: 5px;
  }
  .count {
    letter-spacing: normal;
  }
}
</style>
