<script setup lang="ts">
import { NO_RESULTS } from './archive';
import type { ArchivePost } from './archive';

defineProps<{ posts: ArchivePost[] }>();
</script>

<template>
  <div v-if="posts.length" class="feed">
    <div class="table-head" aria-hidden="true">
      <span>No.</span><span>Channel</span><span>Title</span>
    </div>
    <RouterLink
      v-for="post in posts"
      :key="post.slug"
      :to="post.path"
      class="entry"
      :data-post="post.slug"
      :data-lock="`Post ${post.number} · ${post.kind}`"
    >
      <span class="meta">{{ post.number }}</span>
      <span class="meta">{{ post.kind }}</span>
      <span class="title" lang="zh-CN">{{ post.title }}</span>
      <span class="arrow" aria-hidden="true">→</span>
    </RouterLink>
  </div>
  <p v-else>{{ NO_RESULTS }}</p>
</template>
