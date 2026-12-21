# Kohsruhe 全局设计评审

**评审日期：** 2026-12-21 · **基线：** `d4cc366`（工作区干净） · **范围：** 整体设计——信息架构、内容模型、首页与阅读体验、视觉一致性、构建与运行。不是逐行代码评审。

**结论：** 这套设计已经相当完整，边界意识很强（静态优先、公开范围可验证、隐私到街区级、决策有留痕）。真正的问题不在"做得不够"，而在三处落差：

1. **预览态 → 正式态的落差。** 你已决定新站接管 `www.kohsruhe.com`、旧站下线做 301，但站点里还留着预览标记、示例数据、无地图形态的足迹，缺分享与索引基础。旧站 117 个 URL 里只有 31 篇文章有明确去向，其余 86 个（标签页、分类页、功能页、英文文章）只有模糊规则。
2. **信息架构有重叠与缺口。** 三套检索能力不一致；短内容有两个入口、两个数据源；分类（Weekly / Essays / Notes）没有 URL；内容一半在 `content/`、一半写在 `src/` 源码里。
3. **运行链路偏脆。** 构建同时依赖联网和 Chromium；LIVE 前端直连第三方；夜间模式不记忆；没有 CI。

**设计前提（2026-12-21 与作者确认）：** CRT 是这个站最重要的部分——它有互动性、能放彩蛋、后续还会扩展功能；传统博客的阅读体验不是本站的首要目标。本文最初按"文章是主内容、CRT 是装饰性入口"给出的两条建议（缩小 CRT、调整首屏权重）已据此**撤回**，改写为"CRT 作为核心时的扩展前提"（见 P1-7、P1-8）。

不需要重做框架，也不需要推翻机械美学。下面按"必须处理 / 建议处理 / 可以更上一层"分层给出。

---

## 0. 评审方法与边界

- **读了：** `README.md`、`GLOSSARY.md`、设计简报、决策记录、12-20 架构评审、`src/` 全部源码、`scripts/`、`worker/`、`content/` 元数据、`tests/` 目录。
- **核对了旧站线上结构：** 抓取 `www.kohsruhe.com` 的 sitemap。`/zh/` 共 117 个 URL（31 篇文章、75 个标签页、3 个分类页、8 个功能页），`/en/` 共 41 个 URL（其中 8 篇文章）。
- **核对了部署平台行为：** Cloudflare Workers Static Assets 的 `_redirects` 与 `not_found_handling`（官方文档）。
- **没有做：** 生产 Worker / KV、Memos 实例可见性、高德代理、长时间的真实浏览器交互。视觉判断来自样式数值与组件结构；标注"需渲染确认"的条目请以实际观感为准。

---

## 1. 值得保留的设计（不建议改）

- **公开内容目录。** `content/blog` + 稳定 slug + 构建期校验（`scripts/blog.ts`），`public` 之外的稿件不进产物、不进索引、不进订阅源。这是最扎实的资产，迁移和 301 都应该围绕它做，而不是围绕界面。
- **静态优先、动态最小。** 只有 `/api/moments` 走 Worker；文章无 JS 可读；正文按篇分包；搜索索引按需加载。
- **外壳常驻 + URL 表达内容位置（ADR-005）。** 跨页不重挂地图、时钟、搜索，路由可分享、可刷新、可后退。
- **克制的细节。** 减少动态效果、键盘可达、焦点恢复、打印样式、无 JS 降级都做了。
- **隐私边界。** 外层地图只到街区、圆标指向公共地标；Memos 三重发布条件；private / draft 不进产物。
- **决策留痕。** DR / ADR 写清了取舍与退出路径，这是很多个人站缺的东西。

---

## 2. P0 · 上线前必须处理

### P0-1 旧站 117 个 URL 的去向

**现状。** 旧站是 Hugo，文章路径 `/zh/YYYY/MM/slug/`；新站是 `/blog/slug`。31 篇已迁移文章里，**16 篇连 slug 也变了**（13 篇周报从 `weekly-review-YYMMDD` 改成 `weekly-N`，另有 3 篇改名），只有 15 篇是"slug 不变、路径前缀变"。所以不能靠一条通配规则覆盖文章。

**其余 86 个 URL：**

| 旧站 | 数量 | 建议去向 |
|---|---|---|
| `/zh/tag/:tag/` | 75 | `/blog/tag/:tag` 301（75 个旧标签在新站**全部**有对应页，可直接通配） |
| `/zh/category/{notes,blog,shoot}/` | 3 | `/blog` 301（新站没有分类页，见 P1-1） |
| `/zh/`、`/zh/posts/`、`/zh/tags/`、`/zh/categories/` | 4 | `/blog` 301 |
| `/zh/about/` | 1 | `/#whoami` 301 |
| `/zh/bookmark/` | 1 | `/bookmarks` 301 |
| `/zh/mastodon/` | 1 | `/` 301（LIVE 在 CRT 里，没有独立页） |
| `/zh/search/` | 1 | `/blog` 301（新站搜索是弹层，没有独立页） |
| `/en/*`（含 8 篇文章） | 41 | 需要你决定：英文版不迁移是既定决策，那么这些地址要么 301 到对应中文文章，要么统一回 `/blog`。**不要留成死链。** |

**建议做法。** 在每篇文章的 front matter 里加 `legacy: /zh/2026/09/weekly-review-260911/`，构建时生成 `public/_redirects`。这样映射和内容同源，不会因为手写一份表而漂移。Cloudflare Workers Static Assets 支持 `_redirects`（放在静态资产目录即可，`public/` 会被复制到 `dist/`）：每行 `源 目标 代码`，**默认是 302，必须显式写 301**；上限 2,000 条静态 + 100 条动态；不会影响 Worker 脚本处理的请求（`/api/*` 不受影响）。完整 31 条文章映射见[附录 A](#附录-a旧站文章--新站-301-映射)。

**另外注意尾斜杠。** Workers 静态资产的 `html_handling` 默认 `auto-trailing-slash`，目录索引会以带尾斜杠的形式提供；旧站 URL 也带尾斜杠。请在部署前确认 `/blog/slug` 与 `/blog/slug/` 哪个是最终可访问形式，并让 canonical、sitemap、RSS 用同一个形式。

### P0-2 预览痕迹

**现状。** `PREVIEW` 硬编码在 4 处：状态栏（`site-shell.vue:111`）、窗口标题栏（`site-shell.vue:127`）、栏目标题默认计数（`channel-heading.vue:21`）、首页 Latest posts 的 meta（`home-page.vue:51`）。

**影响。** 接管主域名后，"PREVIEW" 会出现在每个页面的固定位置，而且它还参与了状态栏的响应式断点（≤680px 隐藏）。

**建议。** 把它收成一个构建期常量（一个环境变量），以后切预览 / 正式只改一处，不用再全局搜字符串。

### P0-3 示例数据

**现状。** `src/lab.ts` 有两条 `example.com` / `example.org` 链接；`src/media.ts` 是 4 类 × 5 条示例；`public/photos/*.svg` 是 4 张自绘示例图（README 已注明）。

**影响。** 你选择上线前换成真实内容——这是对的。真实访客看到 `example.com` 会立刻判断"这站没做完"，比功能缺失更伤。

**建议。** 换内容时顺手把 `local` 这个语义改掉：Lab 现在把"没有链接"直接标成 `local`，但"本地脚本"和"还没公开"是两回事。

### P0-4 无地图形态的 Footprints 目前是空的

**现状。** 你选择首版不启用高德，那么现在的降级形态就是正式形态：年份按钮和 `N places` 计数照常工作（`footprints.vue`），地图区域只显示一句居中的 `Map not configured.`（`footprints.vue:222`）。而 `src/footprints.json` 里其实有 **166 个地点**，带日期和手写备注（"一年的交换生涯""凌晨的火车，等的睡着了差点错过"）。

**影响。** 访客看到"166 places"却看不到任何一个地点。这块内容本身是全站最有个人色彩的部分之一，现在被一个占位提示挡住了。

**建议。** 无地图时把地点列表直接渲染出来（按年份分组的地点 + 日期 + 备注），地图作为未来的可选增强。这样"不启用高德"不再是"这块没做"，而是"这块用列表呈现"。

### P0-5 分享与索引基础

**现状。**

- `index.html` 只有 charset 和 viewport；`site-shell.vue` 的 `useHead` 只输出 title、description、favicon、RSS 链接。
- 没有 `og:*`、`twitter:*`、canonical。
- 没有 `robots.txt`。
- `wrangler.jsonc` 没有设置 `assets.not_found_handling`（默认不回退，未知路径由平台返回 404）；路由表里也没有兜底路由，所以不会生成 `404.html`。客户端那段 `Page not found` 只在页面已经加载后才会出现。
- `SITE_URL` 默认是 `http://127.0.0.1:4173`，直接发布会让 RSS 和 sitemap 全部指向本机。

**影响。** 定位是"自己记录为主、读者是路过的陌生人"，所以不需要增长工具。但把链接发到微信 / Telegram / 微博时没有卡片预览、点进去可能落到平台默认 404，这两件事对"路过的陌生人"是实打实的体验。

**建议。** 上线前补齐：`SITE_URL`、canonical、OG / Twitter 基础标签（标题 + 描述 + 一张图）、`robots.txt`、`404.html` + `not_found_handling: "404-page"`。sitemap 里建议去掉 `/memos`（内容由 API 提供，爬虫抓到的是空页）并补 `lastmod`。

### P0-6 正文图片

**现状。** 已迁移文章里有 **40 多张**图片指向 `https://images.kohsruhe.com/...`（R2 域名），另有 4 张本地图片在 `content/blog/images/`。README 写"此分支没有创建或部署 Cloudflare 资源"。

**影响。** 如果 `images.kohsruhe.com` 还没配好，这 40 多张图会全部失效——这是上线当天最容易被忽略、也最显眼的问题。

**另外。** 正文 `<img>` 没有 `loading="lazy"`，也没有 `width` / `height`（长文首屏会同时加载多张大图，且有布局抖动）；很多 `alt` 直接是文件名（`![1275583101]`、`![autosar-bswproject]`），图片加载失败或用读屏软件时等于没有说明。

**建议。** 上线前确认 R2 域名可用；构建时给正文图片补 `loading="lazy"` 和尺寸；对 `alt` 做一个弱校验（空或纯数字/文件名给出警告，不阻断构建）。

---

## 3. P1 · 信息架构与内容模型

### P1-1 分类（Weekly / Essays / Notes）没有 URL

**现状。** `post.ts` 定义了三种 `kind`，但 `main.ts` 只为**标签**生成静态路由，`filterArchive` 也只按年份 / 标签 / 关键词过滤。Blog 页按年份分组 + 标签筛选，分类只作为列表里的一列文字。

**影响。** 旧站有 `/zh/category/notes/` 这类页面（要 301 掉）；周报是本站最成体系的内容（13 篇），想"按期看"只能靠 `#newsletter` 标签间接找。分类是内容模型里的一等公民，URL 上却是二等。

**建议。** 加 `/blog/weekly`、`/blog/essays`、`/blog/notes` 三个静态页（与标签页同构，生成方式一样），Blog 页顶部加分类切换。这样分类页也能直接承接旧站分类页的 301。

### P1-2 三套检索，能力不一致

**现状。**

| 入口 | 覆盖范围 |
|---|---|
| 全局搜索面板 | 栏目、标题、摘要、标签、分类、**正文索引**、书签标题 / 来源 / TL;DR |
| CRT `TERM` | 标题、摘要、分类 + 固定问法；`smart homes` → `智能家居` 是硬编码特例（`term.ts`） |
| Blog 标签页 | 标签 + 年份 |

**影响。** TERM 的检索能力是全局搜索的**子集**，却多出年份 / 标签旋钮；访客会困惑"该在哪搜"。而 `term.ts` 里那条 `smart homes` 特例说明这套关键词匹配迟早会变成一堆 if。

**建议。** 二选一，让分工清楚：

- **A（推荐）：** TERM 只做命令式导航（`archive` / `help` / `about` / `clear`，外加 `goto` 类命令），关键词检索统一交给全局搜索；TERM 里输入关键词时给一句"已在全局搜索中打开"。
- **B：** TERM 复用同一份正文索引和同一套匹配函数，旋钮只是筛选器。

现在 TERM 的定位是"本地问答 + 检索"，两件事都没做到位。

**在 CRT 是核心的前提下，这条的优先级要提高。** TERM 是 CRT 里唯一的交互入口，现在 `interpretTerm` 是一串 switch 加正则，关键词匹配只覆盖标题、摘要、分类（全局搜索还能搜正文）。往上叠彩蛋和 AI 之前，建议先把命令模型正式设计出来：命令注册表、可扩展的解析、可发现的帮助（`help` 列出全部命令），以及未识别输入的兜底策略。

### P1-3 短内容有两个入口、两个数据源

**现状。** `/memos` 在主导航里，数据来自自建 Memos 实例（Worker 快照）；LIVE 藏在 CRT 频道里，数据来自 Mastodon（前端直连）。两者都是"近况 / 碎片"，都不进搜索、不进 RSS。

**影响。** 对访客来说这是两套互不相通的"最近动态"；对维护来说两套同步 / 缓存 / 失败处理逻辑（KV 快照 vs localStorage 6 小时）。

**建议。** 明确分工并写进决策记录，例如：Memos = 自己写的、会长久留存的零散笔记；LIVE = 社交动态（第三方平台，随时可能消失）。

**在 CRT 是核心的前提下，原先"把 LIVE 降级为 About 里的一个 Mastodon 链接"这个选项撤回。** LIVE 只存在于 CRT 里如果是有意为之，就没问题，那正是 CRT 的价值。但需要按 P1-7 第 4 条决定：CRT 里的内容是否允许没有非 CRT 的入口。

### P1-4 内容来源不统一

**现状。**

| 内容 | 位置 | 改一条要做什么 |
|---|---|---|
| Blog | `content/blog/*.md` | 改文件 + 构建（有校验） |
| Photos | `content/photos/*.yaml` | 改文件 + 构建（有校验） |
| Memos | Memos 实例 → KV | 打标签 + 等同步 |
| Bookmarks | 上游 `latest.json` → `src/bookmarks-data.ts` | 构建时联网 |
| Media | `src/media.ts` | 改源码 |
| Lab | `src/lab.ts` | 改源码 |
| Footprints | `src/footprints.json` | 改源码 |

**影响。** 加一本书要改 TypeScript 源码；后三类没有 schema 校验，拼错字段不会报错；"内容"和"界面代码"混在一个目录里，以后想批量处理（例如生成索引、迁移）会多写很多分支。

**建议。** 把 Media / Lab / Footprints 移到 `content/` 下（YAML 或 JSON + 构建期校验），与 photos 一致。改动量不大，但会让"所有内容都在 `content/`、所有界面都在 `src/`"这条规则成立。

### P1-5 内容字段缺口

**现状。** `Post` 只有 `slug / title / date / kind / tags / excerpt`。

**缺的：**

- `lang`：文章页 `<article lang="zh-CN">` 是硬编码，以后写英文文章会出错。
- `updated`：改过的文章看不出改过。
- `pinned`：首页 Latest posts 只能按时间排，没有"置顶一篇代表作"的办法。
- `cover`：没有封面图，OG 卡片只能用统一图。
- `issue`（期号）：周报期号现在只存在于标题和 slug 里，列表上显示不出来。

**建议。** 一次补齐 `lang`、`updated`、`pinned`、`issue`（可选字段，不破坏现有文件），`cover` 等有封面需求再加。

### P1-6 中文标签的 URL 会被编码成不可读的形式

**现状。** `tagPath` 把非 ASCII 字符转成 `~4e2d~` 这种形式（`post.ts:8`）。Blog 标签目前都是 ASCII，但**照片标签是中文**（`content/photos/*.yaml` 里的 `街拍`、`风景`、`日常`、`静物`），所以现在已经在生成 `/photos/tag/~8857~...` 这类地址。

**影响。** 难读、难分享、难手输；复制到聊天软件里会变成一长串。

**建议。** 二选一：约束标签只能用 ASCII（写进 README + 构建校验），或者对非 ASCII 标签用 `encodeURI` 并在页面上始终显示原标签。照片标签建议直接改用英文词（`street`、`landscape`、`daily`、`still-life`），和 Blog 标签保持一致。

---

## 4. P1 · 首页与阅读体验

### P1-7 CRT 是核心：扩展前先补齐前提

**前提（2026-12-21 与作者确认）。** CRT 是这个站最重要的部分：它有互动性、能放彩蛋、后续还会扩展功能；传统博客的阅读体验不是本站的首要目标。因此"缩小 CRT、把文章提到首屏"这条建议**撤回**。

**但要指出的是：** CRT 现在是**首页上的一个组件**，而不是**站点的核心**。这两者的差别会在扩展时暴露出来。扩展前建议先补齐这几条：

1. **CRT 只在首页。** 外壳（地图、状态栏、搜索、刻度尺）跨页常驻，CRT 不是——它在 `home-page.vue` 里挂载，8 个页面里 7 个没有它。先决定：CRT 是"首页装置"还是"全站常驻的机器"。如果要承载更多内容和彩蛋，让它常驻外壳（跨页可展开 FULL）比只在首页更合理；这会改动 ADR-005 的布局假设，需要先更新决策记录。
2. **CRT 状态不在 URL。** ADR-005 明确写了电源、旋钮、弹层是局部交互，现在刷新就回到 TERM 待机。频道变多以后，"直接进入某个频道"会变成刚需（分享 LIVE、分享某个彩蛋、回到某个筛选）。建议先留出 `/#live`、`/#term` 这类入口，否则以后加频道要动路由。
3. **CRT 里的内容是硬编码的。** `term.ts` 的问答和 `smart homes` 特例、`activity-heading.vue` 的 11 句文案、CRT 的示例问题都写在源码里。彩蛋和问答会持续增加，继续写在源码里，它们就落在构建校验、搜索、订阅源的覆盖范围之外，也无法像文章一样"发布 / 撤回"。建议给 CRT 内容也做一个 `content/` 下的数据文件加构建期校验。
4. **CRT 里的内容没有非 CRT 路径。** TERM 和 LIVE 都是 JS-only，LIVE 没有独立页面；Memos 有 `/memos`，所以它能被直接访问和分享。如果 CRT 是主入口，就要决定：CRT 里的内容是否允许"只存在于 CRT"。允许的话，无 JS、读屏、爬虫都拿不到；不允许的话，每类内容都要有等价入口。这条值得写进决策记录。
5. **体积。** CRT 相关代码（`crt-monitor.vue`、`live.ts`、`live-panel.vue`、`term.ts`）现在都在首屏包里。文章正文已经按篇懒加载，频道也应该按频道懒加载，否则每加一个频道首页就重一份。
6. **彩蛋与"公开范围可验证"原则的边界。** 现有原则是"没进产物就是没发布"。彩蛋藏在交互里，需要单独约定：不影响键盘用户、不阻塞正文、不进搜索索引是否有意为之。

**一句话：** CRT 当核心没问题，但要让它从"首页的一个组件"变成"有内容模型、有路由、有降级路径的核心"，否则越扩展越难收拾。

### P1-8 手机上的 CRT 屏幕高度会成为第一个瓶颈

**现状。** ≤620px 时屏高 266px（`homepage.css`），旋钮、频道键、电源键仍然完整。**原建议"手机上折叠 CRT"撤回**——既然 CRT 是核心，就不该在手机上把它藏起来。

**新的问题。** 266px 的屏幕要承载更多内容会装不下。FULL 模式已经存在（放大当前频道、隐藏机壳和旋钮），需要确认它在手机上的实际体验：进入 / 退出是否顺手、内容区是否够用、键盘弹起时是否可用。**需渲染确认**（本次未能实际渲染）。

**建议。** 把"手机上的 FULL 模式"当作扩展前的一次专项检查；如果它不够好，先把 FULL 做好，再往 CRT 里加东西。

### P1-9 首页的编号看起来像期号，其实是位置

**现状。** `archive.ts:8` 用全站倒序索引生成 `number`（`formatNumber(index + 1)`）。首页 Latest posts 不传 `dated`，所以显示 `01`–`05`；Blog 页传了 `dated`，显示日期。

**影响。** 新发一篇，所有编号整体后移。"01" 其实是"最新一篇"，但视觉上像稳定期号。取景框标签也会写 `Post 01 · Weekly`（`archive-feed.vue`），强化了这个误解。

**建议。** 首页改成显示日期；期号只给周报（配合 P1-5 的 `issue` 字段）。或者去掉编号，只留分类 + 标题。

### P1-10 Latest posts 没有可分享的锚点

**现状。** `#recent` 这个 id 存在（`home-page.vue`），但导航和搜索里没有指向它的链接，首页那句"latest posts"是个按钮（`showLatest`），不是链接。About 有 `/#whoami`，Latest posts 没有对应物。

**建议。** 加上 `/#recent`（或把 `#records` 作为锚点），搜索面板里加一条"最新文章"。

### P1-11 滚动指示在文章页和手机上是空的

**现状。** 原生滚动条全局隐藏（`homepage.css` 顶部 `scrollbar-width: none`），改用窗口右缘的刻度尺。但刻度尺在文章页被关掉（`site-shell.vue`：`v-if="!route.meta.post"`），在窗口右侧没有地图边距时（≤620px）也不显示。

**影响。** 文章页右侧边距空着（文章页有 TREE + 阅读进度，算是补偿）；手机上则完全没有任何位置指示。

**建议。** 文章页保留刻度尺（和 TREE 不冲突，一个在正文右侧、一个在窗口右缘）；手机端要么恢复原生滚动条，要么接受现状并在文档里写明这是取舍。

### P1-12 TRACE 折线可能读不出顺序

**现状。** `city-trace.vue` 按真实经纬度连线：Shexian → Guangzhou → Dalian → Karlsruhe → Shanghai。Guangzhou→Dalian 向北、Dalian→Karlsruhe 向西、Karlsruhe→Shanghai 又向东，折线会来回穿越（Shanghai 与 Dalian 经度接近）。顺序目前只靠 `01`–`05` 编号表达。

**建议。** 加方向（箭头或虚线流向），或改成"编号 + 城市列表 + 小地图"的组合。**需渲染确认**。

### P1-13 About 里的 Now 会陈旧

**现状。** `about-profile.vue` 里有一句硬编码的 `Now I'm renovating my home and tinkering with AI.`；决策记录里已经取消了独立的 Now 栏目。

**建议。** 加一个日期（"As of Dec 2026"），或者删掉——它是全站最容易过期、也最不影响功能的一句话。

### P1-14 标题说上海，背景地图是卡尔斯鲁厄

**现状。** 首页 `<h1>` 是 `Leehyon, in Putuo, Shanghai, is …`（`activity-heading.vue`），外层背景是 Karlsruhe 市中心街道图（DR-008）。站名来自 Karlsruhe 是设计意图，但界面上没有任何地方说明这一点。

**影响。** 路人会以为地图标错了位置。

**建议。** 在地图角标或 About 里加一句"Karlsruhe — where the name comes from"。这也是全站少有的、能直接解释"为什么这个站叫 Kohsruhe"的地方。

---

## 5. P2 · 视觉与一致性

### P2-1 夜间模式不记忆，也不跟随系统

**现状。** `site.ts:3` 是 `night = ref(false)`；全站只有 `live.ts` 用了 localStorage；`src/` 里没有任何 `prefers-color-scheme`。刷新一次就回到日间。

**建议。** 至少持久化到 localStorage；默认跟随系统（`prefers-color-scheme`），用户手动切换后记住选择。

### P2-2 Mermaid 图在夜间模式下连线不换色

**现状。** `scripts/blog.ts:42` 给生成的 SVG 注入的是 `@media (prefers-color-scheme: dark)` 规则，只调整 `.flowchart-link` 和 `.marker` 的颜色。但站点的夜间是 `.night` **class** 手动切换的。

**影响。** 系统是浅色、站点切到夜间时，连线和箭头仍是深灰，画在深色纸面上几乎看不见。3 篇文章共 6 张图受影响。

**建议。** 改成同时提供 `.night` 规则（用 CSS 变量或类选择器），不要只依赖媒体查询。

### P2-3 书签日期没有年份

**现状。** `bookmarks-page.vue:5` 的 `dayFormat` 只有 `day` 和 `month`，显示成 `19 Dec`。

**影响。** 跨年之后，2025 年和 2026 年的同一天看起来一样。列表现在是"最近 20 条"，很快就会跨年。

**建议。** 显示完整日期，或在年份变化时补上年份。

### P2-4 TERM 旋钮的刻度数和选项数对不上

**现状。** 刻度固定 13 格（`crt-monitor.vue:51-53`），这是为 LIVE 的 13 步设计的。但 TERM 的年份只有 6 项、标签 8 项，指针最多转到第 8 格，右侧刻度永远空着。

**建议。** 刻度数随选项数变化（TERM 画 6 / 8 格，LIVE 画 13 格），或者把 TERM 的选项补到 13 个。装饰和功能不一致时，访客会以为旋钮坏了。

### P2-5 全英文界面 + 全中文内容

**现状。** 这是 DR-001 的决定：界面用英文，内容保留原文。搜索面板已经给了中文别名（`site.ts` 的 `alias`），这是个好做法。

**影响。** 但首页首屏的 `TRACE`、`CRT`、`TERM`、`LIVE`、`WHOAMI`、`SIGNAL LOST`、`REACQUIRED`、`PREVIEW` 对中文读者是有门槛的。

**建议。** 不用全面中文化，只在关键交互处补一行中文说明（CRT 下方一句"两个频道：终端 / 动态"），或在 About 里加一段"怎么用这台机器"。这比翻译每个标签更有效。

---

## 6. P2 · 工程与运行

### P2-6 构建同时依赖联网和 Chromium

**现状。** `npm run build` = 联网拉书签（`scripts/bookmarks-build.mjs`）→ 类型检查 → `vite-ssg build`。构建期用 Playwright + Chromium 渲染 Mermaid（`scripts/blog.ts`），README 还要求构建环境装中文字体。书签步骤会**改写受版本控制的** `src/bookmarks-data.ts`。

**影响。** 上游不可达就构建失败；每次构建工作区变脏；没有 Chromium 或中文字体就渲染不了图。12-20 的评审已经把书签解耦列为待决策项（S5），现在到了必须定的时候。

**这次评审实际遇到的情况：** 在一台干净的机器上，`npm ci` 之后构建仍然失败——Playwright 需要的是 `chromium_headless_shell`，只装 `chromium` 不够；补装时下载又超时。也就是说，**换一台机器或换一次 CI 镜像，构建就会因为浏览器组件缺失而中断**，而错误信息只指向 Mermaid 渲染，不指向"环境没配好"。

**建议。**

- 书签：CI 定时更新已提交的快照，普通构建不联网、不改写源文件。
- Mermaid：把渲染结果缓存或提交到仓库（或用离线 CLI 生成），构建不再需要浏览器。

### P2-7 LIVE 前端直连第三方

**现状。** `live.ts:2` 直接请求 `ohai.social` 的 API，浏览器 localStorage 缓存 6 小时。

**影响。** 访客 IP 暴露给第三方；可用性和 CORS 完全依赖对方；失败时只能靠本地缓存兜底。你已经有 Worker + KV，Memos 走的就是"快照"路线。

**建议。** LIVE 也做成 Worker 快照（和 Memos 同一个模式），前端只读同源接口。顺带能统一失败处理、去掉 localStorage 依赖。

### P2-8 Memos 上游的公开面

**现状。** Worker 默认连 `https://memos.kohsruhe.com`（`worker/moments.mjs:15`）。站点只发布"公开 + 带标签"的记录，但这个实例本身是公开可访问的。

**影响。** 如果实例上有"公开但没打标签"的记录，别人直接访问实例就能看到——站点的三重条件只保护站点，不保护上游。

**建议。** 上线前核对一次实例的默认可见性设置，确认没有不想公开的记录处于 PUBLIC。

### P2-9 没有 CI

**现状。** 仓库里没有 `.github`。类型检查、构建、7 个 Playwright 测试、部署都靠手工。

**建议。** 接管域名后加一个最小 CI：`vue-tsc` + 构建 + `npm test`，主分支通过后部署。测试已经写得不错（7 个 spec），不用白不用。

### P2-10 文档与代码漂移

**现状。**

- 设计简报仍写"已确认计划首发（**尚未迁移或发布**）"，实际 31 篇已迁移。
- 简报写"照片提供方式（**未选 R2**）仍未定"，README 已经在用 `images.kohsruhe.com`。
- 简报写书签来源"待确认"，DR-005 已选定 `latest.json`。
- README 写"首批 5 篇的链接不变"，但这 5 篇的 slug **全部**变了，路径前缀也从 `/zh/YYYY/MM/` 变成 `/blog/`。这句话现在读起来是错的，需要确认它原本想表达什么。

**建议。** 把简报状态更新为"已实现"，删掉已被推翻的待定项；README 里那句话要么改要么删。文档是给未来的自己看的，错的文档比没文档更危险。

---

## 7. 更好的 idea

1. **301 映射写进 front matter。** `legacy: /zh/2026/09/weekly-review-260911/`，构建时生成 `public/_redirects`。迁移和内容同源，永远不会漏。（配合 P0-1）
2. **统一内容目录。** `content/{blog,photos,media,lab,footprints}` + 一份构建期 manifest，页面、搜索、RSS、sitemap、`_redirects` 全部从 manifest 派生。现在这些是五套各自实现的逻辑。CRT 的问答、示例问题和彩蛋文案也一并放进来（现在硬编码在 `term.ts` 和组件里）。
3. **无地图 Footprints 改成"地点列表"。** 166 个地点带日期和备注，本身就是很好的内容；地图是增强，不是载体。（配合 P0-4）
4. **让 CRT 常驻外壳，并给频道留锚点。** CRT 从首页组件变成跨页常驻、随时可展开 FULL 的机器；`/#term`、`/#live` 这类入口先留出来，以后加频道不用动路由。（配合 P1-7）
5. **TERM 换成正式的命令模型。** 命令注册表 + 可发现的 `help` + 未识别输入的兜底（引导到全局搜索），关键词检索交给全局搜索；彩蛋作为命令的一种挂进去。（配合 P1-2、P1-7）
6. **LIVE 走 Worker 快照。** 和 Memos 统一成"同源接口 + 快照 + 失败降级"，前端不再直连第三方。（配合 P2-7）
7. **给文章生成 OG 图。** 构建期用标题 + 站点模板生成 1200×630 的图（纯 SVG → PNG，或直接用 SVG）。分享到社交软件时立刻不一样。
8. **周报期号成为字段。** `issue: 13`，列表显示 `Weekly #13`，URL 稳定，编号不再靠数组位置。（配合 P1-5、P1-9）
9. **夜间模式持久化 + 跟随系统。** 一行 localStorage + 一次 `matchMedia`，收益很高。（配合 P2-1）
10. **在 About 里解释"怎么用这台机器"。** 一小段中文说明：CRT 两个频道是什么、搜索怎么开、地图是哪里。降低路人门槛，同时把站名和 Karlsruhe 的关系讲清楚。（配合 P1-14、P2-5）

---

## 8. 上线前清单

**域名与迁移**

- [ ] 31 篇文章的 `legacy` 映射写入 front matter，生成 `_redirects`（301）
- [ ] 75 个标签页通配 301 到 `/blog/tag/:tag`
- [ ] 分类页 / 功能页（about、bookmark、mastodon、search、posts、tags、categories）逐条 301
- [ ] `/en/*` 41 个地址的去向确定并配置
- [ ] 确认 `/blog/slug` 与 `/blog/slug/` 的最终形式，canonical / sitemap / RSS 用同一个

**内容**

- [ ] 去掉全部 `PREVIEW`
- [ ] Lab / Media / Photos 换成真实内容（清掉 `example.com`）
- [ ] 确认 `images.kohsruhe.com` 可用，40 多张正文图片能加载
- [ ] Footprints 无地图形态能真正看到地点
- [ ] 核对 Memos 实例的公开可见性

**基础能力**

- [ ] `SITE_URL` 设为正式域名
- [ ] canonical + OG / Twitter 标签
- [ ] `robots.txt`、`404.html` + `not_found_handling: "404-page"`
- [ ] 夜间模式持久化
- [ ] Mermaid 夜间连线颜色

**运行**

- [ ] 书签刷新与构建解耦
- [ ] Mermaid 渲染不再依赖构建期浏览器
- [ ] 最小 CI（类型检查 + 构建 + 测试 + 部署）

**CRT 扩展前（非上线阻塞）**

- [ ] 决定 CRT 是首页装置还是全站常驻（涉及 ADR-005）
- [ ] 留出频道锚点（`/#term`、`/#live`）
- [ ] CRT 内容（问答、示例问题、彩蛋）移到 `content/` 并加构建校验
- [ ] 决定 CRT 里的内容是否允许没有非 CRT 入口
- [ ] 彩蛋与"公开范围可验证"的边界写进决策记录
- [ ] 手机上的 FULL 模式做一次专项检查

---

## 附录 A：旧站文章 → 新站 301 映射

旧站路径统一为 `https://www.kohsruhe.com/zh/YYYY/MM/slug/`，新站为 `https://www.kohsruhe.com/blog/slug`。下表按旧站时间倒序，**16 条 slug 发生变化**（13 篇周报 + 3 篇改名）。

| 旧站路径 | 新站路径 |
|---|---|
| `/zh/2026/10/inflation-beyond-money/` | `/blog/inflation-beyond-money` |
| `/zh/2026/09/autosar-bsw-uml-model/` | `/blog/autosar-bsw-uml-model` |
| `/zh/2026/09/weekly-review-260911/` | `/blog/weekly-13` |
| `/zh/2026/09/how-to-read-autosar-specifications/` | `/blog/how-to-read-autosar-specifications` |
| `/zh/2026/09/travel-map-on-about/` | `/blog/travel-map-on-about` |
| `/zh/2026/08/weekly-review-260828/` | `/blog/weekly-12` |
| `/zh/2026/08/home-networking/` | `/blog/home-networking` |
| `/zh/2026/08/from-cusdis-to-remark42/` | `/blog/cusdis-to-remark42` |
| `/zh/2026/06/from-phone-to-ai-native-device/` | `/blog/from-phone-to-ai-native-device` |
| `/zh/2026/06/ai-blog-question-challenge/` | `/blog/ai-blog-question-challenge` |
| `/zh/2026/05/understanding-llms/` | `/blog/llm-first-principles` |
| `/zh/2026/05/why-your-ai-first-strategy-is-probably-wrong/` | `/blog/why-your-ai-first-strategy-is-probably-wrong` |
| `/zh/2026/05/from-working-code-to-predictable-systems/` | `/blog/embedded-predictability` |
| `/zh/2026/05/the-20-software-engineering-laws/` | `/blog/the-20-software-engineering-laws` |
| `/zh/2026/05/cheat-sheet/` | `/blog/cheat-sheet` |
| `/zh/2026/03/weekly-review-260323/` | `/blog/weekly-11` |
| `/zh/2026/03/weekly-review-260306/` | `/blog/weekly-10` |
| `/zh/2026/02/weekly-review-260227/` | `/blog/weekly-9` |
| `/zh/2024/10/weekly-review-241013/` | `/blog/weekly-8` |
| `/zh/2024/10/hulunbuir-in-autumn/` | `/blog/hulunbuir-in-autumn` |
| `/zh/2024/09/weekly-review-240922/` | `/blog/weekly-7` |
| `/zh/2024/09/weekly-review-240916/` | `/blog/weekly-6` |
| `/zh/2024/09/embedded-roadmap/` | `/blog/embedded-roadmap` |
| `/zh/2024/09/weekly-review-240908/` | `/blog/weekly-5` |
| `/zh/2024/09/weekly-review-240901/` | `/blog/weekly-4` |
| `/zh/2024/08/a16z-ai-canon/` | `/blog/a16z-ai-canon` |
| `/zh/2023/08/weekly-review-230806/` | `/blog/weekly-3` |
| `/zh/2023/07/weekly-review-230723/` | `/blog/weekly-2` |
| `/zh/2023/07/git-info-in-shell-prompt/` | `/blog/git-info-in-shell-prompt` |
| `/zh/2023/07/weekly-review-230716/` | `/blog/weekly-1` |
| `/zh/2023/03/chatgpt-api-python/` | `/blog/chatgpt-api-python` |

映射依据：旧站 URL 中的年月 + slug，与新站 front matter 的 `date` / `slug` / 标题逐条对照；4 篇 slug 变化较大的（`weekly-5`、`cusdis-to-remark42`、`llm-first-principles`、`embedded-predictability`）用日期和标题二次确认。**部署前请再核对一遍周报编号是否与你的记忆一致。**

---

## 附录 B：未验证与待确认

**未验证**

- 生产 Worker / KV 行为、Memos 实例可达性与公开可见性、高德代理。
- 真实浏览器下的长时间交互（CRT 旋钮、搜索面板、图片查看器、滚动恢复）。
- 手机上 CRT 的 FULL 模式、TRACE 折线这几条视觉判断来自样式数值与组件结构，标注了"需渲染确认"。

**待你确认**

- `/en/*` 41 个地址的去向（英文版不迁移是既定决策，但地址不能悬空）。
- README"首批 5 篇的链接不变"原本想表达什么（当前 slug 与路径都变了）。
- 是否需要评论：站内有一篇专门写评论系统迁移的文章，但新站没有评论。对"自己记录为主"的定位，不做评论是合理选择，建议写进决策记录，避免以后反复。
- CRT 的扩展方向与边界：是否常驻外壳、频道是否进 URL、CRT 内容是否允许只存在于 CRT、彩蛋是否进搜索索引。这几项决定会影响后续所有扩展，建议在动手前写进决策记录。
