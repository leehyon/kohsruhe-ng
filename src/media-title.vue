<script setup lang="ts">
import type { MediaBase } from './media';

defineProps<{ entry: Pick<MediaBase, 'title' | 'releaseYear' | 'originalTitle'> }>();
</script>

<template>
  <span class="title">
    <span class="heading">
      {{ entry.title }}
      <span v-if="entry.releaseYear" class="year"> ({{ entry.releaseYear }})</span>
    </span>
    <span v-if="entry.originalTitle" class="original-title">
      {{ entry.originalTitle }}
    </span>
  </span>
</template>

<style scoped>
.title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.heading {
  font-weight: 500;
}
.original-title {
  color: var(--muted);
  font: 12px/18px var(--text-font);
}
.year {
  color: var(--muted);
  font: 400 12px/16px var(--mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
@media (max-width: 45em) {
  .year,
  .original-title {
    display: none;
  }
}
</style>
