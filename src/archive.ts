import { posts } from 'virtual:blog';
import { channels, formatNumber } from './site';

export const BLOG_POSTS = posts.map((post, index) => ({
  ...post,
  path: `${channels.blog.path}/${post.slug}`,
  year: Number(post.date.slice(0, 4)),
  number: formatNumber(index + 1),
}));
export type ArchivePost = typeof BLOG_POSTS[number];
export const NO_RESULTS = 'No posts yet.';

export function matchesPost(post: ArchivePost, term: string) {
  const { name, alias } = channels.blog;
  return [post.title, post.excerpt, post.kind, name, alias]
    .some(field => field.toLowerCase().includes(term));
}

const tagCounts = new Map<string, number>();
for (const post of BLOG_POSTS) {
  for (const tag of new Set(post.tags)) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
}
export const TAGS = [...tagCounts].sort((a, b) => b[1] - a[1]);
export const TOP_TAGS = TAGS
  .slice(0, 7)
  .map(([tag]) => tag);

export function filterArchive(year?: number, tag?: string, query = '') {
  const term = query.toLowerCase();
  return BLOG_POSTS.filter(post =>
    (year === undefined || post.year === year) && (tag === undefined || post.tags.includes(tag))
    && (!term || matchesPost(post, term)),
  );
}
