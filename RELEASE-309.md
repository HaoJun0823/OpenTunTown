# OpenTunTown Batch309 — 野猫三战、共享 MAPW 寄存器及西区自然道路

## 1. 范围
基于Batch308源码、独立HTML与真实CHS.zip，继续既定场景300野猫路线。本轮新增实际自然验收工具和证据；不修改 `src/`、`tests/`、HTML模板、商业原版资源、依赖锁或存档格式1。源码基线309，播放器保留Build307。604项正式发行合同、393项历史冷启动闭包定义不变。本轮不将历史已完成剧情重新验证宣称为新增引擎实现。

## 2. 真实冷启动前缀
原TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。实际从原标题运行 `replay-natural-current-308.mjs` 默认包装（内含305默认冷启动），302六份、305二十五份冻结检查点及报告均通过旧核对。再用 `verify-natural-current-308.mjs` 核对本次生成的五段308报告和十份检查点，全部字节匹配。起点scene300(196,19)，frame6419、543元、RNG5356、双Lv7。种子 SHA-256 `b94309034e9d5f5c15c6f76d01a5eaa8821f50f3239b23983575380156d2e372`。本轮无私有历史种子输入，无人工修改队伍、物品、旗标、位置、时间或战果。

## 3. 自然主线
新增 `verify-natural-field-309.mjs`，沿用历史163原始导航和库存/技能选择策略，执行实际方向移动、MAPW自主行为、碰撞及真实战斗动作。接入当前正式胜利恢复 `resumeBattle(false,false,false,true)`，并在实际恢复确认之后采集20条有序事件。自动输入和快速确认演出不是正常速度人工游玩。

| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通输入/等待调用 | 完成脚本 |
|---|---:|---:|---:|---:|---:|
| cats | 6419 | 300 | 6599 | 208 | 28 |
| west | 6599 | 306 | 6638 | 62 | 28 |
| grass | 6638 | 307 | 6656 | 36 | 21 |

- ORC15/16/17三场实际自然胜利，分别在frame6450/6536/6599保存，全部原type22敌方演员清除。ORC15真实使用技能8大米滚蛋，MP15→5，伤害11。
- 正式路线穿过未匹配区域格16968，frame6592(38,21)，正常继续。
- 原西区门户进入306，原701置位。继续实际门户306→308→307，frame6656(146,22)，RNG6312。双Lv8，大米55/55HP、17/17MP，乐乐65/65HP、27/27MP，581元、61创意点、47绷带，原强化伞155仍装备。
- 三阶段累计306次普通输入/等待调用、77条完成脚本；实际普通地图帧差237。终点检查点 SHA-256 `8a7713e9e76445b4445798223002afb9dc2278e42ee69ac2023f670307f7d429`。未触发下一场ORC5，不声称当前策略下已经通过该战斗或完整通关。

## 4. 真实模式1战斗扫描与共享寄存器
| 战斗 | 行动 | 主战斗帧 | mode1扫描 | 访问 | 分派 | 共享704写入 |
|---|---:|---:|---:|---:|---:|---|
| ORC15 | 17 | 882 | 1287 | 18018 | 4972 | action tick937 加入 |
| ORC16 | 10 | 577 | 812 | 11368 | 3138 | action tick517 清除 |
| ORC17 | 18 | 926 | 1377 | 19278 | 5321 | action tick69 清除 |

共45行动、2385主战斗帧；实际3476次mode1扫描（2385 idle / 1091 action）、48664槽访问、13431分派。三个真实opcode14共享旗标变化分别记录，不将重复写同值的指令当作新的寄存器变化。`audit-natural-field-309.mjs` 检查实际报告中的扫描分类、分派计数边界、704增删、三战结果及恢复证据；此只读报告核对并非DOS差分。未发现新的mode1寄存器/嵌套剧情闭包，本轮未修改原版函数台账。

## 5. 正式复合返位与恢复
| 战斗 | 撤离槽 | 返位阶段 | 恢复步数 | RNG | 访问 / 分派 | 位移 / 绘制 |
|---|---|---:|---:|---|---|---|
| ORC15 | 30,31,43,44,64,66,67 | 30 | 20 | 5704→5712 | 280 / 75 | 85 / 72 |
| ORC16 | 39 | 45 | 20 | 5916→5916 | 280 / 77 | 99 / 77 |
| ORC17 | 无 | 0 | 20 | 6296→6304 | 280 / 78 | 111 / 76 |

每场一次实际恢复确认，三场共60步、840访问、230分派、295位移、225绘制；两个非空返位候选真实应用，无回退。ORC17无撤离候选但仍完成20步实际地图更新，不与空扫描混淆。恢复无新增声音事件。
旧163历史串行恢复报告43行动、2211主扫描；当前正式策略下ORC16及17的行动/扫描数确实变化，ORC15/17恢复随机游标各增加8。地图帧与经济终点保持历史一致，但不把历史随机游标、战斗报告或检查点字节误称一致。新冻结值由本次真实执行产生。

## 6. 区域空匹配独立诊断
真实资源六地图区域审计再次得到scene300/222/202动态标记空匹配格6/1/1，raw空匹配格全为0；scene306/201/476均0。旧scene300 cell16168=(38,20)，raw word755。另从同一冻结起点独立执行正常向西移动，在frame6601经过精确旧格16168，未触发任何战斗，稳定检查点往返通过。该分支不并入三战主路线，也不改变原地区触发规则。没有重新逆向DOS该函数；仅实测现有行为。

## 7. 确定性与浏览器
- `replay-natural-current-309.mjs` 支持默认冷启动或精确 `--scene300-checkpoint=FILE`。本次实际执行308默认冷启动并核对完整308冻结产物，再运行309精确种子模式；未单独执行309默认包装的整体命令。
- 3份阶段报告和7份检查点冻结于 `docs/validation/natural-current-continuation-309.json`。独立重复执行整个309三阶段，全部报告和检查点字节一致；使用 `verify-natural-current-309.mjs` 单独核对，错误种子、非空输出目录、篡改存档均实际拒绝。
- 7份新检查点两次核心回载、初始RGBA、事件、8普通帧及逐帧导出一致（56次普通帧对照）。本轮没有重新对旧41份检查点做逐帧回载，只验证其冻结字节。
- 实际Chromium载入真实CHS.zip，实际验证ORC15胜利、scene307两份检查点，下载/重复导入/暂停稳定通过，原标题哈希匹配、页面错误0、外部网络请求0。未实际在浏览器完成三战、其余5份新检查点或全自然链。

## 8. 构建及未完成
核心编译与1318/1318离线核心、15/15台账测试及原版EXE台账审计通过。架构审计通过1361导入零违规，使用临时本机TypeScript 5.8.3链接，并非锁定5.9.x工具链；依赖锁未改。正式typecheck/Vite build仍缺vite/client（退出2），Vitest不可用（退出127）。两次独立播放器构建均与308和307逐字节一致，SHA-256 `20878782c1b8a69244bb0183a379833abd304f8c859ae73d98583e50642ae79f`。
185原分派仍全部partial，完整IDA导出缺失；未处理307遗留mode1实际BF59/AA01寄存器寿命、活动快速路径、0x1F嵌套剧情。604项全量发行合同、393项历史冷启动闭包、189历史检查点、完整自然通关、DOS精确差分、双盘BIN和移动真机均未闭合。

## 9. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-308.mjs <TunTown目录> validation-runs/current308
node tools/verify-natural-current-308.mjs validation-runs/current308
node tools/replay-natural-current-309.mjs <TunTown目录> validation-runs/current309 --scene300-checkpoint=validation-runs/current308/field-entry.json.scene300.checkpoint
node tools/verify-natural-current-309.mjs validation-runs/current309
node tools/audit-natural-field-309.mjs validation-runs/current309 field-audit309.json
node tools/audit-region-marks-163.mjs <TunTown目录> validation-runs/current308/field-entry.json.scene300.checkpoint
node tools/verify-natural-field-309.mjs <TunTown目录> validation-runs/current308/field-entry.json.scene300.checkpoint orphan309.json --stage=orphan
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current309 reload309.json docs/validation/natural-current-continuation-309.json
npm run build:player -- OpenTunTown-Batch309-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch309-player.html <CHS.zip> validation-runs/current309 browser309.json docs/release-evidence/309/browser-index.json
```
实际报告见 `docs/release-evidence/309/`。源码包不含商业原版资源、生成存档、编译临时目录或依赖目录。
下一步从scene307冻结检查点继续原ORC5触发和零威力敌方道具动作、博物馆材料/组合及后续自然剧情；保持现有运行时保护，遇到实际阻塞再基于原版字节修复。
