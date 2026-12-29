import { ref } from 'vue';

export const night = ref(false);
export const THEME_STORAGE_KEY = 'kohsruhe:theme';
const darkScheme = '(prefers-color-scheme: dark)';
let themeReady = false;

// The inline script in index.html sets this class before first paint; keep it in step afterwards
// so the pre-paint state never outlives a toggle, a storage event or a system preference change.
function syncThemeClass() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('night', night.value);
}

function storedTheme() {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'night' || value === 'day' ? value : undefined;
  } catch {
    return undefined;
  }
}

export function initTheme() {
  if (themeReady || typeof window === 'undefined') return;
  themeReady = true;
  const media = window.matchMedia(darkScheme);
  const stored = storedTheme();
  night.value = stored ? stored === 'night' : media.matches;
  syncThemeClass();
  media.addEventListener('change', (event) => {
    if (storedTheme()) return;
    night.value = event.matches;
    syncThemeClass();
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    const value = storedTheme();
    night.value = value ? value === 'night' : media.matches;
    syncThemeClass();
  });
}

export function setNight(value: boolean) {
  night.value = value;
  syncThemeClass();
  try {
    localStorage.setItem(THEME_STORAGE_KEY, value ? 'night' : 'day');
  } catch {
    // Storage may be unavailable (private mode or disabled); the in-memory choice still applies.
  }
}

export function toggleNight() {
  setNight(!night.value);
}
export const ABOUT_ID = 'whoami';
export const ABOUT_HASH = `#${ABOUT_ID}`;

export const channels = {
  home: { path: '/', name: 'Home', alias: '首页' },
  blog: { path: '/blog', name: 'Blog', alias: '博客' },
  memos: { path: '/memos', name: 'Memos', alias: '零散笔记' },
  photos: { path: '/photos', name: 'Photos', alias: '照片' },
  media: { path: '/media', name: 'Media', alias: '影音' },
  bookmarks: { path: '/bookmarks', name: 'Bookmarks', alias: '收藏' },
  lab: { path: '/lab', name: 'Lab', alias: '实验室' },
  about: { path: `/${ABOUT_HASH}`, name: 'About', alias: '关于 · 足迹', keywords: 'Footprints' },
};

export type ChannelId = keyof typeof channels;
export const navigation = (Object.keys(channels) as ChannelId[]).map((id, index) => ({
  ...channels[id], id, number: formatNumber(index),
}));

export function formatNumber(value: number) {
  return String(value).padStart(2, '0');
}

export function channelNumber(id: ChannelId) {
  return navigation.find(item => item.id === id)!.number;
}
