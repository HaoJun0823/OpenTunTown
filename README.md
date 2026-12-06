# OpenTunTown

大宇资讯 1998 年 DOS 游戏《阿猫阿狗》（TunTown）的现代跨平台引擎语义重实现。**原始文件驱动游戏内容，不逐个重写剧情。**

> Batch 224 Beta：公开测试版候选。默认模式开局、材料拾取、长时世界更新及最终结局精确复验；解码缓存、导入校验、移动端输入、版本号和发布说明已收尾。使用独立播放器游玩；见 [Beta 224 发行说明](RELEASE-224.md) 与 [本批交接](docs/MIGRATION-224.md)。项目地址：https://github.com/HaoJun0823/OpenTunTown

项目目标与验收原则见 [docs/PROJECT_GOALS.md](docs/PROJECT_GOALS.md)，协作规范见 [AGENTS.md](AGENTS.md)。

## 源码布局

- `src/core/`：资源读取、渲染数据、脚本语义、场景/战斗/道具/时间/存档规则（仍有待通用化的旧逻辑）。
- `src/compat/campaign/`：历史剧情、专用路径与行为执行器、V3/V4 连续战役兼容；新通用机制不得反向依赖该层。
- `src/player/`：通用引擎入口；`src/demo/`：历史兼容开发验证界面；`src/viewer/`：资源查看器。
- `tests/`：单元及语义回归测试。
- `tools/`：离线审计、构建、真实原资源与浏览器验证。
- `docs/`：架构、原数据格式证据、历次迁移与验证报告。

## 快速开始

完整源码发行包不需要再叠加 11-25 原项目。首次使用需安装当前平台的 Node.js（Vite 7 要求 Node 20.19+ 或 22.12+）及锁定的 npm 依赖：

```bash
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run build:player
```

`npm run dev` 启动开发服务器，打开 `engine-player.html` 进入通用引擎，选择自备 CHS.zip 或 TunTown 安装目录。导入后自动进入原标题；点击开始游戏。若浏览器限制自动声音，点击「开启声音」。XMI采用合成音色，WAV直接播放；CD音轨尚未迁移。`npm run build:player` 生成离线独立 HTML（默认输出见构建工具），不内嵌原素材。`scene-demo.html` / `npm run build:standalone` 是历史兼容入口，不代表通用引擎进度。`resource-viewer.html` 查看原资源；`index.html` 为项目导航入口。

当前离线测试环境的 Rollup/Vitest 原生平台依赖仍不齐备；若标准测试工具链无法启动，可用 `npm run test:core` 执行本项目同步核心测试的严格 Node 断言适配器。该适配器并非完整 Vitest 实现。不要将此回退视为标准 Vite/Vitest 构建已经通过。

## 原文件覆盖审计

```bash
npm run build:core
node tools/audit-mapw.mjs /path/to/TunTown report-mapw.json
node tools/audit-engine-coverage.mjs /path/to/TunTown report-engine.json
```

MAPW 审计覆盖两个原行为文件及全33项布局；383个MAPA静态引用行为全部完整扫描。使用 `node tools/verify-mapw-vm.mjs /path/to/TunTown report-vm.json` 验证通用状态指令与服务请求。静态扫描不表示完整运行。`node tools/verify-mapw-world-78.mjs /path/to/TunTown report-world.json` 进行真实原记录有界运行测试。完整工程目标、混合模块及未解问题见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 与 [docs/ENGINE_INVENTORY.md](docs/ENGINE_INVENTORY.md)。

## 文档索引

- [项目目标](docs/PROJECT_GOALS.md) · [源码架构](docs/ARCHITECTURE.md) · [引擎库存](docs/ENGINE_INVENTORY.md)
- [技术决策](docs/DECISIONS.md) · [原 EXE 侦察](docs/RECON.md) · [问题记录](docs/bringup.md)
- [Batch 74 整理说明](docs/MIGRATION-74.md) · [模块迁移映射](docs/source-moves-74.json)
- [MAPW/MAPWA 原操作码目录](docs/formats/MAPW_OPCODES.md) · [Batch 75](docs/MIGRATION-75.md) · [Batch 76](docs/MIGRATION-76.md) · [Batch 77](docs/MIGRATION-77.md) · [Batch 78](docs/MIGRATION-78.md) · [Batch 79](docs/MIGRATION-79.md) · [Batch 80](docs/MIGRATION-80.md) · [Batch 81](docs/MIGRATION-81.md) · [Batch 82](docs/MIGRATION-82.md) · [Batch 83](docs/MIGRATION-83.md) · [Batch 84](docs/MIGRATION-84.md) · [Batch 85](docs/MIGRATION-85.md) · [Batch 86](docs/MIGRATION-86.md) · [Batch 87](docs/MIGRATION-87.md) · [Batch 88](docs/MIGRATION-88.md) · [Batch 89](docs/MIGRATION-89.md) · [Batch 90](docs/MIGRATION-90.md) · [Batch 91](docs/MIGRATION-91.md) · [Batch 92](docs/MIGRATION-92.md) · [Batch 93](docs/MIGRATION-93.md)
- `docs/formats/`：原格式与汇编语义证据；`docs/validation/`：可复现验证记录；`docs/MIGRATION-*.md`：历史日志（旧路径通过迁移映射定位）。

## 版权

本项目自研代码和工具采用 **GNU General Public License v3.0（GPL-3.0）**，详见 [LICENSE](LICENSE)。

该许可证仅适用于本项目自研代码和工具，不覆盖原游戏程序、美术、文字、音频等资产。原文件由用户自行从合法渠道取得；本项目不附原游戏、解包资产、CD 镜像或 IDA 数据库。

### CHNA 审计（79）

- `node tools/audit-chna.mjs /path/to/TunTown report-chna.json`
- `node tools/verify-chna-79.mjs /path/to/TunTown report-chna.json report-execution.json`
- [原CHNA操作码目录](docs/formats/CHNA_OPCODES.md)

静态图完整不等于全部指令执行或完整游戏兼容。

### 共享世界审计（80）

- `node tools/verify-chna-world-80.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-frame-80.mjs /path/to/TunTown report-frame.json`

详见 [Batch 80](docs/MIGRATION-80.md)。现有HTML仍为历史兼容入口。

### 通用剧情路径审计（81）

- `node tools/verify-chna-world-81.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-path-81.mjs /path/to/TunTown report-path.json`
- `node tools/verify-chna-frame-81.mjs /path/to/TunTown report-frame.json`

原场景156/109完整两条路径及@@提交；场景78/130实际到战斗20。详见 [Batch 81](docs/MIGRATION-81.md)。

### 通用地图生命周期审计（82）

- `node tools/verify-chna-world-82.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-transition-82.mjs /path/to/TunTown report-world.json report-transition.json`

详见 [Batch 82](docs/MIGRATION-82.md)。独立HTML仍为旧兼容入口；通用运行时尚未接通完整原队伍及演出。

### 离屏MAPW及CHNA辅助指令审计（83）

- `node tools/verify-chna-world-83.mjs /path/to/TunTown report-world.json`
- `node tools/verify-packed-mapw-83.mjs /path/to/TunTown report-world.json report-packed.json`
- [原离屏MAPW分派目录](docs/formats/PACKED_MAPW_OPCODES.md)

详见 [Batch 83](docs/MIGRATION-83.md)。回调为离屏实体调度，不是世界时钟tick；独立HTML仍为历史兼容入口。

### Batch 84 队伍审计和全项目复盘

- `node tools/verify-chna-world-84.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-party-84.mjs /path/to/TunTown report-party.json`
- [项目复盘](docs/PROJECT_REVIEW-84.md) · [迁移说明](docs/MIGRATION-84.md)

通用队伍数值和招募已接通，完整队伍移动/转场、战斗返回、实际音频/演出及玩家入口仍待完成。

### Batch 85：独立引擎开发主线

`engine` 是原语义主开发分支；`legacy/batch84` 冻结历史兼容入口和4924操作验证。当前主线仍保留旧源码依赖，旧剧情验收不是每轮守门测试。Git bundle可离线clone并切换两个分支。

- `node tools/verify-chna-world-85.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-party-lifecycle-85.mjs /path/to/TunTown report-party.json`

[Batch 85迁移说明](docs/MIGRATION-85.md)

### Batch 86：原时钟与队伍激活

- `node tools/verify-chna-world-86.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-clock-party-86.mjs /path/to/TunTown report-clock-party.json`

原60及两处真实临时lead路径通过；普通帧时钟半部、队伍激活并非完整玩家入口。参见 [Batch 86迁移说明](docs/MIGRATION-86.md)。

### Batch 87：通用普通战斗与原胜利续演

- `node tools/verify-chna-world-87.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-87.mjs /path/to/TunTown report-battle.json`

原47战斗请求装配、41实际败北6状态停止；原1/2三次独立胜利执行46/48及@@提交。尚缺47/25败北恢复、特殊状态、完整原动画和玩家入口。参见 [Batch 87迁移说明](docs/MIGRATION-87.md)。

### Batch 88：原败北返回与混合幸存者

- `node tools/verify-chna-world-88.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-88.mjs /path/to/TunTown report-battle.json`

原41败北40完成@@、781数值撤退步、2混合胜利；原WAV直接采样请求。参见 [Batch 88迁移说明](docs/MIGRATION-88.md)。

### Batch 89：原战斗状态分派与效果池

- `node tools/verify-chna-world-89.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-89.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-status-89.mjs /path/to/TunTown report-status.json`

原47战斗请求均获数值结果，46原失败脚本提交；原201/253/304持续效果隔离验证。详见 [Batch 89迁移说明](docs/MIGRATION-89.md)。

### Batch 90：原静态非战斗演员与恢复

- `node tools/verify-chna-world-90.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-90.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-map-actors-90.mjs /path/to/TunTown report-actors.json`

原47固定战斗请求全部完成原败北返回@@；原场景307独立验证保存标志及已知GF游标。仍缺自动MAPW、完整战斗演出和路径恢复。参见 [Batch 90迁移说明](docs/MIGRATION-90.md)。

### Batch 91：战斗期间原地图自主行为

- `node tools/verify-chna-world-91.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-91.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-battle-mapw-91.mjs /path/to/TunTown report-battle-mapw.json`

原两个地图25自治槽运行及保存，3活动路径释放并实际继续探索指令，1胜1败均原@@。详见 [Batch 91迁移说明](docs/MIGRATION-91.md)。

### Batch 92：原非战斗演员撤离与返回

- `node tools/verify-chna-world-92.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-92.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-evacuation-92.mjs /path/to/TunTown report-evacuation.json`

原17次撤离登记1414数值步、两原胜利返回并@@。仍非完整DOS入退场并发。详见 [Batch 92迁移说明](docs/MIGRATION-92.md)。

### Batch 93：原零HP入战与复活

- `node tools/verify-chna-world-93.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-93.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-revival-93.mjs /path/to/TunTown report-revival.json`

原两组连续战斗及6个原复活道具验证；实际保留HP0与RNG，无自动HP恢复。详见 [Batch 93迁移说明](docs/MIGRATION-93.md)。

### Batch 94：原自主MAPW与CHNA GF统一

- `node tools/verify-chna-world-94.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-94.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-battle-gf-94.mjs /path/to/TunTown report-gf.json`

[迁移说明](docs/MIGRATION-94.md)：25原槽45显式GF操作，共享状态恢复；非自然剧情引用。629核心测试。

### Batch 95：原状态选择器扩展与解除

- `node tools/verify-chna-world-95.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-95.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-status-95.mjs /path/to/TunTown report-status.json`

[迁移说明](docs/MIGRATION-95.md)：selector5/8/9/10及四种clear掩码，四原技能及两个原实际中毒解除试验，非自然战役进度。

### Batch 96：原麻痹、闪避、加速及免疫

- `node tools/verify-chna-world-96.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-96.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-status-96.mjs /path/to/TunTown report-status.json`

[迁移说明](docs/MIGRATION-96.md)：三个选择器实际数值生命周期，原免疫字段及恢复库存目标；6/7仍待迁移。

### Batch 97：原撤退与装备物理效果

- `node tools/verify-chna-world-97.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-97.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-withdrawal-97.mjs /path/to/TunTown report-withdrawal.json`

[迁移说明](docs/MIGRATION-97.md)：selector6等级判定及原撤退结算；装备原selector7实际物理伤害/状态。五次原胜败提交、两装备隔离探针。642核心测试。

### Batch 98：通用原始启动入口

独立浏览器入口 `engine-player.html`，或执行
`node tools/build-engine-player.mjs OpenTunTown-engine-player.html`
生成可离线打开的HTML（须自行选择原 TunTown 安装目录）。
不要用旧兼容场景代替新游戏入口。原启动停在标题0x50，
诊断房间可验证地图及数值战斗，不是自然剧情。

- `node tools/verify-original-game-98.mjs /path/to/TunTown report.json`
- `node tools/run-node-core-tests.cjs`

[迁移说明](docs/MIGRATION-98.md)：原95影片帧、5房间150帧、
真实MAPW触发ORC20及败北后续帧。648核心测试。浏览器E2E
因本地访问策略未通过导航，不能宣称已完成。

### Batch 99：原区域事件与 ZIP 导入

- `npm run build:core`
- `node tools/verify-original-game-99.mjs /path/to/TunTown report.json`
- `node tools/verify-engine-install-99.mjs /path/to/CHS.zip /path/to/TunTown install-report.json`
- `npm run build:player -- OpenTunTown-engine-player.html`

[迁移说明](docs/MIGRATION-99.md)：原202→CHNA264→201、
1132↔1133、238足迹边界及7→6；654项核心测试。
新版区域事件验收取代98的202停止断言。原始启动仍停0x50，
独立诊断不代表从标题自然推进。

可选浏览器验证：`python tools/verify-engine-browser-99.py OpenTunTown-engine-player.html /path/to/CHS.zip`（需 Playwright、Chromium）。本轮通过独立HTML实际执行，不代表所有浏览器或 file:// 导航验证。


### Batch 149：定时战斗的有界完整回调

原live类型/战斗与地图actor/GF和路径池共享诊断，两组真实回调到@@，尚未接通正计数正式战斗。详见 [Batch 149](docs/MIGRATION-149.md)。


### Batch 150：定时战斗的运行时接续

显式诊断真实扫描/嵌套剧情/败北返回及世界提交通过，正式600倒计时及并发外层未完整接通。参见 [Batch 150](docs/MIGRATION-150.md)。


### Batch 151：完整计数的有界定时战斗诊断

原600计数、599真实host scans、被动效果保存与回调后继续战斗通过；正计数生产入口仍保留保护。[迁移记录](docs/MIGRATION-151.md)。


### Batch 151：完整定时战斗诊断

实际600计数、599主扫描、持续效果与嵌套剧情接续及继续战斗通过（显式测试种子，非正式入口）。参见 [Batch 151](docs/MIGRATION-151.md)。


### Batch 152：首次战斗教程与开场图像释放修复

原教程已接入普通原动作播放器、正常返回战斗并写回已读标志；修复第二bank释放。正式正计数70尚未解禁。[迁移记录](docs/MIGRATION-152.md)。


### Batch 153：定时战斗进入正常播放器

原600倒计时与回调/教程/原胜败结算已接入现有串行host，真实FALL恢复修复；仍保留未拥有的原并发和延期等阻塞。[迁移记录](docs/MIGRATION-153.md)。


### Batch 154：自然首胜后返基地

通过真实主线存档继续完成原197电影及基地演出，任务63/flag504和原队伍状态正常提交；修复GF双零足迹与有界连续行访问。[迁移记录](docs/MIGRATION-154.md)。


### Batch 155：正常PDA开发、制造和装备

真实基地存档完成原帮助教程、合法制造与装备交换；实际街道遇敌胜利并继承研究历史。现代操作面板，非DOS原布局。[迁移记录](docs/MIGRATION-155.md)。


### Batch 156：自然主线第二战胜利

真实街道ORC13与原247/ORC2先后胜利，原506提交；通用修复演出随行角色战斗入口及归位类型。[迁移记录](docs/MIGRATION-156.md)。


### Batch 157：原PDA组合与通关Alpha收敛

正式组合入口按原旗标、等级和材料；本轮重跑全资源固定覆盖以明确剩余根因。[迁移记录](docs/MIGRATION-157.md)。


### Batch 158：自动音效独立与集中媒体验收

原55电影归档18604帧全解码，4组真实自动音效阻塞修复，3组缺媒体上下文的旧测试完成。[迁移记录](docs/MIGRATION-158.md)。


## 本地离线验收（189-r1）

见 [本地验收手册](LOCAL-VALIDATION.md) 与 [测试 AI 指令](LOCAL-AI-INSTRUCTIONS.md)。默认运行当前完整验收计划，结果按独立用例记录。


### Batch190 反馈修复版
已有189-r1本地环境可用修复覆盖包，见 [验收指南](LOCAL-VALIDATION.md) 第7节。专项入口 `RUN-RETEST-190.cmd`；全量入口 `RUN-VALIDATION.cmd`。保持原版资源和自然存档不变，使用新报告目录。


### Batch191 本机反馈修复
见 docs/MIGRATION-191.md；可用 RUN-RETEST-191.cmd 专项复测，原历史失败样本继续保留。当前为255项计划，不是完整通关声明。


### Batch192 修复进展
22组特殊ORC实际诊断通过、脚本普通攻击62和738原随从区域剧情通过。262项计划；非最终验收版。详见 docs/MIGRATION-192.md。
