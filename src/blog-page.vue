<script setup lang="ts">
// The Blog page: every post on one page, while the homepage only previews the latest ones. A post
// opens its excerpt here; full article pages arrive with the content model.
import { computed, nextTick, onMounted, ref } from 'vue';

import { BLOG_POSTS, channelIndex, postLabel } from './archive';
import type { ArchivePost } from './archive';
import ArchiveFeed from './archive-feed.vue';
import ChannelHeading from './channel-heading.vue';
import { pendingPost, useChannelNav } from './site';
import SiteShell from './site-shell.vue';

const { go } = useChannelNav();
const CHANNEL = channelIndex('Blog');

const story = ref<ArchivePost>();
const records = ref<HTMLElement>();
let storyTrigger: HTMLButtonElement | undefined;

const count = computed(() => `${BLOG_POSTS.length} ${BLOG_POSTS.length === 1 ? 'post' : 'posts'}`);

// picking Blog again from the nav while an excerpt is open goes back to the list, like Home does
async function select(index: number) {
  if (index === CHANNEL) {
    if (story.value && records.value?.contains(document.activeElement)) {
      await closePost();
    } else {
      story.value = undefined;
    }
    return;
  }
  await go(index);
}

async function openPost(post: ArchivePost) {
  storyTrigger = document.activeElement instanceof HTMLButtonElement
    && records.value?.contains(document.activeElement) ? document.activeElement : undefined;
  story.value = post;
  await nextTick();
  records.value?.focus({ preventScroll: true });
  records.value?.scrollIntoView({ block: 'start' });
}

async function closePost() {
  const previous = story.value?.id;
  story.value = undefined;
  await nextTick();
  const target = storyTrigger?.isConnected ? storyTrigger
    : records.value?.querySelector<HTMLButtonElement>(`[data-post="${previous}"]`)
      ?? records.value;
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'nearest' });
}

onMounted(() => {
  if (pendingPost.value && pendingPost.value.channel === CHANNEL) {
    const post = pendingPost.value;
    pendingPost.value = undefined;
    void openPost(post);
  }
});
</script>

<template>
  <SiteShell :channel="CHANNEL" section="Blog" sections=".band" @select="select" @post="openPost">
    <main class="blog-page">
      <section ref="records" class="band" tabindex="-1">
        <template v-if="story">
          <button type="button" class="back link" data-lock="Back" @click="closePost">
            ← Back to Blog
          </button>
          <article>
            <span class="meta">{{ postLabel(story) }} · Sample excerpt</span>
            <h2 lang="zh-CN">{{ story.title }}</h2>
            <p lang="zh-CN">{{ story.excerpt }}</p>
          </article>
        </template>
        <template v-else>
          <ChannelHeading :channel="CHANNEL">{{ count }}</ChannelHeading>
          <ArchiveFeed :posts="BLOG_POSTS" @open="openPost" />
        </template>
      </section>
    </main>
  </SiteShell>
</template>

<style scoped>
.band {
  padding: 31px 39px 35px;
}
.band:focus-visible {
  outline: none;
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
