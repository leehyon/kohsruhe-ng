<script setup lang="ts">
// The Media page: books, films, series and games, a kind at a time — a kind is a tab, not its own page, so the
// address is replaced and the list changes in place without the page going back to its top. Layout follows
// pseudoyuOS MediaConsumption.vue. See public/pseudoyuOS-LICENSE.txt.
import { computed, reactive } from 'vue';
import { useRoute } from 'vue-router';
import { media } from 'virtual:media';

import ChannelHeading from './channel-heading.vue';
import MediaRating from './media-rating.vue';
import MediaRecord from './media-record.vue';
import MediaTitle from './media-title.vue';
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
  book: { label: 'Book', detail: 'Author', empty: 'No books yet.' },
  movie: { label: 'Movie', detail: 'Director', empty: 'No movies yet.' },
  series: { label: 'Series', detail: undefined, empty: 'No series yet.' },
  game: { label: 'Game', detail: undefined, empty: 'No games yet.' },
} satisfies Record<MediaKind, { label: string; detail?: string; empty: string }>;
const statusLabels = {
  book: { wishlist: 'Wishlist', in_progress: 'Reading', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  movie: { wishlist: 'Wishlist', in_progress: 'Watching', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  series: { wishlist: 'Wishlist', in_progress: 'Watching', completed: 'Finished', on_hold: 'On hold', dropped: 'Dropped' },
  game: { wishlist: 'Wishlist', in_progress: 'Playing', completed: 'Finished', on_hold: 'Paused', dropped: 'Dropped' },
} satisfies Record<MediaKind, Record<MediaStatus, string>>;
const rows = computed(() => media[type.value].map((row) => {
  const detail = 'author' in row ? row.author
    : 'director' in row ? row.director
    : undefined;
  const platform = type.value === 'game' && 'platform' in row ? row.platform : undefined;
  return {
    ...row,
    detail,
    platform,
    status: row.status ? statusLabels[type.value][row.status] : undefined,
    date: row.completedAt,
  };
}));
</script>

<template>
  <main class="media-page">
    <section class="band">
      <ChannelHeading channel="media">{{ rows.length }} kept</ChannelHeading>
      <div class="media-controls">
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
      <div
        v-else-if="view === 'list'"
        class="tbl"
        :class="type"
        role="table"
        :aria-label="kinds[type].label"
      >
        <div class="tr head" role="row">
          <span role="columnheader">Title</span>
          <span v-if="kinds[type].detail" role="columnheader">{{ kinds[type].detail }}</span>
          <span v-if="type === 'game'" role="columnheader">On</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Rating</span>
          <span class="review-cell" role="columnheader">Review</span>
        </div>
        <div v-for="row in rows" :key="row.id" class="tr" role="row">
          <MediaTitle :entry="row" role="cell" />
          <span
            v-if="kinds[type].detail"
            class="detail"
            role="cell"
          >
            {{ row.detail ?? '—' }}
          </span>
          <span v-if="type === 'game'" class="platform-cell" role="cell">
            {{ row.platform ?? '—' }}
          </span>
          <MediaRecord
            :status="row.status"
            :date="row.date"
            role="cell"
          />
          <MediaRating :rating="row.rating" role="cell" />
          <span class="review-cell" role="cell">
            <span v-if="row.review" class="review">{{ row.review }}</span>
          </span>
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
            <MediaTitle :entry="row" />
            <span v-if="row.review" class="review">{{ row.review }}</span>
            <MediaRecord :status="row.status" :date="row.date" :rating="row.rating" />
          </div>
        </article>
      </div>
    </section>
  </main>
</template>

<style scoped>
.media-controls {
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
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr) 7rem 3.5rem minmax(0, 33.333%);
  gap: 12px;
  align-items: center;
  min-height: 30px;
  padding: 5px 12px;
  border-bottom: 1px solid var(--line);
}
.tbl.series .tr {
  grid-template-columns: minmax(0, 1fr) 7rem 3.5rem minmax(0, 33.333%);
}
.tbl.game .tr {
  grid-template-columns: minmax(0, 1fr) 3.5rem 7rem 3.5rem minmax(0, 33.333%);
}
.tr:not(.head) {
  align-items: start;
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
.detail {
  min-width: 0;
  overflow-wrap: anywhere;
}
.detail,
.platform-cell,
.review {
  color: var(--muted);
}
.platform-cell {
  min-width: 0;
  font: 12px/18px var(--text-font);
  overflow-wrap: anywhere;
}
.review {
  display: block;
  font-size: 13px;
  line-height: 19px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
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
@media (max-width: 45em) {
  .seg.kinds {
    display: grid;
    flex-basis: 100%;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .seg > * {
    height: 44px;
    justify-content: center;
  }
  .seg.kinds > * {
    padding: 0 4px;
  }
  .seg i {
    display: none;
  }
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .tbl .tr:not(.head) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    column-gap: 12px;
    padding-block: 8px;
  }
  .tr > .title {
    grid-column: 1 / -1;
    margin-bottom: 4px;
  }
  .detail,
  .platform-cell {
    grid-column: 1;
    grid-row: 2;
    font-size: 12px;
  }
  .tr > .record {
    grid-column: 2;
    grid-row: 2;
  }
  .tbl.series .tr > .record {
    grid-column: 1 / span 2;
  }
  .tr > .rating {
    grid-column: 3;
    grid-row: 2;
    text-align: right;
  }
  .review-cell,
  .card .review {
    display: none;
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
@media (max-width: 480px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
