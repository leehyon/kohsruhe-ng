/** The links kept on /bookmarks. Sample entries: the addresses are placeholders, replace them with real ones. */
export interface BookmarkEntry {
  title: string;
  url: string;
  /** why it is kept, in one line */
  note?: string;
}

export const BOOKMARKS: BookmarkEntry[] = [
  {
    title: 'Home Assistant 文档',
    url: 'https://example.com/home-assistant',
    note: '把设备接进家里之前先读一遍。',
  },
  {
    title: 'Matter 协议说明',
    url: 'https://example.org/matter',
    note: '各家设备能互相说话的前提。',
  },
  {
    title: 'ESPHome 入门',
    url: 'https://example.net/esphome',
    note: '给一块几块钱的板子写固件。',
  },
  {
    title: 'Zigbee2MQTT 设备表',
    url: 'https://example.com/zigbee2mqtt',
    note: '买之前先查能不能被支持。',
  },
  {
    title: 'Node-RED 流程库',
    url: 'https://example.org/node-red',
    note: '别人的流程可以直接改。',
  },
  {
    title: '家庭网络分区笔记',
    url: 'https://example.net/network',
    note: '把家里的设备按信任程度分开。',
  },
];

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
