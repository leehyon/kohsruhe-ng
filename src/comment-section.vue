<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { Remark42Instance } from './remark42-client';
import { REMARK42_HOST, remarkId, remarkThreadUrl } from './remark42';
import { night } from './site';

const props = defineProps<{ slug: string; title: string }>();
const id = computed(() => remarkId(props.slug));
const threadUrl = computed(() => remarkThreadUrl(id.value));
const mount = ref<HTMLElement>();
const state = ref<'loading' | 'ready' | 'error'>('loading');
let instance: Remark42Instance | undefined;
let disposed = false;

const currentTheme = () => night.value ? 'dark' : 'light';

async function load() {
  try {
    const { mountRemark42 } = await import('./remark42-client');
    if (disposed || !mount.value) return;
    const initialTheme = currentTheme();
    const handle = await mountRemark42({
      node: mount.value,
      theme: initialTheme,
      pageTitle: props.title,
    });
    if (disposed) {
      handle.destroy();
      return;
    }
    instance = handle;
    if (currentTheme() !== initialTheme) handle.changeTheme(currentTheme());
    state.value = 'ready';
  } catch {
    if (!disposed) state.value = 'error';
  }
}

watch(night, () => {
  instance?.changeTheme(currentTheme());
});

onMounted(() => {
  void load();
});

onUnmounted(() => {
  disposed = true;
  instance?.destroy();
  instance = undefined;
});
</script>

<template>
  <section class="comments" aria-labelledby="comments-title">
    <h2 id="comments-title">Comments</h2>
    <div ref="mount" class="comments-root" :data-remark-id="id"></div>
    <p v-if="state !== 'ready'" class="comments-fallback">
      Comments need JavaScript. You can still read this post at its
      <a :href="threadUrl">permanent link</a>, or visit
      <a :href="REMARK42_HOST" rel="noopener noreferrer">comments.kohsruhe.com</a>.
    </p>
    <p v-if="state === 'error'" class="comments-status" role="status">
      Comments are unavailable right now. Try again later or visit
      <a :href="REMARK42_HOST" rel="noopener noreferrer">comments.kohsruhe.com</a>.
    </p>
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
.comments-status {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 14px;
}
.comments a {
  color: inherit;
  text-underline-offset: .22em;
}
@media print {
  .comments {
    display: none;
  }
}
</style>
