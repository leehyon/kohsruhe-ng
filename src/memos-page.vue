<script setup lang="ts">
// The Memos page: the short notes published from Memos, newest first, read from the site's own
// /api/moments endpoint (ADR-002). Nothing is prerendered beyond the heading: the timeline fills in
// after hydration, like the rest of the dynamic state.
import { computed } from 'vue';

import ChannelHeading from './channel-heading.vue';
import { formatMomentTime, momentsNotice, useMoments } from './moments';

const { moments, state } = useMoments();
const count = computed(() => {
  if (state.value === 'idle' || state.value === 'loading')
    return 'LOADING';
  if (state.value === 'error')
    return 'UNAVAILABLE';
  return `${moments.value.length} ${moments.value.length === 1 ? 'memo' : 'memos'}`;
});
const notice = computed(() => momentsNotice(state.value, moments.value.length));
</script>

<template>
  <main class="memos-page">
    <section class="band">
      <ChannelHeading channel="memos">{{ count }}</ChannelHeading>
      <p v-if="notice" class="meta notice" aria-live="polite">{{ notice }}</p>
      <div v-for="moment in moments" :key="moment.id" class="timeline">
        <span class="meta">{{ formatMomentTime(moment.createdAt) }}</span>
        <div v-if="moment.html !== undefined" class="memo-body" lang="zh-CN" v-html="moment.html"></div>
        <p v-else class="memo-plain" lang="zh-CN">{{ moment.text }}</p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.notice {
  margin: 0;
}
.memo-plain {
  margin: 4px 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.memo-body {
  --code-surface: color-mix(in srgb, var(--paper) 95%, var(--ink));
  --code-font: "IBM Plex Mono", Consolas, var(--cjk-font), ui-monospace, monospace;
  --code-keyword: #844057;
  --code-string: #42622e;
  --code-name: #235a78;
  --code-constant: #865021;
  min-width: 0;
  overflow-wrap: anywhere;
}
:global(.night .memo-body) {
  --code-keyword: #efa7bb;
  --code-string: #b3cc94;
  --code-name: #9ecbe2;
  --code-constant: #ecc095;
}
.memo-body :deep(p) {
  margin: 6px 0;
}
.memo-body :deep(hr) {
  margin: 12px 0;
  border: 0;
  border-top: 1px solid var(--line);
}
.memo-body :deep(a) {
  color: inherit;
  text-underline-offset: .22em;
}
.memo-body :deep(blockquote) {
  margin: 10px 0;
  padding-inline-start: 12px;
  border-inline-start: 3px solid var(--line);
  color: color-mix(in srgb, var(--muted) 88%, var(--paper));
}
.memo-body :deep(blockquote > :first-child) {
  margin-block-start: 0;
}
.memo-body :deep(blockquote > :last-child) {
  margin-block-end: 0;
}
.memo-body :deep(:is(ul, ol)) {
  margin: 6px 0;
  padding-inline-start: 1.5em;
}
.memo-body :deep(li) {
  margin: 2px 0;
}
.memo-body :deep(li > p) {
  margin: 0;
}
.memo-body :deep(.contains-task-list) {
  padding-inline-start: .3em;
  list-style: none;
}
.memo-body :deep(li.task-list-item) {
  list-style: none;
}
.memo-body :deep(.task-checkbox) {
  margin: 0 .45em 0 0;
  inline-size: 1em;
  block-size: 1em;
  vertical-align: -.1em;
  accent-color: var(--ink);
}
.memo-body :deep(:is(h3, h4, h5, h6)) {
  margin: 1.1em 0 .45em;
  line-height: 1.4;
}
.memo-body :deep(h3) {
  font-size: 1.12em;
}
.memo-body :deep(h4) {
  font-size: 1.04em;
}
.memo-body :deep(:is(h5, h6)) {
  font-size: .96em;
}
.memo-body :deep(:not(pre) > code) {
  font: .875em/1.65 var(--code-font);
  background: var(--code-surface);
  border: 1px solid var(--line);
  padding: .04em .23em;
  box-decoration-break: clone;
}
.memo-body :deep(.memo-code) {
  min-width: 0;
  margin: 10px 0;
  border: 1px solid var(--line);
  background: var(--code-surface);
}
.memo-body :deep(.memo-code-head) {
  display: flex;
  align-items: center;
  min-height: 26px;
  padding-inline: 10px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font: 500 10px/1.4 var(--mono);
  letter-spacing: .06em;
  text-transform: uppercase;
}
.memo-body :deep(.memo-code-language) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.memo-body :deep(pre) {
  margin: 0;
  padding: 10px 12px;
  overflow-x: auto;
  overflow-wrap: normal;
  word-break: normal;
  white-space: pre;
  font: 12px/1.55 var(--code-font);
  scrollbar-width: thin;
}
.memo-body :deep(pre:focus-visible) {
  outline-offset: -2px;
}
.memo-body :deep(pre code) {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  white-space: inherit;
  overflow-wrap: normal;
  word-break: normal;
}
.memo-body :deep(.hljs-comment),
.memo-body :deep(.hljs-quote) {
  color: var(--muted);
}
.memo-body :deep(.hljs-keyword),
.memo-body :deep(.hljs-selector-tag),
.memo-body :deep(.hljs-meta),
.memo-body :deep(.hljs-tag) {
  color: var(--code-keyword);
}
.memo-body :deep(.hljs-string),
.memo-body :deep(.hljs-regexp),
.memo-body :deep(.hljs-addition) {
  color: var(--code-string);
}
.memo-body :deep(.hljs-name),
.memo-body :deep(.hljs-title),
.memo-body :deep(.hljs-attr),
.memo-body :deep(.hljs-attribute),
.memo-body :deep(.hljs-type) {
  color: var(--code-name);
}
.memo-body :deep(.hljs-number),
.memo-body :deep(.hljs-literal),
.memo-body :deep(.hljs-built_in),
.memo-body :deep(.hljs-symbol) {
  color: var(--code-constant);
}
.memo-body :deep(table) {
  display: block;
  max-width: 100%;
  margin: 10px 0;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: .92em;
  scrollbar-width: thin;
}
.memo-body :deep(:is(th, td)) {
  background: var(--well);
  padding: .35em .7em;
  border: 1px solid var(--line);
  text-align: left;
}
.memo-body :deep(th) {
  font-weight: 600;
}
.memo-body :deep(img) {
  max-width: 100%;
  height: auto;
}
.memo-body :deep(.footnotes-sep) {
  margin: 14px 0 8px;
  border: 0;
  border-top: 1px solid var(--line);
}
.memo-body :deep(.footnotes) {
  color: var(--muted);
  font-size: .87em;
}
.memo-body :deep(.footnotes-list) {
  margin: 0;
  padding-inline-start: 1.4em;
}
.memo-body :deep(.footnote-ref a),
.memo-body :deep(.footnote-backref) {
  text-decoration: none;
}
</style>
