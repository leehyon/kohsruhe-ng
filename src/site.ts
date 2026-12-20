import { ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { CHANNELS, PAGE_CHANNELS } from './archive';
import type { ArchivePost } from './archive';

/** Day or night, shared by the window frame and whatever it holds (the CRT, the map). */
export const night = ref(false);

/** A channel picked on another page; the homepage applies it once it is mounted. */
export const pendingChannel = ref<number>();
/** A post picked from the search palette on another page; its channel page opens it. */
export const pendingPost = shallowRef<ArchivePost>();

/** Blog, Memos, Photos, Media, Bookmarks and Lab are pages of their own; the other channels are bands on the homepage. */
export function channelPath(index: number) {
  const name = CHANNELS[index]?.name;
  return name && (PAGE_CHANNELS as readonly string[]).includes(name) ? `/${name.toLowerCase()}` : '/';
}

export function useChannelNav() {
  const router = useRouter();
  async function go(index: number) {
    const path = channelPath(index);
    if (path !== '/') {
      await router.push(path);
      return;
    }
    if (index !== 0) pendingChannel.value = index;
    await router.push('/');
  }
  return { go };
}
