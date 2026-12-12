# OpenTunTown Batch308 — 自然训练、白眉决斗及当前正式战后恢复

## 范围与决定
基于用户提供的 Batch307 源码、独立HTML和真实 CHS.zip。依照307更新说明的优先级继续305自然路线；本轮新增验证及可复现证据，未修改 `src/`、`tests/`、HTML模板、原版商业资源、依赖锁或存档格式1。源码基线308，播放器仍为Build307（实际两次重新构建均与用户上传的307播放器逐字节一致）。604项正式发行合同及393项历史冷启动闭包定义保留，并未声称全量重跑。

## 1. 冷启动重建
实际原 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。
用现有 `replay-natural-current-305.mjs` 默认模式从原标题开始，实际通过302六段及305四段（25份检查点）的冻结报告/存档哈希核对。终点为scene202(56,24)，frame5345，454元，RNG3940，双Lv5。冻结再战种子SHA-256 `2f19d06da451188945766a532659ecf1492e4029d03797c84d2a7cf47f3f15f2`，非历史种子文件或手工生成存档。六份前缀及25份续行检查点又实际独立核心回载，共248次普通帧对照。

## 2. 新自然路线
新增 `tools/verify-natural-training-308.mjs`，基于历史162实际导航方法，使用当前正式胜利恢复 `resumeBattle(false,false,false,true)` 及正常 `advance()`；不注入旗标、队伍属性、道具、时间、位置或战果。不修改历史162/305验证器。普通自动方向、真实指针交互、正常库存/战斗选择及脚本快速确认，非人工正常速度全流程。

| 阶段 | 起始帧 | 结束场景 | 结束帧 | 金钱 | 普通输入/等待调用 | 完成脚本 |
|---|---:|---:|---:|---:|---:|---:|
| training | 5345 | 481 | 5616 | 454 | 319 | 52 |
| duel-road | 5616 | 222 | 6108 | 508 | 563 | 74 |
| duel-approach | 6108 | 222 | 6348 | 508 | 260 | 20 |
| duel | 6348 | 222 | 6356 | 543 | 9 | 1 |
| field-entry | 6356 | 300 | 6419 | 543 | 126 | 67 |

- 普通门户202→201→476，原角色ID10真实指针交互，变量0=13、大米技能8自然写入，scene481。
- 实际回程ORC11、14、13三场胜利，双Lv6；到达scene222(75,22)，原胜利旗标521尚未设置。
- 原250触发ORC4白眉决斗，技能8大米滚蛋（P0→E2，action5）实际消耗10 MP（13→3），伤害16。ORC4胜利、旗标521、记录63，未走败北522。
- 自然进入scene300(196,19)，frame6419，RNG5356，543元、50创意点、47绷带，双Lv7，大米52/52 HP、15/15 MP，乐乐60/60 HP、24/24 MP，武器155仍装备。最终检查点SHA-256 `b94309034e9d5f5c15c6f76d01a5eaa8821f50f3239b23983575380156d2e372`。
- 累计1277次普通输入/等待调用、214条完成脚本；调用数不等于普通地图帧数。场景300入口通过，不代表ORC15或全通关。

## 3. 正式战后恢复及真实栅格
| 战斗 | 场景 | 行动 | 战斗帧 | 撤离槽 | 返位阶段 | 恢复步数 | RNG |
|---|---:|---:|---:|---|---:|---:|---|
| ORC11 | 477 | 9 | 453 | 无 | 0 | 20 | 4084→4084 |
| ORC14 | 202 | 21 | 1083 | 20,21,29,30 | 25 | 20 | 4400→4400 |
| ORC13 | 202 | 32 | 1532 | 27,40 | 21 | 20 | 4880→4880 |
| ORC4 | 222 | 35 | 2055 | 53 | 37 | 20 | 5356→5356 |

97次行动、5123战斗帧、80次恢复回调；每场只允许一次实际地图恢复确认。三次非空候选均应用，无回退；ORC11空撤离不计为候选成功。ORC11/4的20步为实际零访问恢复，不伪装为有MAPW派发；ORC14/13各220访问，46派发，55/45位移，40/39绘图。未观察到新增自然恢复音频请求。白眉决斗19个实际战果等待画面全部通过320×200 RGBA渲染并记录哈希，共16种不同RGBA；未与DOS逐帧差分。

## 4. 确定性及本地存档
- `replay-natural-current-308.mjs` 默认从标题生成305前缀，或通过 `--rematch-checkpoint=FILE` 接受严格冻结哈希种子。实际执行为等价的分段305默认冷启动+308种子模式；未将308默认包装命令整体重跑。
- 5段报告及10份新检查点的链式哈希冻结至 `docs/validation/natural-current-continuation-308.json`。新增 `verify-natural-current-308.mjs` 独立核对冻结报告/存档字节及顺序；纯字节核对不声称实际游戏重放。
- 实际拒绝错误种子、非空输出目录、末尾添加空格的篡改检查点。单独重复执行决斗和进入场景300，两份完整报告及两份终点存档逐字节一致；其余三个新阶段没有第二次完整重放。
- 10份新检查点分别两次独立核心回载，初始RGBA、事件、8普通帧及逐帧导出一致，共80次。连同前缀6份、305续行25份，共41份、328次回载普通帧对照。
- 实际Chromium导入原CHS.zip并验证最后两份新检查点（决斗胜利、scene300），真实下载、重复导入、暂停稳定、原标题哈希匹配，页面错误0、网络请求0。未在浏览器实际游玩这段决斗或全自然链；其余8份新检查点未执行浏览器专项。

## 5. 构建与限制
核心TS编译通过，1318/1318离线核心、15/15原函数台账测试及真实EXE台账审计通过。架构审计初次缺本地typescript，临时链接环境自带TypeScript 5.8.3后通过（1361导入、零违规；不是锁定5.9.x工具链）。未更改依赖锁。正式 `typecheck`、Vite build仍缺vite/client（退出2）；Vitest执行不可用（退出127）。两次独立HTML构建与307完全相同：SHA-256 `20878782c1b8a69244bb0183a379833abd304f8c859ae73d98583e50642ae79f`。185原版分派仍全部partial，IDA完整导出不可用；本轮未研究mode1 BF59/AA01宿主寄存器寿命、活动快速路径或1F嵌套剧情。604项全量、393项历史冷启动闭包、189历史种子、DOS硬件差分、移动真机、双盘BIN及完整自然通关仍未闭合。

## 6. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-305.mjs <TunTown目录> validation-runs/current305
node tools/replay-natural-current-308.mjs <TunTown目录> validation-runs/current308 --rematch-checkpoint=validation-runs/current305/rematch.json.rematch-victory.checkpoint
node tools/verify-natural-current-308.mjs validation-runs/current308
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current308 reload308.json docs/validation/natural-current-continuation-308.json
npm run build:player -- OpenTunTown-Batch308-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch308-player.html <CHS.zip> validation-runs/current308 browser308.json docs/release-evidence/308/browser-index.json
```
可改用308默认包装命令从标题重建；不要向非空输出目录重放。新实际报告见 `docs/release-evidence/308/`，源码发行不含商业游戏资源、生成存档、编译临时目录或依赖目录。

下一步：从已冻结scene300入口续跑历史163野猫ORC15及西区自然路线，验证真实地图行为和正式恢复；再继续307遗留的mode1寄存器寿命与嵌套剧情证据。
