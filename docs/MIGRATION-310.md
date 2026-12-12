# OpenTunTown Batch310 — 博物馆材料、原版合成及自然 ORC5 胜利

## 1. 范围和分支决定
以Batch309源码、独立HTML及用户原CHS.zip为基线。此次新增当前正式恢复策略下的自然路线、原生字节审计、真实验证记录及冻结基线，不修改 `src/`、`tests/`、HTML模板、依赖锁、商业游戏资源或存档格式1。源码基线310，播放器仍Build307。604项正式发行合同与393项历史冷启动闭包定义不变。

无道具124直接进入ORC5仅作为独立零威力动作诊断，不伪造胜利，也不把未结算战斗写入主线存档。正式材料路线选择Batch309真实生成的scene306/frame6638祖先检查点（并非从scene307瞬移或修改位置），经实际门户前往博物馆；完成材料取得与合成后再进入ORC5。这是有意选择的自然分支，两个分支各自从冻结哈希种子恢复。

## 2. 冷启动重建及原字节核对
实际运行 `replay-natural-current-309.mjs` 默认包装，从原标题重建302六份、305二十五份、308十份以及309七份冻结检查点，共48份；当前309三份报告和七份检查点再用旧冻结核对工具校验通过。未用旧私有存档、注入道具、旗标、属性、随机数或战果。

原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。正式路线祖先种子 SHA-256 `6d965fcc02203a2f2b2c76b8abc371794e0e1a266ffaee0424a9d1ba1119f557`；独立诊断scene307种子 SHA-256 `8a7713e9e76445b4445798223002afb9dc2278e42ee69ac2023f670307f7d429`。
新增 `audit-native-stock-310.mjs` 验证原LE代码文件偏移+0x9e00的四个完整指令窗口：
- @3118B..3119E：读取原动作字并装入impact选择器。
- @3201D..32070：有效威力为零时，@3206B原条件rel32跳至3222E，跳过数值命中回调。
- @3312C..331B0：原GF1455/actor560匹配，清阻力bit31、164F9库存列、将当前/最大HP置5；另一个GF1359/actor364分支只重置当前/最大HP。
- @32239..3226C：原pending HP提交及显示计时器清理；不把历史HP列与当前HP合并。
静态原字节核对并非DOS实机差分；本轮仅自然实测GF1455/560，不声称GF1359/364也完成新实战。

## 3. 主线实测
新增 `verify-natural-materials-310.mjs`，从历史171原导航和库存策略派生，但战后调用当前正式 `resumeBattle(false,false,false,true)` 及 `advance()`。所有门户、角色点击、原选项、库存合成、战斗选择均通过现有运行时接口。自动方向和快速确认演出，不是人工正常速度全流程。

| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通输入/等待调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| materials | 6638 | 328 | 6726 | 110 | 25 | 7 |
| capture | 6726 | 306 | 6767 | 63 | 25 | 2 |
| reward | 6767 | 329 | 6831 | 86 | 25 | 4 |
| guess | 6831 | 353 | 6938 | 136 | 34 | 6 |
| combine | 6938 | 353 | 6938 | 0 | 0 | 1 |
| rematch | 6938 | 341 | 6970 | 35 | 3 | 4 |

- 实际经306→308→305→329，原NPC7114真实指针交互、4对白及1选择，原713置位；再经331、328。
- 原角色438交互得到物品120、原703置位；返回博物馆7114，交付120取得123（阿摩尼亚）。
- 经331、328、307、340、353，原角色93的18对白和8个真实选择，选择索引[0,0,1,2,0,3,7,0]均在原选项范围内，得到122（消毒水）、原901置位。
- PDA实际组合教学等待2次，使用原配方偏移329882、所需等级5，合法消耗122/123各1件，获得124（消毒水炸弹）1件，其余库存不变。不是直接添加道具。
- 实际经353→354→341，原region320触发ORC5，完成胜利并提交原526、531。累计430普通输入/等待调用、112完成脚本，332地图帧差；调用次数不是地图帧数。

## 4. 无道具124的独立零威力见证
在冻结scene307/frame6656走到原region320，真实ORC5请求。原AI第三次行动选择E1/actor549库存127、action50，目标P0。库存2→1；43 CHNA回调、43全局更新；数值命中0、伤害0、两队员HP/maxHP保持不变，RNG6376→6392，完成动作后pending及blocked均false（36主战斗帧）。独立重跑零威力报告字节一致。
旧170报告为第四次行动/70主扫描；当前策略的不同调度及RNG据实保留。此独立分支故意停在动作清理完成，不结算战斗、不计为胜利、不生成后续正式存档。

## 5. 自然ORC5与正式恢复
材料分支真实选用124/phase11/action48，目标E2/actor560：
- 使用前HP/maxHP均36896；原谓词将最大HP置5，真实数值命中一次、伤害5，命中后HP为0。不是36896点普通伤害。
- 原库存列3（126×99）被清为0，其他库存列保留，阻力bit31清除；17脚本回调、16帧更新，临时动作所有权释放。
- 原道具124可重复使用，实际库存1→1；原配方两材料已消耗，不虚构额外消耗。
- ORC5真实22行动、1301主战斗帧，双幸存，原奖励40元/36总经验/13创意点。与旧171的1217主扫描存在真实差异，不伪造历史报告一致。
- 正式一次地图恢复确认，撤离slot24、35阶段复合返位应用成功，无回退。20步恢复RNG6684→6684，访问/分派/位移/绘图均为0，属于真实空扫描，不冒称有MAPW动作或声音。
- 终点scene341(116,20)，frame6970，RNG6684，621元/74创意点，47绷带、124×1。大米Lv8 HP31/55 MP17/17，乐乐Lv8 HP57/65 MP27/27，强化伞155仍装备。
终点真实检查点SHA-256 `e691a36f0b9166c307ac225ba406ff736b33e1afb70bf1c2e1727386966fb20f`。本次另提供独立JSON存档便于用户游玩及后续开发重用，不打入源码包。该存档需要用户自己的匹配CHS原资源；不含浏览器运行时或资源包。

## 6. 确定性与可复现证据
- `replay-natural-current-310.mjs` 默认重建309，亦接受 `--current309=DIR`，必须通过309完整冻结报告/检查点核对并验证两个祖先种子。实际执行309默认冷启动后310复用目录模式；310默认包装整体未单独执行。
- 冻结六份报告及24份检查点到 `docs/validation/natural-current-continuation-310.json`。独立重复全部六段，所有报告和检查点字节一致；另重复零威力诊断报告字节一致。
- `verify-natural-current-310.mjs` 验证种子、链式报告、检查点字节；`audit-natural-materials-310.mjs` 只读核对真实互动/原选项/合法合成、实际目标效果及正式恢复，不作为新游戏运行。实际拒绝错误309输入目录、非空输出目录及篡改存档。
- 24份新检查点各两次核心回载、初始RGBA、事件及8普通帧逐帧导出一致，共192普通帧；旧48份仅重建并核对冻结字节，未重新逐帧回载。
- 实际Chromium载入真实CHS.zip并核对合成后、ORC5胜利后两份存档：下载字节相同、重复导入、暂停稳定、原标题哈希匹配，页面错误0、外部网络请求0。其余22份未做新浏览器回载；未在浏览器自然完成材料任务或战斗。

## 7. 构建及遗留
核心TS编译、1318/1318离线核心、15/15原函数台账测试、真实EXE台账审计通过。临时链接本机TypeScript 5.8.3（并非锁定5.9.x工具链）后架构审计1361导入零违规；依赖锁未改。正式typecheck/Vite build仍缺vite/client（退出2），Vitest不可用（退出127）。两次独立HTML构建与309/308/307播放器逐字节相同，SHA-256 `20878782c1b8a69244bb0183a379833abd304f8c859ae73d98583e50642ae79f`。
185原分派仍全部partial，完整IDA导出不可用；未推进307遗留mode1真实BF59/AA01宿主寄存器、活动快速路径或0x1F嵌套剧情所有权。604项全量发行合同、393项历史冷启动闭包、189历史检查点、DOS精确差分、双盘BIN、移动真机及完整自然通关仍未闭合。未发现需修改生产引擎的新阻塞，未将历史已实现机制的本次验证说成新增游戏功能。

## 8. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/audit-native-stock-310.mjs <TunTown.EXE> native-stock310.json
node tools/replay-natural-current-309.mjs <TunTown目录> validation-runs/current309
node tools/verify-natural-current-309.mjs validation-runs/current309
node tools/replay-natural-current-310.mjs <TunTown目录> validation-runs/current310 --current309=validation-runs/current309
node tools/verify-natural-current-310.mjs validation-runs/current310
node tools/verify-natural-materials-310.mjs <TunTown目录> validation-runs/current309/grass.json.scene307.checkpoint zero-power310.json --stage=zero-power
node tools/audit-natural-materials-310.mjs validation-runs/current310 zero-power310.json material-audit310.json
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current310 reload310.json docs/validation/natural-current-continuation-310.json
npm run build:player -- OpenTunTown-Batch310-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch310-player.html <CHS.zip> validation-runs/current310 browser310.json docs/release-evidence/310/browser-index.json
```
实际报告见 `docs/release-evidence/310/`。源码包不含商业资源、生成存档、编译临时目录或依赖目录。下一步从scene341/frame6970冻结存档继续三剑客招募、原CHNA0A区域保留列写入与ORC6，保持实际输入与正式战后恢复契约。
