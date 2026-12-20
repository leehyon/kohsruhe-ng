import { ref } from 'vue';

export const night = ref(false);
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
