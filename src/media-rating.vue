<script setup lang="ts">
defineProps<{ rating?: number }>();
</script>

<template>
  <span class="rating">
    <template v-if="rating">
      <span class="sr-only">Rating: {{ rating }} out of 5</span>
      <span aria-hidden="true">{{ rating }}/5</span>
    </template>
    <template v-else>—</template>
  </span>
</template>

<style scoped>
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
