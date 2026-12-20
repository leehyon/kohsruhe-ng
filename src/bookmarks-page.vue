<script setup lang="ts">
// The Bookmarks page: links worth coming back to, one row each, each leaving the site in a new tab. Layout follows
// pseudoyuOS's friends table (pages/friends.md). See public/pseudoyuOS-LICENSE.txt.
import { channelIndex } from './archive';
import { BOOKMARKS, hostOf } from './bookmarks';
import ChannelHeading from './channel-heading.vue';
import SiteShell from './site-shell.vue';
import { useChannelNav } from './site';

const { go } = useChannelNav();
const CHANNEL = channelIndex('Bookmarks');
</script>

<template>
  <SiteShell :channel="CHANNEL" section="Bookmarks" sections=".band" @select="go">
    <main class="bookmarks-page">
      <section class="band">
        <ChannelHeading :channel="CHANNEL">{{ BOOKMARKS.length }} kept</ChannelHeading>
        <div class="tbl">
          <div class="tr head" aria-hidden="true">
            <span>Title</span><span>Why</span><span>Where</span>
          </div>
          <a
            v-for="entry in BOOKMARKS"
            :key="entry.url"
            class="tr"
            :href="entry.url"
            target="_blank"
            rel="noopener"
            :data-lock="hostOf(entry.url)"
          >
            <span class="title" lang="zh-CN">{{ entry.title }}</span>
            <span class="sec">{{ entry.note }}</span>
            <span class="mono muted">{{ hostOf(entry.url) }}</span>
          </a>
        </div>
      </section>
    </main>
  </SiteShell>
</template>

<style scoped>
.band {
  padding: 31px 39px 35px;
}
/* tables: a sunken list with a raised header */
.tbl {
  padding: 1px;
  background: var(--well);
  border: 1px solid var(--rule);
  box-shadow: inset 1px 1px var(--line);
  font: 13.5px/20px system-ui, "Microsoft YaHei", sans-serif;
}
.tr {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) 200px;
  gap: 12px;
  align-items: center;
  min-height: 30px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
  color: inherit;
  text-decoration: none;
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
a.tr:hover {
  background: var(--paper);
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
  overflow-wrap: anywhere;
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
  .tr:not(.head) {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .tr :nth-child(2) {
    font-size: 12px;
  }
  .tr.head {
    display: none;
  }
}
@media (max-width: 620px) {
  .band {
    padding: 22px 13px;
  }
}
</style>
