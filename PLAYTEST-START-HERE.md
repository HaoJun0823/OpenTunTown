# OpenTunTown · Playability 工具套件 1.0

## 本阶段目标

稳定、可玩、状态自洽的实用版，而非 DOS 完全等价。历史 604 项清单和原有测试留作追溯，不作为这一自动续行计划的必跑门槛；不修改原历史哈希或篡改旧结果。生产引擎仍为 Batch323 / Build314。此工具在现有工程上新增执行协调器、输入日志、现代战后恢复入口适配、当前存档一致性检查和实际浏览器冒烟。

起始点：附带的真实 Batch323 检查点（记录104、医院场景158、第27836帧）。**269 段**既有合法历史路线，包含场景通行、真实互动、剧情、装备、研发、补给和战斗。历史路线使用过去的合法操作与战术，不保证当前随机数、成长、库存条件下全部可直接通过。首次不同路线、缺少物品或战败可能需要开发者调整自动策略/路线；不应强行修改游戏状态。普通额外战斗允许发生。仅比对必需剧情场景/记录和当前实际状态一致性，不要求旧版帧、HP、钱、CP、RNG、画面/存档哈希相同。原驱动内已有合法操作断言保留。

## 最简单的用法（Windows）

解压完整工程版到独立目录（推荐）或把增量包覆盖确切 Batch323 工程。原游戏资源另放，勿修改原版资源。系统需要 Node.js 22+、Python 3.10+。在工程根目录：

```bat
npm ci
python -m pip install playwright
python -m playwright install chromium
RUN-PLAYTEST.cmd --game-dir "D:\Games\TunTown" --out "playtest-runs\run01"
```

`D:\Games\TunTown` 必须换成真正含 TunTown.EXE 的目录。工具默认使用已附带记录104真实检查点，不用用户找旧存档。可额外 `--archive "D:\Games\CHS.zip"` 让浏览器读 ZIP；没有 ZIP 时读取游戏目录。Chromium 可由 `--chromium "C:\...\chrome.exe"` 指定，或使用 Playwright 自己安装的浏览器。不要下载来路不明的资源。Linux/macOS：

```sh
npm ci
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tools/playtest/playtest.py --game-dir "/path/to/TunTown" --out playtest-runs/run01
```

可以把 PLAYTEST-AGENT.md 完整交给本地 Agent；它无需理解引擎。

## 运行控制

- `--mode smoke`：只运行工具链、当前存档检查和浏览器冒烟，不推进主线。
- `--limit 10`：正常完成 10 个新阶段后暂停，退出4。去掉该参数就一直跑到结局或首个主线路线/执行阻塞。每段使用独立 Node 进程并留真实存档和操作日志；每个里程碑再做实际浏览器冒烟。
- `--resume`：同目录、同计划、同代码、同输入配置继续。已接受阶段不重跑；会重新编译并验证最近检查点。失败保留，只有明确 `--retry-failed` 才能从同一前置检查点新建尝试。检查 `RUNNING.lock` 保护同一目录；若进程异常被外部杀死，先确认没有相关运行进程，再由人移除旧锁。
- 修复后续跑示例：
  ```bat
  RUN-PLAYTEST.cmd --game-dir "D:\Games\TunTown" --out "playtest-runs\run02" --fork-from "playtest-runs\run01"
  ```
  必须用新目录；验证旧接受前缀的哈希、报告与连接后复制，不改旧结果。新代码重新验证继承存档。该模式是跨构建续接，不冒充新构建全链重放。若主开发 AI 改变了计划本身，需要它提供计划迁移指令；不允许 Agent 编辑计划绕过失败。
- `--no-browser`：仅核心续行，明确标记浏览器门槛跳过。缺锁定依赖/Playwright/浏览器则相应门槛不会被算成 PASS。`--inline-browser` 是受限环境显式选项：用同一独立 HTML 文本载入 Chromium，而非实际 file:// 导航；记录降低的验收范围。
- `--stage-timeout N`：有需要时设置每段墙钟超时（秒），默认使用历史阶段预算。程序终止子进程树，不无限卡住。不自动增加战斗或路线预算。

## 判断结果

`summary.md` 是简短结果，`run-state.json` 是机器可读结果。`feedback.zip` 自动包含最近接受的检查点（即失败阶段的输入）、运行身份、关键日志、失败报告及现场状态；若失败时允许保存，也包含真实部分检查点。`inputs.ndjson` 记录实际输入、确认、战斗命令和返回；超时/被杀时可能只有已落盘日志。没有把失败阶段自动当成成功前缀。原始商业资源不会自动打包。

| 分类 | 含义 |
| --- | --- |
| ENGINE_STOPPED | 实际引擎进入 stopped（需要定位原因） |
| EXECUTION_ERROR | 脚本/驱动/运行执行异常，需核对堆栈 |
| ROUTE_DIVERGENCE | 实际稳定存档的关键剧情场景/记录不同 |
| ROUTE_OR_SUPPLY | 导航、合法道具/研发/补给条件或预算阻塞 |
| BATTLE_POLICY_OR_BUDGET / BATTLE_POLICY_OR_ROUTE | 战术、实际战败或行动上限问题待分析 |
| CHECKPOINT_OR_RENDER / INCONSISTENT_OUTPUT | 当前存档、渲染或实际报告的一致性检查未通过 |
| TIMEOUT / INTERRUPTED / LAUNCH_ERROR | 超时、人工中断或启动问题 |
| BLOCKED | 环境/依赖不足，未执行该 gate |
| PAUSED | 有意暂停或中断，不是通关 |
| CAMPAIGN_COMPLETE | 本次后半段路线及定义范围的必需 gates 完成 |
| CAMPAIGN_COMPLETE_RELEASE_GATES_OPEN | 已真实达到结局，但浏览器/标准构建等仍未闭合 |

终局需要实际 ORC62、ORC63 胜利、场景893、原参考1464及已提交的 `0x6E` 结束事件，不能只凭记录167或读取旧结局存档判定通关。单纯正常战败不代表引擎故障。

本工具的浏览器冒烟测试读取真实资源、实际文件导入/下载、当前同一状态的画面与保存一致、暂停与继续的正常宿主时钟、窄屏布局及页面错误/外部请求，不要求旧画面哈希。它不是完整浏览器战斗自动化或人类体验测试；不验证所有平台的手感、音乐、动画、所有支线或无障碍。稳定版还应安排一次从标题开始、关键战斗/菜单及结局的人工/浏览器游玩，反馈卡顿、错误提示和体验问题。

## 给开发者重现故障

回传反馈包给主开发 AI。先用同一版本代码和合法原版资源，解压 feedback.zip，查看 `run-state.json` 的失败 stage，编译核心，并创建一个**空目录**，用真实失败前存档重现：

```sh
npm run build:core
mkdir reproduce-attempt
node tools/playtest/run-stage.mjs natural-186-XX "/path/to/TunTown" "/path/to/unpacked/repro/input.checkpoint" reproduce-attempt
```

替换实际 stage ID，不执行报告里的任意命令。修复后在新目录继续；无需重新跑完全部已确认路段才发现下一个问题。

**现阶段范围：本工具从记录104起跑，不是假装已经从新游戏完整通过。269 段的计划已整理；当前工具仅有实际开头试跑及专项验证，未在交付前跑完整269段。** 详见 KIT-VERIFICATION.md。
