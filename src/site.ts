import { ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { CHANNELS, PAGE_CHANNELS } from './archive';
import type { ArchivePost } from './archive';

/** Day or night, shared by the window frame and whatever it holds (the CRT, the map). */
export const night = ref(false);

/** A post picked from the search palette on another page; its channel page opens it. */
export const pendingPost = shallowRef<ArchivePost>();

export const ABOUT_ID = 'whoami';
export const ABOUT_HASH = `#${ABOUT_ID}`;
export const ABOUT_PATH = `/${ABOUT_HASH}`;

export function channelPath(index: number) {
  const name = CHANNELS[index]?.name;
  if (name === 'About') return ABOUT_PATH;
  return name && (PAGE_CHANNELS as readonly string[]).includes(name) ? `/${name.toLowerCase()}` : '/';
}

export function useChannelNav() {
  const router = useRouter();
  async function go(index: number) {
    await router.push(channelPath(index));
  }
  return { go };
}
