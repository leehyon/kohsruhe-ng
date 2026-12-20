<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, ref } from 'vue';

import { CHANNELS, channelIndex, formatNumber, postLabel, POSTS } from './archive';
import type { ArchivePost } from './archive';
import ActivityHeading from './activity-heading.vue';
import ArchiveFeed from './archive-feed.vue';
import ChannelHeading from './channel-heading.vue';
import CityTrace from './city-trace.vue';
import CrtMonitor from './crt-monitor.vue';
import {
  formatMomentTime, momentsNotice, useMoments,
} from './moments';
import { channelPath, night, pendingChannel, pendingPost, useChannelNav } from './site';
import SiteShell from './site-shell.vue';

const Footprints = defineAsyncComponent(() => import('./footprints.vue'));
const { moments, state: momentsState } = useMoments();
const notice = computed(() => momentsNotice(momentsState.value, moments.value.length));
const channel = ref(0);
const story = ref<ArchivePost>();
let storyTrigger: HTMLButtonElement | undefined;
const records = ref<HTMLElement>();
const recent = ref<HTMLElement>();
const channelName = computed(() => CHANNELS[channel.value].name);
const momentsCount = computed(() => {
  if (momentsState.value === 'idle' || momentsState.value === 'loading')
    return 'LOADING';
  if (momentsState.value === 'error')
    return 'UNAVAILABLE';
  return `${moments.value.length} ${moments.value.length === 1 ? 'memo' : 'memos'}`;
});
const path = computed(() => story.value ? CHANNELS[story.value.channel].name : channelName.value);
const channelPosts = computed(() => POSTS.filter((post) => post.channel === channel.value));
const latestPosts = POSTS.slice(0, 5);
const BLOG = channelIndex('Blog');
const MOMENTS = channelIndex('Memos');

function reveal(element = records.value, block: ScrollLogicalPosition = 'start') {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block });
}

async function tune(index: number, revealChannel = false) {
  if (channelPath(index) !== '/') {
    await navigate(index);
    return;
  }
  channel.value = index;
  story.value = undefined;
  if (!revealChannel) return;

  await nextTick();
  if (index === 0) {
    document.querySelector<HTMLButtonElement>('.logo')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } else {
    reveal();
  }
}

async function showLatest() {
  await tune(0);
  await nextTick();
  reveal(recent.value);
}

async function openPost(post: ArchivePost, trigger?: Event) {
  storyTrigger = trigger?.currentTarget instanceof HTMLButtonElement
    ? trigger.currentTarget
    : undefined;
  story.value = post;
  await nextTick();
  reveal();
}

async function closePost() {
  const previous = story.value?.id;
  story.value = undefined;
  await nextTick();
  reveal((storyTrigger?.isConnected && !storyTrigger.closest('[inert]') ? storyTrigger : undefined)
    ?? records.value?.querySelector<HTMLButtonElement>(`[data-post="${previous}"]`)
    ?? records.value, 'nearest');
}

const { go: navigate } = useChannelNav();

onMounted(async () => {
  if (pendingChannel.value !== undefined) {
    const index = pendingChannel.value;
    pendingChannel.value = undefined;
    await tune(index, true);
  }
  if (pendingPost.value) {
    const post = pendingPost.value;
    pendingPost.value = undefined;
    await tune(post.channel);
    await nextTick();
    await openPost(post);
  }
});
</script>

<template>
  <SiteShell :channel="channel" :section="path" @select="(index) => tune(index, true)" @post="openPost">
    <main>
      <section class="hero" aria-label="Kohsruhe home">
        <div class="intro">
          <ActivityHeading />
          <p class="lead">
            I’ve lived in each for over a year. Read my
            <button type="button" class="link" :data-lock="`Channel ${formatNumber(BLOG)}`" @click="tune(BLOG, true)">
              blog</button>,
            <button type="button" class="link" :data-lock="`Channel ${formatNumber(MOMENTS)}`" @click="tune(MOMENTS, true)">
              memos
            </button>
            and <button type="button" class="link" data-lock="Latest posts" @click="showLatest">
              latest posts</button>.
          </p>
          <CityTrace />
        </div>

        <CrtMonitor />
      </section>

      <div id="records" ref="records" tabindex="-1">
        <section v-if="story" class="band">
          <button type="button" class="back link" data-lock="Back" @click="closePost">
            ← Back to {{ channelName }}
          </button>
          <article>
            <span class="meta">{{ postLabel(story) }} · Sample excerpt</span>
            <h2 lang="zh-CN">{{ story.title }}</h2>
            <p lang="zh-CN">{{ story.excerpt }}</p>
          </article>
        </section>
        <template v-else-if="channel === 0">
          <section class="band">
            <div class="section-head">
              <h2>Memos</h2>
              <button type="button" class="link" :data-lock="`Channel ${formatNumber(MOMENTS)}`" @click="tune(MOMENTS, true)">
                All memos →
              </button>
            </div>
            <div v-if="moments.length" class="timeline">
              <span class="meta">{{ formatMomentTime(moments[0].createdAt) }}</span>
              <p lang="zh-CN">{{ moments[0].text }}</p>
            </div>
            <p v-else-if="notice" class="meta">{{ notice }}</p>
          </section>
          <section id="recent" ref="recent" class="band" tabindex="-1">
            <div class="section-head">
              <h2>Latest posts</h2><span class="meta">05 · PREVIEW</span>
            </div>
            <ArchiveFeed :posts="latestPosts" @open="openPost" />
          </section>
        </template>
        <section v-else-if="channelName === 'Memos'" class="band">
          <ChannelHeading :channel="channel">{{ momentsCount }}</ChannelHeading>
          <p v-if="!moments.length && notice" class="meta" aria-live="polite">{{ notice }}</p>
          <div v-for="moment in moments" :key="moment.id" class="timeline">
            <span class="meta">{{ formatMomentTime(moment.createdAt) }}</span>
            <p lang="zh-CN">{{ moment.text }}</p>
          </div>
        </section>
        <section v-else-if="channelName === 'Footprints'" class="band">
          <Footprints :night="night" :channel="channel" />
        </section>
        <section v-else class="band">
          <ChannelHeading :channel="channel" />
          <ArchiveFeed :posts="channelPosts" @open="openPost" />
        </section>
      </div>
    </main>
  </SiteShell>
</template>
