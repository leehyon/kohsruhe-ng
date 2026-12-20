<script setup lang="ts">
import { BLOG_POSTS, type ArchivePost } from './archive';
import ArchiveFeed from './archive-feed.vue';
import ChannelHeading from './channel-heading.vue';
import { channels } from './site';

defineProps<{ story?: { post: ArchivePost; html: string } }>();
</script>

<template>
  <main class="blog-page">
    <section class="band" tabindex="-1">
      <template v-if="story">
        <RouterLink class="back link" data-lock="Back" :to="channels.blog.path">← Back to Blog</RouterLink>
        <article lang="zh-CN">
          <span class="meta">{{ story.post.kind }} · {{ story.post.date }}</span>
          <h2>{{ story.post.title }}</h2>
          <div v-html="story.html"></div>
        </article>
      </template>
      <template v-else>
        <ChannelHeading channel="blog">{{ BLOG_POSTS.length }} {{ BLOG_POSTS.length === 1 ? 'post' : 'posts' }}</ChannelHeading>
        <ArchiveFeed :posts="BLOG_POSTS" />
      </template>
    </section>
  </main>
</template>

<style scoped>
.band {
  padding: 31px 39px 35px;
  overflow-wrap: anywhere;
}
.band:focus-visible {
  outline: none;
}
article :deep(img) {
  max-width: 100%;
}
article :deep(pre) {
  overflow: auto;
}
@media (max-width: 920px) {
  .band {
    padding: 24px 23px;
  }
}
@media (max-width: 620px) {
  .band {
    padding: 22px 13px;
  }
}
</style>
