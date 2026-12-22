<script setup lang="ts">
// The Media page: books, films, series and games, a kind at a time — a kind is a tab, not its own page, so the
// address is replaced and the list changes in place without the page going back to its top. Layout follows
// pseudoyuOS MediaConsumption.vue. See public/pseudoyuOS-LICENSE.txt.
import { computed, reactive } from 'vue';
import { useRoute } from 'vue-router';
import { media } from 'virtual:media';

import ChannelHeading from './channel-heading.vue';
import MediaRecord from './media-record.vue';
import { MEDIA_KINDS } from './media';
import type { MediaKind, MediaStatus } from './media';

const route = useRoute();
const type = computed(() => MEDIA_KINDS.find((kind) => kind === route.query.type) ?? 'book');
const hasCovers = MEDIA_KINDS.some((kind) => media[kind].some((row) => !!row.cover));
const view = computed<'list' | 'gallery'>(() =>
  hasCovers && route.query.view === 'gallery' ? 'gallery' : 'list');
function kindQuery(kind: MediaKind) {
  return view.value === 'gallery' ? { type: kind, view: 'gallery' } : { type: kind };
}
function viewQuery(target: 'list' | 'gallery') {
  const query: Record<string, string> = {};
  const current = MEDIA_KINDS.find((kind) => kind === route.query.type);
  if (current) query.type = current;
  if (target === 'gallery') query.view = 'gallery';
  return query;
}
const failedCovers = reactive(new Set<string>());
function failCover(id: string) {
  failedCovers.add(id);
}
const kinds = {
  book: { label: 'Book', detail: 'Author', record: 'Record', empty: 'No books yet.' },
  movie: { label: 'Movie', detail: 'Director', record: 'Record', empty: 'No movies yet.' },
  series: { label: 'Series', detail: 'Season', record: 'Record', empty: 'No series yet.' },
  game: { label: 'Game', detail: 'Studio', record: 'Record', empty: 'No games yet.' },
} satisfies Record<MediaKind, { label: string; detail: string; record: string; empty: string }>;
const statusLabels = {
  book: { wishlist: 'Wishlist', in_progress: 'Reading', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  movie: { wishlist: 'Wishlist', in_progress: 'Watching', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  series: { wishlist: 'Wishlist', in_progress: 'Watching', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  game: { wishlist: 'Wishlist', in_progress: 'Playing', completed: 'Finished', on_hold: 'Paused', dropped: 'Dropped' },
} satisfies Record<MediaKind, Record<MediaStatus, string>>;
const rows = computed(() => media[type.value].map((row) => {
  const season = 'season' in row && row.season !== undefined ? row.season : null;
  const detail = 'author' in row ? row.author
    : 'director' in row ? row.director
    : 'developer' in row ? row.developer
    : season === 'whole' ? 'Whole series'
    : season !== null ? `Season ${season}` : undefined;
  return {
    ...row,
    detail,
    status: row.status ? statusLabels[type.value][row.status] : undefined,
    date: row.completedAt,
  };
}));
</script>

<template>
  <main class="media-page">
    <section class="band">
      <ChannelHeading channel="media">{{ rows.length }} kept</ChannelHeading>
      <div class="controls">
        <nav class="seg kinds" aria-label="Kinds">
          <RouterLink
            v-for="kind in MEDIA_KINDS"
            :key="kind"
            :to="{ query: kindQuery(kind) }"
            replace
            :class="{ on: type === kind }"
            :aria-current="type === kind ? 'page' : undefined"
            :data-lock="`Kind · ${kinds[kind].label}`"
          >
            {{ kinds[kind].label }}<i>{{ media[kind].length }}</i>
          </RouterLink>
        </nav>
        <nav v-if="hasCovers" class="seg views" aria-label="Views">
          <RouterLink
            :to="{ query: viewQuery('list') }"
            replace
            :class="{ on: view === 'list' }"
            :aria-current="view === 'list' ? 'page' : undefined"
            data-lock="View · List"
          >
            List
          </RouterLink>
          <RouterLink
            :to="{ query: viewQuery('gallery') }"
            replace
            :class="{ on: view === 'gallery' }"
            :aria-current="view === 'gallery' ? 'page' : undefined"
            data-lock="View · Gallery"
          >
            Gallery
          </RouterLink>
        </nav>
      </div>
      <p v-if="!rows.length">{{ kinds[type].empty }}</p>
      <div v-else-if="view === 'list'" class="tbl" role="table" :aria-label="kinds[type].label">
        <div class="tr head" role="row">
          <span role="columnheader">Title</span>
          <span role="columnheader">{{ kinds[type].detail }}</span>
          <span role="columnheader">{{ kinds[type].record }}</span>
        </div>
        <div v-for="row in rows" :key="row.id" class="tr" role="row">
          <span class="title" role="cell">
            <span class="heading">
              <span :lang="row.lang ?? (type === 'game' ? 'en' : 'zh-CN')">{{ row.title }}</span>
              <span v-if="row.releaseYear" class="year"> ({{ row.releaseYear }})</span>
            </span>
            <span v-if="row.review" class="review">{{ row.review }}</span>
          </span>
          <span class="detail" role="cell" :lang="type === 'book' || type === 'movie' ? 'zh-CN' : undefined">
            {{ row.detail ?? '—' }}
          </span>
          <MediaRecord
            :status="row.status"
            :date="row.date"
            :rating="row.rating"
            role="cell"
          />
        </div>
      </div>
      <div v-else class="cards" role="list" :aria-label="`${kinds[type].label} gallery`">
        <article v-for="row in rows" :key="row.id" class="card" role="listitem">
          <div class="cover">
            <img
              v-if="row.cover && !failedCovers.has(row.id)"
              :src="row.cover"
              alt=""
              loading="lazy"
              decoding="async"
              @error="failCover(row.id)"
            >
            <span v-else class="cover-placeholder" aria-hidden="true">—</span>
          </div>
          <div class="card-body">
            <div class="title">
              <span class="heading">
                <span :lang="row.lang ?? (type === 'game' ? 'en' : 'zh-CN')">{{ row.title }}</span>
                <span v-if="row.releaseYear" class="year"> ({{ row.releaseYear }})</span>
              </span>
              <span v-if="row.review" class="review">{{ row.review }}</span>
            </div>
            <MediaRecord :status="row.status" :date="row.date" :rating="row.rating" />
          </div>
        </article>
      </div>
    </section>
  </main>
</template>

<style scoped>
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 16px;
}
.seg {
  display: inline-flex;
}
.seg > * {
  height: 28px;
  padding: 0 12px;
  margin-left: -1px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 500 13px/18px var(--text-font);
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
}
.seg > *::before {
  content: '';
  width: 6px;
  height: 6px;
  visibility: hidden;
  flex: none;
}
.seg > .on::before {
  visibility: visible;
  background: var(--yellow);
  box-shadow: 0 0 0 1px var(--ink);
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
  font: 13.5px/20px var(--text-font);
}
.tr {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 9rem;
  gap: 12px;
  align-items: center;
  min-height: 30px;
  padding: 5px 12px;
  border-bottom: 1px solid var(--line);
}
.tr:last-child {
  border-bottom: 0;
}
.tr.head {
  min-height: 24px;
  padding: 4px 12px;
  font: 600 12px/16px var(--text-font);
  color: var(--muted);
  background: var(--paper);
  border-bottom: 1px solid var(--rule);
}
.title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.title,
.detail {
  overflow-wrap: anywhere;
}
.detail,
.year,
.review {
  color: var(--muted);
}
.review {
  display: block;
  font-size: 13px;
  line-height: 19px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.detail {
  min-width: 0;
}
.year {
  font: 400 12px/16px var(--mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* gallery: every record of the current kind, with covers only rendered here */
.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}
.card {
  min-width: 0;
  background: var(--well);
  border: 1px solid var(--rule);
  box-shadow: inset 1px 1px var(--line);
}
.cover {
  position: relative;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  background: var(--paper);
  border-bottom: 1px solid var(--line);
}
.cover img,
.cover-placeholder {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
.cover img {
  object-fit: contain;
}
.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  font: 400 18px/1 var(--mono);
  background:
    linear-gradient(var(--line), var(--line)) center / 100% 1px no-repeat,
    var(--paper);
}
.card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 10px 12px 12px;
}
.card .review {
  font-size: 12.5px;
  line-height: 18px;
}
@media (max-width: 1100px) {
  .cards {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 720px) {
  /* one row across the page, all four kinds in sight: their counts stay off (the head counts the open one); on a
     screen too narrow even so it scrolls sideways, the page's edges as its ends */
  .controls {
    flex-wrap: nowrap;
    gap: 6px;
    margin: 0 calc(-1 * var(--content-inset)) 16px;
    padding: 0 var(--content-inset);
  }
  .seg {
    display: flex;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .seg::-webkit-scrollbar {
    display: none;
  }
  .seg.kinds {
    flex: 1 1 auto;
  }
  .seg.views {
    flex: none;
  }
  .seg > * {
    flex: 1 0 auto;
    height: 44px;
    padding: 0 10px;
  }
  .seg.views > * {
    flex: 0 0 auto;
  }
  .seg i {
    display: none;
  }
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
  .tr:not(.head) {
    grid-template-columns: minmax(0, 1fr) 6rem;
    gap: 0 12px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .detail {
    grid-column: 1;
    grid-row: 2;
    font-size: 12px;
  }
  .tr:not(.head) .record {
    grid-column: 2;
    grid-row: 1 / span 2;
    text-align: right;
  }
  .tr.head {
    position: absolute;
    width: 1px;
    height: 1px;
    min-height: 0;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
</style>
