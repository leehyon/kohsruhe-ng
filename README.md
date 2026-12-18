# Kohsruhe

Kohsruhe 的首页预览由 Vue 3 + Vite SSG 构建。五城 TRACE 保留原轨迹，末站为 Shanghai；首页标题标示 Putuo, Shanghai。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+ 及 npm。

```shell
npm ci
npm run dev
```

使用 `npm run build` 执行类型检查并预渲染首页。运行 `npm run preview` 可在本机查看 `dist` 里的构建产物；`dist` 可直接用作 Cloudflare Workers + Static Assets 的静态资产目录，无需 Worker 脚本或 SSR 服务器。此分支没有创建或部署 Cloudflare 资源。

执行 `npx playwright install chromium` 安装测试浏览器后，运行 `npm run build` 和 `npm test`，验证预渲染、频道切换、CRT 电源、昼夜、搜索及不同屏幕宽度下的导航。

## 预览范围

- 首页标题每 5.2 秒轮换一组文案，原词划掉后逐步解码改口词。点击或按 Enter 可换句；悬停、聚焦、移出视口或切到后台时暂停轮换，开启减少动态效果时只手动切换。动效改编自 pseudoyuOS 的 MachineHome（[MIT 许可](public/pseudoyuOS-LICENSE.txt)）。
- 鼠标悬停或用 Tab 聚焦导航、标题、文章或 CRT 控件时，黄色四角框跟随目标。触屏点按不显示取景框，开启减少动态效果时直接定位。取景框改编自同一许可下的 MachineLayer 和 machine.css。
- 频道与样例摘要在首页内切换；不生成独立内容页，也没有迁移旧站正文。状态栏时间来自访客设备。
- CRT 的 YEAR 和 TOPIC 旋钮筛选公开静态档案及搜索结果，不改变频道列表。当前选择显示在屏幕内。点击、轻触或用方向键切换，Home 键恢复 `ALL`。
- YEAR 预留 2022–2026 年，并包含档案中其他已核实的年份；无日期的演示条目仅在 `ALL` 下显示。整年没有文章时显示缓慢漂移的旅行者号探测器与 `NO SIGNAL · 年份`，开启减少动态效果时画面静止。仅因主题或关键词无匹配时显示普通搜索提示。
- 搜索匹配公开静态样例的频道名（含中文别名）、标题与摘要。Moments 只出现在时间线，不进入 CRT 档案或搜索。
- 没有接入 Memos、AI、D1/R2 或其他动态服务。后续边界见[设计决策记录](docs/decisions/kohsruhe-decision-records.md)。

## 外层地图

[协会](https://www.freunde-hska.org/)与 [DOMUS7 公寓官网](https://www.domus7.org/wohnheim)确认街区位于 Karlsruhe 的 Willy-Andreas-Allee 一带。背景只展示街区，不标记住址；桌面可见两侧地图，手机可在页脚下方查看。五城 TRACE 是独立图层。

[本地矢量图](public/karlsruhe.svg)使用 [OpenFreeMap](https://openfreemap.org/) 提供的 [© OpenMapTiles](https://openmaptiles.org/) 矢量切片，地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。来源为 `20261214_190122_pt` 版 [西片](https://tiles.openfreemap.org/planet/20261214_190122_pt/14/8573/5625.pbf)和[东片](https://tiles.openfreemap.org/planet/20261214_190122_pt/14/8574/5625.pbf)。将道路、电车轨道、建筑、绿地与水体裁切到东经 8.3800–8.4055、北纬 49.0100–49.0220，按街区中纬度投影至整米，省略细小轮廓，叠加 0.0025° 经纬网。构建与浏览均不请求地图服务。
