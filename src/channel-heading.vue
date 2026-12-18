<script setup lang="ts">
import { CHANNELS, formatNumber } from './archive';

defineProps<{ channel: number }>();
</script>

<template>
  <div class="section-head channel-heading">
    <span class="number">{{ formatNumber(channel) }}</span>
    <h2>{{ CHANNELS[channel].name }}</h2>
    <span class="scale" aria-hidden="true"></span>
    <span class="count" aria-live="polite"><slot>PREVIEW</slot></span>
  </div>
</template>

<style scoped>
.number, .count {
  font: 13px/1.4 var(--mono);
}
.number {
  padding: 0 5px;
  border: 1px solid var(--rule);
}
.scale {
  flex: 1;
  height: 8px;
  align-self: center;
  border-bottom: 1px solid var(--rule);
  background: repeating-linear-gradient(90deg, var(--rule) 0 1px, transparent 1px 16px);
}
.count {
  text-transform: uppercase;
  color: var(--muted);
  white-space: nowrap;
}
.count::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  margin: 0 6px 2px 0;
  background: var(--ink);
}
@media (max-width: 380px) {
  .channel-heading {
    gap: 6px;
  }
  .count {
    font-size: 11px;
  }
}
</style>
