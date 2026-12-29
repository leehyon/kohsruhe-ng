<script setup lang="ts">
// Adapted from pseudoyuOS MachineLayer.vue and machine.css. See public/pseudoyuOS-LICENSE.txt.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import { useRouter } from 'vue-router';
import { BLOG_POSTS, matchesPost } from './archive';
import { BOOKMARKS, bookmarkId, hostOf } from './bookmarks';
import { channels as siteChannels, navigation } from './site';
import type { ArchivePost } from './archive';
import { loadBlogSearch } from 'virtual:blog-search';

const router = useRouter();

interface ChannelItem {
  kind: 'channel';
  t: string;
  d: string;
  path: string;
  no: string;
  keywords?: string;
}
interface PostItem {
  kind: 'post';
  path: string;
  t: string;
  d: string;
  no: string;
  post: ArchivePost;
}
interface BookmarkItem {
  kind: 'bookmark';
  path: string;
  t: string;
  d: string;
  summary: string;
}
type Item = ChannelItem | PostItem | BookmarkItem;

const channels: ChannelItem[] = navigation.map(channel => ({
  kind: 'channel', t: channel.name, d: channel.alias, path: channel.path, no: channel.number,
  keywords: 'keywords' in channel ? channel.keywords : undefined,
}));
const records: PostItem[] = BLOG_POSTS.map((post): PostItem => {
  return {
    kind: 'post',
    path: post.path,
    t: post.title,
    d: `${post.year}`,
    no: post.number,
    post,
  };
});
const bookmarks: BookmarkItem[] = BOOKMARKS.map(entry => ({
  kind: 'bookmark', path: `${siteChannels.bookmarks.path}#${bookmarkId(entry.url)}`, t: entry.title,
  d: hostOf(entry.url), summary: entry.tldr,
}));
const bodyIndex = ref<Record<string, string>>();
const failed = ref(false);
let bodyIndexRequest: Promise<Record<string, string>> | undefined;

const query = ref('');
const selected = ref(0);
const dialog = ref<HTMLDialogElement>();
const list = ref<HTMLElement>();
let opener: HTMLElement | null = null;
let keys: AbortController;

const term = computed(() => query.value.trim().toLowerCase());
const emptyQuery = computed(() => !term.value);

const items = computed<Item[]>(() => {
  const term = query.value.trim().toLowerCase();
  if (!term) return [...channels, ...records.slice(0, 5)];
  const has = (text: string) => text.toLowerCase().includes(term);
  const channelHits = channels.filter((item) =>
    [item.t, item.d, item.keywords ?? '', item.no].some(has));
  const postHits: PostItem[] = [];
  const bodyHits: PostItem[] = [];
  for (const item of records) {
    if (has(item.d) || has(item.no) || matchesPost(item.post, term))
      postHits.push(item);
    else if (bodyIndex.value?.[item.post.slug]?.includes(term)) bodyHits.push(item);
  }
  const bookmarkHits = bookmarks.filter(item => [item.t, item.d, item.summary].some(has));
  return [...channelHits, ...postHits, ...bodyHits, ...bookmarkHits];
});

function groupHeading(index: number) {
  if (!emptyQuery.value) return undefined;
  const item = items.value[index];
  if (index === 0) return 'Channels';
  if (item?.kind === 'post' && items.value[index - 1]?.kind !== 'post') return 'Recent posts';
  return undefined;
}

interface TextPart {
  text: string;
  hit: boolean;
}

function highlight(text: string) {
  const needle = term.value;
  if (!needle) return [{ text, hit: false }];
  const haystack = text.toLowerCase();
  if (!haystack.includes(needle)) return [{ text, hit: false }];
  const parts: TextPart[] = [];
  let start = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + needle.length)) {
    if (at > start) parts.push({ text: text.slice(start, at), hit: false });
    parts.push({ text: text.slice(at, at + needle.length), hit: true });
    start = at + needle.length;
  }
  if (start < text.length) parts.push({ text: text.slice(start), hit: false });
  return parts;
}

watch(query, () => { selected.value = 0; });
watch(selected, (index) => nextTick(() =>
  list.value?.querySelectorAll<HTMLElement>('[role="option"]')[index]?.scrollIntoView({ block: 'nearest' })));

function openPalette(trigger?: HTMLElement) {
  if (!dialog.value || dialog.value.open) return;
  query.value = '';
  selected.value = 0;
  opener = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  // The scroll lock below drops a classic scrollbar, which would widen the page by its width.
  // scrollbar-gutter cannot cover that: no gutter is kept under overflow: hidden, so the root is
  // padded by the measured width instead. Overlay scrollbars measure 0 and need no padding.
  const root = document.documentElement;
  root.style.setProperty('--pal-scrollbar', `${window.innerWidth - root.clientWidth}px`);
  dialog.value.showModal();
  if (!bodyIndex.value && !bodyIndexRequest) {
    failed.value = false;
    const request = loadBlogSearch();
    bodyIndexRequest = request;
    void request.then(index => {
      bodyIndex.value = index;
    }, error => {
      failed.value = true;
      console.error('Unable to load Blog search index', error);
    }).finally(() => {
      if (bodyIndexRequest === request) bodyIndexRequest = undefined;
    });
  }
  if (list.value) list.value.scrollTop = 0;
}

// Esc, the backdrop or the close button: nothing chosen, the keyboard goes back where it was
function dismiss() {
  if (!dialog.value?.open) return;
  dialog.value.close();
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
}

function releaseGutter() {
  document.documentElement.style.removeProperty('--pal-scrollbar');
}

function run(item: Item | undefined) {
  if (!item) return;
  dialog.value?.close();
  opener = null;
  void router.push(item.path);
}

function onInputKey(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.key === 'ArrowDown') {
    selected.value = Math.max(0, Math.min(items.value.length - 1, selected.value + 1));
    event.preventDefault();
  } else if (event.key === 'ArrowUp') {
    selected.value = Math.max(0, selected.value - 1);
    event.preventDefault();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    run(items.value[selected.value]);
  }
}

function cycleFocus(event: KeyboardEvent) {
  if (!dialog.value) return;
  const stops = Array.from(dialog.value.querySelectorAll<HTMLElement>('input, button'))
    .filter((element) => element.offsetParent);
  const at = stops.indexOf(document.activeElement as HTMLElement);
  if (!stops.length) return;
  event.preventDefault();
  const next = event.shiftKey
    ? stops[(at <= 0 ? stops.length : at) - 1]
    : stops[(at + 1) % stops.length];
  next?.focus();
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  const key = event.key.toLowerCase();
  if ((event.metaKey || event.ctrlKey) && !event.altKey && key === 'k') {
    event.preventDefault();
    if (dialog.value?.open) dismiss(); else openPalette();
    return;
  }
  if (dialog.value?.open) {
    if (event.key === 'Tab') cycleFocus(event);
    return;
  }
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  const editing = event.target instanceof Element
    && event.target.closest('input, textarea, [contenteditable]');
  if (key === '/' && !editing) {
    event.preventDefault();
    openPalette();
  }
}

onMounted(() => {
  keys = new AbortController();
  window.addEventListener('keydown', onKeydown, { signal: keys.signal });
});
onUnmounted(() => keys.abort());

defineExpose({ open: openPalette });
</script>

<template>
  <dialog
    ref="dialog" class="pal-wrap" aria-label="Search channels and posts"
    @click.self="dismiss" @cancel.prevent="dismiss" @close="releaseGutter"
  >
    <div class="pal">
      <div class="wbar">
        <span>Find</span><span class="meta">kohsruhe.com</span><span class="grow"></span>
        <span class="meta">{{ records.length + bookmarks.length }} records</span>
        <button class="x" type="button" aria-label="Close" @click="dismiss">×</button>
      </div>
      <label class="in">
        <span class="p" aria-hidden="true">&gt;#</span>
        <input
          v-model="query" type="text" role="combobox" aria-expanded="true" autofocus
          aria-label="Search" aria-controls="pal-list" aria-autocomplete="list"
          :aria-activedescendant="items.length ? `pal-${selected}` : undefined"
          placeholder="Search channels and posts" autocomplete="off" spellcheck="false"
          @keydown="onInputKey"
        >
      </label>
      <ul id="pal-list" ref="list" class="list" role="listbox" aria-label="Results">
        <template v-for="(item, index) in items" :key="item.path">
          <li v-if="groupHeading(index)" class="group" role="presentation" aria-hidden="true">{{ groupHeading(index) }}</li>
          <li
            :id="`pal-${index}`"
            role="option"
            :aria-selected="index === selected"
            :class="{ on: index === selected }"
            @mouseenter="selected = index"
            @click="run(item)"
          >
            <span v-if="item.kind === 'post'" class="no">
              <template v-for="(part, partIndex) in highlight(item.no)" :key="partIndex">
                <mark v-if="part.hit">{{ part.text }}</mark><span v-else>{{ part.text }}</span>
              </template>
            </span>
            <span class="t" :lang="item.kind === 'post' ? 'zh-CN' : undefined">
              <template v-for="(part, partIndex) in highlight(item.t)" :key="partIndex">
                <mark v-if="part.hit">{{ part.text }}</mark><span v-else>{{ part.text }}</span>
              </template>
            </span>
            <span class="d" :lang="item.kind === 'channel' ? 'zh-CN' : undefined">
              <template v-for="(part, partIndex) in highlight(item.d)" :key="partIndex">
                <mark v-if="part.hit">{{ part.text }}</mark><span v-else>{{ part.text }}</span>
              </template>
            </span>
          </li>
        </template>
        <li v-if="!items.length && !failed" class="empty" role="option" aria-disabled="true">{{ bodyIndex ? 'No matches.' : 'Searching…' }}</li>
      </ul>
      <span v-if="failed" role="alert">Article text unavailable. Reopen search to retry.</span>
      <div class="ft">
        <span><span class="kbd">↑↓</span> choose</span>
        <span><span class="kbd">↵</span> open</span>
        <span><span class="kbd">esc</span> close</span>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
:global(html:has(.pal-wrap[open])) {
  overflow: hidden;
  padding-right: var(--pal-scrollbar, 0px);
}
.pal-wrap {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 14dvh 12px 12px;
  border: 0;
  overflow: hidden;
  background: transparent;
  color: inherit;
}
.pal-wrap[open] {
  display: flex;
  align-items: flex-start;
  justify-content: center;
}
.pal-wrap::backdrop {
  background: rgba(5, 5, 5, 0.5);
}
.pal {
  display: flex;
  flex-direction: column;
  width: min(620px, 100%);
  max-height: 100%;
  margin: 0;
  background: var(--paper);
  border: 1px solid var(--edge);
  box-shadow: 3px 3px var(--edge);
}
.wbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  height: 24px;
  padding: 0 8px;
  background: #10100f;
  color: #c5c2ba;
  font: 600 12px/1 var(--mono);
  white-space: nowrap;
}
.wbar .meta {
  font: 500 11px/1 var(--mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #8e8b82;
}
.grow {
  flex: 1;
}
.in {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  height: 36px;
  margin: 6px 6px 0;
  padding: 0 10px;
  background: var(--well);
  border: 1px solid var(--line);
  font: 400 14px/20px var(--mono);
}
/* the prompt and the close button stay grey: the one yellow here is the row you are on */
.in .p {
  padding: 0 5px;
  background: #10100f;
  color: #c5c2ba;
  font-weight: 600;
}
input {
  flex: 1;
  min-width: 0;
  padding: 0;
  background: none;
  border: 0;
  outline: none;
  color: var(--ink);
  caret-color: var(--yellow);
  font: inherit;
}
input:focus-visible {
  outline: none;
}
input::placeholder {
  color: var(--muted);
}
.list {
  min-height: 0;
  max-height: 340px;
  overflow: auto;
  overscroll-behavior: contain;
  margin: 6px;
  padding: 1px;
  list-style: none;
  background: var(--well);
  border: 1px solid var(--line);
}
li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 0 12px;
  white-space: nowrap;
  cursor: pointer;
  font: 400 13px/20px var(--text-font);
}
li .t {
  flex: 1;
  min-width: 0;
  margin-right: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
}
li :is(.no, .d) {
  font: 400 12px/20px var(--mono);
  color: var(--muted);
}
li .d {
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
}
li .no {
  flex: none;
  font-variant-numeric: tabular-nums;
}
li.on {
  background: var(--yellow);
  color: #191811;
}
li.on :is(.no, .d) {
  color: inherit;
}
li.group {
  min-height: 24px;
  background: var(--paper);
  color: var(--muted);
  cursor: default;
  font: 600 10px/24px var(--mono);
  letter-spacing: .08em;
  text-transform: uppercase;
}
li mark {
  padding: 0 2px;
  background: var(--yellow);
  color: #191811;
  font-weight: 600;
}
li.on mark {
  background: #191811;
  color: var(--yellow);
}
li.empty {
  cursor: default;
  color: var(--muted);
}
.ft {
  display: flex;
  flex-shrink: 0;
  gap: 14px;
  align-items: center;
  height: 30px;
  padding: 0 8px 4px;
  font: 400 12px/1 var(--mono);
  color: var(--muted);
}
.kbd {
  display: inline-block;
  min-width: 18px;
  padding: 0 4px;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--muted);
  font: 500 11px/16px var(--mono);
  text-align: center;
}
/* the close button is for a thumb; a keyboard has esc, and the hints say so */
.x {
  display: none;
}
@media (pointer: coarse) {
  .wbar {
    height: 44px;
    padding-right: 0;
  }
  .x {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-left: 4px;
    padding: 0;
    background: none;
    color: #c5c2ba;
    font: 400 22px/1 var(--mono);
  }
  .ft {
    display: none;
  }
}
@media (max-width: 720px) {
  .pal-wrap {
    padding-top: min(56px, 16dvh);
  }
}
/* a thumb's height on any touch screen, a tablet or a phone on its side too */
@media (max-width: 720px), (pointer: coarse) {
  .in {
    height: 44px;
  }
  li {
    min-height: 44px;
  }
}
@media print {
  .pal-wrap[open] {
    display: none;
  }
}
</style>
