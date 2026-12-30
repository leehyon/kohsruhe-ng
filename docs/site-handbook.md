# Kohsruhe

Kohsruhe 的首页预览由 Vue 3 + Vite SSG 构建。五城 TRACE 保留原轨迹，末站为 Shanghai；首页标题标示 Putuo, Shanghai。

## 本地运行

固定使用 Node.js 24.20.0（见 [`.nvmrc`](../.nvmrc)）及随 Node 提供的 npm；CI 基准系统为 Ubuntu 24.04（Noble），并从同一份 `.nvmrc` 读取 Node 版本。在干净检出的仓库中按顺序执行：

```shell
npm ci
npx playwright install --with-deps chromium
sudo apt-get update
sudo apt-get install -y fonts-noto-cjk=1:20230817+repack1-3
fc-match -f '%{family}\n' 'Noto Sans CJK SC'
npm run build
npm run dev
```

`npm ci` 按 `package-lock.json` 安装依赖。`npx playwright install --with-deps chromium` 从已安装的 Playwright 1.58.2 安装配套 Chromium 及 Linux 系统依赖，不使用系统 Chrome 或 latest 浏览器。中文字体采用 Noble 的 `fonts-noto-cjk=1:20230817+repack1-3`，上面的包版本与 `fc-match` 应实际匹配到 `Noto Sans CJK SC`；需要图形界面的开发预览再运行 `npm run dev`。

使用 `npm run build` 执行类型检查并预渲染首页、栏目和公开文章。普通构建只读取当前工作树中的静态书签快照 [`src/bookmarks-data.ts`](../src/bookmarks-data.ts)，不请求书签上游，也不改写源码。运行 `npm run preview` 可在本机查看 `dist` 里的构建产物；`dist` 可直接用作 Cloudflare Workers + Static Assets 的静态资产目录。`wrangler.jsonc` 只把 `/api/*` 和 `/_AMapService/*` 交给 Worker 脚本，静态资源不经脚本；`not_found_handling` 设为 `404-page`，将无 JS 的 [`public/404.html`](../public/404.html) 作为普通静态路由缺失时的 404 响应，不启用 SPA 回退，也不重定向首页。

**Cloudflare 资源现状（2026-12-24 实测）：** Worker `kohsruhe` 已部署，`kohsruhe.com` 与 `www.kohsruhe.com` 已绑定到该 Worker；`MOMENTS_KV`（id `6cd928ebae5b47f2a54f94441e605b79`）已绑定，`/api/moments` 返回快照；`not_found_handling: "404-page"` 生效，未知页面与未知 `/api/*` 返回 404。构建已提供 `VITE_AMAP_KEY`，`AMAP_SECURITY_JSCODE` 已作为 Worker secret 配置（`/_AMapService` 未返回 503）。未验证：Cron `0 19 * * *` 是否实际触发、`MEMOS_TOKEN` 与 `MOMENTS_SYNC_TOKEN` 是否已设置、线上地图实际渲染、KV 快照年龄。旧站 URL 不做映射，直接 404（见 [DR-006](decisions/kohsruhe-decision-records.md#dr-006--切换到正式域名不做旧站-url-映射)）。

构建期站点来源统一由 `SITE_URL` 提供：HTML 预渲染的 canonical、`og:title` / `og:url` / `og:image` / `og:description`，以及 `/rss.xml` 和 `/sitemap.xml` 都使用同一份来源与校验。普通 `npm run build` 未设置时默认 `http://127.0.0.1:4173`；发布构建使用 `npm run build:release`，必须显式提供合法的 `SITE_URL`，缺失或非法时在构建开始前失败并指出原因，不回退到本机默认值。显式值只能包含协议、主机和可选端口，带路径、查询、锚点、凭据或使用非 HTTP(S) 协议等非法值会使构建失败并指出 `SITE_URL`。发布来源不从浏览器地址或请求 `Host` 推断，也不使用第二个域名环境变量。canonical 与 `og:url` 使用页面公开路径，不带查询或锚点，About 锚点仍归到 `/`；`og:image` 复用同源绝对 `/avatar.webp`。这些元数据在预渲染 HTML 中直接输出，浏览器标题动效中的 `SIGNAL LOST` / `REACQUIRED` 不会进入分享标题。

验证 Cloudflare 静态资源与 Worker 路由的实际状态码和 Content-Type 时，请在本地运行 Wrangler（例如 `npx wrangler dev --local --ip 127.0.0.1 --port 8787 --persist-to /tmp/kohsruhe-wrangler`），不要用 `npm run preview` 的状态码代替 Cloudflare 路由验证；该本地验证不需要真实 KV、Memos 或 Cloudflare 凭据。预期已知静态页返回 `200`，未知页面与不存在的文章返回 `404` + HTML（`404.html`），未知 `/api/*` 返回 `404` + JSON，本地空 KV 的 `/api/moments` 返回 `503` + JSON。

推送 `dev` 时由 Deploy workflow（`.github/workflows/deploy.yml`）在发布构建前运行 `npm run bookmarks:refresh`：该命令从 [kohsmemo-summary](https://github.com/leehyon/kohsmemo-summary/blob/main/latest.json) 拉取 `latest.json`，沿用上游顺序并最多选取前 20 条，校验通过后才原子替换工作树中的 `src/bookmarks-data.ts`；请求失败、HTTP 非成功、响应不是有效 JSON、选中记录校验失败或写入失败时会明确报错并以非零状态退出，不会清空或覆盖上次有效快照。该命令需要网络连接。刷新结果只用于本次发布构建，**不提交到仓库**，所以仓库历史里没有书签快照变更；刷新失败时 workflow 记录 warning 并继续发布，改用仓库中已提交的快照。维护者仍可在本地显式运行该命令查看 diff，但仓库里的快照不再随上游自动更新，线上书签可能与仓库快照不一致。

开发和构建时，Playwright 使用上述本地 Chromium 排版 Mermaid 图；构建环境也需要安装配套 Chromium 和中文字体。先在原始内容上完成 `npm run build`，再运行 `npm test`，验证预渲染、频道切换、CRT 电源、昼夜、搜索及不同屏幕宽度下的导航。发布 workflow 只构建和部署，不再运行测试，回归需要在本机执行。

夜间模式的暖炭灰色板仅用于中间内容窗口，交互高亮仍用原来的黄色；顶栏、外侧地图与 CRT 保留原有配色。

## 写 Blog

在 [content/blog](../content/blog) 下每篇建一个 `.md` 文件。例如：

```markdown
---
slug: first-note
title: 第一篇笔记
date: 2026-12-20
tags: [coding, design]
excerpt: 在这里写一段独立的摘要。
status: draft
---

这里写正文。可以使用 **Markdown**。
```

- 所有文件必须声明唯一 `slug`（小写英文字母、数字，单个连字符分隔）和 `status`（`public`、`private`、`draft`）。只有 `public` 发布。发布后保留 `slug`，改标题、文件名或日期不会改变 `/blog/first-note`。
- 公开文章必须有标题、真实日历日期 `YYYY-MM-DD`、字符串标签数组（可为 `[]`）、摘要和正文。Blog 按年份归档、按现有标签浏览，不再设置 `Weekly` / `Essays` / `Notes` 固定分类，也不需要把旧分类补成同名标签；标签为空时文章仍按年份出现在归档中。日期用于倒序排列，不是定时发布开关；同日按 slug 升序。原始 HTML 不执行。
- Blog 图片优先使用 R2：正文可直接写 `![说明](https://images.kohsruhe.com/blog/chart.webp)`。构建不下载外链图片，只接受该域名的 HTTPS 图片地址。
- 本地图片统一放在 [`content/blog/images/`](../content/blog/images)，不按文章分目录。正文写 `![说明](images/chart.png)`，多篇可以引用同一个文件。文件名允许英文字母、数字、`_`、`-`，扩展名支持 png、jpg、jpeg、webp、gif 或 avif。只有被公开文章引用的本地图片会发布，缺图会中止构建。
- `private` 和 `draft` 只控制站点输出，**不能保护公开 Git 仓库中的源码和历史**。不要把私密材料提交到公开仓库，也不要把文章附件放进会直接复制的 `public/`。撤回已发布内容需要重新构建和部署。

## 阅读与订阅

- Blog 归档和标签页默认显示两行标签，点击 `More` 可展开全部标签；当前标签始终可见。关闭 JavaScript 时直接显示全部标签。
- `/blog` 按年份归档，标签有独立静态页。博客沿用各栏目共享的窗口宽度和内容留白；宽屏限制正文行长，窄屏充分利用可用宽度。正文标题来自 front matter，建议从 `##` 开始分节。TREE 由 Markdown 标题自动生成，空间足够时置于正文右侧并与正文起点平齐；空间不足时移到标题下、正文前，不挤占正文宽度。启用 JavaScript 时显示阅读进度：双栏时在 TREE 下方，单栏时在右下角。支持脚注、代码块、表格、引用、图片与上下篇链接；无需 JavaScript 即可阅读。
- 单反引号标记行内代码。三反引号代码块注明语言（如 `yaml`、`html`、`cpp`）后，构建时进行语法高亮；未知语言按纯文本显示，未注明时标为 `Text`。长行在块内横向滚动；启用 JavaScript 时可复制完整代码。
- Markdown 表格只保留单元格边线；宽表格可在表格内横向滚动，不撑宽整页。
- 直接写 `mermaid` 代码块，语言名后可选填图片替代文本。开发预览和构建自动使用官方 `default` 主题生成透明背景的 SVG，底色随正文切换，不需要维护单独的图文件；关闭 JavaScript 仍可阅读。语法错误会中止构建并指出文章和图号。

  ```mermaid
  flowchart LR
    A[写 Markdown] --> B[预览图表]
  ```

- 旧站 `content/posts` 中 31 篇公开中文文章和周报已迁移，保留原日期和标签；当前正文地址统一为 `/blog/<slug>`，不再沿用旧站路径。旧站草稿和英文版不迁移。Hugo 相册改用 Markdown 图片，Mermaid 源码保留在正文中；旧站开篇音乐不迁移，非本站域名的插图改为链接。
- `/rss.xml` 只包含公开 Blog 文章的摘要订阅，不含其他栏目、Memos 或 LIVE；栏目页与标签页只出现在 `/sitemap.xml`，后者同时列出静态栏目和文章。两者与页面分享元数据共用构建期的 `SITE_URL`：普通 `npm run build` 默认 `http://127.0.0.1:4173`，对外部署必须用 `SITE_URL=https://kohsruhe.com npm run build:release` 显式提供实际站点来源（仅协议、主机和可选端口）；缺失或非法时发布构建会直接失败。不要直接发布带本地地址的构建产物。

## 评论系统

评论仅出现在 Blog 正文页（`/blog/:slug`），由 NAS 自托管并经 Cloudflare Tunnel 暴露的 Remark42（`https://comments.kohsruhe.com`，`site_id=kohsruhe`）提供，背景见 [DR-009](decisions/kohsruhe-decision-records.md#dr-009--评论系统复用-nas-上的-remark42)。预渲染 HTML 只包含指向评论子域的 `preconnect` 与 `data-remark-id="blog/<slug>"`，不包含 `/web/embed.mjs`；线程 `url` 固定为 `https://kohsruhe.com/blog/<slug>`。接近评论区时页面才用公开 `GET /api/v1/find` 读取并渲染只读列表，点击 `Write a comment` 后才动态加载 `/web/embed.mjs` 并挂载嵌入 iframe。嵌入以 Remark42 的 `inited` 消息确认就绪，12 秒超时或加载失败时在 `.comments-status` 显示说明与 `Try again`；跨域 iframe 内部后续渲染错误无法从父页面可靠读取。

- **缓存与 purge：** Cloudflare Cache Rule 只缓存 `https://comments.kohsruhe.com/web/*`（边缘 TTL 1 小时、浏览器 TTL 2 小时，响应为 `cache-control: max-age=7200`；缓存键保留查询串），`/api/*` 不进边缘缓存。`/web/*` 下的错误响应同样会被缓存；实例升级、故障恢复或修改 `ALLOWED_HOSTS` 后需手动 purge 受影响的 `/web/*` 缓存（缓存键含查询串；`iframe.html` 实际请求带有 `host`、`site_id`、`url` 等参数，应按实际缓存 URL 或整个 `/web/*` 范围清理）。嵌入脚本失败重试会给 `/web/embed.mjs` 加 `?retry=N`，以绕开浏览器已缓存的失败模块。
- **`frame-ancestors`：** 嵌入页 CSP 的 `frame-ancestors` 由实例环境变量 `ALLOWED_HOSTS` 生成，只放行列表内的主机。当前线上为 `kohsruhe.com,comments.kohsruhe.com,localhost,www.kohsruhe.com`，裸域与 `www.kohsruhe.com` 都可嵌入；若只列出裸域，`https://www.kohsruhe.com` 会被拦截。修改后需在 NAS 用 `docker compose up -d` 重建容器并 purge 缓存，再用 `curl -s -o /dev/null -D - 'https://comments.kohsruhe.com/web/iframe.html?site_id=kohsruhe' | grep -i content-security-policy` 验证（未先 purge 时可加一次性查询串绕过缓存查看）。
- **本地预览：** `frame-ancestors` 中的 `localhost` 未带端口，按 HTTP 默认端口匹配，因此本地预览嵌入需通过 `http://localhost` 的默认端口访问（例如 `npm run preview -- --port 80` 后打开 `http://localhost/blog/<slug>`）；`http://localhost:4173` 与 `http://127.0.0.1` 都会被拦截。站内只读评论区不受影响。
- **只读冒烟：** `node scripts/comments-smoke.mjs https://www.kohsruhe.com https://kohsruhe.com` 对每个来源检查文章 HTML（含 `preconnect` 与 `data-remark-id`、不含 `embed.mjs`）、`/api/v1/find` 返回 200 JSON、`/web/embed.mjs` 返回 200 且 `cf-cache-status: HIT`（冷缓存会再请求一次）。脚本只发 GET，不登录、不提交评论、不写入任何数据，也不属于 `npm test`。

## 管理 Photos

在 `content/photos` 里每个主题写一份 YAML，例如一次出游、一次街拍或持续更新的系列。首次添加相册时需要创建 `content/photos` 目录，并在使用本地图片时创建 `content/photos/images` 目录。文件名（小写英文字母、数字、单连字符分隔）决定永久链接，例如 `karlsruhe.yaml` 对应 `/photos/karlsruhe`。相册按文件名排序，照片按 YAML 顺序展示，第一张是封面。

下面的 YAML 只是文档示例，用来说明格式，不代表站点当前有已发布相册；当前站点没有已发布相册。

```yaml
title: 卡尔苏厄街头
description: 午后的街道，雨里的电车站。
status: public
photos:
  - file: /photos/karlsruhe-afternoon.svg
    caption: 卡尔苏厄的午后
    tags: [街拍, 风景]
  - file: https://images.kohsruhe.com/photos/tram.webp
    caption: 雨天里的电车站
    tags: [街拍]
```

- `description` 为可选的主题介绍，显示在相册标题下方，支持多行纯文本。换封面只需将目标照片移到 `photos` 第一项。
- 每张照片只填 `file`、`caption` 和 `tags`。`file` 自动识别本地路径（`/photos/文件名`，对应 `content/photos/images/`）和 R2 地址（`https://images.kohsruhe.com/`）。浏览器加载图片后自动读取尺寸。
- 本地图片统一放在 `content/photos/images/`，不按相册分目录；多张照片或不同相册可以引用同一个文件。只有被 `public` 相册引用的本地图片才会发布，并保留 `/photos/文件名` 地址；未被引用的文件不会进入构建产物，缺图会中止构建。R2 图片继续使用原 HTTPS 地址，不下载或代理。
- 若 `content/photos` 目录不存在或其中没有 YAML，站点视为暂无相册：仍生成 `/photos` 栏目页并显示 `0 albums` / `No albums yet.`，不生成相册页、标签页、图片附件或对应的 Sitemap 条目，但 `/photos` 仍保留在 Sitemap 中；其他目录错误、无效 YAML 或公开相册缺图仍会中止构建。
- 每张照片独立填写 `tags`，无标签写 `[]`。无需维护分类清单；例如加入 `人像` 后，构建会自动生成跨主题的人像页，重复标签只计一次。
- `status` 为相册级别。只有 `public` 进入站点、标签统计和 Sitemap，`draft`、`private` 不输出相册内容。`draft` 和 `private` 只控制站点输出，**不能保护公开 Git 仓库中的源码和历史，也不能保护公开的 R2 地址或外部对象 URL**。不要把私密材料提交到公开仓库，也不要把相册图片放进会被整目录复制的 `public/`。

## 管理 Media 与 Lab

Media 的四种类型分别维护在 `content/media/books.yaml`、`movies.yaml`、`series.yaml` 和 `games.yaml`，每个文件是顶层 YAML 列表；空列表写 `[]`。Lab 项目在 `content/lab/projects.yaml` 按分组维护，顶层是“分组名 → 项目列表”的映射；空分组写 `[]`，完全为空时写 `{}`。页面按文件中的分组与条目顺序展示，字段顺序不限。YAML 中只放作者愿意公开的内容。

Media 每条记录至少包含 `id` 与 `title`，最小示例：

```yaml
# content/media/books.yaml
- id: example-book
  title: Example Book
```

更多字段示例：

```yaml
# content/media/games.yaml
- id: original-game
  title: 游戏名
  originalTitle: Original Game
  releaseYear: 2024
  status: in_progress
  startedAt: 2026-01-02
  rating: 5
  review: |
    第一行短评。
    第二行短评。
  genres: [rpg, open-world]
  cover: https://images.kohsruhe.com/media/example.webp
  url: https://example.org/game
  developer: 工作室
  platform: PC
  playtimeHours: 12.5
  completion: main_story
```

```yaml
# content/lab/projects.yaml
Tools:
  - name: 项目名
    desc: 一句话说明。
    link: https://example.org/project
```

- `id` 必填，按 `originalTitle` 写成 kebab-case；无原名时使用 `title`，非拉丁文字使用英文标题或罗马字转写。按季记录时加 `-s01`、`-s02` 等后缀（如 `signal-s01`）。ID 只允许小写英文字母、数字和单个连字符，需在四个文件之间唯一，发布后不随标题修改。
- Media 通用字段：`title` 必填且非空。可选 `originalTitle`、`releaseYear`（四位整数）、`status`、`startedAt`、`completedAt`、`rating`（1～5 的整数）、`review`（纯文本，支持 YAML 多行写法）、`genres`（元素非空且不重复的字符串数组，可为 `[]`）、`cover`（仅 `https://images.kohsruhe.com/` 下的完整图片 URL）、`url`（HTTP(S) 链接）。`cover` 只在 Gallery 视图中懒加载，List 视图和构建过程都不请求封面；`url` 不展示，也不请求。
- `status` 统一为 `wishlist` / `in_progress` / `completed` / `on_hold` / `dropped`；省略表示未知，不自动补状态。`startedAt` 使用 `YYYY-MM-DD`，`completedAt` 支持 `YYYY-MM` 或 `YYYY-MM-DD`，且只能在 `status: completed` 时填写。两者都填写时，完成日期不能早于开始日期；仅填写完成月份时按月份比较。已完成但忘记日期时可以只写 `status: completed`。
- 类型专属字段均可省略：Book 有 `author`、`translator`、`format`（`physical` / `ebook` / `audiobook`）、`progress`（0～100 的整数百分比）、`isbn`（字符串）；Movie 有 `director`、`platform`，不支持 `rewatchCount`；Series 有 `language`（非空文本，记录但不展示）、`season`（正整数或 `whole`，一条记录对应一季，无分季用 `whole`，未知则省略）、`episode`、`totalEpisodes`（正整数，两者都有时 `episode` 不超 `totalEpisodes`）、`platform`；Game 有 `developer`、`platform`（仅 `XSX` / `NS2` / `PS5` / `PC`）、`playtimeHours`（非负有限数字）、`completion`（`main_story` / `full_completion` / `all_achievements` / `personal_goal`）。`completion` 独立于 `status`。
- 列表中 Status 展示状态和完成日期，日期使用 `<time datetime>`，不做时区转换；Rating 独立展示为 `4/5`，并提供读屏文本。桌面的 Review 位于最后一列，宽度不超过表格的三分之一；画廊短评位于标题下方。短评保留纯文本换行，不解析 Markdown 或 HTML，也不截断。窄屏的列表和画廊只使用 `title` 作为标题，不显示发行年份、原名或短评；列表也不显示作者、导演、语言或游戏平台，标题、状态和评分并排显示。`startedAt`、`genres`、`url` 不展示。
- Media 默认以 List 表格展示；只要四类中任一记录配置了 `cover`，分类导航旁就显示 List / Gallery 切换，并在四类中都保留。`?view=gallery` 打开画廊，List 省略 `view`，缺失或无效的 `view` 按 List 渲染。切换分类保留当前视图，切换视图保留当前 `type`；两种切换都在同页用 `replace`，不主动回到页顶。四类都没有封面时不显示切换，带 `view=gallery` 的地址回落为列表。桌面的原名（`originalTitle`）以小字显示在标题下方。
- Game 桌面列表依次为 Title／On／Status／Rating／Review。开发商（`developer`）不展示；完成日期放在 Status 列。On 列只接受 `XSX`、`NS2`、`PS5`、`PC`，并按填写值显示。
- Gallery 用响应式网格列出当前分类的全部记录（不只列有封面的记录），每张卡沿用列表的标题、状态、完成日期、评分和纯文本短评规则。封面只在 Gallery 中渲染，懒加载并统一预留 2:3 区域、以 `contain` 完整显示、`alt` 为空；未配置或加载失败时在同一尺寸内显示占位，不显示破图，也不反复重试。填写 `cover` 前请先确认图片已获公开发布许可并已上传到 `https://images.kohsruhe.com/` 指定域名，再把完整 HTTPS 地址写入 YAML；构建只校验地址，不下载、不代传、不自动找图，也不要热链其他站点。当前公开的 Media YAML 尚未填写 `cover`，因此站点目前不显示 List / Gallery 切换，`/media?view=gallery` 按 List 显示。
- Lab 每项必填非空的 `name` 和 `desc`；`link` 可选，填写时必须是 `http(s)` 地址。
- 构建复用现有 `yaml` 依赖读取上述文件并拒绝未知字段、无效值、非法日期/状态组合和重复 `id`；语法或字段错误会中止构建，并指出文件与条目，重复 `id` 还会指出首次定义位置，例如 `media/movies.yaml: entry 1: duplicate id shared-id (first defined at media/books.yaml: entry 1)`。Media 文件缺失也会报错指出文件。

## Memos

Memos 由同源 `GET /api/moments` 提供。生产只读 Workers KV 的最新公开快照，不会因访客访问而请求 Memos。本地 `npm run dev` 和 `npm run preview` 仍直读 Memos，复用生产同步的发布规则（见 [ADR-002](decisions/kohsruhe-decision-records.md)）。

发布条件：顶层速记、`visibility == "PUBLIC"`、带发布标签 `post`（在 `wrangler.jsonc` 的 `vars.MEMOS_PUBLISH_TAG` 配置，代码默认值同为 `post`）。回复和非公开速记即使带标签也不会返回；返回文本会去掉发布标签本身。

本地读取 Memos 需要把配置写到仓库外，`node scripts/memos-fetch.mjs` 和 vite 中间件都会读它：

```shell
mkdir -p ~/.config/kohsruhe && chmod 700 ~/.config/kohsruhe
printf 'MEMOS_TOKEN=你的个人访问令牌\n' > ~/.config/kohsruhe/memos.env
chmod 600 ~/.config/kohsruhe/memos.env
node scripts/memos-fetch.mjs
```

`MEMOS_BASE_URL`（默认实例地址）、`MEMOS_PUBLISH_TAG`（发布标签，默认 `post`，与 `wrangler.jsonc` 的 `vars.MEMOS_PUBLISH_TAG` 一致）、`MEMOS_PAGE_SIZE`（默认 50）可选；`MEMOS_ENV_FILE` 可指向其他文件；环境变量优先于文件。没有 token 时以匿名方式访问，是否可读由 Memos 实例决定。

脚本、dev 中间件和 Worker 用同一份规则；`scripts/memos-fetch.mjs` 打印命中的记录和诊断信息（公开但没标签、带标签但不公开）。

### 生产部署与手动同步

1. 登录目标 Cloudflare 账户后，运行 `SITE_URL=https://kohsruhe.com npm run build:release` 和 `npx wrangler deploy`。首次部署时 Wrangler 可以为 `MOMENTS_KV` 创建命名空间并回填 ID；如已有专用于 Memos 的命名空间，可在 `wrangler.jsonc` 的对应绑定中填写它的 `id`。
2. 如果 Memos 不允许匿名读取公开记录，用 `npx wrangler secret put MEMOS_TOKEN` 设置上游令牌。用 `npx wrangler secret put MOMENTS_SYNC_TOKEN` 设置独立的随机手动同步密钥（如用 `openssl rand -hex 32` 生成）。未设置时，手动入口关闭；两个密钥都不要写入仓库。启用 Footprints 时，另用 `npx wrangler secret put AMAP_SECURITY_JSCODE` 设置高德安全密钥，并在构建时设置公开的 `VITE_AMAP_KEY`（见“About 与 Footprints”）。
3. 首次部署后手动同步一次，不必等到北京时间次日 `03:00`。在 Bash 中运行以下命令，将 `WORKER_URL` 设为实际部署地址（不带结尾 `/`）：

   ```bash
   read -rsp 'Memos sync token: ' sync_token
   printf '\n'
   printf 'Authorization: Bearer %s\n' "$sync_token" |
     curl --fail-with-body --silent --show-error --request POST --header @- "$WORKER_URL/api/moments/sync"
   unset sync_token
   ```

   成功返回 `syncedAt` 和 `count`。等 KV 更新传播后，用 `GET /api/moments` 验证博客读取的结果；通常最多约 60 秒，包括此前读到空键的位置。与定时任务或另一次手动同步错开，避免并行覆盖。

成功同步会替换整份快照，包括空列表。同步失败不会写入，快照达到 72 小时或尚未生成时，接口返回 `503`，静态博客不受影响。撤回时先在 Memos 取消发布，再手动同步；若上游不可用，可从 Cloudflare 控制台删除 `MOMENTS_KV` 中的 `moments:published:v1`，暂停展示整个频道。更新和删除都不是立即全球可见。

#### 撤回人工验收

使用一条专门用于演练的测试记录，并保留另一条对照记录；不要拿真实公开速记做删除或改私密试验。

1. 在 Memos 准备顶层、`PUBLIC`、带发布标签的测试记录，先执行上面的手动同步命令。确认返回成功，并预留 KV 传播时间（通常最多约 60 秒，包括此前读到空键的位置）后，用 `GET /api/moments` 按 ID 确认测试记录和对照记录都已发布。
2. 回到 Memos 对测试记录执行一种撤回操作：删除、改为 `PRIVATE`，或移除发布标签 `post`（即 `MEMOS_PUBLISH_TAG` 配置的标签）。取消发布标签只影响本站是否选中该记录，**不会**把上游的 `PUBLIC` 记录改成私密；要限制上游可见性，需在 Memos 中改为 `PRIVATE` 或删除。
3. 再次执行同一手动同步命令。返回成功只表示 Worker 已写入新快照，不代表全球已撤回；等待 KV 传播后，再用 `GET /api/moments` 按 ID 复查：测试记录应消失，对照记录及其他公开记录仍在。刷新 `/memos` 复核页面展示，响应使用 `no-store`。
4. 若上游不可用或需要立即暂停整个 Memos 频道，沿用现有紧急流程：在 Cloudflare 控制台删除 `MOMENTS_KV` 中的 `moments:published:v1`，等待 KV 传播后复查 `GET /api/moments` 返回 `503`；不新增接口或旁路机制。

## 预览范围

- 首页标题每 5.2 秒轮换一组文案，共用的词始终保留，每次改口都先划掉原词，再解码新词。点击或按 Enter 可换句；悬停、聚焦、移出视口或切到后台时暂停轮换，开启减少动态效果时只手动切换。动效改编自 pseudoyuOS 的 MachineHome（[MIT 许可](../public/pseudoyuOS-LICENSE.txt)）。
- 栏目导航留在 40px 顶栏左侧；窗口变窄时从右往左把放不下的栏目移入最右侧的图标抽屉（可访问名称 `Channels`，`<details>` / `<summary>`，禁用 JavaScript 时也能展开；当前栏目高亮，按 Esc、选择栏目或切换路由后关闭）；≤620px 时左侧不再显示频道链接，全部栏目都在右侧抽屉中。不再使用 `More` 溢出菜单。`DAY` / `NIGHT` 按钮切换时宽度不变。窄屏不显示状态栏时钟，页脚只注明本地时间来自访客设备。
- 标签页隐藏时，头像切换为灰色取景框，标题显示 `SIGNAL LOST`。返回时立即恢复头像，显示 `REACQUIRED` 两秒后恢复页面标题；站内跳转则立即显示新标题。
- 首页切换为单列时，简介使用整行宽度并自然换行，TRACE 与 CRT 等宽。
- 鼠标悬停或用 Tab 聚焦导航、标题、文章或 CRT 控件时，黄色四角框跟随目标。触屏点按不显示取景框，开启减少动态效果时直接定位。取景框改编自同一许可下的 MachineLayer 和 machine.css。
- 首页在 hero 下方展示最近 8 篇公开文章（Latest posts）。About 借鉴 pseudoyuOS 的 Whoami 区块，常驻在最新文章之后，包含站点简介和可选的 Footprints 地图（未配置高德时整个区块隐藏）；导航与全局搜索跳到 `/#whoami`，不替换最新文章。Blog、Memos、Photos、Media、Bookmarks 和 Lab 是独立页面（`/blog`、`/memos`、`/photos`、`/media`、`/bookmarks`、`/lab`）。Blog 列出全部公开文章，和首页共用 `/blog/:slug` 静态正文链接。Back to Blog 返回列表并恢复原条目焦点。状态栏时钟（宽屏可见）与本地时间来自访客设备。
- About 档案卡的 `True name` 默认遮挡，长按或用键盘激活后显示 `ACCESS DENIED`；页面不保存真实姓名。`Aliases` 显示别名 `x1A · Koh`。`Mail` 为可点击的邮箱地址。头像周边为 CCTV 监控叠加信息（`CCTV · CAM 04`、闪烁的 `REC`、`SUBJECT 01`）。头像进入视口或点击/键盘激活后播放扫描线并显示人脸识别锁定框（四角框线、`FACE MATCH · x1A` 与 `CONF 98.7%`），每次点击都会重播；开启减少动态效果时锁定框静态显示。
- 状态栏右侧的 `CTRL K >#` 按钮（或页面任意位置的 `/`、`Ctrl+K` / `⌘K`）打开一个全局搜索面板，样式改编自 pseudoyuOS 的 `⌘K` 面板（同一 MIT 许可）。面板独立打开，不继承 TERM 的查询；首次打开时按需通过同源请求加载带内容哈希的公开文章全文索引，避免跨版本复用旧索引；加载成功后在当前页面复用。浏览器内匹配栏目名（含中文别名）、年份和文章编号快捷匹配、文章标题/摘要/标签（与 TERM 共用同一规则：去除首尾空白、忽略大小写、子串匹配）、仅出现在正文中的词，以及静态书签的标题、来源和摘要；结果按栏目 → 文章元数据 → 仅正文 → 书签排列，同一文章只出现一次。索引加载失败时仍可搜索栏目、文章元数据和书签；关闭再打开会重新请求索引，不自动循环重试。方向键选择、Enter 打开、Esc 或点背景关闭并把焦点还给打开前的元素；Tab 只在面板内循环。搜索打开时，按键和滑动不会切换或关闭下方的照片。面板不索引 Memos 正文或 LIVE 内容，也不改变 CRT 状态。
- 原生滚动条已隐藏（`scrollbar-width: none`），滚动方式不变（滚轮、键盘、触摸）；窗口右边缘的街道地图空隙里画一把刻度尺：每 5% 一个刻度，首页各区块（hero、Latest posts、About）各有一道横线，屏幕正在读的那一道为黄色，上下两条横线标出当前视口覆盖的页面范围。刻度尺只作指示，`pointer-events: none`；窗口右侧没有地图边距时（手机，≤620px）不显示。改编自同一许可下的 motion.ts（reticle）和 machine.css。
- CRT 只在首页挂载，由首页负责创建和卸载；进入其他栏目或文章页时不渲染 CRT、不请求 LIVE，也不注册相关全局键盘事件。首页内切换到 `/#whoami` 等锚点不重新挂载，离开后再返回按首页初始化从 TERM 待机开始；全局搜索、主题和导航由 SiteShell 跨页提供。
- CRT 有两个频道：`01 TERM` 和 `02 LIVE`。首次进入首页或重新开机都回到 TERM 待机画面；保留亮点展开为横线的开机效果，开启减少动态效果时直接显示。换台只改变屏内内容，不跳页。
- CRT 底部的 `TERM`、`LIVE`、`FULL` 和 `PWR` 共用相同尺寸和按压反馈。暗红色 `PWR` 与当前频道键在开机时略微压低，亮起琥珀色指示灯。
- `FULL` 放大当前频道，隐藏机壳和旋钮，聚焦 TERM 输入框或 LIVE 时间线。按 `Esc` 或点右下角的 `esc` 回到原位。
- TERM 借鉴 [pseudoyuOS 的频道与终端设计](https://github.com/pseudoyu/pseudoyuOS/blob/28ee5a198ff7b74b6fc722b33296798f19bf789b/src/components/MachineCrt.vue#L786-L807)。点击示例问题，或在 `>_` 后输入并回车。`help` 查看帮助（提示还有未列出的命令）、`about` 了解本站、`archive` 浏览档案、`clear` / `exit` 回到待机；隐藏命令 `origin`（或 `hometown`、`老家`、`故乡`等）显示老家坐标彩蛋，并给出跳转到 `/#whoami` 足迹地图并定位到该坐标的链接。其余输入按关键词匹配公开文章标题、摘要和标签，与全局搜索共用同一匹配规则（去除首尾空白、忽略大小写、子串匹配）；支持「写过哪些智能家居文章？」等固定问法。无法回答或没有匹配时留在 TERM 内提示换关键词或调整旋钮，不打开全局搜索、不加载文章全文索引，也不向外部服务发送查询。所有处理都在浏览器本地完成，不调用模型。
- `TERM` 档案只检索 Blog；关键词只匹配公开 Blog 文章的标题、摘要和标签，不加载全文索引，也不搜索栏目、书签、Memos 或 LIVE。栏目名和别名不是每篇文章的匹配字段，只有真的出现在文章可检索内容中才命中。左旋钮选年份，右旋钮选 `ALL` 或文章数最多的 7 个标签。同篇重复标签只计一次，同频按首次出现排序；年份和标签旋钮是精确筛选，与关键词取交集，空关键词不限制文章；年份和关键词不改变标签档位。点击文章预览摘要。旋钮支持点击、轻触和方向键，Home 键恢复 `ALL`；切台或重新开机不改变筛选设定。
- 年份预留 2022–2026 年，并包含 Blog 中其他已核实的年份。整年无文章时显示旅行者号探测器与 `NO SIGNAL · 年份`；开启减少动态效果时画面静止。关键词、年份或标签没有匹配时显示普通的无结果提示。列表隐藏滚动条，仍可用滚轮或触屏滚动。
- `TERM` 和 `LIVE` 的旋钮都按整圈 16 等分排布，每步 22.5°；正上方有一条刻度，左右各六条对称排列，底部留白。切入 `LIVE` 时，两个旋钮都从与 `TERM` 的 `ALL` 相同的刻度起步。左旋钮移向较新的动态，右旋钮移向较旧的动态；每步顺时针转一格，到第 13 格后再拧一步，指针会沿刻度逆时针转回起点，动态列表不循环。可随时手动滚动，开启减少动态效果时直接定位。
- 切入 `02 LIVE` 时浏览器才向 [Mastodon](https://ohai.social/@leehyon) 请求最近 20 条动态，只保留公开原创，排除回复和转发。首屏在本地缓存 6 小时，跨刷新复用；到期后下次切入时更新，失败保留旧内容并可重试。列表隐藏滚动条，可用滚轮、触摸或键盘浏览；内容从屏幕上缘渐隐滑出。时间为 UTC，点击时间打开原文。普通模式只显示图片数量，不请求图片；`FULL` 展开正文和链接、按需加载图片预览，并可加载更早的动态。点击图片在新标签打开原图。有内容警告或敏感标记的动态默认折叠。离开首页或切回 `TERM` 会取消尚未完成的请求，不写入缓存也不显示 `SIGNAL LOST`；再次进入 `LIVE` 时优先使用有效缓存，否则发起新请求。
- 栏目顺序：Home、Blog、Memos、Photos、Media、Bookmarks、Lab、About。Blog 按年份归档、按现有标签浏览，不再设 Weekly、Essays、Notes 固定分类；Memos 是零散笔记。取消 Threads，Now 不作为站点栏目。
- Photos 页（`/photos`）只展示主题封面、标题、张数与标签。进入主题后查看该相册；点击标签则跨主题展示匹配照片，并链接回各自的相册。照片墙为四列网格（≤1100px 三列、≤720px 单列），Crop / Whole 切换方形裁切与原比例；鼠标悬停或键盘聚焦时该张进入“取景”状态。点击或按 Enter 放大，方向键、‹ › 或触屏滑动在当前结果内切换，Esc 或点击背景关闭并把焦点还给原图。网格、取景与放大查看器改编自 pseudoyuOS 的 PhotoGrid.vue 与 App.vue（同一 MIT 许可）；当前站点暂无已发布相册，`/photos` 显示 `0 albums` / `No albums yet.`。
- Media 页（`/media`）按 Book / Movie / Series / Game 分类（暂不含 Anime）。分类是同一路由上的标签：`?type=book|movie|series|game` 用 `replace` 切换，不主动回到页顶；无效或缺失的 `type` 回落到 Book。桌面列分别为 Title／Author／Status／Rating／Review、Title／Director／Status／Rating／Review、Title／Status／Rating／Review，以及 Title／On／Status／Rating／Review。发行年份跟随标题，不作为个人完成日期。`in_progress` 对应 Reading（Book）、Watching（Movie/Series）、Playing（Game）；`completed` 显示为 Finished，Game 的 `on_hold` 显示为 Paused。状态和完成日期都缺失时，Status 显示 `—`；缺失评分同样显示 `—`。未知信息不推断，各分类计数和空状态由实际 YAML 数据生成。字段及画廊规则见“管理 Media 与 Lab”。布局改编自 pseudoyuOS 的 MediaConsumption.vue（同一 MIT 许可）。
- Bookmarks 页（`/bookmarks`）按上游顺序静态展示最近 20 条外部书签，不再按日期分组；每条显示 UTC 收录日期、标题、来源域名和 AI 生成的 TL;DR（有则完整显示）。标题链接到原文，列表末尾的 `Browse older bookmarks` 链接到旧仓库完整归档；访客浏览时不会请求 GitHub 索引。
- Lab 页（`/lab`）先给一行数字（Projects / Groups / With a link / Local，全部由列表本身统计），有项目时再按分组列出 Name / What it is / Where：有链接的条目是外链，没有的标为 `local`。项目按分组维护在 `content/lab/projects.yaml`，每项包含 `name`、`desc` 和可选的 `link`，空分组不显示；没有公开项目时 `/lab` 显示 `0 projects` 和 `No projects yet.`，不显示空表格、表头或分组。布局改编自 pseudoyuOS 的 ListProjects.vue（同一 MIT 许可）。
- 同一文档内切换栏目和文章时，[SiteShell](../src/site-shell.vue) 常驻：外围地图、状态栏、标题条、频道快捷键、页脚、全局搜索和滚动刻度尺不随页面重新挂载。全局搜索直达文章永久链接，TERM 保留屏内摘要并提供正文链接。
- Memos 页（`/memos`）按时间倒序列出 `/api/moments` 返回的真实速记，每条显示本地时间与正文；标题栏右侧显示条数（`LOADING` / `UNAVAILABLE` / `N memos`），没有数据时显示对应提示（`Loading memos…` / `No memos yet.` / `Memos unavailable.`），不再显示静态样例，也不在构建产物里放正文。API 响应使用 `no-store`，不在 KV 之外增加 HTTP 缓存。
- 每次进入 Memos 页都会重新读取公开快照；长链接自动折行，去除发布标签时保留正文的段落和缩进。若快照中有无法解析的条目，整份时间线显示 `Memos unavailable.`，不把无效数据当作空列表。切换到其他页面时从顶部开始，浏览器前进和后退恢复历史滚动位置。
- 没有接入 AI 或 D1/R2。后续边界见[设计决策记录](decisions/kohsruhe-decision-records.md)。

## About 与 Footprints

首页 About 的英文自述、近况（NOW）、联系方式与经历线在 [about-profile.vue](../src/about-profile.vue) 中维护，随首页静态生成。桌面端并排展示 KOH 身份卡与自述，窄屏改为上下排列；配置高德时足迹地图显示在自述下方。首次滚动到档案时播放身份卡扫描动画，开启减少动态效果时直接显示静态版。身份卡使用 [头像](../public/avatar.webp)，浏览器标签页使用从头像裁切的 [favicon](../public/favicon.ico)。

Footprints 是 About 的可选地图区块：配置 `VITE_AMAP_KEY` 时在首页 About 中作为 `02 / Travel archive` 显示，年份筛选、地点计数和地图共用同一个面板；未配置时整个 Footprints 区块隐藏，About 其他内容和站点其他功能不受影响。[公开足迹](../content/footprints/places.json)来自[旧站 About](https://www.kohsruhe.com/zh/about/) 的 `data/travel.yaml`（`779b570`），已逐条对照公开页面。沿用 GCJ-02 坐标，同名地点按首次位置合并。

数据位于 [content/footprints/places.json](../content/footprints/places.json)，根节点是地点数组，每项包含 `name`、GCJ-02 经纬度 `lng` / `lat` 与非空的 `visits` 数组；每次到访包含 `YYYY-MM-DD` 格式的 `date`，`note` 可省略或为字符串（允许空字符串，原样展示）。数组顺序即地点展示顺序，每个地点内 `visits` 的顺序即到访展示顺序，同一地点内日期不能重复。根节点可写 `[]`，此时显示 0 个地点。构建时会校验文件存在与可读、JSON 语法、字段、坐标范围、有效日历日期及重复到访日期；校验失败会中止构建，并定位到文件、地点、到访及字段。这里只应维护作者愿意公开的地点、日期和备注。

表头固定为单行五个按钮：`All`（默认）、访客本地日历的今年、去年、前年和 `Earlier`（前年之前的全部到访）。即使某年没有记录也保留该按钮。切换范围会关闭浮层、更新地点数并调整地图视野。点选标记只显示该范围内的到访日期和原文备注，关闭按钮或 Esc 可收起浮层。`All` 恢复所有年份和点位。

启用 Footprints 地图需要同时准备以下两项：

1. 在高德控制台申请 **Web 端（JS API）** Key，限制允许的站点域名。将公开的 Web JS API Key 设为构建环境变量 `VITE_AMAP_KEY`，或在未跟踪的 `.env.local` 中设置，重启开发服务器或重新构建。该值会出现在浏览器中；缺失、空字符串或仅含空白字符都视为未配置，此时不挂载 Footprints、不请求 SDK，也不影响 About 的 WHOAMI 身份卡、自述、经历、NOW 与联系方式。
2. 按[高德安全代理文档](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode)把与该 Key 配套的安全密钥（`jscode`）设为 Worker secret：`npx wrangler secret put AMAP_SECURITY_JSCODE`。同源 `/_AMapService` 由 [worker/amap-proxy.mjs](../worker/amap-proxy.mjs) 提供：`/v4/map/styles` 转至 `webapi.amap.com`，其余 `/v3/*`、`/v4/*` 转至 `restapi.amap.com`，去掉固定前缀并由服务端追加 `jscode`；`wrangler.jsonc` 的 `run_worker_first` 已把 `/_AMapService/*` 交给 Worker。安全密钥只存于服务端，**不要**放进 `VITE_*`、客户端文件或版本库。本地 `npm run dev` / `npm run preview` 由同一模块提供代理，安全密钥从环境变量或未跟踪的 `.dev.vars`（`AMAP_SECURITY_JSCODE=...`）读取；未配置时返回 503。

配置存在时，地图进入视口后才请求 SDK 并初始化。客户端只能判断构建时是否存在非空的公开 Key，无法预先确认 Key 或代理是否可用。SDK 下载失败、超时、地图初始化抛错、地图触发 `error` 事件或迟迟没有 `complete` 事件时，保留标题、年份筛选和地点计数，在地图区域显示 `Map failed to load.` 与 `Retry`，可手动就地重试而不刷新页面，并保留当前选择的年份；不显示替代地点列表，也不自动无限重试。

地图采用高德 JS API 2.0 的[官方底图](https://lbs.amap.com/api/javascript-api-v2/guide/map/map-style)：日间用 `light`，夜间用 `dark`。高德 Logo 与版权标识保留在地图内，以 20% 不透明度灰度显示，悬停或聚焦时提升到 60%。首页外围地图和 TRACE 不依赖高德。隐藏地图只是界面行为，不等于保护足迹数据隐私。

## 外层地图

[外围背景](../src/map-surround.vue)绘制 Karlsruhe 市中心的 OpenStreetMap 街道图：三级道路、水域、铁路与电车线、草地与公园、较大的建筑轮廓，以及少量地名标注；不画摄像头、门牌和小型构筑物。圆标以王宫花园（Schlossgarten）草地西沿为锚点，让王宫建筑整体位于圆标右侧。桌面和手机端的圆标均位于视口正中心，由正文窗口遮挡；经纬度标注固定在地图右下角，也由正文窗口遮挡。若滚动标尺与经纬度处于同一竖列，标尺在标注上方结束。

[本地矢量路径](../public/map/karlsruhe.json)由 [scripts/karlsruhe-map.mjs](../scripts/karlsruhe-map.mjs) 手动运行生成：向 Overpass 查询约 4.4×3.2 km 的框（S 48.9991、W 8.3731、N 49.0280、E 8.4334），投影成以框西北角为原点的整米坐标后裁切、简化；建筑面积小于 250 m²、草地小于 300 m² 的不收录。运行时不请求地图服务，只读取同源静态文件。数据 © OpenStreetMap contributors，ODbL，页脚署名。
