# Kohsruhe v1 设计简报

**状态：讨论稿 · 2026-12-18。** 本简报汇总已确认的首版方向，不授权实现、内容迁移或对外发布。详细取舍见 [设计决策记录](../decisions/kohsruhe-decision-records.md)。

## 目的与浏览体验

Kohsruhe 是个人记录站，也是自己的数字分身：留下零散笔记、成体系的文章和 AI 小项目。首页展示最近的文章，零散笔记在独立的 Memos 页按时间线展示。访客也可以主动切到 CRT 的 LIVE 频道看近况。

- **视觉与首页：** 首页布局与视觉风格尽量对齐 pseudoyuOS，界面使用英文，内容保留原文，不强制翻译。不沿用《疑犯追踪》（POI）的监控叙事，也不默认复制源码或素材。保留黑色状态栏、米色窗口、纸白正文、黄色焦点、地图经纬网与昼夜切换。首页保留 CRT 和实体旋钮；移动端提供直接导航，不必用旋钮找内容。
- **TRACE：** 首页地图用 `TRACE` 取代 `Channel Map`，按居住先后展示城市级足迹：Shexian (Anhui) → Guangzhou → Dalian → Karlsruhe → Shanghai。每处均居住过一年以上，不推断具体起止年份。
- **内容区块：** Blog（含 Weekly、Essays、Notes）、Memos（零散笔记）、Photos（照片）、Media（影音）、Bookmarks（收藏）、Lab（实验室）、About（首页 `/#whoami`，含 Footprints 足迹）。取消 Threads；Now 不设独立栏目。首版只区分公开和仅自己可见，朋友权限留待后续。
- **CRT：** 只设 TERM 和 LIVE 两个屏内频道。TERM 提供本地问答与 Blog 检索，双旋钮按年份和热门标签筛选，全局搜索保持独立。LIVE 按需读取 Mastodon 公开原创动态，双旋钮逐条浏览，FULL 阅读完整内容。当前不接模型，未来只在访客点击 Ask AI 或输入 `/ask` 时才外发提问。见 [DR-007](../decisions/kohsruhe-decision-records.md#dr-007--生活动态只在-crt-的-live-频道展示)。

## 内容来源与部署

- **静态内容：** 一篇一个 Markdown 文件，图片分开存放。仅明确公开的文章进入目录，首页最新 5 篇、`/blog`、TERM 和全局搜索共用该目录。Vue 3 + Vite SSG 为每篇文章生成 `/blog/:slug` 静态正文，停用 JavaScript 或 `/api/moments` 不可用时仍可阅读。部署到 Cloudflare Workers + Static Assets，从 Workers Free 起步。
- **导航：** 栏目和文章都有可复制的链接，展示编号不影响地址。切换页面时保留外围地图、状态栏、昼夜模式和全局搜索；首页 About 仍通过 `/#whoami` 定位。详见 [ADR-004、ADR-005](../decisions/kohsruhe-decision-records.md)。
- **Memos：** 手机继续用 Memos 记录零散笔记，用户手动给选中的公开记录加发布标签。网站按时间线展示，不索引正文。生产 Worker 每天同步符合发布条件的公开快照到 Workers KV，访客只读取快照；同步失败时可短期保留上一份快照。首版不用 D1，发布规则、时效与撤回边界见 [ADR-002](../decisions/kohsruhe-decision-records.md)。

## 首版展示与预览

从精选内容重新起步，不要求兼容旧链接或全量迁移。先用独立预览地址，不切换现有域名；看过预览后再决定正式域名与旧站存续方式。

**已确认计划首发（尚未迁移或发布）：**

1. 《从 Cusdis 到 Remark42：博客评论系统迁移记》
2. 《嵌入式系统的可预测性》
3. 周报 #10《智能家居和 Vibe Coding 的尝试》
4. 周报 #13《记一次失败的小红书起号经历》
5. 《第一性原理理解 LLM》

《高效阅读 AUTOSAR 官方文档》仍是未选候选；具体书签条目待核实来源。

## 待核实与未决

- **Memos：** 核实生产 Worker 到 Memos 的可达性及附件 API；照片提供方式（未选 R2）仍未定。
- **数据和上线：** 核实天气、设备与 agent 来源；每次构建读取 `kohsmemo-summary` 的 `latest.json`，静态展示最新 20 条书签及其 TL;DR。逐篇检查隐私、附件和链接。正式域名与旧站存续、全文搜索、归档筛选、RSS 与正文阅读排版另行决定。
