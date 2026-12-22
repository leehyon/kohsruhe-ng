<script setup lang="ts">
// Shared by the list and gallery views, so a record reads the same in both.
defineProps<{ status?: string; date?: string; rating?: number }>();
</script>

<template>
  <span class="record">
    <span v-if="status" class="record-status">{{ status }}</span>
    <time v-if="date" :datetime="date">{{ date }}</time>
    <span v-if="rating" class="rating">
      <span class="sr-only">Rating: {{ rating }} out of 5</span>
      <span aria-hidden="true">{{ rating }}/5</span>
    </span>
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
.record time,
.rating {
  display: block;
  color: var(--muted);
  font: 400 12px/16px var(--mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
