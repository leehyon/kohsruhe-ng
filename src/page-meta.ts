import type { Post } from './post';
import { channels, type ChannelId } from './site';

export const SITE_DESCRIPTIONS: Record<ChannelId, string> = {
  home: "Kohsruhe, my journal from five cities I've called home.",
  about: 'About Kohsruhe and the places I have visited.',
  blog: '按年份和标签浏览 Kohsruhe 的公开文章。',
  memos: 'Kohsruhe 的公开速记，记录日常片段和零散想法。',
  photos: '按主题浏览生活和旅行相册，或按标签查看不同相册中的照片。',
  media: '读过的书、看过的电影和剧集，以及玩过的游戏。',
  bookmarks: '最近收藏的文章、来源与阅读摘要。',
  lab: '个人实验室，收录开发项目、工具与原型。',
};

export interface PageMetaInput {
  channel: ChannelId;
  path: string;
  post?: Pick<Post, 'title' | 'excerpt'>;
  tag?: string;
  album?: { title: string; description?: string };
  photoTag?: string;
}

export function pagePath(path: string) {
  const clean = (path.split(/[?#]/, 1)[0] || '/').replace(/\/+$/, '') || '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

export function siteOriginUrl(origin: string, path: string) {
  return `${origin}${pagePath(path)}`;
}

export function buildPageHead(input: PageMetaInput, origin: string) {
  const { channel, path, post, tag, album, photoTag } = input;
  const gallery = album?.title ?? (photoTag ? `#${photoTag}` : undefined);
  const pageTitle = post?.title ?? (gallery ? `${gallery} · Photos` : tag ? `#${tag} · Blog` : channels[channel]?.name ?? 'Not found');
  const description = post?.excerpt ?? album?.description
    ?? (gallery ? `Kohsruhe 摄影集 · ${gallery}` : tag ? `Kohsruhe 中标记为「${tag}」的文章。` : SITE_DESCRIPTIONS[channel]);
  const title = `${pageTitle} · Kohsruhe`;
  const canonical = siteOriginUrl(origin, path);
  const image = `${origin}/avatar.webp`;
  return {
    title,
    description,
    canonical,
    image,
    meta: [
      { name: 'description', content: description },
      { key: 'og:title', property: 'og:title', content: title },
      { key: 'og:url', property: 'og:url', content: canonical },
      { key: 'og:image', property: 'og:image', content: image },
      { key: 'og:description', property: 'og:description', content: description },
    ],
    link: [
      { key: 'canonical', rel: 'canonical' as const, href: canonical },
      { key: 'rss', rel: 'alternate' as const, type: 'application/rss+xml', title: 'Kohsruhe', href: `${origin}/rss.xml` },
    ],
  };
}
