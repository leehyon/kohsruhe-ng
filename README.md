# Kohsruhe

个人站点的源码。首页是一台可交互的 CRT 终端（`01 TERM` / `02 LIVE` 两个频道），下面挂着 Blog、Memos、Photos、Media、Bookmarks、Lab 几个栏目。

线上地址：<https://kohsruhe.com>

## 栏目

| 栏目 | 路径 | 内容 |
| --- | --- | --- |
| Blog | `/blog` | Markdown 写的文章，按年份归档、按标签浏览 |
| Memos | `/memos` | 来自 Memos 的零散速记，只读展示公开快照 |
| Photos | `/photos` | 主题相册 |
| Media | `/media` | 读过的书、看过的片、玩过的游戏 |
| Bookmarks | `/bookmarks` | 最近收藏的外部链接 |
| Lab | `/lab` | 做过的项目和工具 |

## 技术栈

Vue 3 + Vite（SSG 预渲染）+ TypeScript，部署在 Cloudflare Workers + Static Assets（Wrangler）。评论使用自托管的 Remark42，地图使用高德 JS API 与 OpenStreetMap 数据。

## 本地运行

需要 Node.js 24.20.0（见 [`.nvmrc`](.nvmrc)）。

```shell
npm ci
npx playwright install chromium
npm run dev      # 开发预览
npm run build    # 类型检查 + 预渲染
npm test         # Playwright 端到端测试
```

更多说明见 [站点手册](docs/site-handbook.md)：本地环境、内容写法、评论、Memos 与部署细节。
