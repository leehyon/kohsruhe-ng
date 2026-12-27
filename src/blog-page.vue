<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { BLOG_POSTS, TAGS, filterArchive, type ArchivePost } from './archive';
import { tagPath, type Story } from './post';
import ArchiveFeed from './archive-feed.vue';
import ChannelHeading from './channel-heading.vue';
import CommentSection from './comment-section.vue';
import { channels } from './site';

const props = defineProps<{ story?: Story & { post: ArchivePost } }>();
const route = useRoute();
const posts = computed(() => filterArchive(undefined, route.meta.tag));
const years = computed(() => [...new Set(posts.value.map(post => post.year))]);
const position = computed(() => BLOG_POSTS.findIndex(post => post.slug === props.story?.post.slug));
const newer = computed(() => BLOG_POSTS[position.value - 1]);
const older = computed(() => BLOG_POSTS[position.value + 1]);
const tagList = ref<HTMLElement>();
const tagsExpanded = ref(false);
const tagLimit = ref(TAGS.length);
const tagItems = computed(() => {
  const active = TAGS.find(([tag]) => tag === route.meta.tag);
  const items = active ? [active, ...TAGS.filter(item => item !== active)] : [...TAGS];
  return [...items.slice(0, tagLimit.value), null, ...items.slice(tagLimit.value)];
});
const copyReady = ref(false);
const prose = ref<HTMLElement>();
const progress = ref<number>();
const currentSection = ref<string>();
let observer: ResizeObserver | undefined;
let events: AbortController | undefined;
let frame = 0;

function fitTags() {
  const list = tagList.value;
  const toggle = list?.querySelector('button');
  if (!list || !toggle) return;

  // Measure the natural flex rows, then reserve space at the end for the toggle.
  list.classList.add('measuring');
  const links = [...list.querySelectorAll('a')];
  const secondRow = links.find(link => link.offsetTop > links[0].offsetTop)?.offsetTop;
  let end = secondRow === undefined ? -1 : links.findIndex(link => link.offsetTop > secondRow);
  if (end > 0) {
    const gap = parseFloat(getComputedStyle(list).columnGap);
    const boundary = list.getBoundingClientRect().right - toggle.getBoundingClientRect().width - gap;
    while (end > 1 && links[end - 1].offsetTop === secondRow &&
      links[end - 1].getBoundingClientRect().right > boundary) end--;
  }
  list.classList.remove('measuring');
  tagLimit.value = end < 0 ? TAGS.length : end - 1;
}

watch(() => route.meta.tag, () => {
  tagsExpanded.value = false;
  fitTags();
}, { flush: 'post' });

onMounted(() => {
  if (tagList.value) {
    observer = new ResizeObserver(() => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        fitTags();
      });
    });
    observer.observe(tagList.value);
    fitTags();
    void document.fonts.ready.then(fitTags);
    return;
  }
  copyReady.value = true;
  const body = prose.value;
  if (!body) return;
  const headings = [...body.querySelectorAll<HTMLElement>(':is(h1,h2,h3,h4,h5,h6)[id]')];
  const readingTop = parseFloat(getComputedStyle(body).getPropertyValue('--reading-top'));
  const measure = () => {
    frame = 0;
    const { top, height, bottom } = body.getBoundingClientRect();
    const view = window.innerHeight;
    const distance = height - Math.max(0, view - readingTop);
    const fraction = distance > 0 ? (readingTop - top) / distance : Number(bottom <= view);
    progress.value = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
    let active: string | undefined;
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top > readingTop + 1) break;
      active = heading.id;
    }
    currentSection.value = active;
  };
  const schedule = () => { frame ||= requestAnimationFrame(measure); };
  events = new AbortController();
  const options = { passive: true, signal: events.signal };
  window.addEventListener('scroll', schedule, options);
  window.addEventListener('resize', schedule, options);
  observer = new ResizeObserver(schedule);
  observer.observe(body);
  schedule();
});

onUnmounted(() => {
  events?.abort();
  observer?.disconnect();
  if (frame) cancelAnimationFrame(frame);
});

async function copyCode(event: MouseEvent) {
  const button = event.target;
  if (!(button instanceof HTMLButtonElement) || !button.matches('.code-copy')) return;
  const panel = button.closest('.code-panel');
  const code = panel?.querySelector('pre > code');
  const status = panel?.querySelector('.code-status');
  if (!code || !status) return;
  status.textContent = '';
  try {
    await navigator.clipboard.writeText(code.textContent ?? '');
    status.textContent = 'Copied';
  } catch {
    status.textContent = 'Copy failed';
  }
}
</script>

<template>
  <main class="blog-page">
    <section class="band" tabindex="-1">
      <template v-if="story">
        <article class="reading" lang="zh-CN">
          <header class="article-header">
            <RouterLink class="back link" data-lock="Back" :to="channels.blog.path">← Back to Blog</RouterLink>
            <div class="meta"><time :datetime="story.post.date">{{ story.post.date }}</time></div>
            <h1>{{ story.post.title }}</h1>
            <div v-if="story.post.tags.length" class="tags">
              <RouterLink v-for="tag in story.post.tags" :key="tag" :to="tagPath(tag)">#{{ tag }}</RouterLink>
            </div>
          </header>
          <aside v-if="story.headings.length || progress !== undefined" class="reading-rail">
            <nav v-if="story.headings.length" class="toc" aria-label="Table of contents">
              <p lang="en">TREE</p>
              <ol>
                <li v-for="heading in story.headings" :key="heading.id" :class="{ nested: heading.level > 2 }">
                  <RouterLink
                    :to="{ hash: `#${heading.id}` }"
                    :aria-current-value="(progress === undefined ? route.hash.slice(1) : currentSection) === heading.id ? 'location' : 'false'"
                  >{{ heading.title }}</RouterLink>
                </li>
              </ol>
            </nav>
            <div v-if="progress !== undefined" class="reading-progress" lang="en">
              <span aria-hidden="true">READ</span>
              <progress :value="progress" max="100" aria-label="Reading progress"></progress>
              <span aria-hidden="true">{{ progress }}%</span>
            </div>
          </aside>
          <div ref="prose" class="prose" :class="{ 'copy-ready': copyReady }" v-html="story.html" @click="copyCode"></div>
          <nav class="adjacent" aria-label="Adjacent posts">
            <RouterLink v-if="newer" class="link" :to="newer.path">← {{ newer.title }}</RouterLink>
            <RouterLink v-if="older" class="link" :to="older.path">{{ older.title }} →</RouterLink>
          </nav>
          <CommentSection :key="story.post.slug" :slug="story.post.slug" :title="story.post.title" />
        </article>
      </template>
      <template v-else>
        <ChannelHeading channel="blog">{{ posts.length }} {{ posts.length === 1 ? 'post' : 'posts' }}</ChannelHeading>
        <nav ref="tagList" class="tags archive-tags" aria-label="Tags">
          <RouterLink :to="channels.blog.path">All</RouterLink>
          <template v-for="(item, index) in tagItems" :key="item?.[0] ?? ''">
            <RouterLink
              v-if="item" :to="tagPath(item[0])" :hidden="!tagsExpanded && index > tagLimit"
              :title="item[0]"
            >#{{ item[0] }} · {{ item[1] }}</RouterLink>
            <button
              v-else type="button" :hidden="tagLimit === TAGS.length" :aria-expanded="tagsExpanded"
              @click="tagsExpanded = !tagsExpanded"
            >{{ tagsExpanded ? 'Less' : 'More' }}</button>
          </template>
        </nav>
        <template v-for="year in years" :key="year">
          <h3>{{ year }}</h3>
          <ArchiveFeed :posts="posts.filter(post => post.year === year)" />
        </template>
        <p v-if="!posts.length">No posts yet.</p>
      </template>
    </section>
  </main>
</template>

<style scoped>
.band {
  overflow-wrap: anywhere;
}
.band:focus-visible {
  outline: none;
}
.band:has(> .reading) {
  container-type: inline-size;
}
.reading {
  --reading-top: 64px;
  display: grid;
  grid-template: 'header header' auto 'prose rail' auto 'adjacent rail' auto 'comments rail' auto / minmax(0, 54rem) 12rem;
  justify-content: center;
  column-gap: 1.5rem;
  min-width: 0;
  max-width: none;
  padding-block: clamp(4px, 2vw, 24px) 8px;
}
.article-header {
  grid-area: header;
  padding-bottom: 22px;
  margin-bottom: 32px;
  border-bottom: 1px solid var(--line);
}
.article-header .back {
  margin-bottom: 22px;
  font: 12px/1.5 var(--mono);
}
h1 {
  font-size: calc(clamp(25px, 3vw, 34px) - 1px);
  line-height: 1.4;
  margin: 8px 0 16px;
  text-wrap: balance;
}
.tags, .adjacent {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tags :is(a, button) {
  color: var(--muted);
  font: 13px/1.6 var(--mono);
  padding: 3px 8px;
  border: 1px solid var(--line);
  text-decoration: none;
}
.tags :is(a, button):is(:hover, [aria-current]) {
  color: #191811;
  background: var(--yellow);
}
.archive-tags {
  position: relative;
  --toggle-width: 8ch;
}
.archive-tags > a {
  max-inline-size: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.archive-tags > a[aria-current] {
  max-inline-size: calc(100% - var(--toggle-width) - 8px);
}
.archive-tags > button {
  border-style: dashed;
  inline-size: var(--toggle-width);
}
.archive-tags.measuring > [hidden] {
  display: block;
}
.archive-tags.measuring > button {
  position: absolute;
}
.reading-rail {
  grid-area: rail;
  position: sticky;
  top: var(--reading-top);
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: calc(100dvh - var(--reading-top) - 16px);
  border-left: 1px solid var(--rule);
  padding-left: 16px;
}
.toc {
  display: flex;
  flex-direction: column;
  min-height: 0;
  font-size: 13px;
  color: var(--muted);
}
.toc p {
  margin: 0 0 6px;
  font: 600 11px/2 var(--mono);
  letter-spacing: .1em;
}
.toc ol {
  list-style: none;
  margin: 0;
  padding: 2px 4px;
  overflow: auto;
  scrollbar-width: thin;
}
.toc li {
  border-left: 1px solid var(--line);
}
.toc li:last-child {
  border-color: transparent;
}
.toc a {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr);
  gap: 6px;
  text-decoration: none;
  color: inherit;
  padding: 3px 3px 3px 0;
  line-height: 1.5;
}
.toc a::before {
  content: '';
  width: 9px;
  height: .75em;
  margin-left: -1px;
  border: solid var(--rule);
  border-width: 0 0 1px 1px;
}
.toc a:is(:hover, [aria-current="location"]) {
  color: var(--ink);
  background: var(--well);
}
.toc .nested {
  margin-left: 14px;
}
.reading-progress {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 4ch;
  gap: 9px;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font: 11px/1 var(--mono);
}
.reading-progress span:last-child {
  text-align: right;
}
progress {
  appearance: none;
  width: 100%;
  height: 5px;
  border: 0;
  background: var(--line);
}
progress::-webkit-progress-bar {
  background: var(--line);
}
progress::-webkit-progress-value {
  background: var(--ink);
}
progress::-moz-progress-bar {
  background: var(--ink);
}
.adjacent {
  grid-area: adjacent;
  justify-content: space-between;
  margin-top: 36px;
  padding-top: 18px;
  border-top: 1px solid var(--rule);
  font-size: 14px;
}
.prose {
  --code-surface: color-mix(in srgb, var(--paper) 95%, var(--ink));
  --code-font: "IBM Plex Mono", Consolas, var(--cjk-font), ui-monospace, monospace;
  --code-keyword: #844057;
  --code-string: #42622e;
  --code-name: #235a78;
  --code-constant: #865021;
  grid-area: prose;
  font-size: calc(clamp(16px, 1.5vw, 18px) - 1px);
}
.prose > :deep(:first-child) {
  margin-top: 0;
}
:global(.night .blog-page .prose) {
  --code-keyword: #efa7bb;
  --code-string: #b3cc94;
  --code-name: #9ecbe2;
  --code-constant: #ecc095;
}
/* Mermaid files are loaded as standalone SVG images, so the page-level night class cannot
   restyle their internals. When the site is dark but the system is light, invert the diagram. */
@media (prefers-color-scheme: light) {
  :global(.night .blog-page .prose .mermaid-diagram) {
    filter: invert(1) hue-rotate(180deg);
  }
}
.prose :deep([id]) {
  scroll-margin-top: var(--reading-top);
}
.prose :deep(:is(h1,h2,h3,h4)) {
  margin: 1.8em 0 .6em;
  line-height: 1.45;
}
.prose :deep(h2) {
  font-size: 1.4em;
}
.prose :deep(a) {
  color: inherit;
  text-underline-offset: .22em;
}
.prose :deep(blockquote) {
  margin: 1.4em 0;
  padding-inline-start: clamp(1em, 2.5vw, 1.35em);
  border-inline-start: 4px solid var(--line);
  color: color-mix(in srgb, var(--muted) 88%, var(--paper));
}
.prose :deep(blockquote > :first-child) {
  margin-block-start: 0;
}
.prose :deep(blockquote > :last-child) {
  margin-block-end: 0;
}
.prose :deep(img) {
  display: block;
  margin: 1.6em auto;
  max-width: 100%;
}
.prose :deep(:not(pre) > code) {
  font: .9em/1.65 var(--code-font);
  background: var(--code-surface);
  border: 1px solid var(--line);
  padding: .04em .23em;
  box-decoration-break: clone;
}
.prose :deep(.code-panel) {
  min-width: 0;
  margin: 1.5em 0;
  border: 1px solid var(--line);
  background: var(--code-surface);
}
.prose :deep(.code-toolbar) {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 34px;
  padding-inline: 14px;
  border-bottom: 1px solid var(--line);
  font: 500 11px/1.4 var(--mono);
}
.prose :deep(.code-language) {
  overflow: hidden;
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.prose :deep(.code-toolbar > :first-child),
.prose :deep(.code-copy) {
  text-transform: uppercase;
  letter-spacing: .06em;
}
.prose :deep(.code-status) {
  flex: 0 0 auto;
  margin-inline-start: auto;
  color: var(--muted);
}
.prose :deep(.code-copy) {
  display: none;
  min-height: 32px;
  padding-inline: 6px;
  margin-inline-end: -6px;
  color: var(--muted);
}
.prose.copy-ready :deep(.code-copy) {
  display: inline-block;
}
.prose :deep(.code-copy:is(:hover, :focus-visible)) {
  color: var(--ink);
  background: var(--well);
}
.prose :deep(.code-scroll) {
  overflow-x: auto;
  scrollbar-width: thin;
}
.prose :deep(.code-scroll:focus-visible) {
  outline-offset: -2px;
}
.prose :deep(.code-scroll pre) {
  margin: 0;
  padding: 14px;
  font: .85em/1.55 var(--code-font);
  white-space: pre;
}
.prose :deep(pre > code) {
  font: inherit;
}
.prose :deep(.code-scroll :is(.hljs-comment, .hljs-quote)) {
  color: var(--muted);
}
.prose :deep(.code-scroll :is(.hljs-keyword, .hljs-selector-tag, .hljs-meta, .hljs-tag)) {
  color: var(--code-keyword);
}
.prose :deep(.code-scroll :is(.hljs-string, .hljs-regexp, .hljs-addition)) {
  color: var(--code-string);
}
.prose :deep(.code-scroll :is(.hljs-name, .hljs-title, .hljs-attr, .hljs-attribute, .hljs-type)) {
  color: var(--code-name);
}
.prose :deep(.code-scroll :is(.hljs-number, .hljs-literal, .hljs-built_in, .hljs-symbol)) {
  color: var(--code-constant);
}
.prose :deep(table) {
  display: block;
  overflow: auto;
  border-collapse: collapse;
}
.prose :deep(:is(td,th)) {
  background: var(--well);
  padding: .4em .75em;
  border: 1px solid var(--line);
}
.prose :deep(.footnotes) {
  font-size: .87em;
  color: var(--muted);
}
@media (pointer: coarse) {
  .prose :deep(.code-copy) {
    min-height: 44px;
  }
}
@container (width < 58rem) {
  .reading {
    grid-template: 'header' auto 'rail' auto 'prose' auto 'adjacent' auto 'comments' auto / minmax(0, 1fr);
  }
  .article-header {
    margin-bottom: 0;
  }
  .reading-rail {
    position: static;
    margin-top: 18px;
    max-height: 14rem;
  }
  .reading-progress {
    position: fixed;
    z-index: 2;
    pointer-events: none;
    right: 12px;
    bottom: max(12px, env(safe-area-inset-bottom));
    width: min(165px, 60vw);
    background: var(--paper);
    border: 1px solid var(--line);
    padding: 8px;
  }
  .prose {
    padding-top: 24px;
  }
}
@media print {
  .reading-progress {
    display: none;
  }
}
</style>
