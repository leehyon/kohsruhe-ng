<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import type { Remark42Instance } from './remark42-client';
import { REMARK42_HOST, remarkId, remarkThreadUrl } from './remark42';
import { fetchThread, threadRows, type Remark42Row, type Remark42Thread } from './remark42-thread';
import { night } from './site';

const FETCH_TIMEOUT = 15_000;
// Leave room for the loader's own 12s timeout to surface before this outer watchdog fires.
const EMBED_TIMEOUT = 20_000;
interface CommentRow extends Remark42Row {
  /** Site-rendered Markdown; absent when rendering failed so the row shows its plain source. */
  html?: string;
}
const props = defineProps<{ slug: string; title: string }>();
const id = computed(() => remarkId(props.slug));
const threadUrl = computed(() => remarkThreadUrl(id.value));
const section = ref<HTMLElement>();
const mount = ref<HTMLElement>();
const hydrated = ref(false);
const state = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
const rows = ref<CommentRow[]>([]);
const embedRequested = ref(false);
const embedState = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
let observer: IntersectionObserver | undefined;
let disposed = false;
let instance: Remark42Instance | undefined;
let pending: AbortController | undefined;
let embedTimer: number | undefined;
let embedRun = 0;
let pendingAnchor: string | undefined;

const currentTheme = () => night.value ? 'dark' : 'light';

function formatDate(time: string) {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return time;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// The renderer is loaded on demand; if it fails, rows fall back to plain Markdown source text.
async function present(thread: Remark42Thread): Promise<CommentRow[]> {
  const base = threadRows(thread);
  if (!base.length) return [];
  let renderer: typeof import('./comment-markdown');
  try {
    renderer = await import('./comment-markdown');
  } catch {
    return base;
  }
  return base.map((row) => {
    try {
      return { ...row, html: renderer.renderCommentMarkdown(row.markdown) };
    } catch {
      return row;
    }
  });
}

async function load() {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  state.value = 'loading';
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT);
  try {
    const result = await fetchThread(threadUrl.value, controller.signal);
    const presented = await present(result);
    if (disposed || pending !== controller) return;
    rows.value = presented;
    state.value = 'ready';
    const anchor = pendingAnchor;
    pendingAnchor = undefined;
    if (anchor) {
      await nextTick();
      const target = document.getElementById(anchor);
      if (target) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start' });
      }
    }
  } catch {
    if (!disposed && pending === controller) state.value = 'error';
  } finally {
    window.clearTimeout(timer);
  }
}

async function openEmbed() {
  embedRequested.value = true;
  await nextTick();
  await startEmbed();
}

async function closeEmbed() {
  embedRun += 1;
  clearEmbedWatch();
  destroyInstance();
  embedRequested.value = false;
  embedState.value = 'idle';
  await nextTick();
  await load();
}

function clearEmbedWatch() {
  window.removeEventListener('message', onEmbedMessage);
  if (embedTimer !== undefined) {
    window.clearTimeout(embedTimer);
    embedTimer = undefined;
  }
}

function destroyInstance() {
  instance?.destroy();
  instance = undefined;
}

function failEmbed(run: number) {
  if (disposed || run !== embedRun) return;
  embedRun += 1;
  clearEmbedWatch();
  destroyInstance();
  embedState.value = 'error';
}

function onEmbedMessage(event: MessageEvent) {
  const frame = mount.value?.querySelector('iframe');
  if (!frame || event.source !== frame.contentWindow) return;
  const data: unknown = event.data;
  if (typeof data !== 'object' || data === null || !('inited' in data) || data.inited !== true) return;
  clearEmbedWatch();
  embedState.value = 'ready';
}

async function startEmbed() {
  clearEmbedWatch();
  destroyInstance();
  const run = ++embedRun;
  embedState.value = 'loading';
  window.addEventListener('message', onEmbedMessage);
  // A CSP-blocked or cached-error iframe still fires load, so readiness comes from the
  // widget's own inited message; otherwise surface the failure after a bounded wait.
  embedTimer = window.setTimeout(() => failEmbed(run), EMBED_TIMEOUT);
  try {
    const { mountRemark42 } = await import('./remark42-client');
    if (disposed || run !== embedRun || !mount.value) {
      clearEmbedWatch();
      return;
    }
    const initialTheme = currentTheme();
    const handle = await mountRemark42({
      node: mount.value,
      theme: initialTheme,
      pageTitle: props.title,
    });
    if (disposed || run !== embedRun) {
      clearEmbedWatch();
      handle.destroy();
      return;
    }
    instance = handle;
    if (currentTheme() !== initialTheme) handle.changeTheme(currentTheme());
  } catch {
    clearEmbedWatch();
    destroyInstance();
    if (!disposed && run === embedRun) embedState.value = 'error';
  }
}

watch(night, () => {
  instance?.changeTheme(currentTheme());
});

onMounted(() => {
  hydrated.value = true;
  const target = section.value;
  if (!target) return;
  // Deep links such as #comment-<id> need the thread before the target element exists.
  if (window.location.hash.startsWith('#comment-')) {
    pendingAnchor = window.location.hash.slice(1);
    void load();
    return;
  }
  // Nothing is asked of the comments origin until the section is about to enter the viewport
  if (!('IntersectionObserver' in window)) {
    void load();
    return;
  }
  observer = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer?.disconnect();
    observer = undefined;
    void load();
  }, { rootMargin: '300px 0px' });
  observer.observe(target);
});

onUnmounted(() => {
  disposed = true;
  clearEmbedWatch();
  observer?.disconnect();
  pending?.abort();
  destroyInstance();
});
</script>

<template>
  <section ref="section" class="comments" aria-labelledby="comments-title">
    <h2 id="comments-title">Comments<template v-if="state === 'ready'"> · {{ rows.length }}</template></h2>
    <p v-if="!hydrated" class="comments-fallback">
      Comments need JavaScript. You can still read this post at its
      <a :href="threadUrl">permanent link</a>, or visit
      <a :href="REMARK42_HOST" rel="noopener noreferrer">comments.kohsruhe.com</a>.
    </p>
    <template v-else>
      <!-- The read list stays in place while the editor opens below it -->
      <p v-if="!embedRequested && state === 'loading'" class="comments-status" role="status">Loading comments…</p>
      <div v-else-if="!embedRequested && state === 'error'" class="comments-status" role="status">
        Comments are unavailable right now.
        <button type="button" class="comments-retry" @click="load">Try again</button>
        or visit <a :href="REMARK42_HOST" rel="noopener noreferrer">comments.kohsruhe.com</a>.
      </div>
      <!-- Remark42's embed widget renders its own comment list alongside the form, so the
           site-rendered list steps aside while the embed is active (and returns on failure). -->
      <template v-else-if="state === 'ready' && (!embedRequested || embedState === 'error')">
        <ol v-if="rows.length" class="comment-list">
          <li
            v-for="row in rows"
            :id="`comment-${row.id}`"
            :key="row.id"
            tabindex="-1"
            class="comment-item"
            :class="{ nested: row.depth > 0 }"
            :style="{ '--depth': row.depth }"
          >
            <p class="comment-meta">
              <span class="comment-author">{{ row.name }}</span>
              <span v-if="row.admin" class="comment-admin">Admin</span>
              <time :datetime="row.time">{{ formatDate(row.time) }}</time>
            </p>
            <div v-if="row.html !== undefined" class="comment-body" v-html="row.html"></div>
            <p v-else class="comment-body comment-plain">{{ row.markdown }}</p>
          </li>
        </ol>
        <p v-else class="comments-status">No comments yet.</p>
      </template>
      <!-- Writing stays open when the thread could not be read: the embed fetches it again -->
      <button v-if="!embedRequested && (state === 'ready' || state === 'error')" type="button" class="comments-action" @click="openEmbed">Write a comment</button>
      <template v-if="embedRequested">
        <div v-if="embedState === 'error'" class="comments-embed-status" role="status">
          Comments are unavailable right now.
          <button type="button" class="comments-retry" @click="startEmbed">Try again</button>
          or visit <a :href="REMARK42_HOST" rel="noopener noreferrer">comments.kohsruhe.com</a>.
        </div>
        <p v-else-if="embedState === 'loading'" class="comments-embed-status" role="status">Opening the comment editor…</p>
        <button type="button" class="comments-action comments-close" @click="closeEmbed">Close editor</button>
      </template>
    </template>
    <div v-show="embedRequested && embedState !== 'error'" ref="mount" class="comments-root" :data-remark-id="id"></div>
  </section>
</template>

<style scoped>
.comments {
  grid-area: comments;
  min-width: 0;
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px solid var(--rule);
}
.comments h2 {
  margin: 0 0 12px;
  color: var(--muted);
  font: 600 11px/2 var(--mono);
  letter-spacing: .1em;
  text-transform: uppercase;
}
.comments-root {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.comments-root :deep(iframe) {
  display: block;
  width: 100%;
  max-width: 100%;
  border: 0;
}
.comments-fallback,
.comments-status,
.comments-embed-status {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 14px;
}
.comments-embed-status {
  margin-top: 12px;
}
.comments a {
  color: inherit;
  text-underline-offset: .22em;
}
.comment-list {
  display: grid;
  gap: 14px;
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
}
.comment-item {
  min-width: 0;
  scroll-margin-top: calc(var(--reading-top, 64px) + 12px);
}
.comment-item.nested {
  margin-left: calc(var(--depth) * 18px);
  padding-left: 12px;
  border-left: 1px solid var(--rule);
}
.comment-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin: 0 0 4px;
  color: var(--muted);
  font: 600 11px/1.6 var(--mono);
  letter-spacing: .04em;
}
.comment-meta time {
  font-weight: 400;
}
.comment-admin {
  padding: 0 4px;
  border: 1px solid var(--rule);
}
.comment-body {
  font-size: 15px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.comment-plain {
  margin: 0;
  white-space: pre-wrap;
}
.comment-body :deep(p) {
  margin: 0 0 6px;
}
.comment-body :deep(p:last-child) {
  margin-bottom: 0;
}
.comment-body :deep(a) {
  color: inherit;
  text-underline-offset: .22em;
}
.comment-body :deep(code) {
  font-family: var(--mono);
  font-size: .9em;
}
.comment-body :deep(pre) {
  overflow-x: auto;
}
.comment-body :deep(blockquote) {
  margin: 6px 0;
  padding-left: 10px;
  border-left: 1px solid var(--rule);
  color: var(--muted);
}
.comments-action,
.comments-retry {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: .22em;
  cursor: pointer;
}
.comments-action {
  font-size: 14px;
}
.comments-close {
  display: block;
  margin-bottom: 12px;
}
@media print {
  .comments {
    display: none;
  }
}
</style>
