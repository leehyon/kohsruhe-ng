/** What the Lab page lists, group by group. Sample entries; a link is optional. */
export interface LabEntry {
  name: string;
  /** what it is, in one line */
  desc: string;
  link?: string;
}

export const lab: Record<string, LabEntry[]> = {
  Maps: [
    { name: '昼夜像素地图', desc: '把陆地轮廓采样成点阵，再用一段弧线分开明暗。' },
    { name: '街道底图缓存', desc: '把 Karlsruhe 的底图裁成窗口边距里的一圈。' },
  ],
  Writing: [
    { name: '标题解码器', desc: '原词划掉后逐步解码改口词。' },
    { name: '刻度尺滚动条', desc: '在窗口右缘画一把刻度尺，代替原生滚动条。' },
  ],
  Tools: [
    {
      name: '评论系统迁移脚本',
      desc: '把旧留言和回复关系一起搬到新系统。',
      link: 'https://example.com/migration',
    },
    {
      name: '需求入库流水线',
      desc: '把文档里的需求规范化后写入需求库。',
      link: 'https://example.org/req2polarion',
    },
  ],
};

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
