<script setup lang="ts">
import { formatNumber, NO_RESULTS, postLabel } from './archive';
import type { ArchivePost } from './archive';

defineProps<{ posts: ArchivePost[] }>();
defineEmits<{ open: [post: ArchivePost] }>();
</script>

<template>
  <div v-if="posts.length" class="feed">
    <div class="table-head" aria-hidden="true">
      <span>No.</span><span>Channel</span><span>Title</span>
    </div>
    <button
      v-for="post in posts"
      :key="post.id"
      type="button"
      class="entry"
      :data-post="post.id"
      :data-lock="`Post ${formatNumber(post.id)} · ${postLabel(post)}`"
      @click="$emit('open', post)"
    >
      <span class="meta">{{ formatNumber(post.id) }}</span>
      <span class="meta">{{ postLabel(post) }}</span>
      <span class="title" lang="zh-CN">{{ post.title }}</span>
      <span class="arrow" aria-hidden="true">→</span>
    </button>
  </div>
  <p v-else>{{ NO_RESULTS }}</p>
</template>
