# 逆转五丈原 · 开发工作区

2026-11-17 已完成架构调整前 GitHub 备份，开始剧情与选择架构迭代；当前保留剧情、选择和轻量线索展示；物品、买卖、手机、旧思绪画布及人格评估已退役，保留剧情事实、分支条件及旧存档保护。见[本轮架构记录](docs/architecture/ITERATION-20261117.md)；当前改动待用户试玩审核。

日常工作用的 HTML 页面默认采用浅色、简约界面，方便阅读、编辑和审阅；有明确美术或展示风格要求时，再按具体要求设计。这一约定也写入了 [AGENTS.md](AGENTS.md)，后续新增或修改工作工具时沿用。（2026-10-30）

TypeScript 桌面浏览器游戏，当前接入第一章五丈原、第二章马谡街亭、第三章空位、第四章夷陵、第五章荆州及第七章落凤坡。第四、第五章的剧情与玩法仍待用户试玩审核。第五章支持自定义追问，由 AI 理解问题并选择预设口供；第四章在军图上分批联络八路人马，限八轮下令接应。历史Cocos工程不再扩展。UnityPort已按2026-11-18后续授权恢复第一章、第四章移植测试，当前为Unity原生界面与本机规则服务组合；UI还原尚未完成。请复制或克隆整个工作区。

李严祁山旧版已归档到 [codex/deprecated-liyan-qishan](https://github.com/Sirui0124/wuzhangyuan-game/tree/codex/deprecated-liyan-qishan)。街亭沿用原有网址和存档。第三章留空。

## Windows 与 Mac 网页交付

2026-11-18用户后续重新授权Unity独立移植测试，现有网页发布继续保留；参见[Unity测试工程](UnityPort/README.md)。Windows交付可安装EXE；Mac交付含Apple Silicon及Intel运行时的本地网页版，用浏览器游玩。

根目录执行 `npm run build:delivery` 从同一份网页构建生成两个版本。完整打包、验证和GitHub Release发布步骤见 [固定发布流程](docs/migration/RELEASE-WINDOWS-MAC.md)。源码及设计进入Git，安装器与Mac分发包进入公开仓库的GitHub Release。

## 安装与启动

Windows 玩家安装版的构建与数据目录说明见 [Windows 安装版](GameStarter/packaging/windows/README.md)。该版本自带运行时，使用生成的安装程序安装。下面的 Node/npm 步骤用于开发工作区。

安装 Node.js 22 或更新版本，在根目录运行：

```sh
npm ci
npm run open
```

Windows 可直接双击 **启动游戏.cmd**，重复启动会复用后台服务。

- [完整第一章](http://127.0.0.1:8812/)
- [第二章马谡街亭](http://127.0.0.1:8812/?chapter=jieting) · [连续进言直达](http://127.0.0.1:8812/?chapter=jieting&playtest=reinforcement) · [五次进言与分兵规则](docs/design/CHAPTER-THREE-PERSUASION-20261027.md) · [解锁条件](docs/design/CHAPTER-THREE-UNLOCKS-20261026.md)
- [第四章夷陵 · 八路营救](http://127.0.0.1:8812/?chapter=yiling)。开场点军旗联络前线。开局2500人，八轮十六个时辰，第3轮和第5轮陆续收到其余五路求援。八路全部脱险即提前结算。舆图和原有第四章试玩链接共用本轮进度。见[军图与规则](demos/yiling-ui-prototype-v1/README.md)。
- [第五章荆州](http://127.0.0.1:8812/?chapter=jingzhou)：此章源码在本地保留，当前发行范围为第一、二、四章。六份军报、每人最多三次追问、两个待命位；逐份判断真假，按判断正确数进入关羽结局，不再另选三人或随机抽签。支持自由追问和无 AI 固定问题。正式进度与 `playtest=reports` 分开。
- [第七章庞统](http://127.0.0.1:8812/?chapter=luofengpo)：六处调查选择、四条完整结局；正式流程在第五章结束后开放，四个结局收进完整游戏成就卡册。可通过[独立试玩入口](http://127.0.0.1:8812/?chapter=luofengpo&playtest=pangtong)直接审阅，不写正式通关或卡册。此前经历影响对白，不锁死结局。详见 [第七章接入说明](docs/design/CHAPTER-SEVEN-INTEGRATION-20261028.md)，剧情与美术待用户审阅。
- [本地入口与版本状态](http://127.0.0.1:8812/local/)
- [片场工作台](http://127.0.0.1:8926/)：双击 **启动片场.cmd**，首页每段视频旁留有评论框，输入后自动保存到本机。台本、版本对照和军营3D参考保留在页底的旧版入口。详见[使用说明](tools/film-studio/README.md)。

`npm start` 在终端运行同一服务；`npm run stop` 关闭本工程后台服务。本地修改会触发构建，成功后提示玩家手动刷新；失败保留上一可玩版。使用同一浏览器和 `127.0.0.1:8812` 保持存档，详见[本地访问架构](docs/design/LOCAL-GAME-ACCESS.md)。

AI 代理自动启动或复用，监听本机 8787。首次配置使用 `GameStarter/server/.env.example` 创建本机 `.env`，或在游戏设置填写密钥。未配置或服务不可用时进入无 AI 模式；补好配置后可恢复 AI。2026-11-18按用户要求移除实时配音，文字交谈与影片原声、字幕保留。配置不进入 Git。

当前保留 AI 与无 AI 两种运行模式；旧存档中的退役模块字段不再进入章节状态，原始记录仍按恢复规则保护。

## 目录与架构

| 目录 | 内容 |
| --- | --- |
| `GameStarter/` | 游戏源码、测试、发布资源、AI 代理与 Cocos 工程 |
| `content/` | 按章保存的正文、流程、契约和人工编辑稿 |
| `docs/architecture/` | 模块边界、扩章方法、架构 review 和验证记录 |
| `docs/design/` | 机制、策划协作和当前设计记录 |
| `docs/video/` | 视频规范、素材索引和接入记录 |
| `source-art/` | 美术、音频原件和制作素材 |
| `video/` | 现用影片、原片、审阅与制作历史 |
| `tools/` | 本地服务、校验、美术与视频工具 |
| `outputs/` | 本地测试报告、截图、备份与草稿归档，Git 忽略 |

第一章读取 `content/chapters/wuzhang/chapter-one.branch.json`，采用新版小甲—魏延对话链、四结局及最终AI输入；营帐开场、问责与结局等节点使用现行影片，具体选择见该章剧情配置。`chapter-one.script.json` 与 `chapter-one.flow.json` 保留作旧存档兼容和共用外壳元数据，新版推进不再走旧探索路线。实现位于 `GameStarter/web-demo/src/chapters/chapter-one/`，见[新版接入与影片取舍](docs/design/CHAPTER-ONE-MAINLINE-20261117.md)。`game.ts` 负责装配，`game/` 负责界面，`chapters/catalog.ts` 统一关卡目录。旧版网页入口已移除。详见[代码架构](docs/architecture/README.md)和[本次整理与 review](docs/architecture/REVIEW-20261023.md)。

架构检查阻止错误导入、章节交叉依赖和运行时循环依赖；文件规模只作提示。原资源路径和 `.meta` 保留；`library`、`temp`、`.build`、`.cache`、`node_modules` 为本机生成内容。剧情 JSON 和历史审阅稿保持编辑结构，不按程序文件行数拆碎。

## 验证

日常改动默认运行 `npm run verify:daily`，只做架构/类型检查、构建和一条主线浏览器检查。改设置时补跑 `npm run test:settings` 与 `npm run test:ai-guidance`；按改动选择相关单元测试，不默认重跑全部故障与边界案例。发布前再运行下面的完整技术检查，以及 `npm run test:release:browser`。

```sh
npm run test:stability
npm run test:stability:browser
```

`check`、`build` 包含 `check:architecture`；`test:architecture` 验证守卫自身的边界案例。当前完整浏览器回归使用已安装的 Chrome，采用独立上下文，不读写玩家存档。模型相关自动测试使用受控样例，不代表真实模型质量。编辑器、编译、浏览器试玩分别验收。

`npm test` 先构建，再自动发现并执行全部章节单元测试；`npm run test:core` 单独验证保留的底层叙事核心。

## 策划与素材入口

- [思绪画布定稿规范](docs/design/THOUGHT-CANVAS-FINAL.md) · [对白界面规范与修订](docs/design/DIALOGUE-INK-UI-20261023.md) · [思绪界面规范](docs/design/THOUGHT-NIGHT-UI-20261023.md)

- [协作原则](docs/design/COLLABORATION-PRINCIPLES.md) · [自然语言规则映射](docs/design/PLANNING-RULE-MAPPING.md)
- [全局游戏规则](docs/design/GLOBAL-GAME-RULES.md) · [第一章规则审查](docs/design/RULES-REVIEW-20261022.md)
- [视频资产索引](docs/video/ASSET-INDEX.md) · [最新影片接入记录](docs/video/NEW1022-INTEGRATION-20261022.md) · [视频制作规范](docs/video/VIDEO-PRODUCTION-RULES.md)
- [Windows 安装与迁移](docs/migration/WINDOWS.md) · [GitHub 与大文件边界](docs/migration/GITHUB.md)

策划、规则和审核以本地文件为准；修改后由执行者同步程序并验证，不依赖在线文档库。

公开仓库：[Sirui0124/wuzhangyuan-game](https://github.com/Sirui0124/wuzhangyuan-game)。克隆前安装 Git LFS，克隆后运行 `git lfs pull`。凭据、本机存档、缓存和构建产物不提交。

2026-10-29 全面检查、字幕发布清理、共享校验与存档保护见[review 与重构记录](docs/architecture/REVIEW-20261029.md)。
