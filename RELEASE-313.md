# OpenTunTown Batch313 — ORC19、ORC34 与真实行动／路径池审计

## 1. 基线和范围
从Batch312实际冻结存档scene105/frame9554恢复，SHA-256 `6b9455bd23890e967e16a0117e207792612723d52b98662923af381029d2605f`；原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。本轮直接接续，不重新执行此前101份历史检查点冷启动链。新增自然路线验证、逐行动记录、原版脚本图及路径池隔离审计、冻结报告；不修改生产src/、已有tests/、HTML模板、依赖锁、商业资源或存档格式1。源码基线313，播放器Build307。所有剧情与战斗通过真实方向、指针、物品、原AI及脚本接口执行，不注入位置、属性、道具、旗标、RNG或战果；自动战斗及快速确认不等同人工正常速度游玩。

## 2. 实际自然推进
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通输入/等待调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| orc19 | 9554 | 105 | 9591 | 41 | 5 | 1 |
| orc34 | 9591 | 81 | 9674 | 104 | 21 | 4 |
| hunter | 9674 | 81 | 9785 | 123 | 13 | 1 |

累计268普通输入/等待调用、39条完成脚本、231普通地图帧差。共6份检查点标签，5种不同检查点哈希（scene81与victory34为同一稳定状态）。调用次数不等于帧差。
- 从105(191,35)移动至可交互位置，原actor542/ref129实际点击，ORC19在frame9590触发；胜利并正式恢复，scene105(137,28)/frame9591。原脚本含7对白、107等待（含正式恢复），实际5人幸存，包括临时队员542，正式队伍仍四人。金钱766→849，CP95→102。
- 通过原门户473，scene473(194,35)/frame9637。接近原活动actor6006/slot43/ref919/behavior24，实际位置初始(167,26)。普通输入追踪其动态位置，frame9659在(173,33)触发原proximity，ORC34获胜。稳定scene473/frame9660，再经原门户81/frame9674。
- 场景81实际移动、原actor551/slot70/ref131点击，17对白、36等待，flag1017提交。终点scene81(86,35)/frame9785，记录90、区域会话324，四人HP/MP全满。

## 3. 原路径未触发的诊断和修正
初次沿历史175的p:473,p:81只执行了门户与区域脚本，未发生ORC34。该测试期望失败，并非引擎未知指令或假定的游戏缺陷。独立保留初次非触发报告；修正driver主动接近真实原敌人，未强制战斗请求、改变碰撞规则或伪造旗标。初次和修正后的scene473检查点SHA完全一致：`fd1880daeb3b12b4cc56828b19a632abaa67b1d4617a5a590c7cac3e4db8a2fa`。
`audit-natural-combat-313.mjs` 读取真实原CHNA并核对静态图：
- scene105/ref129，chapter1 offset34958，130节点，battle opcode 0x1F @35332，ORC19及返回引用35888。
- scene473/ref919，chapter9 offset5734，18节点，@5762 ORC34及@5836 ORC160条件分支，返回引用3568。实际走的是ORC34，不强行模拟另一分支。
此次正式续行以真实胜利分支为准。历史175记录83/49行动、2543/1564主扫描、4/4幸存、37绷带及frame9669；当前结果不同，保留实测数据，不人为匹配旧报告。

## 4. 战斗逐行动审计
| ORC | 行动 | 主战斗帧 | 幸存 | 金钱 | 总经验 | CP | 绷带消耗 | 正式恢复 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 19 | 89 | 2570 | 5 | 83 | 66 | 7 | 6 | 20 |
| 34 | 54 | 1738 | 4 | 101 | 48 | 7 | 1 | 20 |

累计143行动，4308主战斗帧，184金钱、114总经验、14创意点。逐行动记录包括96次普通攻击、40次敌方行动、7次真实绷带治疗；121次damage、13次miss、2次noop、7次heal。治疗合计229 HP（196+33）；库存46→40→39，每次合法phase11物品331消耗一件，治疗前后HP差等于实际返回治疗量。未以伤害/治疗量推断未观测的效果。
每场通过`resumeBattle(false,false,false,true)`及一次真实恢复确认；恢复等待边界不可导出检查点。两场均无撤离槽/返位候选；各20步正式恢复，RNG分别5008→5008、5724→5724，访问/分派/位移/绘制/声音均0，是实际空扫描，不是活跃返位演出。实际最终四个正式成员存活。
## 5. 真实路径池复制与隔离验证
`audit-natural-path-pool-313.mjs` 使用冻结种子及6检查点的实际序列化池，不用任意伪造主线状态。7个检查点实例，每个18个含500字节的缓冲记录，共126缓冲实例、63000字节比较（并非126个同时活动原生槽；重复标签也分别验证）。其中ORC19胜利后确有2个busy，其余所验状态均释放。
- 现有`copyOriginalPathPool`与structuredClone逐值一致，所有记录及bytes数组独立。
- `resetOriginalPathPool`只清busy，保留cursor及全部500字节；分别修改两个独立复制品的cursor、末尾残留byte等不影响源池。
- 在每个独立reset副本上实际执行首个空闲槽0重新分配、[6,2,255]双方向配对、共享cursor推进、终止及释放；源池字节不变。
这是已有175复制优化在真实当前存档上的回归证据，不是新的性能提升、DOS实机内存差分或全生命周期闭合。

## 6. 最终自然存档
scene81(86,35)、frame9785、RNG5724、记录90、regionConversation324、金钱950、CP109、39绷带、124×1、125×1、强化伞155。
| 角色 | 等级 | HP | MP |
|---|---:|---|---|
| 大米435 | 10 | 60/60 | 22/22 |
| 562 | 8 | 50/50 | 14/14 |
| 三剑客563 | 9 | 55/55 | 16/16 |
| 乐乐1 | 10 | 72/72 | 31/31 |
三剑客技能131真实加入技能表。
存档SHA-256 `368bd61bb12bdb3d0e33d9f30fb0f9f31e5aa8b3c8ad2fa95df289547eb353fb`；独立交付JSON，须用户匹配的原CHS资源。

## 7. 确定性、实际回归和限制
- 分段完成3阶段，另用完整`replay-natural-current-313.mjs`从冻结312存档独立重跑；3报告和6检查点逐字节一致。冻结核对拒绝错误种子、非空输出目录、末尾添加空格的篡改检查点。
- 6检查点分别两次核心回载，初始RGBA、事件及每份8普通帧逐帧导出一致，共48帧比较。实际Chromium导入原CHS.zip，对ORC19后、ORC34后、最终3份存档重复导入、真实下载、暂停稳定，原标题核对通过，页面错误0、外部网络请求0。未在浏览器真实完成整条战斗路线。
- 核心TS编译、1318/1318离线核心测试、15/15原函数台账、实际EXE台账审计通过；架构1361导入零违规，临时使用本机TypeScript5.8.3（非锁定5.9.x），依赖锁不变。正式typecheck/Vite build缺vite/client退出2，Vitest不可执行退出127。
- 两次独立HTML构建与312逐字节一致，SHA-256 `20878782c1b8a69244bb0183a379833abd304f8c859ae73d98583e50642ae79f`。无新生产引擎缺陷证据，因此不修改生产运行时。185原分派仍partial，IDA完整导出不可用；604项全量发行合同、393项历史冷启动闭包、189历史检查点、DOS差分、双盘BIN、移动真机及完整自然通关仍未闭合。遗留mode1 BF59/AA01、活动快速路径及0x1F嵌套剧情所有权未新闭合。未复跑全量固定战斗。
- 源码包不含商业资源、生成存档、编译缓存或依赖目录。

## 8. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-313.mjs <TunTown目录> validation-runs/current313 <Batch312-natural-checkpoint.json>
node tools/verify-natural-current-313.mjs validation-runs/current313
node tools/audit-natural-combat-313.mjs <TunTown目录> validation-runs/current313 docs/release-evidence/313/initial-nontrigger-diagnostic.json combat313.json
node tools/audit-natural-path-pool-313.mjs validation-runs/current313 pathpool313.json
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current313 reload313.json docs/validation/natural-current-continuation-313.json
npm run build:player -- OpenTunTown-Batch313-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch313-player.html <CHS.zip> validation-runs/current313 browser313.json docs/release-evidence/313/browser-index.json
```
实际报告见docs/release-evidence/313/。下一步从scene81/frame9785继续417/角色546与652、ORC8，414/78/角色473的ORC20，之后80/412及原计时ORC9，重点验证phase11 HP显示提交边界和计时回调。
