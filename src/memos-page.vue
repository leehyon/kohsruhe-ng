<script setup lang="ts">
// The Memos page: the short notes published from Memos, newest first, read from the site's own
// /api/moments endpoint (ADR-002). Nothing is prerendered beyond the heading: the timeline fills in
// after hydration, like the rest of the dynamic state.
import { computed } from 'vue';

import { channelIndex } from './archive';
import ChannelHeading from './channel-heading.vue';
import { formatMomentTime, momentsNotice, useMoments } from './moments';
import SiteShell from './site-shell.vue';
import { useChannelNav } from './site';

const { go } = useChannelNav();
const CHANNEL = channelIndex('Memos');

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
  <SiteShell :channel="CHANNEL" section="Memos" sections=".band" @select="go">
    <main class="memos-page">
      <section class="band">
        <ChannelHeading :channel="CHANNEL">{{ count }}</ChannelHeading>
        <p v-if="notice" class="meta notice" aria-live="polite">{{ notice }}</p>
        <div v-for="moment in moments" :key="moment.id" class="timeline">
          <span class="meta">{{ formatMomentTime(moment.createdAt) }}</span>
          <p lang="zh-CN">{{ moment.text }}</p>
        </div>
      </section>
    </main>
  </SiteShell>
</template>

<style scoped>
.notice {
  margin: 0;
}
.timeline p {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
