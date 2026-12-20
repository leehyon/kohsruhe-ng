<script setup lang="ts">
import { computed } from 'vue';
import { CHANNELS, formatNumber } from './archive';

const props = defineProps<{ channel: number }>();
const name = computed(() => CHANNELS[props.channel].name);
const drawings: Partial<Record<(typeof CHANNELS)[number]['name'], string>> = {
  Blog: 'M10 9H16Q21 9 24 12Q27 9 32 9H38V31H32Q27 31 24 34Q21 31 16 31H10Z M24 12V34 M14 16H19 M14 21H19 M14 26H17 M29 16H34 M29 21H34 M29 26H32',
  Photos: 'M8 14H16L19 9H29L32 14H40V35H8Z M31 24a7 7 0 1 1-14 0a7 7 0 1 1 14 0 M34 18h2',
  Media: 'M9 12H39V34H9Z M20 17V29L30 23Z M12 38H36 M24 34V38',
  Memos: 'M12 8H36V27L27 36H12Z M27 36V27H36 M17 15H31 M17 21H31 M17 27H22',
  Bookmarks: 'M12 11H30V36L21 29L12 36Z M18 7H36V31 M17 16H25',
  Lab: 'M17 7H31 M20 7V18L9 34V36H39V34L28 18V7 M16 24H32 M21 29h2 M26 32h2 M24 13h4',
  About: 'M9 10H39V34H9Z M23 17H34 M23 22H34 M23 27H30 M18 18a2 2 0 1 1-4 0a2 2 0 0 1 4 0 M12 27v-1a4 4 0 0 1 8 0v1',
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
