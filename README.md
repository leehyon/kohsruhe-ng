# Kohsruhe

Kohsruhe 的首页预览由 Vue 3 + Vite SSG 构建。五城 TRACE 保留原轨迹，末站为 Shanghai；首页标题标示 Putuo, Shanghai。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+ 及 npm。

```shell
npm ci
npm run dev
```

使用 `npm run build` 执行类型检查并预渲染首页。运行 `npm run preview` 可在本机查看 `dist` 里的构建产物；`dist` 可直接用作 Cloudflare Workers + Static Assets 的静态资产目录。`wrangler.jsonc` 只把 `/api/*` 交给 Worker 脚本，静态资源不经脚本。此分支没有创建或部署 Cloudflare 资源。

执行 `npx playwright install chromium` 安装测试浏览器后，运行 `npm run build` 和 `npm test`，验证预渲染、频道切换、CRT 电源、昼夜、搜索及不同屏幕宽度下的导航。

## Moments

Moments 由同源 `GET /api/moments` 提供。生产只读 Workers KV 的最新公开快照，不会因访客访问而请求 Memos。本地 `npm run dev` 和 `npm run preview` 仍直读 Memos，复用生产同步的发布规则（见 [ADR-002](docs/decisions/kohsruhe-decision-records.md)）。

发布条件：顶层速记、`visibility == "PUBLIC"`、带发布标签（默认 `kohsruhe`）。回复和非公开速记即使带标签也不会返回；返回文本会去掉发布标签本身。

本地读取 Memos 需要把配置写到仓库外，`node scripts/memos-fetch.mjs` 和 vite 中间件都会读它：

```shell
mkdir -p ~/.config/kohsruhe && chmod 700 ~/.config/kohsruhe
printf 'MEMOS_TOKEN=你的个人访问令牌\n' > ~/.config/kohsruhe/memos.env
chmod 600 ~/.config/kohsruhe/memos.env
node scripts/memos-fetch.mjs
```

`MEMOS_BASE_URL`（默认实例地址）、`MEMOS_PUBLISH_TAG`（默认 `kohsruhe`）、`MEMOS_PAGE_SIZE`（默认 50）可选；`MEMOS_ENV_FILE` 可指向其他文件；环境变量优先于文件。没有 token 时以匿名方式访问，是否可读由 Memos 实例决定。

脚本、dev 中间件和 Worker 用同一份规则；`scripts/memos-fetch.mjs` 打印命中的记录和诊断信息（公开但没标签、带标签但不公开）。

### 生产部署与手动同步

1. 登录目标 Cloudflare 账户后，运行 `npm run build` 和 `npx wrangler deploy`。首次部署时 Wrangler 可以为 `MOMENTS_KV` 创建命名空间并回填 ID；如已有专用于 Moments 的命名空间，可在 `wrangler.jsonc` 的对应绑定中填写它的 `id`。
2. 如果 Memos 不允许匿名读取公开记录，用 `npx wrangler secret put MEMOS_TOKEN` 设置上游令牌。用 `npx wrangler secret put MOMENTS_SYNC_TOKEN` 设置独立的随机手动同步密钥（如用 `openssl rand -hex 32` 生成）。未设置时，手动入口关闭；两个密钥都不要写入仓库。
3. 首次部署后手动同步一次，不必等到北京时间次日 `03:00`。在 Bash 中运行以下命令，将 `WORKER_URL` 设为实际部署地址（不带结尾 `/`）：

   ```bash
   read -rsp 'Moments sync token: ' sync_token
   printf '\n'
   printf 'Authorization: Bearer %s\n' "$sync_token" |
     curl --fail-with-body --silent --show-error --request POST --header @- "$WORKER_URL/api/moments/sync"
   unset sync_token
   ```

   成功返回 `syncedAt` 和 `count`。等 KV 更新传播后，用 `GET /api/moments` 验证博客读取的结果；通常最多约 60 秒，包括此前读到空键的位置。与定时任务或另一次手动同步错开，避免并行覆盖。

成功同步会替换整份快照，包括空列表。同步失败不会写入，快照达到 72 小时或尚未生成时，接口返回 `503`，静态博客不受影响。撤回时先在 Memos 取消发布，再手动同步；若上游不可用，可从 Cloudflare 控制台删除 `MOMENTS_KV` 中的 `moments:published:v1`，暂停展示整个频道。更新和删除都不是立即全球可见。

## 预览范围

- 首页标题每 5.2 秒轮换一组文案，原词划掉后逐步解码改口词。点击或按 Enter 可换句；悬停、聚焦、移出视口或切到后台时暂停轮换，开启减少动态效果时只手动切换。动效改编自 pseudoyuOS 的 MachineHome（[MIT 许可](public/pseudoyuOS-LICENSE.txt)）。
- 鼠标悬停或用 Tab 聚焦导航、标题、文章或 CRT 控件时，黄色四角框跟随目标。触屏点按不显示取景框，开启减少动态效果时直接定位。取景框改编自同一许可下的 MachineLayer 和 machine.css。
- 频道与样例摘要在首页内切换；不生成独立内容页，也没有迁移旧站正文。状态栏时间来自访客设备。
- 状态栏右侧的 `CTRL K >#` 按钮（或页面任意位置的 `/`、`Ctrl+K` / `⌘K`）打开一个全局搜索面板，样式改编自 pseudoyuOS 的 `⌘K` 面板（同一 MIT 许可）。面板一次列出频道与公开静态样例，方向键选择、Enter 打开、Esc 或点背景关闭并把焦点还给打开前的元素；Tab 只在面板内循环。在输入框内输入 `/` 只是字符。面板打开时背景布局和滚动位置不变，只有结果区可滚动；搜索不操作 CRT 的电源、旋钮或屏内提示符。
- 原生滚动条已隐藏（`scrollbar-width: none`），滚动方式不变（滚轮、键盘、触摸）；窗口右边缘的街道地图空隙里画一把刻度尺：每 5% 一个刻度，首页各区块（hero、Moments、Latest posts）各有一道横线，屏幕正在读的那一道为黄色，上下两条横线标出当前视口覆盖的页面范围。刻度尺只作指示，`pointer-events: none`；窗口右侧没有地图边距时（手机，≤620px）不显示。改编自同一许可下的 motion.ts（reticle）和 machine.css。
- CRT 的频道预设、YEAR / TOPIC 旋钮、搜索和文章预览只影响屏内内容；下方栏目由页面导航控制。结果区不显示滚动条，仍可用滚轮或触屏滚动。旋钮支持点击、轻触和方向键，Home 键恢复 `ALL`。
- 首次进入首页和每次打开 PWR 时，CRT 从亮点展开为横线，再恢复完整画面；开启减少动态效果时直接显示。
- YEAR 预留 2022–2026 年，并包含档案中其他已核实的年份；无日期的演示条目仅在 `ALL` 下显示。整年没有文章时显示缓慢漂移的旅行者号探测器与 `NO SIGNAL · 年份`，开启减少动态效果时画面静止。仅因主题或关键词无匹配时显示普通搜索提示。
- 搜索匹配公开静态样例的频道名（含中文别名）、标题与摘要。Weekly 和 Essays 预设只显示所选频道的档案；Moments 预设可浏览时间线，Moments 不纳入档案搜索。
- Moments 频道显示 `/api/moments` 返回的真实速记；没有数据时显示对应提示（`Loading moments…` / `No moments yet.` / `Moments unavailable.`），不再显示静态样例。API 响应使用 `no-store`，不在 KV 之外增加 HTTP 缓存。
- 没有接入 AI 或 D1/R2。后续边界见[设计决策记录](docs/decisions/kohsruhe-decision-records.md)。

## Footprints

进入 Footprints 频道才加载[公开足迹](src/footprints.json)。来源为[旧站 About](https://www.kohsruhe.com/zh/about/) 的 `data/travel.yaml`（`779b570`），已逐条对照公开页面。沿用 GCJ-02 坐标，同名地点按首次位置合并。

表头固定为单行五个按钮：`All`（默认）、访客本地日历的今年、去年、前年和 `Earlier`（前年之前的全部到访）。即使某年没有记录也保留该按钮。切换范围会关闭浮层、更新地点数并调整地图视野。点选标记只显示该范围内的到访日期和原文备注，关闭按钮或 Esc 可收起浮层。`All` 恢复所有年份和点位。未配置地图时仍可切换表头查看地点数。

启用交互地图需要同时准备以下两项：

1. 在高德控制台申请 **Web 端（JS API）** Key，限制允许的站点域名。将公开的 JS Key 设为构建环境变量 `VITE_AMAP_KEY`，或在未跟踪的 `.env.local` 中设置，重启开发服务器或重新构建。该值会出现在浏览器中。
2. 按[高德安全代理文档](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode)配置同源 `/_AMapService`：优先将 `/v4/map/styles` 转至 `webapi.amap.com`，其余代理路径转至 `restapi.amap.com`，去掉固定前缀并由服务端追加 `jscode`。安全密钥只存于代理服务端，**不要**放进 `VITE_*`、客户端文件或版本库。静态构建本身不提供代理，本地联调也需通过已配置代理的同源入口访问。

未设置 Key 时不请求 SDK；缺少配置或加载失败时仅在地图内提示。地图采用高德 JS API 2.0 [官方灰色和暗色底图](https://lbs.amap.com/api/javascript-api-v2/guide/map/map-style)，不修改高德 Logo 或版权。首页外围地图和 TRACE 不依赖高德。

## 外层地图

[外围背景](src/map-surround.vue)绘制 Karlsruhe 市中心的 OpenStreetMap 街道图：三级道路、水域、铁路与电车线、草地与公园、较大的建筑轮廓，以及少量地名标注；不画摄像头、门牌和小型构筑物。圆标以王宫花园（Schlossgarten）草地西沿为锚点，让王宫建筑整体位于圆标右侧。桌面和手机端的圆标均位于视口正中心，由正文窗口遮挡；经纬度标注固定在地图右下角，也由正文窗口遮挡。若滚动标尺与经纬度处于同一竖列，标尺在标注上方结束。

[本地矢量路径](public/map/karlsruhe.json)由 [scripts/karlsruhe-map.mjs](scripts/karlsruhe-map.mjs) 手动运行生成：向 Overpass 查询约 4.4×3.2 km 的框（S 48.9991、W 8.3731、N 49.0280、E 8.4334），投影成以框西北角为原点的整米坐标后裁切、简化；建筑面积小于 250 m²、草地小于 300 m² 的不收录。运行时不请求地图服务，只读取同源静态文件。数据 © OpenStreetMap contributors，ODbL，页脚署名。
