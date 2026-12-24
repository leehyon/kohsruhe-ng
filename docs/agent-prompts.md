# Kohsruhe 开发 Agent Prompt 建议

**用途：** 把 [开发计划](development-plan.md) 里各阶段子任务写成可直接交给任务执行 Agent 的 prompt。决策以[决策记录](decisions/kohsruhe-decision-records.md)为准；本文件只给执行建议，不新增决策。

## 使用约定

- **仓库：** `/Users/leehyon/Documents/dev/kohsruhe-ng`，分支 `dev`。基线随阶段推进变化，prompt 里要求 Agent 先确认 `git log -1 --oneline` 与工作树状态。
- **通用约束（每个 prompt 默认包含）：** 不部署、不改域名 / KV / secret、不改公开文章内容、不改决策文档（需要微调先回报）、不新增依赖（任务另有说明除外）、不提交（由作者审阅后提交）。
- **验证命令：** `npm run build`（`vue-tsc --noEmit` + `vite-ssg build`）与 `npm test`（Playwright，CI 用 `npm test -- --workers=1 --reporter=dot`）。
- **串行建议：** 同一工作树并发跑测试会互相干扰；需要并行时各用独立 worktree，并遵守每个 prompt 的"文件所有权"。
- **回报格式：** 改动文件清单、每项验证结果（附实际命令输出摘要）、未验证或需作者确认的事项。

## 阶段状态

| 阶段 | 状态 | 备注 |
|---|---|---|
| a0-1 / a0-2 / a0-3 | 已确认 | 域名切换后的收尾 |
| a1-1 ~ a1-5 | 范围待确认 | 评审遗留的结构性缺口 |
| a2-1 | 已确认 | 客户端渲染 Markdown；首版不发布带附件的 memo |
| a2-2 | 选型已定（方案 A：复用 NAS 上的 Remark42） | 其余细节待确认；实例当前返回 502 |
| a2-3 | 已确认 | 决策与文档收口 |

---

## a0 · 域名切换后的收尾

### a0-1 · 一致性与防回归（一个 Agent 串行 4 项）

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态；工作树可能有未提交的文档改动，不要回退或提交它们。

背景：域名已切换到 kohsruhe.com，旧站 URL 不做映射（DR-006）。决策以 docs/decisions/kohsruhe-decision-records.md 为准，本任务只做以下 4 项一致性修复，不做其他重构。

任务
1. 移除失效属性：src/blog-page.vue:178 仍在传 archive-feed.vue 已不存在的 dated prop（现为 numbered），构建产物 dist/blog.html 里出现 class="feed" dated=""。删除它；确认 Blog 列表不显示编号、首页 Latest posts 仍显示编号与日期。
2. 发布构建强制 SITE_URL（ADR-006）：新增 npm run build:release。未提供 SITE_URL 或值非法（带路径 / 查询 / 凭据 / 非 HTTP(S)）时立即以非零状态失败并说明原因，不回退到 http://127.0.0.1:4173；npm run build 与 CI 行为保持不变。复用 scripts/site-origin.ts 的校验，不要引入第二个域名环境变量，不要从 Host 推断。
3. RSS 范围回归测试（ADR-004）：新增测试解析构建产物 dist/rss.xml，断言所有 <link> 都是 /blog/<slug>、数量等于公开文章数、不含 /memos /photos /media /bookmarks /lab 与根路径；并断言这些栏目只出现在 dist/sitemap.xml。
4. Memos 发布标签对齐（ADR-002、DR-003）：发布标签固定为 post。把代码默认值（worker/moments.mjs 的 DEFAULT_PUBLISH_TAG、scripts/memos-env.mjs 中的默认值）与 wrangler.jsonc 的 vars.MEMOS_PUBLISH_TAG 对齐，或改为缺失即明确报错；新增一条测试断言三者一致。同步 README 中受影响的说明。

约束
- 不部署、不改 wrangler 的域名 / KV / secret、不改公开内容与文章、不改决策文档（若实现必须微调文档，先在回报里说明）。
- 不要修改 tests/channel-pages.spec.ts（由 a0-2 拥有）；新断言放到新文件（如 tests/feeds.spec.ts、tests/release-build.spec.ts）。
- 不新增依赖。

验收与验证
- npm run build 通过且工作树干净（除本任务改动）。
- npm run build:release 无 SITE_URL 时失败；SITE_URL=https://example.invalid npm run build:release 时 dist 中 canonical、og:url、og:image、rss.xml、sitemap.xml 全部使用该来源。
- npm test 通过。
- dist/blog.html 不再出现 dated。

回报：改动文件清单、每项的验证结果、未验证或需要我确认的事项。
```

### a0-2 · 手机顶栏抽屉

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

背景：现在 ≤620px 时顶栏按宽度分档只显示 2–6 个频道链接，并且隐藏了 More 菜单，导致 /media、/bookmarks、/lab（部分宽度还有 About）在手机上没有入口，只能靠全局搜索。已决定（DR-001）：窄屏顶栏左侧不再显示任何频道链接，最右侧改为抽屉式按钮，点开列出全部栏目。

任务
1. 在 src/site-shell.vue 顶栏最右侧新增抽屉式入口，列出全部栏目：Blog、Memos、Photos、Media、Bookmarks、Lab、About（复用 src/channel-links.vue 的链接与 aria-current 逻辑）。
2. 必须能在禁用 JavaScript 时展开，因此用 <details>/<summary> 实现；Esc 关闭与选择栏目后关闭用渐进增强的 JS 实现，无 JS 时不影响展开与跳转。
3. 当前频道高亮；抽屉打开时不得产生横向溢出；按钮有可访问名称与可见焦点。
4. 删除 src/homepage.css 中 ≤620px 的 #desktop a:nth-child(-n+N) 分档规则（现约 1248–1288 行）与 .more-channels 隐藏规则（约 1146 行）；桌面端（>620px）横向导航与 More 溢出行为保持不变。
5. 顺带修一处不一致：≤620px 隐藏了时钟，但页脚仍写 "Clock shows your local time"。二选一（恢复时钟或改页脚文案），在回报里说明选了哪个。
6. 同步 README 中描述顶栏 / 导航的段落。

约束
- 只改 src/site-shell.vue、src/channel-links.vue（如需要）、src/homepage.css、tests/channel-pages.spec.ts、README.md；不要动 CRT、首页 Latest posts、About、Media 页面与其他测试文件。
- 不新增路由或全局状态；不部署；不改决策文档。

验收与验证
- 320 / 390 / 460 / 560 / 600px：抽屉按钮可见，展开后 7 个栏目全部可见且可点击；1366px 行为与现在一致。
- 无 JS 上下文（javaScriptEnabled: false）下能展开抽屉并进入 /media、/bookmarks、/lab。
- 抽屉打开时 document.documentElement.scrollWidth 不超过视口宽度。
- 在 tests/channel-pages.spec.ts 增加按宽度断言"每个频道都有可见入口"的用例，替换现有只断言 More 隐藏的断言（现约 945 行）。
- npm run build 与 npm test 通过。

回报：改动文件、每个宽度的实测结果、无 JS 验证方式、未验证事项。
```

### a0-3 · 回归与文档同步

```text
在 /Users/leehyon/Documents/dev/kohsruhe-ng 的 dev 分支上做合并后的回归：运行 npm run build 与 npm test；确认 dist 中 canonical / og / rss / sitemap 来源一致、rss.xml 只含 /blog/<slug>、未知路径仍返回 404 页面；核对 README、docs/decisions/kohsruhe-decision-records.md 与实现一致（尤其 DR-001 的抽屉与语言标注、ADR-002 的 post 标签、ADR-006 的 build:release）。只报告差异，不做未授权的改动；不部署。
```

---

## a1 · 评审遗留的结构性缺口（范围待确认）

### a1-1 · CRT 内容模型化与入口

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

背景：CRT 是首页核心（DR-001、DR-007），但 TERM 的问答、示例问题、彩蛋文案和首页 activity-heading 文案硬编码在 src/term.ts 与组件里，落在构建校验、搜索与订阅源覆盖范围之外。docs/design/crt-expansion.md 是讨论记录，本任务不实现其中任何候选功能。

任务
1. 新增 content/crt/（YAML），迁入：TERM 固定问答与别名、示例问题、彩蛋文案、activity-heading 文案。渲染层只读数据，不再硬编码。
2. 新增构建期校验（复用 scripts/yaml.ts 与现有插件风格）：唯一 id、非空文本、类型正确、未知字段报错，错误定位到文件与条目。
3. 让"彩蛋不进全局搜索、TERM 索引、RSS、sitemap"成为可验证断言（构建期或测试），并在 README 写明边界：隐藏不等于保密。
4. 增加首页内锚点 /#term、/#live：直接进入或刷新时定位到 CRT 并切到对应频道；/#recent 加入导航与全局搜索入口。CRT 仍只在首页挂载，不改 ADR-005。
5. 处理 src/term.ts 中 smart homes → 智能家居 的硬编码特例：迁到 content 的别名表或移除。
6. 轻量改善 TERM：help 列出全部可用命令；未识别输入给出明确兜底提示。不做命令注册表或插件框架。

约束
- 不改 CRT 挂载位置、不新增路由、不接模型、不外发请求；不实现 random / 卡带 / PHOTO / Guestbook。
- 不改公开文章与 content/blog；不部署；不改决策文档（如需微调先回报）。

验收
- content/crt/ 缺字段或重复 id 时构建失败并指出位置；正常构建通过。
- 测试证明彩蛋文案不出现在 blog-search-*.json、rss.xml、sitemap.xml 与全局搜索结果中。
- /#term、/#live、/#recent 直接访问与刷新均能还原；非首页不启动 CRT。
- npm run build 与 npm test 通过。

回报：改动文件、content/crt/ 的结构、每项验证结果、未验证事项。
```

### a1-2 · Blog 内容模型补齐

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

背景：Blog front matter 目前只有 slug / title / date / tags / excerpt 等；周报期号只存在于标题与 slug，首页与列表无法显示；<article lang="zh-CN"> 在 src/blog-page.vue:127 硬编码。参考 2026-12-21 设计评审 P1-5。

任务
1. 为 content/blog/*.md 增加可选字段：updated（YYYY-MM-DD，不早于 date）、issue（正整数，周报期号）、pinned（布尔）、lang（默认 zh-CN）。全部可选，不破坏现有 31 篇。
2. scripts/blog.ts 增加校验：类型、日期合法性、issue 与 pinned 组合、未知字段报错并定位到文件；同步 src/post.ts 类型与 README「写 Blog」示例。
3. 消费规则：issue 在 Blog 列表与首页显示为 Weekly #13（不靠数组位置）；pinned 文章在首页 Latest posts 置顶（仍受"最近 N 篇"范围约束，规则写进 README）；updated 在列表与正文显示"更新于"；lang 用于 <article lang>，不再硬编码。
4. 测试：新增 / 撤下文章不改变总数断言；带 issue / pinned / updated 的夹具文章验证显示与排序；无这些字段的现有文章行为不变。

约束
- 不批量给现有文章补字段（由作者逐篇决定）；不改 slug、不改已有 URL；不引入分类页；不动 Media 的 lang 决定。
- 不部署；不改决策文档（如需微调先回报）。

验收
- 现有 31 篇无需修改即可构建且行为不变；带新字段的夹具文章按规则显示与排序。
- 非法值（updated 早于 date、issue 非正整数、未知字段）使构建失败并指出文件与字段。
- npm run build 与 npm test 通过。

回报：字段清单与校验规则、显示规则、验证结果、未验证事项。
```

### a1-3 · 索引与发现基础收口

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

背景：域名已切换到 kohsruhe.com，旧站 URL 直接 404（DR-006）。索引与发现基础仍有遗留：仓库内没有 robots.txt（线上那份由 Cloudflare 托管）、sitemap.xml 仍含 /memos 且无 lastmod、正文图片没有 loading 与尺寸、content/blog/chatgpt-api-python.md:48 指向旧站的链接现在是死链。

任务
1. 新增 public/robots.txt（允许抓取公开页面，指向 sitemap；不依赖 Cloudflare 托管行为）。
2. scripts/blog.ts 的 feeds()：sitemap 去掉 /memos（内容由 API 提供，爬虫抓到空页），为文章条目补 <lastmod>（优先 updated，否则 date），栏目与标签页补构建日期或省略；rss.xml 保持只含公开 Blog 文章。
3. 正文图片：本地图片（content/blog/images/）输出 loading="lazy" 与 width / height（构建期读尺寸）；外链 https://images.kohsruhe.com/ 图片无法读尺寸，只加 loading="lazy"，不要下载或代理。
4. alt 弱校验：空、纯数字或与文件名相同的 alt 给出构建警告（列出文件与行），不阻断构建。
5. 修 content/blog/chatgpt-api-python.md:48 的旧站链接：改为新站对应文章（若存在）、改为可公开的说明，或删除该链接；不要新增旧站映射或 301。

约束
- 不做旧站 URL 映射、_redirects 或 301；不改文章正文其他内容；不下载外部图片。
- 不部署；不改决策文档（如需微调先回报）。

验收
- dist/robots.txt 存在且指向同源 sitemap；dist/sitemap.xml 不含 /memos 且文章条目有 lastmod；dist/rss.xml 仍只含 /blog/<slug>。
- 本地图片的 <img> 带 loading 与宽高，外链图片带 loading 且无宽高；alt 警告按预期触发且不阻断构建。
- chatgpt-api-python.md 中不再有指向 www.kohsruhe.com/zh/ 的链接。
- npm run build 与 npm test 通过。

回报：改动文件、sitemap / robots 的实际产物片段、alt 警告清单、验证结果、未验证事项。
```

### a1-4 · 体验缺陷（建议排在 a0-2 之后，两者都会改 src/homepage.css）

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

任务（每项独立，可按顺序合并）
1. 夜间模式持久化并跟随系统：默认读 prefers-color-scheme，用户手动切换后写入 localStorage 并优先生效；刷新后主题一致；不影响无 JS 的默认外观。
2. Mermaid 夜间连线：scripts/blog.ts 目前只注入 @media (prefers-color-scheme: dark) 规则，而站点夜间是 .night class。改为同时提供 .night 规则（CSS 变量或类选择器），覆盖 .flowchart-link 与 .marker；3 篇文章 6 张图受影响。
3. 书签日期补年份：src/bookmarks-page.vue 的 dayFormat 只有 day 与 month（显示 19 Dec），跨年后同年同月日无法区分。显示完整日期，或在年份变化时补年份。
4. 书签锚点改稳定 id：src/search-palette.vue:54 与 src/bookmarks-page.vue:20 用 #bookmark-${index}（列表下标）。改为由条目内容派生的稳定 id（如 URL 的哈希或规范化 slug），保证插入新书签后旧链接仍指向原条目；同步搜索面板与列表。
5. TERM 旋钮刻度数随选项数变化：刻度固定 13 格（为 LIVE 设计），TERM 的年份 6 项、标签 8 项时右侧永远空着。刻度数随当前频道的选项数变化。

约束
- 不改公开内容；不部署；不改决策文档；第 5 项只改刻度绘制，不改旋钮步进逻辑。

验收
- 刷新后主题保持；系统为浅色而站点切夜间时 Mermaid 连线与箭头可读；书签列表日期可区分年份；插入一条新书签后旧 #bookmark-* 链接仍指向原条目；TERM 旋钮刻度数与选项数一致。
- npm run build 与 npm test 通过。

回报：每项的改动文件与验证结果、未验证事项。
```

### a1-5 · 决策与可观测性（文档与运维为主）

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

任务
1. 决策记录：把 Memos 与 LIVE 的分工写进 docs/decisions/kohsruhe-decision-records.md（参考 2026-12-21 设计评审 P1-3）：Memos = 自己写的、会长久留存的零散笔记；LIVE = 社交动态（第三方平台，随时可能消失）。只补充分工，不改现有条目。
2. Memos 同步观测（参考 2026-12-20 架构评审 B5）：在 worker/moments.mjs 与 worker/index.js 的同步路径记录分页数、条目量、总耗时与快照年龄（不记录正文、令牌或上游响应体）；加测试断言日志不含敏感内容；说明如何用 npx wrangler tail 查看。
3. 文档漂移检查：核对 README、docs/design/kohsruhe-v1-design-brief.md、GLOSSARY.md 与当前实现（域名已切换、标签为 post、DR-001 的抽屉与语言标注），只修文档，不改代码。
4. 列出需要作者人工核对的事项：Memos 实例的公开可见性（是否有"公开但未打标签"的记录）、Cloudflare secrets 与 Cron 是否实际生效。

约束：不改公开行为、不部署、不改决策记录中已定条目。

验收：npm run build 与 npm test 通过（若改了 worker 代码）；日志字段有测试覆盖；文档 diff 只含必要修正。

回报：改动文件、日志字段清单、需作者核对的事项。
```

---

## a2 · Memos 富文本与评论系统

### a2-1 · Memos 笔记的 Markdown 渲染

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

背景：Memos 官方以纯文本存储并用 Markdown 渲染（标题、强调、任务列表、围栏代码块、引用、表格、链接、脚注、行内图片、行内 #tag）。同步链路已保留原文（worker/moments.mjs 的 toPublicMoment 只去掉发布标签，KV 仍只存 id / createdAt / text，ADR-002 不变），但 src/memos-page.vue 用 <p>{{ moment.text }}</p> 加 white-space: pre-wrap 纯文本渲染，格式在渲染时全部退化。已决定：客户端按需渲染 Markdown；首版不发布带附件的 memo（媒体策略见 DR-004，后续再议）。

任务
1. 在 Memos 页客户端渲染 Markdown，按需动态 import 渲染器，不进首屏包；把运行时用到的依赖（markdown-it、markdown-it-footnote，如需高亮还有 highlight.js）从 devDependencies 归位到 dependencies。
2. 首版支持：段落与换行、强调（粗 / 斜 / 删除线）、行内代码、围栏代码块（保留语言标识；高亮可选，只注册常用语言）、引用、无序与有序列表、任务列表、链接、表格、脚注。标题限制层级或降级（建议只保留 h3 及以下），避免与页面 h1 / h2 冲突。
3. 安全：markdown-it 使用 html: false 与默认链接校验（拦截 javascript:、data: 等），外链加 rel="noopener noreferrer"；不引入 DOMPurify、不启用原始 HTML；渲染抛错时回退现有纯文本显示。
4. 样式：代码块用 pre 横向滚动（不再用 overflow-wrap: anywhere 折行），引用、列表、表格、任务列表与站点现有排版一致，夜间模式可读；长链接仍可折行。
5. 行内 #tag 保持原样文本（发布标签已在 Worker 侧去掉）；不做标签筛选。
6. 媒体：首版不发布带附件的 memo。默认靠作者不给带附件的 memo 打发布标签；可选在 worker/moments.mjs 增加"attachments 非空则跳过并记录诊断"的校验——先向作者确认是否加。
7. 测试：tests/moments.spec.ts 增加渲染用例（代码块、引用、列表、任务列表、表格、链接、脚注）、安全用例（<script>、onerror=、javascript: 不产生可执行节点）、降级用例（渲染失败显示纯文本）；确认现有"去除发布标签保留换行"行为不回退。

约束
- 不改 KV 字段与同步规则（ADR-002）；不改 Memos 发布条件；不引入数学公式与原始 HTML；不新增依赖（markdown-it 等已在仓库）。
- 不部署；不改决策文档（如需微调先回报）。

验收
- 夹具 memo 的代码块、引用、列表、任务列表、表格、链接、脚注渲染成形；XSS 用例无脚本执行；渲染失败回退纯文本。
- 首屏包体积不变（渲染器单独分包），Memos 页仍在 hydration 后填充。
- npm run build 与 npm test 通过。

回报：改动文件、渲染子集与降级策略、依赖归位情况、验证结果、未验证事项。
```

### a2-2 · 评论系统（方案 A：复用 NAS 上的 Remark42）

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

背景：评论系统选型已定为方案 A —— 复用自托管在 NAS 上、经 Cloudflare Tunnel 暴露的 Remark42（https://comments.kohsruhe.com，2026-12-24 实测返回 502，实例恢复由作者完成）。旧站 31 篇文章的评论在 NAS 的 bolt 文件里，其中 16 篇 slug 变化、路径前缀从 /zh/YYYY/MM/ 变为 /blog/。

前置（实现前必须向作者确认，缺失则停下来问，不要猜）
1. 实例是否已恢复、可用的 REMARK_URL 与 SITE 标识；
2. 是否迁移旧评论（若迁移，需要旧 post id → 新标识的映射表）；
3. 认证方式（匿名 / OAuth / 邮箱）与是否允许匿名；
4. 评论只放在 Blog 正文页（默认），还是也放其他页面；
5. 审核与通知渠道、数据保留与删除流程。

任务（站点侧）
1. 在 Blog 正文页按需加载 Remark42 脚本（动态 import 或客户端注入），不进首屏包、不进入 SSG 预渲染 HTML、不影响无 JS 阅读。
2. 用显式 data-remark-id 绑定稳定标识（建议 blog/<slug>），不要让评论 id 跟随 URL。
3. 无 JS 时给出可访问的降级：一句话说明评论需要 JavaScript，并提供指向评论子域或文章永久链接的链接。
4. 主题与站点昼夜模式同步（.night class），样式不破坏现有排版、打印样式与手机布局。
5. 评论内容不进入站内搜索索引、RSS 与 sitemap，并加测试断言。
6. 若确认迁移旧评论：生成 31 篇的映射表（旧路径 → 新标识）与导入步骤说明；迁移前后各备份一次 bolt 数据（备份由作者在 NAS 执行）。
7. 写 DR-009 到 docs/decisions/kohsruhe-decision-records.md（选型、认证、审核、保留与删除、页面范围、是否进索引），并更新 ADR-001 中"不含 D1 与鉴权"的边界说明。

约束
- 不部署、不改 wrangler 配置、不接触 NAS；实例恢复与数据备份由作者完成。
- 不改文章正文与公开内容；不改决策记录中已定的条目（如 DR-006）。

验收
- 正文页在 1366 / 390px、白天与夜间下评论区可用，无横向溢出；无 JS 时正文可读且有降级说明。
- 评论不出现在 blog-search-*.json、rss.xml、sitemap.xml 与全局搜索结果中。
- npm run build 与 npm test 通过。

回报：前置确认结果、改动文件、映射表、验证结果、未验证事项（尤其实例侧）。
```

### a2-3 · 决策与文档收口

```text
仓库：/Users/leehyon/Documents/dev/kohsruhe-ng（分支 dev）。先确认 git log -1 --oneline 与工作树状态。

任务（文档为主，不改代码行为）
1. 新增 DR-009（评论系统）：选型（复用 NAS 上的 Remark42，经 Cloudflare Tunnel）、认证方式、审核与通知、数据保留与删除、哪些页面有评论、评论是否进搜索 / RSS / sitemap。2026-12-21 评审曾建议"不做评论是合理选择并写进决策记录"，现在决定做，需写明理由与边界，避免以后反复。
2. 更新 ADR-002：说明 text 为 Markdown 原文、渲染在客户端完成、KV 字段不变；如 a2-1 增加了"带附件跳过"的校验，一并记录。
3. 更新 DR-004（照片与附件提供方式）：记录"首版不发布带附件的 memo"这一现状与后续选项（外链实例 / Worker 代理 / 迁 R2）。
4. 同步 README 的 Memos 段落与 GLOSSARY（如需要）；确认 docs/development-plan.md 的 a2 状态与实现一致。

约束：不改代码、不部署；只改文档；不覆盖已有决策条目。

验收：决策记录与实现一致，README 无漂移；git diff 只含文档。

回报：改动文件、每条决策的落点、未决事项。
```

---

## 未纳入任何阶段

Memos 标签筛选、数学公式渲染、原始 HTML 渲染；评论的站内搜索、RSS 订阅与 sitemap（明确不进）；卡带 / PHOTO / Guestbook（`docs/design/crt-expansion.md` 是讨论记录，非批准实现）；TERM `random`（需作者单独批准，建议排在 a1-1 之后）；复杂命令系统与 LIVE 改服务端快照（计划 P2 明确不预建、不强制）；`--mono` 补中文字体（本机实测无差异，收益仅在其他平台）。
