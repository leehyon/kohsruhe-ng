export const BOOKMARK_DATA = [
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
  },
  {
    "title": "The Cryptographic Crisis in the Age of AI",
    "url": "https://www.bestblogs.dev/en/article/c1766282e2",
    "date": "2026-12-10",
    "tldr": "AI 加速数学发现，叠加量子计算与后量子迁移压力，正把密码学推向系统性危机：攻击能力可能快过人类升级安全基础设施的速度。"
  },
  {
    "title": "Charlie Tyson: \"The New Autodidacts\"",
    "url": "https://yalereview.org/article/charlie-tyson-new-autodidacts",
    "date": "2026-12-10",
    "tldr": "文章从作者向俄国钢琴教师学琴的经历出发，考察终身学习市场与 MasterClass 式平台：大学危机催生自学热潮，但教育被商品化、技能化与 AI 化，真正的师生关系不可替代。"
  },
  {
    "title": "State of AI 2026",
    "url": "https://openrouter.ai/state-of-ai/2026",
    "date": "2026-12-09",
    "tldr": "OpenRouter 2026 年 AI 用量爆炸，agent 贡献 79% tokens；开源权重占多数 tokens 但闭源仍拿约四分之三支出；单价大降、模型更替极快，基准排名与实际采用明显脱节。"
  },
  {
    "title": "Using Kindle Paperwhite 1st gen (5th gen) in 2026",
    "url": "https://issei.space/blog/kindle-paperwhite-5th-gen-2026/",
    "date": "2026-12-07",
    "tldr": "作者 20 美元购入二手初代 Kindle Paperwhite，记录越狱、安装 KOReader/KUAL/kterm 的过程与体验，认为只读书不必越狱，但折腾后仍值得。"
  },
  {
    "title": "当三台 Mac mini 跑起大模型之后：从部署踩坑理解 Model Infra",
    "url": "https://luenci.com/en/posts/%E4%B8%89%E5%8F%B0-mac-mini-model-infra/",
    "date": "2026-12-04",
    "tldr": "三台 Mac mini 跑本地大模型：耗时须拆成冷启动、TTFT、TPOT 分别归因；KV Cache 有容量、位置、一致性三类失效，重启只清暂态；Model Infra 是状态系统，调度突破不了长上下文并发的硬件边界。"
  },
  {
    "title": "C++ Needs to Catch Up, and Fast",
    "url": "https://www.vinniefalco.com/p/c-needs-to-catch-up-and-fast",
    "date": "2026-12-03",
    "tldr": "C++ 的问题不只是内存安全，而是缺少 Cargo 式包生态、可组合库与渐进标准机制；AI 不能补缺，C++ 正从通用语言退为底层 kernel/ABI。"
  },
  {
    "title": "Self-hosted software development factory",
    "url": "https://kudmitry.com/articles/self-hosted-software-development-factory/",
    "date": "2026-12-01",
    "tldr": "作者用 Proxmox 搭家庭自托管开发工厂：每项目一 VM，Forgejo 管 issue/CI，tipoca 调度 Claude Code，VLAN 与 agent-vault 隔离，人工审查。"
  },
  {
    "title": "Letter to a junior technical writer",
    "url": "https://passo.uno/letter-to-a-junior-tech-writer/",
    "date": "2026-12-01",
    "tldr": "文章认为 AI 时代技术写作仍值得进入，但初级写作者须从文字执行者转为知识架构师，用作品、观点、人脉和持续学习争取机会，并靠人文训练与社群支持成长。"
  },
  {
    "title": "我的 macOS 与 AI 环境配置偏好",
    "url": "https://blog.zhilu.site/2026/macos-ai-setup",
    "date": "2026-11-23",
    "tldr": "作者重装 macOS 后整理的精简开发与 AI 环境配置：Ghostty + Zsh、fnm 与 pnpm、Codex 和 Herdr 等 Agent 工具，外加实用小软件，主打少而核心、规避包管理心智负担。"
  }
] as const;
