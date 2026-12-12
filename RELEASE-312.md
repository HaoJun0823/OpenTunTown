# OpenTunTown Batch312 — 白眉、GF FA、四人集结与北区双战

## 1. 范围
从Batch311真实冻结检查点scene306/frame7802恢复，SHA-256 `d1de1f45f82fafacf87ea4d82ddc2242a93d527d6473a25a28ad53c35132d2b1`，原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。本轮未重跑此前80份历史检查点冷启动链。新验收路线、只读GF观测、原版脚本图审计、冻结及实测报告；不修改生产src/、已有tests/、HTML模板、依赖锁、商业资源或存档格式1。源码基线312、播放器Build307。没有注入队员、属性、道具、旗标、随机数、位置或战果。自动方向及快速确认并非人工正常速度游玩。

## 2. 当前策略下实际自然推进
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通输入/等待调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| white | 7802 | 480 | 8111 | 382 | 77 | 3 |
| reunion | 8111 | 477 | 8237 | 135 | 9 | 3 |
| assembly | 8237 | 344 | 9011 | 896 | 125 | 5 |
| north-road | 9011 | 366 | 9381 | 398 | 30 | 5 |
| north-battles | 9381 | 366 | 9382 | 1 | 1 | 1 |
| hunt | 9382 | 366 | 9542 | 318 | 159 | 2 |
| scene105 | 9542 | 105 | 9554 | 16 | 4 | 2 |

累计2146普通输入/等待调用、405条完成脚本、1752普通地图帧差。调用次数不等于地图帧差。
- 经308、301真实门户，原region258运行24对白、308等待，原剧情进入480(2,20)/frame8111，actor562以Lv6、HP40/40、MP10/10加入，记录63。
- 经481/ref110、477/ref135及脚本内部原传送，完成28对白/41等待，scene477/frame8237，记录88。
- 经202、222、300、344及region330，32对白/201等待，三剑客563归队，原四人正式队伍、记录89，frame9011。
- 经364、原actor542/ref331点击、actor551/ref339点击，实际58对白/177等待/1选择；取得物品125及记录90，再经366/frame9381。仅验证导航扩大可达点击搜索范围，不修改引擎碰撞或指针规则。
- 角色544/ref127实际交互触发ORC7，真实胜利并提交正式恢复；随后通过原活动敌人6005/ref917正常地图碰撞触发ORC31，胜利后与548/ref124对话。
- 普通原版门户105，scene105(191,35)/frame9554，四名正式队员全部存活。

## 3. GF FA实测及原字节证据
`verify-natural-north-312.mjs` 在测试driver中包装同一个 `AnimationCatalog.step`，原调用执行一次，原样返回结果；仅记录 fieldPresentation=true、非party、无battle参数且实际commands含FA的调用，不另执行GF或改写结果。region258通过，观测4次调用，其中2次由0首次设置marker（重复观测不等价于独立DOS更新）。
- GF1098/direction6：原commands [0xFA,0xFD,32772]，sprite838 frame3→4，flags 0→0x20000000（另一次保持该位）；3×1 footprint不变、tileOffsetX/Y为0。
- GF1243/direction4：原commands [0xFA,0xFD,3]，sprite725 frame2→3，flags同样首次设置并重复保持；3×1 footprint不变、零tile位移。
- `audit-field-fa-312.mjs` 核对真实EXE LE文件偏移+0x9e00、@1C8B4..1C8CC原字节：OR [EBX+FDD9],0x20000000，前移原游标2，跳回1C7E8。静态核对与自然运行相符；不声称完整FDD9寿命、链接位移或战斗消费者已闭合，也不声称DOS实机差分。既有生产实现保留。

## 4. ORC31路径修正（明确保留失败证据）
第一轮直接沿旧174路线，实际ORC7胜利，走到角色548执行ref124，未触发ORC31。旧历史报告的ORC31来自另一条ref917 proximity脚本，而非该对话。本轮初次断言失败报告保留为独立诊断，不计作完整主线。
`audit-northern-route-312.mjs` 对真实原CHNA做只读图扫描：scene366 chapter1 ref124 offset31584，共163节点、无battle opcode；ref917在chapter9 offset5436，共19节点，含offset5464的ORC31及offset5516的ORC156条件路径，未伪造flag1590或任一分支。原ORC7胜利检查点的活动actor6005/slot82/ref917/behavior19，实际位置(171,15)；角色548与它不同。新driver先按普通道路输入接近真实移动目标，再逐步调整位置，实际从scene366(175,22)/frame9512碰撞触发ref917/ORC31。初次和重试的ORC7胜利检查点哈希完全相同。没有更改生产运行时；路线适配属于测试策略修正，不归因于未经证实的引擎缺陷。通过实际NPC548对话及门户105续行。

## 5. 两场真实战斗及正式恢复
| ORC | 行动 | 主战斗帧 | 幸存 | 金钱 | 总经验 | CP | 正式恢复 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 7 | 18 | 566 | 5 | 40 | 19 | 3 | 20 |
| 31 | 45 | 1583 | 4 | 65 | 28 | 5 | 20 |

ORC7包含临时队员544，五名幸存，原脚本结算后保留四人；ORC31四名幸存。共63行动、2149主战斗帧。每场一次实际恢复确认，均无撤离槽/返位候选；各20次真实后续恢复，RNG分别7324→7324、7948→7948，访问/分派/位移/绘制/声音为0，真实空扫描并非有动作恢复。与旧174的26/32行动和851/1061主扫描有实际差异，本轮不强行匹配历史数值。最终比旧frame9544多10普通帧，系本轮真实导航及分段稳定边界。绷带47→46。
最终自然检查点SHA-256 `6b9455bd23890e967e16a0117e207792612723d52b98662923af381029d2605f`，scene105(191,35)/frame9554，RNG7948，记录90、区域保留寄存器324、766元、95CP、46绷带、124×1、125×1、强化伞155。
| 角色 | 等级 | HP | MP |
|---|---:|---|---|
| 大米435 | 9 | 58/58 | 19/19 |
| 562 | 7 | 45/45 | 12/12 |
| 三剑客563 | 8 | 50/50 | 14/14 |
| 乐乐1 | 9 | 64/68 | 29/29 |

## 6. 确定性与构建
- 真实分段执行七阶段，另从同一冻结311种子通过完整 `replay-natural-current-312.mjs` 独立重跑，7报告及21检查点全部字节一致。冻结ledger和只读验证器验证输入链、报告、检查点。错误种子、非空输出目录、篡改检查点均实际拒绝。
- 21检查点两次独立核心回载、初始RGBA、事件及各8普通帧逐帧导出一致（168普通帧对照）。实际Chromium导入用户CHS.zip，对白眉后、四人集结、ORC31后和scene105四份检查点完成重复导入、下载字节一致、暂停稳定；原标题核对通过、页面错误0、外部网络请求0。未在浏览器真实完成整条主线，其他17份未做新浏览器检查。
- 核心TS编译、1318/1318离线测试、15/15函数台账测试、真实EXE台账审计通过。架构1361导入零违规，使用临时本机TypeScript 5.8.3链接（非锁定5.9.x工具链）。标准typecheck/Vite build缺vite/client退出2，Vitest不可执行退出127。
- 两次独立HTML构建与311逐字节一致，SHA-256 `20878782c1b8a69244bb0183a379833abd304f8c859ae73d98583e50642ae79f`。未发现必须修改生产引擎的新阻塞。185原分派仍全部partial，完整IDA导出不可用。604项全量发行合同、393项历史冷启动闭包、189历史检查点、DOS差分、双盘BIN、移动真机、完整自然通关仍待闭合。遗留mode1 BF59/AA01、活动快速路径、0x1F嵌套剧情所有权及全量固定战斗未在本批新闭合。
- 自然存档单独交付，需匹配用户自身CHS资源。源码包不包含生成存档、原版商业资源、编译缓存或依赖目录。

## 7. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-312.mjs <TunTown目录> validation-runs/current312 <Batch311-natural-checkpoint.json>
node tools/verify-natural-current-312.mjs validation-runs/current312
node tools/audit-field-fa-312.mjs <TunTown.EXE> validation-runs/current312/white.json fa312.json
node tools/audit-northern-route-312.mjs <TunTown目录> validation-runs/current312 docs/release-evidence/312/initial-nontrigger-diagnostic.json route312.json
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current312 reload312.json docs/validation/natural-current-continuation-312.json
npm run build:player -- OpenTunTown-Batch312-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch312-player.html <CHS.zip> validation-runs/current312 browser312.json docs/release-evidence/312/browser-index.json
```
全部实测报告见docs/release-evidence/312/。下一步从scene105/frame9554出发，继续actor542/ref129、ORC19，及原后续473/81和ORC34；先自然输入及正式恢复，若真实阻塞再做原版代码依据下的修复。
