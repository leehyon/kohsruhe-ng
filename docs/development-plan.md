# Kohsruhe 开发计划

2026-12-22 · 基线 `dev@d81b8ec` · **仅规划，不代表功能已完成或获准上线。**

先确定哪些内容可以公开，再整理内容与检索，最后用正式配置演练发布。前三批是上线前验收项，第四批不阻塞上线。以下是目标；基线已有的能力只做回归，不重写。历史 Review 保留原文，取舍以本计划为准。

## P0 · 第一批：划定发布范围

- **地址与内容。** 保留当前文件、slug 和正文地址，例如 `content/blog/chatgpt-api-python.md` → `/blog/chatgpt-api-python`。不做旧站 URL 映射、批量 301 或全站回跳首页。逐项核对公开许可、隐私、正文链接、图片域名与可用性；移除或替换 Photos、Lab 等样例，删除界面的 `PREVIEW` 文案、样式和相关断言，不加环境开关。
- **公开边界。** 从公开集合生成页面和可发现内容。草稿、私密内容及其专属附件不得进入公开产物；另查 `public/`、外部图片和上游 Memos 的可见性。彩蛋仅供主动发现，不进普通列表、全局或 TERM 索引、RSS、sitemap。隐藏不等于保密，客户端资源和公开仓库里不能放秘密。
- **Memos 撤回。** 验证删除、改私密或取消标签后手动同步并复查 `/api/moments`，预留 KV 传播时间。演练合法空快照清空旧数据、同步失败不覆盖、超过 72 小时不可用；紧急撤回按现有流程暂停快照展示。

**验收：** 用公开、草稿、私密和彩蛋样本检查生成 HTML、数据分包、附件、检索结果与两份 XML；公开正文和图片可读，隐藏项没有意外入口。核对实际迁入内容，不把最初确认的五篇展示计划当作当前完整发布清单。

## P1 · 第二批：简化内容维护与浏览

**目标目录**（均相对 `content/`）：保留 `blog/` 的 Markdown 和 `photos/` 的相册 YAML；将 Media 分为 `media/books.yaml`、`media/movies.yaml`、`media/series.yaml`、`media/games.yaml`，Lab 用 `lab/projects.yaml`，足迹用 `footprints/places.json`。按栏目逐个迁出源码内的数据，校验字段、引用和顺序，错误定位到文件及条目。保留各自的数据形状，不强推统一 manifest。

1. **Blog 去分类。** 一起移除文章 Markdown 的 `kind`、构建校验、文章类型、首页列表与正文元数据、TERM 和搜索匹配字段、RSS 描述中的 Weekly / Essays / Notes 分类。保留 slug、标题中的周报期号、日期与原有标签，不机械补三类同名标签。Blog 按年份归档、按 tag 浏览，保留标签页，不建独立分类页。不影响 Media 类型或其他用途的 `kind`。
2. **三个入口，共用基础。** 复用公开文章目录与关键词匹配（对输入去除首尾空白、忽略大小写，按子串匹配标题、摘要和现有标签），避免三套筛选规则；TERM 与全局搜索直接复用这套文章匹配，年份和标签旋钮仍是精确筛选，与关键词取交集，空关键词不限制文章。栏目名和别名只用于匹配栏目本身，不是每篇文章的匹配字段。全局搜索保留独立入口与快捷键，负责公开全文、栏目和静态书签；不索引 Memos 正文或 LIVE。TERM 保留自然语言输入、固定问答、关键词、年份和标签旋钮；无法回答或没有结果时留在 TERM 内提示换关键词或调整旋钮，不提供「Search site」或转入全局搜索的入口，不加载全文索引，也不自动外发。Blog 负责浏览，不复制终端。
3. **首页与足迹。** CRT 是首页核心，只在首页挂载；其他路由不依赖 CRT 的状态、键盘事件或请求。SiteShell 与全局搜索继续跨页可用。About 的 Footprints 用地图、年份和点位备注呈现旅行轨迹与个人经历，不做地点清单。正式站缺高德配置时隐藏整块；配置齐全但加载失败时就地重试。首页 TRACE 与外围 OSM 地图独立。

**验收：** 对比迁移前后的文章链接、标题、日期、标签及各栏目数据；无 `kind` 的文章能构建，空标签仍能按年份找到。用隔离夹具验证标题、摘要和标签中的关键词在 TERM 与全局搜索命中同一文章，仅正文词只在全局搜索命中并可打开正文；同一文章不重复出现，栏目别名不会使文章全匹配。覆盖 TERM 固定问答、自然语言解析、旋钮交集与无结果反馈，确认无结果时不加载全文索引、不打开全局搜索，独立打开搜索不继承 TERM 查询。检查文章、标签页、订阅和分享链接。直达非首页不启动 CRT；覆盖足迹无配置、加载失败重试、切年与查看备注。同步更新测试、README、术语表及写作示例。

## P1 · 第三批：让构建和发布可复查

- **书签与构建。** 独立刷新并校验书签快照，失败保留上次有效版本并明确报错；普通构建只读已提交快照，不依赖上游、不改写源码。固定 Node、Chromium 和中文字体环境，覆盖 Mermaid 静态渲染。
- **最小 CI，手动部署。** 依赖安装后执行类型检查、静态构建和 Playwright 回归（`npm run build`、`npm test`）。业务数据断言从公开集合或测试夹具推导，不写死文章、地点、媒体或书签总数。CI 不部署（2026-12-30 起改为推送 `dev` 即自动构建并部署，见 `.github/workflows/deploy.yml`；类型检查与 Playwright 回归改为本机执行）。
- **正式站检查。** 确认域名和 `SITE_URL` 后构建；检查 canonical、Open Graph 标题/地址/图片、RSS 和 sitemap 使用同一正式来源。未知页面返回 HTML 和 HTTP 404，不吞掉 API 错误。检查桌面和手机的 © OpenStreetMap contributors 署名及许可链接。

**验收：** 上游书签不可达时普通构建仍通过且工作树干净；新增或撤下测试文章无需改总数断言。检查产物无本地或预览域名残留、正文禁用 JS 仍可读、错误地址状态正确。记录待发布提交与可回退版本，人工确认后另行部署，不自动切域名。

## P2 · 上线后按需迭代

- 记住昼夜偏好，优化图片尺寸与加载；刷新后主题一致，窄屏阅读不因图片加载明显跳动。
- 改善搜索失败重试与书签定位，避免使用列表下标作永久锚点；插入新书签后旧链接仍指向原条目。
- 实机验证手机 `FULL` 下的软键盘、滚动、退出和焦点恢复。AI 按需扩展，只有用户明确触发才外发问题；不预建复杂命令系统，不强制把 LIVE 改成服务端快照。
- **CRT 扩展（讨论，不承诺实施）：** 仍只在首页挂载。建议依次探索 TERM `random`（只抽公开文章，无后端）、单个只读体验的卡带插拔原型（无插件框架）、逐张确认同意与公开素材处理后的 PHOTO 试点，最后在审核、反垃圾、数据保留与删除及运营责任明确后再决定 Guestbook。候选交互、隐私边界和待决定项见 [CRT 扩展讨论](design/crt-expansion.md)。

## 2026-12-24 · a0 阶段：域名切换后的收尾（暂定名）

基线 `dev@85516ce`。本节原为"阶段 1–3"，2026-12-24 暂定合称 **a0**。本节取代此前"不自动切域名"的表述：域名已切换（[DR-006](decisions/kohsruhe-decision-records.md#dr-006--切换到正式域名不做旧站-url-映射)），旧站 URL 不做映射，直接 404。决策以[决策记录](decisions/kohsruhe-decision-records.md)为准；代码改动由任务执行 Agent 完成，本节只定范围与验收。

### a0-1 · 一致性与防回归（小改动，可由一个 Agent 串行完成）

1. **移除失效的 `dated` 属性。** `src/blog-page.vue:178` 仍在传 `archive-feed.vue` 已不存在的 `dated` prop（现为 `numbered`），构建产物里留下 `class="feed" dated=""`。删除该属性，确认 Blog 列表不显示编号、首页仍显示编号与日期。
2. **发布构建强制 `SITE_URL`（ADR-006）。** 新增 `npm run build:release`：未提供 `SITE_URL` 或值非法时立即失败并说明原因，不回退到 `http://127.0.0.1:4173`；`npm run build` 保持本机默认值，CI 行为不变。产物中不得残留本机或预览域名。
3. **RSS 范围的回归测试（ADR-004）。** `rss.xml` 只包含公开 Blog 文章，不含其他栏目、Memos 或 LIVE；栏目页与标签页只进 `sitemap.xml`。当前实现已符合，需要一条解析产物的测试锁住它。
4. **Memos 发布标签与配置对齐（ADR-002、DR-003）。** 发布标签固定为 `post`。代码里的默认值（`worker/moments.mjs` 的 `DEFAULT_PUBLISH_TAG`、`scripts/memos-env.mjs`）需与 `wrangler.jsonc` 的 `vars.MEMOS_PUBLISH_TAG` 一致或改为缺失即报错，并加一条断言三者一致的测试。

**验收：** `npm run build` 与 `npm test` 通过且工作树干净；`npm run build:release` 在无 `SITE_URL` 时失败、带合法值时产物中 canonical / `og:url` / `og:image` / `rss.xml` / `sitemap.xml` 全部使用该来源；`dist/blog.html` 不再出现 `dated`；`rss.xml` 的所有 `<link>` 都是 `/blog/<slug>`，数量等于公开文章数。

### a0-2 · 手机顶栏抽屉（DR-001）

窄屏（≤620px）顶栏左侧不再显示任何频道链接，最右侧新增抽屉式按钮，点开后列出全部栏目入口（Blog、Memos、Photos、Media、Bookmarks、Lab、About）。要求：禁用 JavaScript 时也能展开（建议 `<details>` / `<summary>`）；当前频道高亮；Esc 或选择栏目后关闭；不引入新的路由或状态。桌面端保持横向导航与 More 溢出不变。删除 `src/homepage.css` 里 ≤620px 的 `#desktop a:nth-child(-n+N)` 分档规则与 `.more-channels` 隐藏规则。同时处理 ≤620px 隐藏时钟后页脚仍写"Clock shows your local time"的不一致。

**验收：** 320 / 390 / 460 / 560 / 600px 下每个频道都有可见入口（抽屉内也算），桌面 1366px 行为不变；无 JS 时抽屉可展开并能进入各栏目；抽屉打开时不产生横向溢出；键盘可操作且焦点可见。

### a0-3 · 回归与文档同步

跑全量 `npm run build` + `npm test`；同步 README 的顶栏/导航描述与 `GLOSSARY.md`（如需要）；确认决策记录与实现一致。

### 未纳入 a0

a1 阶段（评审遗留的结构性缺口）待确认范围后另行写入本节。

## 2026-12-24 · a2 阶段：Memos 富文本与评论系统

基线 `dev@85516ce`。a2 有两条主线：Memos 笔记的 Markdown 渲染、评论系统。评论系统的托管方式与旧评论归属需要作者确认后才能实现，本节把决策点与实现范围分开写。

### a2-1 · Memos 笔记的 Markdown 渲染

**现状（2026-12-24 核对）。** Memos 官方以纯文本存储内容并用 Markdown 渲染，支持标题、强调、删除线、任务列表、带语言的围栏代码块、引用、表格、链接、脚注、行内图片（附件）与行内 `#tag`（[Writing Markdown](https://www.usememos.com/docs/usage/writing-markdown)）。同步链路保留原文：`worker/moments.mjs` 的 `toPublicMoment` 只去掉发布标签，`text` 就是 Markdown 原文，KV 仍只存 `id` / `createdAt` / `text`（ADR-002 不变）。但 `src/memos-page.vue` 用 `<p>{{ moment.text }}</p>` 加 `white-space: pre-wrap` 纯文本渲染，所以**格式不在同步中丢失，而是在渲染时全部退化**：代码块显示围栏原文、引用显示 `>`、列表、表格、链接、任务列表与脚注都不成形。

**范围。**

- 客户端按需渲染 Markdown（动态 import，不进首屏包）。首版支持：段落与换行、强调、行内代码、围栏代码块（保留语言标识；高亮可选，只注册常用语言）、引用、无序与有序列表、任务列表、链接、表格、脚注（复用 `markdown-it-footnote`）。标题需限制层级或降级，避免与页面 h1 / h2 冲突。
- 安全：`markdown-it` 使用 `html: false` 与默认链接校验（拦截 `javascript:`、`data:` 等），外链加 `rel="noopener noreferrer"`；不引入 DOMPurify、不启用原始 HTML。渲染抛错时回退现有纯文本显示。
- 媒体（2026-12-24 决定）：Memos 附件图片引用指向实例（`/file/...`）。**首版不发布带附件的 memo**，默认靠作者不给带附件的 memo 打发布标签；是否在 Worker 侧加"带附件则跳过"的校验需作者确认。外链实例、Worker 代理或迁到 R2 属 DR-004，后续再议。
- 标签：行内 `#tag` 保持原样文本（发布标签已在 Worker 侧去掉），不做标签筛选。
- 代码块样式：`pre` 横向滚动，不再用 `overflow-wrap: anywhere` 折行。

**验收。** 含代码块、引用、列表、任务列表、表格、链接、脚注的夹具 memo 渲染成形；`<script>`、`onerror=`、`javascript:` 等用例不产生可执行节点；渲染失败回退纯文本；现有"去除发布标签保留换行"行为不回退；首屏包体积不变（渲染器单独分包）；`npm run build` 与 `npm test` 通过。

### a2-2 · 评论系统（选型待确认 → 实现）

**已知事实。**

- 旧站用 Remark42，自托管在绿联 NAS，经 Cloudflare Tunnel 暴露为 `https://comments.kohsruhe.com`（见 `content/blog/cusdis-to-remark42.md`）；当时的需求是"OAuth 或匿名登录 + 评论通知"，数据存本地 bolt 文件。
- 2026-12-24 实测 `comments.kohsruhe.com` 返回 502：域名仍在 Cloudflare 上，但后端不可达，需先确认 NAS 上的容器与 cloudflared 隧道状态，以及 bolt 数据是否还在。
- Remark42 现状（2026-12）：活跃维护（v1.15.0，MIT），单二进制或 Docker、内嵌 BoltDB、无外部数据库；支持 OAuth（GitHub / Google / Apple / Telegram / Discord 等）、邮箱与匿名评论、Markdown、嵌套、投票、图片上传、审核（删除 / 封禁 / 置顶 / 验证）、通知（Telegram / Slack / 邮件 / webhook）、RSS、导入 Disqus / WordPress / Commento、JSON 导出与自动备份；不追踪访客（存 hashed user ID 与 keyed IP hash）；没有 AI 反垃圾，审核是手动。

**待作者确认的决策。**

1. 托管方式（**2026-12-24 已定：方案 A**）：复用或重启 NAS 上的 Remark42，与 Memos 的运维方式一致，数据自有，可迁移旧评论。备选 B（giscus / utterances，读者需 GitHub 登录，数据在 GitHub）与 C（Workers + D1 自建，ADR-001 明确未包含 D1 与鉴权）不采用。
2. 是否迁移旧站评论，以及归属映射：旧站 31 篇里 16 篇 slug 变化，路径前缀也从 `/zh/YYYY/MM/` 变为 `/blog/`。建议实现时用显式 `data-remark-id` 绑定稳定标识，而不是让评论 id 跟随 URL。
3. 认证方式：匿名、OAuth 或邮箱；匿名是否需要更严格的反垃圾与审核。
4. 哪些页面有评论（建议仅 Blog 正文），以及评论是否进站内搜索、RSS 与 sitemap（建议不进，与彩蛋边界一致）。
5. 运营责任：谁审核、通知渠道、数据保留期限与删除流程。

**实现范围（选型确认后）。**

- 正文页按需加载评论脚本，不进首屏包，不影响 SSG HTML 与无 JS 阅读；无 JS 时给出可访问的降级（说明或指向评论子域的链接）。
- 主题与站点昼夜模式同步；样式不破坏现有排版与打印样式。
- 旧评论迁移与归属映射；迁移前后各备份一次 bolt 数据。
- 隐私与边界写进决策记录（新增 DR-009），并更新 ADR-001 中"不含 D1 与鉴权"的边界说明。

**验收。** 正文页在桌面与手机、白天与夜间下评论区可用且不产生横向溢出；无 JS 时正文仍可读且有降级说明；旧评论（若迁移）出现在正确文章下；评论内容不出现在站内搜索、RSS 与 sitemap；`npm run build` 与 `npm test` 通过。

### a2-3 · 决策与文档收口

- 新增 DR-009（评论系统：选型、认证、审核、保留与删除、哪些页面、是否进索引）。2026-12-21 评审曾建议"不做评论是合理选择，写进决策记录避免反复"，现在决定做，需要在记录里写明理由与边界。
- 更新 ADR-002：说明 `text` 为 Markdown 原文、渲染在客户端完成、KV 字段不变。
- DR-004（照片与附件提供方式）在 a2-1 的媒体决策后更新。

各阶段子任务给执行 Agent 的 prompt 见 [Agent Prompt 建议](agent-prompts.md)。

### 未纳入 a2

Memos 标签筛选、数学公式渲染、原始 HTML 渲染；评论的站内搜索、RSS 订阅与 sitemap（明确不进）。


`sitemap.xml` 去掉 `/memos` 与补 `lastmod`、仓库内 `robots.txt`（线上目前由 Cloudflare 托管）、`content/blog/chatgpt-api-python.md:48` 的旧站链接、`og:image` 专用图、Lab 与 Media 标题的 `lang` 是否与 CRT 保持一致。

