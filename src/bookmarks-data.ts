export const BOOKMARK_DATA = [
  {
    "title": "An Ode to Header Files",
    "url": "https://blog.reverberate.org/2025/01/27/an-ode-to-header-files.html",
    "date": "2026-12-25",
    "tldr": "头文件的技术使命已终结，但其接口 / 实现分离的工程价值仍值得现代语言继承：作者设想由编译器自动生成只含公共 API 与 ABI 的模块化文件，让 API 契约可见、可 diff、可版本化。"
  },
  {
    "title": "The internet didn't get worse, you just got old",
    "url": "https://www.seangoedecke.com/the-internet-didnt-get-worse-you-just-got-old/",
    "date": "2026-12-25",
    "tldr": "互联网没有变差，只是你老了；人们怀念的多是青少年时期初次上网的新鲜感、社群归属与圈内梗。旧网络也有厌女和排他文化，小众社群如今仍在，关键在于是否愿意投入。"
  },
  {
    "title": "The Joy of Missing Out",
    "url": "https://luminousmen.com/post/the-joy-of-missing-out/",
    "date": "2026-12-25",
    "tldr": "别再追信息流：内容越多、信噪比越低。等几周再判断是否值得读，只保留少数会暴露配置与失败经验的来源，并把信任建立在自己能廉价验证的事情上。"
  },
  {
    "title": "We are entering the software singularity",
    "url": "https://borischerny.com/ai/2026/12/21/software-singularity.html",
    "date": "2026-12-24",
    "tldr": "软件正从手写代码转向提示 AI：摩擦骤降、产出加速，瓶颈变为定义问题与组织协调。作者称，当构建软件快于规划下一步，我们已进入“软件奇点”。"
  },
  {
    "title": "语言与存在",
    "url": "https://dreams.plus/blog/2026/0022-language-and-being",
    "date": "2026-12-23",
    "tldr": "语言的意义不止于词典定义，而源于身体经验与生活索引；母语鲜活、外语灰白取决于习得路径。词要真正属于你，须让它与生活再次相遇。"
  },
  {
    "title": "NPU 编译器为什么偏爱 NHWC 布局",
    "url": "https://forcheetah.github.io/2026/12/22/aicompile09/",
    "date": "2026-12-23",
    "tldr": "NPU 编译器偏爱 NHWC，是因为物理内存一维线性：通道连续可喂饱矩阵内积与 SRAM 突发带宽，并让空间分块、切片和原地拼接近零拷贝；布局需按图传播与最小割权衡，并非一律适用。"
  },
  {
    "title": "为什么 AI 看得懂照片，却认不准一张户型图？",
    "url": "https://www.tortorse.com/archives/how-ai-sees-a-floor-plan/",
    "date": "2026-12-22",
    "tldr": "AI 能看懂照片靠的是切块后的视觉 Token，但户型图缺少冗余，缩图与精确几何提取才是弱项；更关键的是这个窄市场商业上不划算。别被同一个上传框骗了。"
  },
  {
    "title": "全球最大影子图书馆倒下了，互联网「大海贼时代」正在落幕",
    "url": "https://www.ifanr.com/1702827",
    "date": "2026-12-21",
    "tldr": "安娜档案馆因音乐版权诉讼与服务器失控宣告终结。它曾让读秀等珍贵馆藏流通，也喂饱了 AI 大模型。作者认为，靠历史契机形成的互联网「大海贼时代」正在落幕，但保存与开放知识不该永远由「海盗」继承。"
  },
  {
    "title": "Top 10 Prompts to Try with GPT-6.3 Astra",
    "url": "https://www.sitepoint.com/gpt-6-3-astra-prompts/",
    "date": "2026-12-21",
    "tldr": "文章给出 10 个 GPT-6.3 Astra 提示词模板，强调指明输入、限定改动范围、规定验证方式；前 4 个做音视频只读分析，后 6 个在 Codex 沙箱中做代码任务。"
  },
  {
    "title": "A Language For Nobody",
    "url": "https://lucumr.pocoo.org/2026/12/13/a-language-for-nobody/",
    "date": "2026-12-18",
    "tldr": "编程语言正从「人写给人用」转向「agent 为 agent 构建」：Rust 成新宠又因编译慢被大量 slopfork，Blood 等新语言由 agent 生成，人类的社区与维护承诺成为最大变量。"
  },
  {
    "title": "Space Data Centers Don't Work",
    "url": "https://postquantum.com/quantum-computing/quantum-ai-data-centers-space/",
    "date": "2026-12-18",
    "tldr": "轨道数据中心受制于真空辐射散热、发射质量与成本，模块化星座也难解；再叠加量子计算和量子 AI，等于把三层未解工程问题与未验证技术一起融资。"
  },
  {
    "title": "3 million open-weight models, and what’s inside one",
    "url": "https://ngrok.com/blog/open-weight-models",
    "date": "2026-12-18",
    "tldr": "开放权重模型已超 300 万，社区衍生远多于原版。文章拆解 GLM 5.3 权重文件与推理流程，并解释量化、微调和 MoE 如何催生庞大生态。"
  },
  {
    "title": "Principles of Loop Engineering",
    "url": "https://jonathannen.com/principles-of-loop-engineering/",
    "date": "2026-12-16",
    "tldr": "九个原则：给循环清晰可测目标、限制在途 PR、避免循环依赖、闭合反馈、单一目的、代码库即 harness、支持减法、缩短反馈、指令隔离与停止开关。"
  },
  {
    "title": "工程师要解决的一批新问题",
    "url": "https://transcrab.onev.cat/a/2026/12/the-new-set-of-problems-for-engineers-to-solve/",
    "date": "2026-12-11",
    "tldr": "文章指出，多 agent 系统暴露基础设施、身份授权、安全隔离、监控叫停四类新问题；软件工程师若能解决，将决定 AI 能否释放真正潜力。"
  },
  {
    "title": "Visualizing code helps a lot",
    "url": "https://www.robimoller.com/blog/article/2026/12/visualizing-code-helps-a-lot",
    "date": "2026-12-11",
    "tldr": "作者厌倦 LLM 的代码文本堆砌，介绍 Atlas，用容器与关系可视化代码架构，并可下钻组件、围绕关系提问和审查提交；虽有深度限制，但比文本倾倒更易理解仓库。"
  },
  {
    "title": "10th Person",
    "url": "https://blainsmith.com/articles/10th-person/",
    "date": "2026-12-11",
    "tldr": "别把共识当正确。做团队里的“第十人”：质疑默认、推演失败、逼人说明理由，用纪律性怀疑避免群体思维和技术债。"
  },
  {
    "title": "Zig, C, Rust and Go: Which One for Which Job",
    "url": "https://www.mtsoukalos.eu/2026/12/zig-c-rust-and-go-which-one-for-which-job/",
    "date": "2026-12-11",
    "tldr": "作者按项目语言、目标编译器、安全边界与维护周期选型：C 贴旧生态，Rust 防内存安全漏洞，Go 做服务与 CLI，Zig 做小工具和底层控制；四者可混合使用。"
  },
  {
    "title": "Cryptography rumors are getting more specific",
    "url": "https://www.johndcook.com/blog/2026/12/05/dlp-attack/",
    "date": "2026-12-11",
    "tldr": "传闻称新算法将 N 位 ECC 安全强度从 N/2 位降至 N/3 位，RSA 不变；256 位 ECC 或仅约 85 位安全，但仍非轻易可破，P-384 可回到约 128 位。"
  },
  {
    "title": "过去几个月，我在学习与开发中使用 AI Agent 的一点体会",
    "url": "https://fatbobman.com/zh/posts/learning-and-building-with-ai-agents/",
    "date": "2026-12-10",
    "tldr": "作者认为 AI Agent 应作为外脑：学习上用其拓展知识广度，开发中用早期抽象、视觉巡检与多层测试追求“更好”，人始终负责方向、边界与验收。"
  },
  {
    "title": "How to Keep 100,000 Lines of AI-Written Code from Rotting...",
    "url": "https://www.bestblogs.dev/en/article/3e715b5136",
    "date": "2026-12-10",
    "tldr": "AI 写十万行代码不腐化的关键，不是更强模型或更长提示词，而是用仓库级确定性闭环防腐：精简 AGENTS.md、双层 pre-push 门禁、异步 ocr 审查、As-Built 活体 Wiki 加单测守门。"
  }
] as const;
