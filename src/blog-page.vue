<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { BLOG_POSTS, TAGS, filterArchive, type ArchivePost } from './archive';
import { tagPath, type Story } from './post';
import ArchiveFeed from './archive-feed.vue';
import ChannelHeading from './channel-heading.vue';
import { channels } from './site';

const props = defineProps<{ story?: Story & { post: ArchivePost } }>();
const route = useRoute();
const posts = computed(() => filterArchive(undefined, route.meta.tag));
const years = computed(() => [...new Set(posts.value.map(post => post.year))]);
const position = computed(() => BLOG_POSTS.findIndex(post => post.slug === props.story?.post.slug));
const newer = computed(() => BLOG_POSTS[position.value - 1]);
const older = computed(() => BLOG_POSTS[position.value + 1]);
</script>

<template>
  <main class="blog-page">
    <section class="band" tabindex="-1">
      <template v-if="story">
        <RouterLink class="back link" data-lock="Back" :to="channels.blog.path">← Back to Blog</RouterLink>
        <div class="reading" :class="{ single: !story.headings.length }" lang="zh-CN">
          <article>
            <div class="meta">{{ story.post.kind }} · <time :datetime="story.post.date">{{ story.post.date }}</time></div>
            <h1>{{ story.post.title }}</h1>
            <div v-if="story.post.tags.length" class="tags">
              <RouterLink v-for="tag in story.post.tags" :key="tag" :to="tagPath(tag)">#{{ tag }}</RouterLink>
            </div>
            <div class="prose" v-html="story.html"></div>
            <nav class="adjacent" aria-label="Adjacent posts">
              <RouterLink v-if="newer" class="link" :to="newer.path">← {{ newer.title }}</RouterLink>
              <RouterLink v-if="older" class="link" :to="older.path">{{ older.title }} →</RouterLink>
            </nav>
          </article>
          <nav v-if="story.headings.length" class="toc" aria-label="Table of contents">
            <strong>CONTENTS</strong>
            <RouterLink
              v-for="heading in story.headings" :key="heading.id"
              :to="{ hash: `#${heading.id}` }" :class="{ nested: heading.level > 2 }"
              :aria-current-value="route.hash === `#${heading.id}` ? 'location' : 'false'"
            >{{ heading.title }}</RouterLink>
          </nav>
        </div>
      </template>
      <template v-else>
        <ChannelHeading channel="blog">{{ posts.length }} {{ posts.length === 1 ? 'post' : 'posts' }}</ChannelHeading>
        <nav class="tags" aria-label="Tags">
          <RouterLink :to="channels.blog.path">All</RouterLink>
          <RouterLink v-for="[tag, count] in TAGS" :key="tag" :to="tagPath(tag)">#{{ tag }} · {{ count }}</RouterLink>
        </nav>
        <template v-for="year in years" :key="year">
          <h3>{{ year }}</h3>
          <ArchiveFeed :posts="posts.filter(post => post.year === year)" dated />
        </template>
        <p v-if="!posts.length">No posts yet.</p>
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
.reading {
  display: grid;
  grid-template-columns: minmax(0, 42rem) minmax(0, 15rem);
  justify-content: center;
  gap: 5%;
}
article {
  min-width: 0;
  max-width: none;
}
.single {
  grid-template-columns: minmax(0, 42rem);
}
h1 {
  font-size: clamp(25px, 3vw, 34px);
  line-height: 1.4;
  margin: 8px 0 16px;
  text-wrap: balance;
}
.tags, .adjacent {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tags a {
  color: var(--muted);
  font: 13px/1.6 var(--mono);
  padding: 3px 8px;
  border: 1px solid var(--line);
  text-decoration: none;
}
.tags a:is(:hover, [aria-current]), .toc a:is(:hover, [aria-current="location"]) {
  color: #191811;
  background: var(--yellow);
}
.toc {
  position: sticky;
  top: 64px;
  align-self: start;
  max-height: calc(100dvh - 88px);
  overflow: auto;
  border-left: 1px solid var(--rule);
  padding-left: 16px;
  font-size: 14px;
  color: var(--muted);
}
.toc strong {
  display: block;
  font: 600 12px/2 var(--mono);
  letter-spacing: .1em;
}
.toc a {
  display: block;
  text-decoration: none;
  color: inherit;
  padding: 4px;
}
.toc .nested {
  margin-left: 14px;
}
.adjacent {
  justify-content: space-between;
  margin-top: 36px;
  padding-top: 18px;
  border-top: 1px solid var(--rule);
  font-size: 14px;
}
.prose {
  margin-top: 32px;
  font-size: clamp(16px, 1.5vw, 18px);
}
.prose :deep([id]) {
  scroll-margin-top: 64px;
}
.prose :deep(:is(h1,h2,h3,h4)) {
  margin: 1.8em 0 .6em;
  line-height: 1.45;
}
.prose :deep(h2) {
  font-size: 1.4em;
  padding-bottom: .3em;
  border-bottom: 1px solid var(--line);
}
.prose :deep(a) {
  color: inherit;
  text-underline-offset: .22em;
}
.prose :deep(blockquote) {
  margin: 1.5em 0;
  padding: .1em 1em;
  border-left: 3px solid var(--rule);
  color: var(--muted);
  background: var(--well);
}
.prose :deep(img) {
  display: block;
  margin: 1.6em auto;
  max-width: 100%;
}
.prose :deep(code) {
  font: .9em/1.65 var(--mono);
  background: var(--well);
  padding: .12em .25em;
}
.prose :deep(pre), .prose :deep(table) {
  display: block;
  overflow: auto;
  background: var(--well);
  padding: 1em;
  border: 1px solid var(--line);
  border-collapse: collapse;
}
.prose :deep(pre code) {
  padding: 0;
  display: block;
}
.prose :deep(:is(td,th)) {
  padding: .4em .75em;
  border: 1px solid var(--line);
}
.prose :deep(.footnotes) {
  font-size: .87em;
  color: var(--muted);
}
@media (max-width: 920px) {
  .reading {
    grid-template-columns: minmax(0, 42rem);
    gap: 18px;
  }
  .toc {
    position: static;
    grid-row: 1;
    max-height: 12rem;
  }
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
