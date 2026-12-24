# Kohsruhe v1 设计简报

**状态：设计目标 · 2026-12-22（2026-12-24 更新：域名、导航与标签决策）。** 本简报不代表实现或上线授权。详见[设计决策记录](../decisions/kohsruhe-decision-records.md)与[开发计划](../development-plan.md)。

## 目的与浏览体验

Kohsruhe 是个人记录站，也是自己的数字分身：留下零散笔记、成体系的文章和 AI 小项目。首页展示最近的文章，零散笔记在独立的 Memos 页按时间线展示。访客也可以主动切到 CRT 的 LIVE 频道看近况。

- **视觉与首页：** 首页布局与视觉风格尽量对齐 pseudoyuOS，界面使用英文，内容保留原文，不强制翻译。不沿用《疑犯追踪》（POI）的监控叙事，也不默认复制源码或素材。保留黑色状态栏、米色窗口、纸白正文、黄色焦点、地图经纬网与昼夜切换。首页保留 CRT 和实体旋钮；移动端提供直接导航，不必用旋钮找内容：窄屏顶栏左侧不放频道链接，最右侧用抽屉按钮列出全部栏目入口（见 DR-001）。CRT 屏内（TERM 与 LIVE）的中文内容不加 `lang`，以保持与 LIVE 一致的字体渲染。
- **TRACE：** 首页地图用 `TRACE` 取代 `Channel Map`，按居住先后展示城市级足迹：Shexian (Anhui) → Guangzhou → Dalian → Karlsruhe → Shanghai。每处均居住过一年以上，不推断具体起止年份。
- **内容区块：** Blog 按标签和年份浏览，取消 Weekly、Essays、Notes 固定分类。其他栏目为 Memos、Photos、Media、Bookmarks、Lab 和 About（首页 `/#whoami`）。取消 Threads；Now 不设独立栏目。首版只区分公开和仅自己可见，朋友权限留待后续。
- **Footprints：** 在 About 中用地图和备注讲述旅行与个人经历，不列地点清单。正式站未配置高德时隐藏足迹；配置后加载失败可重试。
- **CRT：** 只在首页挂载，保留 TERM 和 LIVE。TERM 支持自然语言输入、固定问答、关键词检索及年份和标签旋钮；关键词只匹配公开文章标题、摘要和标签，无法回答或没有结果时留在 TERM 内提示，不转入全局搜索、不加载全文索引。LIVE 按需读取 Mastodon 公开原创动态，双旋钮逐条浏览，FULL 阅读完整内容。当前不接模型，未来只在访客明确触发时才外发提问。见 [DR-007](../decisions/kohsruhe-decision-records.md#dr-007--生活动态只在-crt-的-live-频道展示)。

## 内容来源与部署

- **静态内容：** 一篇一个 Markdown 文件，图片分开存放。首页最新文章、`/blog`、TERM 和全局搜索共用公开文章目录。彩蛋不进入索引、RSS 或 sitemap，隐藏不等于保密。Vue 3 + Vite SSG 为每篇文章生成 `/blog/:slug` 静态正文，停用 JavaScript 或 `/api/moments` 不可用时仍可阅读。部署到 Cloudflare Workers + Static Assets，从 Workers Free 起步。
- **导航：** 栏目和文章都有可复制的链接，展示编号不影响地址。切换页面时保留外围地图、状态栏、昼夜模式和全局搜索；首页 About 仍通过 `/#whoami` 定位。详见 [ADR-004、ADR-005](../decisions/kohsruhe-decision-records.md)。
- **Memos：** 手机继续用 Memos 记录零散笔记，用户手动给选中的公开记录加发布标签。网站按时间线展示，不索引正文。生产 Worker 每天同步符合发布条件的公开快照到 Workers KV，访客只读取快照；同步失败时可短期保留上一份快照。首版不用 D1，发布规则、时效与撤回边界见 [ADR-002](../decisions/kohsruhe-decision-records.md)。

## 首版展示与预览

从精选内容重新起步。保留当前 slug，不做旧站 URL 重定向。新站已接管 `kohsruhe.com` 与 `www.kohsruhe.com`，旧站地址直接 404，不做映射或批量 301；`PREVIEW` 标记已删除。见 [DR-006](../decisions/kohsruhe-decision-records.md#dr-006--切换到正式域名不做旧站-url-映射)。

**最初确认的五项展示计划（已迁入仓库，不等于已对外发布）：**

1. 《从 Cusdis 到 Remark42：博客评论系统迁移记》
2. 《嵌入式系统的可预测性》
3. 周报 #10《智能家居和 Vibe Coding 的尝试》
4. 周报 #13《记一次失败的小红书起号经历》
5. 《第一性原理理解 LLM》

《高效阅读 AUTOSAR 官方文档》不在最初五项中，现已迁入。上线前按实际公开目录复核，不以最初五项为限。

## 待核实与未决

- **Memos：** 核实生产 Worker 到 Memos 的可达性及附件 API；照片提供方式（未选 R2）仍未定。
- **数据和上线：** 书签来源为 `kohsmemo-summary` 的 `latest.json`，已改为独立刷新快照，普通构建只读快照。正式域名下的分享信息、RSS、sitemap 与 HTML 404 已在 2026-12-24 抽查通过；发布构建必须提供 `SITE_URL`（ADR-006）。仍待核实：线上地图实际渲染、Cron 与 Worker secrets 状态、逐篇隐私与图片核对。天气、设备与 agent 来源待核实。
