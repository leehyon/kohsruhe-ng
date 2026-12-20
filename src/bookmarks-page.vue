<script setup lang="ts">
import { channelIndex } from './archive';
import { BOOKMARKS, hostOf } from './bookmarks';
import ChannelHeading from './channel-heading.vue';
import SiteShell from './site-shell.vue';
import { useChannelNav } from './site';

const { go } = useChannelNav();
const CHANNEL = channelIndex('Bookmarks');
const dayFormat = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
</script>

<template>
  <SiteShell :channel="CHANNEL" section="Bookmarks" sections=".band" @select="go">
    <main class="bookmarks-page">
      <section class="band">
        <ChannelHeading :channel="CHANNEL">{{ BOOKMARKS.length }} {{ BOOKMARKS.length === 1 ? 'link' : 'links' }}</ChannelHeading>
        <p class="bookmark-overview">LATEST 20 · AI-SUMMARIZED · DATES IN UTC</p>

        <p v-if="!BOOKMARKS.length" class="bookmark-empty">No bookmarks published yet.</p>
        <ul v-else class="bookmark-list" role="list">
          <li v-for="entry in BOOKMARKS" :key="entry.url" class="bookmark-entry">
            <div class="bookmark-source">
              <time :datetime="entry.date">{{ dayFormat.format(new Date(entry.date)) }}</time>
              <span class="bookmark-host">{{ hostOf(entry.url) }}</span>
            </div>
            <h3 class="bookmark-title">
              <a
                :href="entry.url"
                target="_blank"
                rel="noopener noreferrer"
                :data-lock="hostOf(entry.url)"
              >{{ entry.title }} <span aria-hidden="true">↗</span></a>
            </h3>
            <p v-if="entry.tldr" class="bookmark-tldr" lang="zh-CN">{{ entry.tldr }}</p>
          </li>
        </ul>
        <p class="bookmark-more">
          <a
            href="https://github.com/leehyon/kohsmemo-summary"
            target="_blank"
            rel="noopener noreferrer"
          >Browse older bookmarks <span aria-hidden="true">↗</span></a>
        </p>
      </section>
    </main>
  </SiteShell>
</template>

<style scoped>
.bookmark-overview {
  margin: 0 0 14px;
  color: var(--muted);
  font: 11px/1.5 var(--mono);
}
.bookmark-more {
  margin: 14px 0 0;
  text-align: right;
  font: 11px/1.5 var(--mono);
}
.bookmark-more a {
  color: var(--ink);
  text-underline-offset: 3px;
  text-decoration-color: var(--rule);
}
.bookmark-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--rule);
}
.bookmark-entry {
  display: grid;
  grid-template-columns: 7ch minmax(0, 1fr) minmax(0, 22%);
  align-items: baseline;
  gap: 4px 16px;
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.bookmark-source {
  display: contents;
}
.bookmark-source time,
.bookmark-host {
  grid-row: 1;
  color: var(--muted);
  font: 11px/1.5 var(--mono);
}
.bookmark-source time {
  grid-column: 1;
  text-transform: uppercase;
}
.bookmark-host {
  grid-column: 3;
  text-align: right;
}
.bookmark-title {
  grid-area: 1 / 2;
  margin: 0;
  font-size: 15px;
  line-height: 1.45;
}
.bookmark-title a {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 3px;
}
.bookmark-title a:hover,
.bookmark-title a:focus-visible {
  text-decoration-color: var(--rule);
}
.bookmark-title span {
  color: var(--muted);
  font: 11px var(--mono);
}
.bookmark-tldr {
  grid-column: 2 / -1;
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
}
.bookmark-empty {
  margin: 0;
  color: var(--muted);
  font: 12px/1.6 var(--mono);
}
@media (max-width: 620px) {
  .bookmark-entry {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
  .bookmark-source {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
  }
  .bookmark-source time {
    flex: none;
  }
  .bookmark-title,
  .bookmark-tldr {
    grid-area: auto;
  }
}
</style>
