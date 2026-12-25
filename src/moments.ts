// Reads the published memos for the Memos channel from our own same-origin endpoint
// (/api/moments, answered by the Cloudflare Worker in production and by the vite dev/preview
// middleware locally). The endpoint already applies the ADR-002 rules, so the browser only
// validates the shape and never talks to Memos or sees the token.

import { nextTick, onMounted, onUnmounted, ref } from 'vue';

export interface Moment {
  id: string;
  createdAt: string;
  text: string;
}

export interface MomentView extends Moment {
  /** Rendered Markdown HTML; absent when rendering failed so the page shows `text` as plain text. */
  html?: string;
}

// 'idle' is the prerendered state: nothing is fetched until the page has hydrated.
export type MomentsState = 'idle' | 'loading' | 'ready' | 'error';

export const MOMENTS_LOADING = 'Loading memos…';
export const MOMENTS_EMPTY = 'No memos yet.';
export const MOMENTS_UNAVAILABLE = 'Memos unavailable.';

let pendingLayout: Promise<boolean> | undefined;

/** History navigation must wait until the timeline has its final height. */
export function waitForMemosLayout() {
  return pendingLayout;
}

function isMoment(value: unknown): value is Moment {
  if (typeof value !== 'object' || value === null)
    return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === 'string' && record.id.length > 0
    && typeof record.createdAt === 'string' && Number.isFinite(Date.parse(record.createdAt))
    && typeof record.text === 'string';
}

// The endpoint either returns a valid list or nothing usable: one malformed entry rejects the
// whole batch rather than showing a partial timeline. Diagnostics name only the position, never
// the text, so no memo content can end up in a log.
function parseMoments(body: unknown): Moment[] {
  if (typeof body !== 'object' || body === null || !('moments' in body) || !Array.isArray(body.moments))
    throw new Error('GET /api/moments: malformed response');
  return body.moments.map((record: unknown, index) => {
    if (!isMoment(record))
      throw new Error(`GET /api/moments: invalid moment at position ${index}`);
    return record;
  });
}

// Markdown rendering is loaded on demand after the snapshot arrives. Any import or render failure
// falls back to the original plain text rather than dropping a memo from the timeline.
async function renderMoments(list: Moment[]): Promise<MomentView[]> {
  if (!list.length)
    return [];
  let renderer: typeof import('./memos-markdown');
  try {
    renderer = await import('./memos-markdown');
  } catch {
    console.warn('Memos Markdown renderer unavailable; showing plain text');
    return list;
  }
  let failed = false;
  const rendered = list.map((moment, index) => {
    try {
      return { ...moment, html: renderer.renderMemoMarkdown(moment.text, `memo-${index}`) };
    } catch {
      failed = true;
      return { ...moment };
    }
  });
  if (failed)
    console.warn('Memos Markdown rendering failed; showing plain text');
  return rendered;
}

// Each visit reads the current snapshot after hydration, including after a failed visit.
export function useMoments() {
  const moments = ref<MomentView[]>([]);
  const state = ref<MomentsState>('idle');
  const controller = new AbortController();
  const { signal } = controller;

  async function load() {
    state.value = 'loading';
    try {
      const response = await fetch('/api/moments', { headers: { accept: 'application/json' }, signal });
      if (!response.ok)
        throw new Error(`GET /api/moments ${response.status}`);
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new Error('GET /api/moments: invalid JSON');
      }
      const rendered = await renderMoments(parseMoments(body));
      if (signal.aborted)
        return false;
      moments.value = rendered;
      state.value = 'ready';
    } catch (error) {
      if (!signal.aborted) {
        state.value = 'error';
        console.warn(error instanceof Error ? error.message : 'GET /api/moments failed');
      }
    }
    await nextTick();
    return !signal.aborted;
  }

  onMounted(() => {
    const layout = load();
    pendingLayout = layout;
    void layout.then(() => {
      if (pendingLayout === layout) pendingLayout = undefined;
    });
  });
  onUnmounted(() => controller.abort());
  return { moments, state };
}

/** One line describing why there is nothing to show, or undefined when there are memos. */
export function momentsNotice(momentsState: MomentsState, count: number) {
  // 'idle' is the prerendered state: show nothing rather than a message that only JS would clear.
  if (momentsState === 'idle')
    return undefined;
  if (momentsState === 'loading')
    return MOMENTS_LOADING;
  if (momentsState === 'error')
    return MOMENTS_UNAVAILABLE;
  return count ? undefined : MOMENTS_EMPTY;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', hour12: false,
});

/** "19 Dec 2026, 15:04" in the visitor's timezone, or the raw value when unparsable. */
export function formatMomentTime(value: string) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime()))
    return value;
  return dateFormat.format(date);
}
