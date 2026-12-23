<script setup lang="ts">
import MediaRating from './media-rating.vue';

defineProps<{ status?: string; date?: string; rating?: number }>();
</script>

<template>
  <span class="record">
    <span v-if="status" class="record-status">{{ status }}</span>
    <time v-if="date" :datetime="date">{{ date }}</time>
    <MediaRating v-if="rating" :rating="rating" />
    <template v-if="!status && !date && !rating">—</template>
  </span>
</template>

<style scoped>
.record {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.record time {
  display: block;
  color: var(--muted);
  font: 400 12px/16px var(--mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
