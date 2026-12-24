<script setup lang="ts">
import { NO_RESULTS } from './archive';
import type { ArchivePost } from './archive';

defineProps<{ posts: ArchivePost[]; numbered?: boolean }>();
</script>

<template>
  <div v-if="posts.length" class="feed" :class="{ numbered }">
    <div class="table-head" aria-hidden="true">
      <span v-if="numbered">No.</span><span>Date</span><span>Title</span>
    </div>
    <RouterLink
      v-for="post in posts"
      :key="post.slug"
      :to="post.path"
      class="entry"
      :data-post="post.slug"
      :data-lock="`Post ${post.number}`"
    >
      <span v-if="numbered" class="meta">{{ post.number }}</span>
      <time class="meta" :datetime="post.date">{{ post.date.slice(5) }}</time>
      <span class="title" lang="zh-CN">{{ post.title }}</span>
      <span class="arrow" aria-hidden="true">→</span>
    </RouterLink>
  </div>
  <p v-else>{{ NO_RESULTS }}</p>
</template>
