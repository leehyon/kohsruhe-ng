<script setup lang="ts">
// The Media page: books, films, series and games, a kind at a time — a kind is a tab, not its own page, so the
// address is replaced and the list changes in place without the page going back to its top. Layout follows
// pseudoyuOS MediaConsumption.vue. See public/pseudoyuOS-LICENSE.txt.
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { channelIndex } from './archive';
import ChannelHeading from './channel-heading.vue';
import { MEDIA_KINDS, media } from './media';
import type { MediaKind } from './media';
import SiteShell from './site-shell.vue';
import { useChannelNav } from './site';

const { go } = useChannelNav();
const CHANNEL = channelIndex('Media');

const route = useRoute();
const type = computed<MediaKind>(() => {
  const wanted = route.query.type;
  return MEDIA_KINDS.includes(wanted as MediaKind) ? wanted as MediaKind : 'book';
});
const rows = computed(() => media[type.value]);
const label = (kind: string) => kind[0].toUpperCase() + kind.slice(1);
// a column only shows when some row in this kind fills it
const cols = computed(() => [
  'minmax(0, 1.4fr)',
  'minmax(0, 1fr)',
  rows.value.some((row) => row.date) ? '64px' : '',
  rows.value.some((row) => row.note) ? 'minmax(0, 1fr)' : '',
].filter(Boolean).join(' '));
const hasDate = computed(() => rows.value.some((row) => row.date));
const hasNote = computed(() => rows.value.some((row) => row.note));
</script>

<template>
  <SiteShell :channel="CHANNEL" section="Media" sections=".band" @select="go">
    <main class="media-page">
      <section class="band">
      <ChannelHeading :channel="CHANNEL">{{ rows.length }} kept</ChannelHeading>
      <nav class="seg" aria-label="Kinds">
        <RouterLink
          v-for="kind in MEDIA_KINDS"
          :key="kind"
          :to="{ query: { type: kind } }"
          replace
          :class="{ on: type === kind }"
          :aria-current="type === kind ? 'page' : undefined"
          :data-lock="`Kind · ${label(kind)}`"
        >
          {{ label(kind) }}<i>{{ media[kind].length }}</i>
        </RouterLink>
      </nav>
      <div class="tbl" :style="{ '--cols': cols }">
        <div class="tr head" aria-hidden="true">
          <span>Title</span><span>By</span><span v-if="hasDate">Year</span><span v-if="hasNote">Note</span>
        </div>
        <div v-for="row in rows" :key="row.name" class="tr" :lang="row.lang">
          <span class="title" lang="zh-CN">{{ row.name }}</span>
          <span class="sec">{{ row.creator }}</span>
          <span v-if="hasDate" class="mono muted">{{ row.date }}</span>
          <span v-if="hasNote" class="sec">{{ row.note }}</span>
        </div>
      </div>
    </section>
    </main>
  </SiteShell>
</template>

<style scoped>
.band {
  padding: 31px 39px 35px;
}
.seg {
  display: inline-flex;
  margin-bottom: 16px;
}
.seg > * {
  height: 28px;
  padding: 0 12px;
  margin-left: -1px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 13px/18px system-ui, "Microsoft YaHei", sans-serif;
  color: var(--case-ink);
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid var(--edge);
  background: linear-gradient(var(--light), var(--shell));
  box-shadow:
    inset 1px 1px var(--light),
    inset -1px -1px var(--rivet),
    0 1px var(--rivet);
}
.seg > :first-child {
  margin-left: 0;
}
.seg > .on {
  background: var(--paper);
  box-shadow: inset 1px 1px var(--line);
  font-weight: 600;
}
.seg > .on::before {
  content: '';
  width: 6px;
  height: 6px;
  background: var(--yellow);
  box-shadow: 0 0 0 1px var(--ink);
  flex: none;
}
.seg i {
  font-style: normal;
  font: 11px/1 var(--mono);
  color: var(--muted);
}
/* tables: a sunken list with a raised header */
.tbl {
  margin-top: 0;
  padding: 1px;
  background: var(--well);
  border: 1px solid var(--rule);
  box-shadow: inset 1px 1px var(--line);
  font: 13.5px/20px system-ui, "Microsoft YaHei", sans-serif;
}
.tr {
  display: grid;
  grid-template-columns: var(--cols);
  gap: 12px;
  align-items: center;
  min-height: 30px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
}
.tr:last-child {
  border-bottom: 0;
}
.tr.head {
  min-height: 24px;
  font: 600 12px/16px system-ui, "Microsoft YaHei", sans-serif;
  color: var(--muted);
  background: var(--paper);
  border-bottom: 1px solid var(--rule);
}
.tr .title {
  overflow-wrap: anywhere;
}
.sec {
  color: var(--muted);
  overflow-wrap: anywhere;
}
.mono {
  font: 400 12px/1 var(--mono);
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--muted);
}
@media (max-width: 920px) {
  .band {
    padding: 24px 23px;
  }
}
@media (max-width: 720px) {
  /* one row across the page, all four kinds in sight: their counts stay off (the head counts the open one); on a
     screen too narrow even so it scrolls sideways, the page's edges as its ends */
  .seg {
    display: flex;
    margin: 0 -23px 16px;
    padding: 0 23px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .seg::-webkit-scrollbar {
    display: none;
  }
  .seg > * {
    flex: 1 0 auto;
    height: 44px;
    padding: 0 10px;
  }
  .seg > .on::before {
    display: none;
  }
  .seg i {
    display: none;
  }
  .tr:not(.head) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 12px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .tr :nth-child(2) {
    grid-column: 1;
    grid-row: 2;
    font-size: 12px;
  }
  .tr :nth-child(3) {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  .tr :nth-child(4):empty,
  .tr.head {
    display: none;
  }
  .tr :nth-child(4) {
    grid-column: 1 / -1;
    font-size: 12px;
  }
}
@media (max-width: 620px) {
  .band {
    padding: 22px 13px;
  }
  .seg {
    margin-inline: -13px;
    padding-inline: 13px;
  }
}
</style>
