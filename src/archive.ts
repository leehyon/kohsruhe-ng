export const CHANNELS = [
  { name: 'Home', alias: '首页' },
  { name: 'Moments', alias: '生活记录' },
  { name: 'Weekly', alias: '周报' },
  { name: 'Essays', alias: '随笔' },
  { name: 'Notes', alias: '笔记' },
  { name: 'Bookmarks', alias: '收藏' },
  { name: 'Lab', alias: '实验室' },
  { name: 'Footprints', alias: '足迹' },
  { name: 'Now', alias: '近况' },
  { name: 'Threads', alias: '讨论' },
] as const;

type PublicChannelId = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type SamplePost = { channel: PublicChannelId; year?: number; title: string; excerpt: string };

export type ArchivePost = SamplePost & { id: number };

// Moments are intentionally stored separately from the searchable static archive.
export const MOMENTS = [
  '想把傍晚的光留在屏幕里。试着只用几种颜色，画一片山和水。',
  '有些想法写成一句话就够了，先记在这里。',
  '给笔记留一点空白，下次读到时再接着写。',
];

const SAMPLES: SamplePost[] = [
  {
    channel: 3,
    year: 2026,
    title: '从 Cusdis 到 Remark42：博客评论系统迁移记',
    excerpt: '换一套评论系统，旧留言要怎么带走？从迁移前的备份，到迁移后逐条核对回复关系。',
  },
  {
    channel: 2,
    year: 2026,
    title: '周报 #13 记一次失败的小红书起号经历',
    excerpt: '回看一次没能持续下去的尝试：最初想写给谁看，又是从哪一步开始偏离的？',
  },
  {
    channel: 4,
    year: 2026,
    title: '嵌入式系统的可预测性',
    excerpt: '如果一项任务大多数时候只用一毫秒，偶尔却要十毫秒，该用哪个数字来安排下一项任务？',
  },
  {
    channel: 2,
    year: 2026,
    title: '周报 #10 智能家居和 Vibe Coding 的尝试',
    excerpt: '从一盏灯的开关开始，想想哪些家务值得交给自动化。',
  },
  {
    channel: 4,
    year: 2026,
    title: '第一性原理理解 LLM',
    excerpt: '从预测下一个词元开始，拆解一段文字如何变成模型的输入。',
  },
  {
    channel: 5,
    title: '重读清单：智能家居与自动化',
    excerpt: '收藏示例：把值得重读的文章按问题整理。',
  },
  {
    channel: 6,
    title: '用像素画一张昼夜地图',
    excerpt: '把陆地轮廓采样成点阵，再用一段弧线分开明暗。',
  },
  {
    channel: 7,
    title: '一段散步路线',
    excerpt: '足迹示例：只留下沿途的树影和水面，不标出具体位置。',
  },
  {
    channel: 8,
    title: '近况怎么写？',
    excerpt: '手动更新示例：这里可以写最近在读的书、反复琢磨的问题。此处不代表实际近况。',
  },
  {
    channel: 9,
    title: '什么时候该把笔记写成文章？',
    excerpt: '讨论示例：一条只写给自己的笔记，还需要补上哪些背景，才适合分享？',
  },
];

export const POSTS: ArchivePost[] = SAMPLES.map((post, index) => ({ ...post, id: index + 1 }));
export const NO_RESULTS = 'No matches. Try a different search or set the dials to ALL.';

export function formatNumber(value: number) {
  return String(value).padStart(2, '0');
}

export function searchArchive(query: string, year?: number, topic?: PublicChannelId) {
  const term = query.trim().toLowerCase();

  return POSTS.filter(({ channel, year: published, title, excerpt }) => {
    if (year !== undefined && published !== year) return false;
    if (topic !== undefined && channel !== topic) return false;
    if (!term) return true;

    const { name, alias } = CHANNELS[channel];
    return [name, alias, title, excerpt].join(' ').toLowerCase().includes(term);
  });
}
