// Reads the published moments for the Moments channel from our own same-origin endpoint
// (/api/moments, answered by the Cloudflare Worker in production and by the vite dev/preview
// middleware locally). The endpoint already applies the ADR-002 rules, so the browser only
// validates the shape and never talks to Memos or sees the token.

import { onMounted, ref } from 'vue';

export interface Moment {
  id: string;
  createdAt: string;
  text: string;
}

// 'idle' is the prerendered state: nothing is fetched until the page has hydrated.
export type MomentsState = 'idle' | 'loading' | 'ready' | 'error';

export const MOMENTS_LOADING = 'Loading moments…';
export const MOMENTS_EMPTY = 'No moments yet.';
export const MOMENTS_UNAVAILABLE = 'Moments unavailable.';

const moments = ref<Moment[]>([]);
const state = ref<MomentsState>('idle');
let started = false;

function isMoment(value: unknown): value is Moment {
  if (typeof value !== 'object' || value === null)
    return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === 'string'
    && typeof record.createdAt === 'string'
    && typeof record.text === 'string';
}

async function load() {
  state.value = 'loading';
  try {
    const response = await fetch('/api/moments', { headers: { accept: 'application/json' } });
    if (!response.ok)
      throw new Error(`GET /api/moments ${response.status}`);
    const body = await response.json() as { moments?: unknown };
    if (!Array.isArray(body?.moments))
      throw new Error('GET /api/moments: malformed response');
    moments.value = body.moments.filter(isMoment);
    state.value = 'ready';
  } catch {
    state.value = 'error';
  }
}

// Fetches once per page load, after mount so the prerendered HTML stays free of network state;
// the page, the CRT screen and the timeline all read the same result.
export function useMoments() {
  if (!started) {
    started = true;
    onMounted(() => { void load(); });
  }
  return { moments, state };
}

/** One line describing why there is nothing to show, or undefined when there are moments. */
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
