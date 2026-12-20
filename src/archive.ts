export const CHANNELS = [
  { name: 'Home', alias: '首页' },
  { name: 'Blog', alias: '博客' },
  { name: 'Memos', alias: '零散笔记' },
  { name: 'Photos', alias: '照片' },
  { name: 'Media', alias: '影音' },
  { name: 'Bookmarks', alias: '收藏' },
  { name: 'Lab', alias: '实验室' },
  { name: 'Footprints', alias: '足迹' },
] as const;

export type ChannelName = (typeof CHANNELS)[number]['name'];

/** Channels that are pages of their own; every other channel is a band on the homepage. */
export const PAGE_CHANNELS = ['Blog', 'Memos', 'Photos', 'Media', 'Bookmarks', 'Lab'] as const satisfies readonly ChannelName[];
/** Channels whose posts are still listed on the homepage. */
const ARCHIVE_CHANNELS = ['Blog', 'Footprints'] as const satisfies readonly ChannelName[];

/** The index a channel sits at; the one place the order is read from. */
export function channelIndex(name: ChannelName) {
  return CHANNELS.findIndex((channel) => channel.name === name);
}

type PublicChannelId = 1 | 7;
/** Weekly, Essays and Notes now live in Blog; the kind stays on a post as its sub-label. */
type BlogKind = 'Weekly' | 'Essays' | 'Notes';
type SamplePost = {
  channel: PublicChannelId;
  kind?: BlogKind;
  tags?: string[];
  year?: number;
  title: string;
  excerpt: string;
};
type SampleInput = Omit<SamplePost, 'channel'> & { channel: ChannelName };

export type ArchivePost = SamplePost & { id: number };

function channelId(name: ChannelName): PublicChannelId {
  const index = channelIndex(name);
  if (!ARCHIVE_CHANNELS.includes(name as (typeof ARCHIVE_CHANNELS)[number]))
    throw new Error(`No archive channel named ${name}`);
  return index as PublicChannelId;
}

const SAMPLES: SampleInput[] = [
  {
    channel: 'Blog',
    kind: 'Essays',
    tags: ['cusdis', 'self-host', 'remark42', 'cloudflare'],
    year: 2026,
    title: '从 Cusdis 到 Remark42：博客评论系统迁移记',
    excerpt: '换一套评论系统，旧留言要怎么带走？从迁移前的备份，到迁移后逐条核对回复关系。',
  },
  {
    channel: 'Blog',
    kind: 'Weekly',
    tags: ['newsletter', 'vlog', 'review'],
    year: 2026,
    title: '周报 #13 记一次失败的小红书起号经历',
    excerpt: '回看一次没能持续下去的尝试：最初想写给谁看，又是从哪一步开始偏离的？',
  },
  {
    channel: 'Blog',
    kind: 'Notes',
    tags: ['coding', 'cpp', 'design'],
    year: 2026,
    title: '嵌入式系统的可预测性',
    excerpt: '如果一项任务大多数时候只用一毫秒，偶尔却要十毫秒，该用哪个数字来安排下一项任务？',
  },
  {
    channel: 'Blog',
    kind: 'Weekly',
    tags: ['newsletter', 'llm', 'home', 'vibe-coding'],
    year: 2026,
    title: '周报 #10 智能家居和 Vibe Coding 的尝试',
    excerpt: '从一盏灯的开关开始，想想哪些家务值得交给自动化。',
  },
  {
    channel: 'Blog',
    kind: 'Notes',
    tags: ['llm', 'view', 'first-principle'],
    year: 2026,
    title: '第一性原理理解 LLM',
    excerpt: '从预测下一个词元开始，拆解一段文字如何变成模型的输入。',
  },
  {
    channel: 'Footprints',
    title: '一段散步路线',
    excerpt: '足迹示例：只留下沿途的树影和水面，不标出具体位置。',
  },
];

export const POSTS: ArchivePost[] = SAMPLES.map((post, index) => ({
  ...post,
  channel: channelId(post.channel),
  id: index + 1,
}));
export const NO_RESULTS = 'No posts yet.';

export function formatNumber(value: number) {
  return String(value).padStart(2, '0');
}

/** A post's own label: a Blog post keeps its kind (Weekly / Essays / Notes), others show the channel. */
export function postLabel(post: ArchivePost) {
  return post.kind ?? CHANNELS[post.channel].name;
}

export function matchesPost(post: ArchivePost, term: string) {
  const { name, alias } = CHANNELS[post.channel];
  return [post.title, post.excerpt, postLabel(post), name, alias]
    .some((field) => field.toLowerCase().includes(term));
}

export const BLOG_POSTS = POSTS.filter(post => post.channel === channelIndex('Blog'));

const tagCounts = new Map<string, number>();
for (const post of BLOG_POSTS) {
  for (const tag of new Set(post.tags)) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
}
export const TOP_TAGS = [...tagCounts]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 7)
  .map(([tag]) => tag);

export function filterArchive(year?: number, tag?: string, query = '') {
  const term = query.toLowerCase();
  return BLOG_POSTS.filter((post) =>
    (year === undefined || post.year === year) && (tag === undefined || post.tags?.includes(tag))
    && (!term || matchesPost(post, term)),
  );
}
