# Kohsruhe P0 发布内容清点与差距分析

**日期：** 2026-12-22  
**基线：** `bd72ea52a940f12b6d5822ce1e0800f45598acf7`（短 SHA `bd72ea5`，分支 `dev`）  
**范围：** 只读检查发布内容与公开资源；未修改代码、内容或文档，未提交、未部署。

## 1. 当前基线与工作区状态

- 分支：`dev`
- HEAD：`bd72ea52a940f12b6d5822ce1e0800f45598acf7`（短 SHA `bd72ea5`）
- 检查时工作区：干净；`git status --short --branch` 显示 `## dev...origin/dev [ahead 3]`，没有未提交改动。本报告作为新文件写入后，工作树仅多出该未跟踪文件。
- 本次检查基于源码、内容文件和测试代码；未运行构建或测试，未访问真实 Memos、生产 KV 或外部私密资源。

## 2. 各栏目内容清点汇总

### 2.1 Blog 公开文章清点

**依据：** 直接读取 `content/blog/*.md` 的 front matter。共 31 个 Markdown，全部声明 `status: public`；没有发现 `draft` 或 `private` 的 Blog 文件。以下为完整公开集合，按日期倒序排列，不把最初确认的五篇当作完整清单。源文件均为 `content/blog/<slug>.md`。

| 日期 | 标题 | slug | 正文 URL |
|---|---|---|---|
| 2026-10-13 | 聊聊通胀 | `inflation-beyond-money` | `/blog/inflation-beyond-money` |
| 2026-09-15 | 借助 UML Model 深入 AUTOSAR BSW | `autosar-bsw-uml-model` | `/blog/autosar-bsw-uml-model` |
| 2026-09-11 | 周报 #13 记一次失败的小红书起号经历 | `weekly-13` | `/blog/weekly-13` |
| 2026-09-10 | 高效阅读 AUTOSAR 官方文档 | `how-to-read-autosar-specifications` | `/blog/how-to-read-autosar-specifications` |
| 2026-09-07 | 给博客加了一张旅行地图 | `travel-map-on-about` | `/blog/travel-map-on-about` |
| 2026-08-28 | 周报 #12 重置的诱惑和失焦的当下 | `weekly-12` | `/blog/weekly-12` |
| 2026-08-24 | 装修笔记：家庭网络和全屋智能 | `home-networking` | `/blog/home-networking` |
| 2026-08-22 | 从 Cusdis 到 Remark42：博客评论系统迁移记 | `cusdis-to-remark42` | `/blog/cusdis-to-remark42` |
| 2026-06-11 | 可穿戴设备的两点启发 | `from-phone-to-ai-native-device` | `/blog/from-phone-to-ai-native-device` |
| 2026-06-10 | AI 博客问题挑战 | `ai-blog-question-challenge` | `/blog/ai-blog-question-challenge` |
| 2026-05-27 | 第一性原理理解 LLM | `llm-first-principles` | `/blog/llm-first-principles` |
| 2026-05-26 | [译] 为什么你的「AI 优先」战略很可能是错的 | `why-your-ai-first-strategy-is-probably-wrong` | `/blog/why-your-ai-first-strategy-is-probably-wrong` |
| 2026-05-25 | 嵌入式系统的可预测性 | `embedded-predictability` | `/blog/embedded-predictability` |
| 2026-05-19 | [译] 软件工程 20 条定律 | `the-20-software-engineering-laws` | `/blog/the-20-software-engineering-laws` |
| 2026-05-08 | 速查表 | `cheat-sheet` | `/blog/cheat-sheet` |
| 2026-03-23 | 周报 #11 无题 | `weekly-11` | `/blog/weekly-11` |
| 2026-03-06 | 周报 #10 智能家居和 Vibe Coding 的尝试 | `weekly-10` | `/blog/weekly-10` |
| 2026-02-27 | 周报 #09 过年的日子 | `weekly-9` | `/blog/weekly-9` |
| 2024-10-13 | 周报 #08 国庆长假和这就是牛市吗 | `weekly-8` | `/blog/weekly-8` |
| 2024-10-12 | 摄影：呼伦贝尔的秋 | `hulunbuir-in-autumn` | `/blog/hulunbuir-in-autumn` |
| 2024-09-22 | 周报 #07 欢迎来到联邦宇宙 | `weekly-7` | `/blog/weekly-7` |
| 2024-09-16 | 周报 #06 锻炼、混沌和技术债 | `weekly-6` | `/blog/weekly-6` |
| 2024-09-08 | [译] 嵌入式工程学习路线图 | `embedded-roadmap` | `/blog/embedded-roadmap` |
| 2024-09-08 | 周报 #05 你一生的故事 | `weekly-5` | `/blog/weekly-5` |
| 2024-09-01 | 周报 #04 专注力和工作的意义 | `weekly-4` | `/blog/weekly-4` |
| 2024-08-25 | [译] AI 学习法典 | `a16z-ai-canon` | `/blog/a16z-ai-canon` |
| 2023-08-06 | 周报 #03 长安三万里 | `weekly-3` | `/blog/weekly-3` |
| 2023-07-23 | 周报 #02 热爱可抵岁月漫长 | `weekly-2` | `/blog/weekly-2` |
| 2023-07-21 | 在终端中自动提示 Git 信息 | `git-info-in-shell-prompt` | `/blog/git-info-in-shell-prompt` |
| 2023-07-16 | 周报 #01 学而不思则罔 | `weekly-1` | `/blog/weekly-1` |
| 2023-03-06 | 薅一把 ChatGPT API | `chatgpt-api-python` | `/blog/chatgpt-api-python` |

正文链接与图片检查结果：

- **站内相对链接：2 处**，均指向现有路由或锚点：
  - `travel-map-on-about.md` → `/#whoami`；对应 `src/site.ts:4` 的 `ABOUT_ID` 和首页 About 区块。
  - `weekly-10.md` → `/bookmarks`；对应 `src/site.ts:13` 的栏目路由。
- **发现 1 处指向旧站的绝对链接：**
  - `content/blog/chatgpt-api-python.md:48` → `https://www.kohsruhe.com/zh/2022/12/manage-multi-pythons/`
  - 该路径不属于当前 `/blog/:slug` 集合；旧站下线后可能成为死链。本次按要求未做旧站 URL 映射或 301。
- 另有若干指向 `kohsruhe.com` 子域的绝对链接（如工具、婚礼、数字花园、阅读和评论子域），按外部链接处理，未验证可达性。
- **本地图片：**共 4 处引用、4 个唯一文件，全部位于 `content/blog/images/` 且文件存在：
  - `cusdis-to-remark42.md`：2 张；
  - `weekly-10.md`：1 张；
  - `weekly-13.md`：1 张。
  - 没有发现缺失的本地图片，也没有发现 `public/` 中的 Blog 本地图片副本。
- **外部图片：**共 45 处引用，分布在 15 篇文章中，全部为 `https://images.kohsruhe.com/...`，没有其他外部图片域名。构建代码接受该 HTTPS 域名（`scripts/blog.ts:133`），但图片是否真实存在、域名是否可用未验证。
- **占位内容/待替换链接：**未发现 `TODO`、`FIXME`、`placeholder`、`占位`、`待替换` 等明显占位正文。`example.com` / `localhost` 仅出现在 `cusdis-to-remark42.md` 的配置代码示例中，属于技术示例，不是样例栏目链接。
- **图片版权/隐私：**4 张本地图片和 45 张 R2 图片（部分为截图或带个人信息的界面）需要作者确认公开许可、截图是否已脱敏，以及是否仍适合公开。
- **内容质量备注：**部分图片的 `alt` 是文件名或纯数字（例如多个 `autosar-*`、`weekly-9`、`weekly-11` 等），不影响 P0 发布范围，但建议后续补充可读说明。

### 2.2 其他栏目清点汇总表

| 栏目 | 代码事实/数据来源 | 示例、占位与临时链接 | 需作者确认 | 移除样例后的空数据处理 | 依赖这些数据的现有测试 |
|---|---|---|---|---|---|
| **Photos** | `content/photos/karlsruhe.yaml`、`mornings.yaml` 均为 `public`；共 2 个相册、4 张照片；4 张均为 `content/photos/images/*.svg` 本地自绘 SVG | `README.md:150` 明确写着“当前照片为本地自绘的示例图”；无 `example.com` 等临时链接 | 需替换/移除样例；真实照片的公开许可、隐私（人脸、地点、元数据）、标题/说明/标签需确认 | `/photos` 空相册列表会显示 `No albums yet.`（`src/photos-page.vue:110`），路由仍存在（`src/main.ts:93`）；但构建插件要求 `content/photos` 目录存在（`scripts/photos.ts:48`），且每个公开相册至少有一张照片（`scripts/photos.ts:59`） | `tests/channel-pages.spec.ts`：`2 albums`（128）、`/photos/karlsruhe` 与图片（275-381）、查看器/滑动（542-600）、无 JS/手机尺寸（626-673）。`tests/photos.spec.ts` 使用临时夹具，不依赖当前样例相册 |
| **Lab** | `src/lab.ts` 共 6 条、3 个分组；其中 4 条没有链接，2 条有外链 | `src/lab.ts:1` 注释明确为 `Sample entries`；`README.md:153` 写明“条目为示例”；临时链接位于 `src/lab.ts:22`（`https://example.com/migration`）和 `src/lab.ts:27`（`https://example.org/req2polarion`） | 需确认每条项目是否真实存在、描述是否准确、外链是否应替换为真实地址；`local` 语义是否保留也需确认 | 将 `lab` 设为 `{}` 或空分组时页面不崩溃，显示 `0 projects` 和 `0/0/0/0`；没有专门的空状态文案 | `tests/channel-pages.spec.ts:494-504` 断言 `6 projects`、数字 `6/3/2/4`、分组和 `example.com/migration`；`tests/channel-pages.spec.ts:646-651` 等无 JS/手机测试依赖表格行数 |
| **Media** | `src/media.ts:27-56` 为 Book/Movie/Series/Game 各 5 条，共 20 条；只保留标题、作者/导演/工作室、发行年份，部分没有状态/完成日期 | 代码和 `README.md:151` 未明确写“示例”；但历史评审 `docs/reviews/2026-12-21-design-review.md` 的 P0-3 明确称 `src/media.ts` 为“4 类 × 5 条示例”。当前无 `example.com` 链接 | 需作者确认真实性：这些是否是真实阅读/观看/游戏记录；还是示例数据，需要替换或清空。个人日期和状态不能从发行年份推断 | 保持四个键、数组为空时页面显示 `0 kept`/各标签 0，表格只有表头，不崩溃；若删除键本身，`media-page.vue` 访问 `media[type]` 会出错 | `tests/channel-pages.spec.ts:383-421` 断言 `Book5/Movie5/Series5/Game5`、`5 kept` 和首行具体条目；`531-538`、`667-670` 等也依赖当前行数/名称 |
| **About** | `src/about-profile.vue` 是硬编码内容，不是外部数据列表；包含自述、位置、`mailto:` 邮箱、教育/工作经历、NOW 文案和头像 `/avatar.webp`（`src/about-profile.vue:59`、`:80-100`）；`True name` 只是遮挡交互，没有存储真实姓名值（`:65`） | 未发现 `example.com` 等临时链接；没有“示例”标记，内容看起来是真实个人资料 | 需确认公开位置、联系方式、教育/工作经历、NOW 文案是否仍准确且愿意公开；确认头像的公开许可/隐私；NOW 可能过期（历史评审 P1-13） | 静态模板，没有数组空状态；移除字段需要直接改模板 | `tests/homepage.spec.ts:64-106` 断言标题、邮箱、背景经历、头像/About 链接；`tests/homepage.spec.ts:1128-1187` 断言 About 导航、`Travel archive` 和年份控件；`tests/channel-pages.spec.ts:146-154`、`617-622` 也依赖 About 结构和文案 |
| **Footprints** | `src/footprints.json` 共 166 个地点、174 次到访、其中 89 次带备注（2011–2026 年）；`README.md:163` 说明来自旧站公开 About 的 `data/travel.yaml` 并已逐条对照公开页面；无 `example.com` 链接 | 不是按 README 定义的样例数据；但包含具体地点、日期和个人备注，需作者确认继续公开的隐私与许可 | 需逐条确认 166 个地点、89 条备注和坐标是否适合长期公开；是否需要删减或脱敏；当前地图未配置时显示 `Map not configured.`（`src/footprints.vue:222`），与最新计划的 P1 要求“缺高德配置时隐藏整块”不一致 | `places=[]` 时计数显示 `0 places`，地图无点位，不崩溃；无地图配置时仍会显示外层区块和年份按钮 | `tests/footprints.spec.ts:22` 断言 `Map not configured / Map failed to load`；`:30-36` 断言 `30/10/103 places`；`:114-166` 断言 166 个点位及特定地点/日期/备注。修改数据、隐藏区块或移除地图降级文案都需要更新测试 |

### 2.3 `public/` 资源与本地/外部发布边界

`vite.config.ts` 没有覆盖默认 `publicDir`，因此 `public/` 会按 Vite 默认行为直接复制到构建产物。当前 `public/` 只有以下 5 个文件：

| 文件 | 大小 | 用途与结论 |
|---|---:|---|
| `public/avatar.webp` | 23K | `src/about-profile.vue:59` 的身份卡头像；需要保留，作者需确认头像公开许可/隐私 |
| `public/favicon.ico` | 15K | `src/site-shell.vue:72` 的默认网站图标；需要保留 |
| `public/signal-lost.svg` | 169B | `src/site-shell.vue:72` 在标签页隐藏时切换的图标；有明确用途，不是遗留文件 |
| `public/map/karlsruhe.json` | 184K | `src/map-surround.vue:72` 读取的本地 OSM 外围地图数据；README:178 记录 OSM/ODbL 署名；需要保留 |
| `public/pseudoyuOS-LICENSE.txt` | 1.1K | 多处源码注释和 README:132 引用的 MIT 许可说明；需要保留 |

**结论：**未发现 `public/photos/`、`public/blog-images/`、样例附件、备份文件或其他明显不必要的公开资源。当前 5 个文件都有用途或属于许可/来源说明。

**本地附件与外部对象 URL 的发布边界（代码事实）：**

- **Blog 本地图片：**`scripts/blog.ts:109` 只处理 `status: public` 的文章；本地图片必须是 `images/<filename>`，会校验文件存在（`scripts/blog.ts:138-142`），再通过 `emitFile` 输出到 `/blog-images/<slug>/<name>`（`scripts/blog.ts:221`）。未被公开文章引用的本地图片不会进入产物，缺图会中止构建。
- **Photos 本地图片：**`scripts/photos.ts:55` 跳过 `draft`/`private`；只有公开相册引用的本地图片才会读入并输出为 `/photos/<name>`（`scripts/photos.ts:80-81`、`:20`）。未引用图片不会输出，缺图会中止构建。
- **外部 R2 图片：**Blog 只接受 `https://images.kohsruhe.com/...` 的 HTTPS 图片地址（`scripts/blog.ts:133`）；Photos 也允许该 R2 域名的 URL。构建不下载、不代理这些外链，原样保留 URL。`private`/`draft` 只控制本站输出，**不能**撤回公开 Git 中的源码/历史，也不能保护已经公开的 R2 对象或其他外部 URL（`README.md:41-43`、`79-82`）。
- **`public/` 是整目录复制：**没有按 `status` 过滤或按引用关系裁剪的机制。当前文件都有用途，但以后不能把草稿、私密照片或敏感附件放进 `public/`。
- **Memos/生产 KV：**本次未访问，未检查上游公开可见性或 KV 快照；相关边界不计入本次源码清点结论。

## 3. 明确需要修复的问题

1. **Photos 仍发布自绘示例内容（P0 内容范围问题）**
   - 位置：`content/photos/karlsruhe.yaml`、`content/photos/mornings.yaml`、`content/photos/images/*.svg`
   - 依据：`README.md:150` 明确“当前照片为本地自绘的示例图”；两个相册均为 `public`，会进入页面、数据包和 sitemap。
   - 处理：替换为作者确认授权和隐私的真实照片，或移除样例；不要把自绘示例图作为正式内容上线。

2. **Lab 含示例条目和两个临时链接（P0）**
   - 位置：`src/lab.ts:1`、`src/lab.ts:22`、`src/lab.ts:27`
   - 依据：源码注释 `Sample entries`，README:153 说明条目为示例；`example.com` 和 `example.org` 是临时链接。
   - 处理：移除或替换这两个链接；确认项目名称和描述是真实内容，否则清空列表。

3. **Media 数据真实性未确认，现为 4×5 条目（P0 内容范围问题）**
   - 位置：`src/media.ts:27-56`
   - 依据：历史评审 P0-3 将 `src/media.ts` 列为 4 类 × 5 条示例；当前数据没有个人状态或完成日期，README 也没有说明其中哪些是真实记录。
   - 处理：作者确认真实清单；不真实或未确认的条目应替换或清空，不要以发行年份推个人状态/日期。

4. **Blog 正文有一处旧站绝对链接**
   - 位置：`content/blog/chatgpt-api-python.md:48`
   - 内容：`https://www.kohsruhe.com/zh/2022/12/manage-multi-pythons/`
   - 依据：该文章不在当前 31 篇 `/blog/:slug` 中；旧站下线后会成为风险链接。本次不执行旧站 URL 映射或 301，但应在内容侧确认替换、移除，或保留旧站。
   - 附加：45 张 R2 图片与 4 张本地图片的版权/隐私/脱敏也需要作者确认。

5. **Footprints 无地图配置时的表现与最新开发计划不一致（P1）**
   - 位置：`src/footprints.vue:23`、`:222`
   - 依据：当前没有 `VITE_AMAP_KEY` 时仍显示 Footprints 区块、年份按钮和 `Map not configured.`；最新 `docs/development-plan.md` 的 P1 要求“正式站缺高德配置时隐藏整块”，而不是历史评审建议的地点列表。
   - 处理：按最新计划在 P1 实现隐藏，并同步调整 `tests/footprints.spec.ts:22` 等断言。

6. **移除全部 Photos 样例时，构建立即依赖 `content/photos` 目录存在**
   - 位置：`scripts/photos.ts:48`
   - 依据：`readdirSync(folder)` 没有对不存在的目录做保护。若删掉两个 YAML 且 Git 不保留空目录，构建会直接抛错；若目录仍在但无 YAML，则 `/photos` 可以显示 `No albums yet.`。
   - 处理：决定清空样例时保留目录或让插件容忍目录不存在，并补充空相册构建/页面测试。

7. **现有测试大量写死样例数据，替换或清空样例后会失败**
   - 位置与依据：
     - Photos：`tests/channel-pages.spec.ts:128`、`:275-381`、`:542-600`、`:626-673`（`2 albums`、具体相册/图片/caption/尺寸）；
     - Lab：`tests/channel-pages.spec.ts:494-504`（`6 projects`、`6/3/2/4`、`example.com/migration`）；
     - Media：`tests/channel-pages.spec.ts:383-421`（每类 5 条、首行名称）、`:531-538`、`:667-670`；
     - About：`tests/homepage.spec.ts:64-106`、`:1128-1187`（邮箱、经历、About 导航等）；
     - Footprints：`tests/footprints.spec.ts:30-36`、`:114-166`（30/10/103/166、具体点位与备注）。
     - `tests/photos.spec.ts` 使用临时夹具，不依赖当前样例相册；这一点可以保留。
   - 处理：内容确定后同步更新测试；更好的方向是按公开集合或夹具推导断言，避免写死具体条目和总数（与开发计划 P1 第三批一致）。

8. **文档与当前内容存在漂移，评审的预期需要核对**
   - `README.md:58` 写“首批 5 篇的链接不变”，但当前新站是 `/blog/:slug`，历史评审 P2-10 也指出这句话与迁移结果不一致；需要确认原意后修正或删除。
   - `README.md:150`、`:153` 已明确标注 Photos/Lab 为示例；完成内容替换后应同步更新；Media 是否示例也应在作者决定后写清。

## 4. 需要作者决策的事项

| 事项 | 可选方案 | 推荐方案 |
|---|---|---|
| **Photos 样例** | A. 用真实照片替换两个样例相册，并确认每张图的许可、隐私和标签；B. 移除两个样例相册和 4 张 SVG，保留 `/photos` 的 `No albums yet.` 空状态，后续再补真实相册 | 推荐 **A 仅在真实照片已确认授权后使用**；否则选 B。不要带着自绘示例图上线 |
| **Lab 样例** | A. 替换为真实项目清单和真实外链；B. 清空为 `0 projects`/空表格，保留栏目壳；C. 只保留能确认真实且有公开链接的条目 | 推荐先移除 `example.com/org` 临时链接；有真实项目则选 A，否则选 B。不要把站点已有功能的描述当成未经确认的“项目” |
| **Media 示例** | A. 作者提供真实 Book/Movie/Series/Game 清单、状态和完成日期；B. 清空四个数组，页面显示各类 0 条；C. 只保留已确认的少量条目 | 推荐 A 或 C，只公开已确认的真实记录；如果暂无数据，选 B。不要从发行年份推断个人状态或日期 |
| **About 个人信息与 NOW** | A. 确认当前邮箱、位置、教育/工作经历、NOW 文案和头像均可公开，并更新过期 NOW；B. 删除或弱化位置、经历和 NOW，仅保留必要联系方式；C. 保留当前结构但在上线前逐项刷新 | 推荐 A：作者确认有意公开的字段，至少更新或删除容易过期的 NOW；如果联系方式/位置不再希望公开则选 B |
| **Footprints 隐私与发布范围** | A. 经作者逐条确认后继续公开全部 166 个地点和 89 条备注；B. 删除或模糊敏感地点/备注后再公开；C. 暂缓公开 Footprints，直到完成隐私核对和高德配置方案 | 推荐 B 或 A：先逐条核对个人地点/备注，敏感内容删减后再公开；无高德配置时按最新计划隐藏整块 |
| **Blog 旧站链接** | A. 替换为新站内部对应文章或当前可用来源；B. 删除该链接并改为可公开的说明；C. 保持旧站上线并确保该 URL 可达 | 推荐 A 或 B，在旧站下线前处理；不做批量 301 或旧站映射 |
| **外部 R2 图片** | A. 确认 `images.kohsruhe.com` 可访问、45 个对象存在且作者拥有公开许可；B. 不可用时替换/移除对应图片或改存本地图片；C. 保持现状但接受上线前人工核对 | 推荐先执行 A；发现不可达或权利不明时按 B 处理，不要通过构建下载外部私有资源 |
| **README 迁移说明** | A. 删除“首批 5 篇链接不变”并改成准确描述；B. 说明原意并保留更新后的表述 | 推荐 A，避免继续误导 |

## 5. 建议拆分的后续开发任务

1. **P0：清理并确认公开样例内容（Photos、Lab、Media）**
   - 依据作者决策替换或清空样例；移除 `example.com/org`；同步更新 README 和 `tests/channel-pages.spec.ts`；如果清空 Photos，处理 `content/photos` 空目录构建问题。
2. **P0：处理 Blog 旧站链接并核对图片权利/可用性**
   - 修复或移除 `content/blog/chatgpt-api-python.md:48` 的旧站链接；逐一确认 45 张 R2 图片、4 张本地图片的可用性、版权和脱敏情况。
3. **P0：更新内容依赖测试，避免写死样例总数和名称**
   - 将 Photos/Lab/Media/About/Footprints 相关断言改为基于公开集合、固定测试夹具或当前选择的数据；至少不要再把 `2 albums`、`6 projects`、`5 kept`、`166 places` 等样例数字硬编码在业务测试中。
4. **P1：实现 Footprints 无高德配置时的整块隐藏**
   - 按最新 `docs/development-plan.md` P1 调整 `src/footprints.vue`，同步修改 `tests/footprints.spec.ts`；保留地图加载失败重试和年份/备注行为测试。
5. **P1：同步 README 与内容说明**
   - 修正“首批 5 篇的链接不变”等已漂移描述，并在作者完成内容决策后更新 Photos/Lab/Media/Footprints 的数据来源和示例状态说明。
6. **P1/P2（非 P0 阻塞）：图片质量整理**
   - 为 alt 为文件名/数字的图片补充可读替代文本；按计划后续处理懒加载、尺寸或加载体验问题。

## 6. 未验证事项

- **外链与图片可达性：**未对 45 张 `images.kohsruhe.com` 图片、正文中的外部链接、旧站链接或 `kohsruhe.com` 子域进行网络请求；HTTP 状态、对象是否存在、证书、CORS 和长期可用性均未验证。
- **真实上游：**未访问真实 Memos，未调用生产同步，未读写生产 KV，未检查上游记录公开范围及 KV 快照；本次没有读取任何凭据或私密资源。
- **人工授权与隐私：**未由作者确认 Photos/Media 内容真实性，未确认 4 张本地图片、45 张 R2 图片、About 头像/联系方式/经历/NOW、Footprints 地点与备注的公开许可和隐私处理。
- **实际构建产物：**本次未运行 `npm run build`、类型检查、测试或预览，也未核验生成 HTML、数据分包、`sitemap.xml`、`rss.xml` 和 `public/` 文件在 `dist` 中的实际内容；以上结论来自源码、内容文件和测试代码的只读检查。
- **绝对 URL 与部署配置：**正文 URL 按站内路径 `/blog/<slug>` 统计；`SITE_URL` 的实际生产值、最终域名与产物中的绝对链接未验证。
- **旧站退役状态：**未确认 `www.kohsruhe.com/zh/2022/12/manage-multi-pythons/` 当前是否仍可访问，也未确认旧站下线时间；该链接的最终处理需要人工核对。
