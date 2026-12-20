/** What the Media page lists, kind by kind. Anime is not kept here. */
export type MediaKind = 'book' | 'movie' | 'series' | 'game';

export interface MediaEntry {
  name: string;
  creator?: string;
  date?: string;
  note?: string;
  lang?: string;
}

export const MEDIA_KINDS: MediaKind[] = ['book', 'movie', 'series', 'game'];

export const media: Record<MediaKind, MediaEntry[]> = {
  book: [
    { name: '福格行为模型', creator: 'B.J.福格', note: '把习惯拆成提示、能力与动机。' },
    { name: '静寂工人：码头日与夜', creator: '魏明毅', note: '一整天跟着码头工人上下班。' },
    { name: '我的职业是小说家', creator: '村上春树', note: '写作这件事，写得多了才说得清。' },
    { name: '悉达多', creator: '赫尔曼·黑塞', note: '渡河之后，什么都不必再问。' },
    { name: '洞穴奇案', creator: '彼得·萨伯', note: '同一桩案子，五份意见。' },
  ],
  movie: [
    { name: '爱情神话', creator: '邵艺辉', date: '2021', note: '上海话里的来回，一顿饭就够。' },
    { name: '步履不停', creator: '是枝裕和', date: '2008', note: '一个夏天，什么都没发生。' },
    { name: '偶然与想象', creator: '滨口龙介', date: '2021', note: '三段对话，各自拐了弯。' },
    { name: '社交网络', creator: '大卫·芬奇', date: '2010', note: '和朋友一起做出来的东西。' },
    { name: '天堂电影院', creator: '朱塞佩·托纳多雷', date: '1988', note: '放映机的声音比我记得的响。' },
  ],
  series: [
    { name: '请回答1988', date: '2015', note: '重看依然在双门洞那几集停住。' },
    { name: '硅谷', date: '2014', note: '每一季都有一件小东西在灵光一闪。' },
    { name: '非自然死亡', date: '2018', note: '一集一个案子，下班看正好。' },
    { name: '西部世界', date: '2016', note: '第一季的谜面讲得很干净。' },
    { name: '琅琊榜', date: '2015', note: '每年冬天放一遍。' },
  ],
  game: [
    { name: 'Factorio', creator: 'Wube Software', date: '2013', note: '传送带一接上，天就亮了。' },
    { name: 'Disco Elysium', creator: 'Zachary Hill', date: '2019', note: '打字打得很慢，因为舍不得看完。' },
    { name: 'Honkai: Star Rail', creator: 'miHoYo', date: '2023', note: '列车到站，下车逛两圈。' },
    { name: 'To the Moon', creator: 'Freebird Games', date: '2011', note: '四个小时就够讲一个故事。' },
    { name: 'Zelda: Breath of the Wild', creator: 'Nintendo', date: '2017', note: '为了看地形，走了很久。' },
  ],
};
