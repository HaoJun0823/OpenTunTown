# 专项 A：原实体、路径与队伍生命周期

Batch113 函数簇入口、现有投影及下一轮验收契约。不是完成实现。
证据：实际 TunTown.EXE MD5 6b3f44c0abdf064257c606786e427b8d，
SHA256 1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d。
使用本地 LE 页面读取与既有 IDA 摘要；没有重新运行 IDA 或 DOSBox。

## 1. 原选择器是高优先级公共根因

原 @1FEC2：将 AX ID 零扩展，按原 live count 从零开始，
用四字节索引遍历 ID 并行数组。找到时返回对应 EBX。
未找到时 @1FEE1 写 EBX=0x2F8，即原槽190，调用
@21647，随后返回。@21647 写入诊断选择寄存器并跳至 @215F0；该段有原模式位条件、显示及等待路径，完整诊断副作用待核对。前一字节 @21646 才是 RET。
原 @1FA1B：先遍历 resident roster ID，选中 roster 表；
未命中才切换到 map ID/位置表并从槽0查找，最终同样
以 EBX=0x2F8 调用 @21647。两个直接调用目标已在本地
核对。不能简单等同于当前 Web 抛出 lookup exception 的规则；原诊断路径及调用者续行需要分别核对。
它也不等于把缺失演员任意补为主角或创建可见 NPC。
后续必须核对槽190各列初始值、调用者读写和跨图生命周期，
以及 roster 索引、隐藏实体、ID0/重复ID、actor type、
当前槽FFFF 和高位 selector 的不同处理器语义。

现 TS `Draft.scriptPathSlot` 只接受有效当前地图槽、
active party slot 或已挂载 slot4；miss 明确停止。
`Draft.scriptSelect` 返回独立 lead -1 或地图槽/undefined，
没有完整原 roster/scratch 表。两选择器不能被统一为
“按 ID 找到某个对象”的无语义差异 API。
原查找地址与 TS 关联是证据线索，不是已认证一对一映射。

## 2. 原生命周期函数闭包候选

| 原入口 | 现有代码 | 原读写与待核对 |
|---|---|---|
| 1FEC2 / 1FA1B / 21647 | scriptPathSlot / scriptSelect | ID数组、roster、原slot190与caller不同返回处理 |
| 1CD03 / 1CD4C | 占地/碰撞投影、setType、draw | 占地 bit、坐标、type、宽高、队伍免清规则、动画同步 |
| 1F833 | release、path search/command | 原行为PC、目标、路径池busy位；必须区分取消与自然终止 |
| 1DCF6 / 1D10F | search / advancePath、OriginalMarkedPath | 40×500B路径池、失败、终止标记、分组步进和碰撞 |
| 20772 / 20D74 / 300E8 | recruit / dismiss、ChnaParty | 原查找、type、ID、GF、delay、装备、技能和66列live交换/25列数值 |
| 20450 / 2FFC3 / 204D2 / 20546 / 205AD | beginTemporaryLead / withTemporaryLead / restoreTemporaryLead | 独立lead与原slot4、scratch、目标/lease、隐藏状态 |
| 1FF86 / 147ED / 148F0 | transitionRoom / loadFollowers、SceneWorld | 源map pack、目标map unpack、roster重建、同头alias及脚本父槽 |
| 20C7F / 20CF2 / 1FDF5 | CHNA 52/53/21 | 选择器、原目标与位置比较、原失败回退及步进 |
| 1F5E3 / 1F937 | edit / transfer | live/packed不同字段与位置编辑，源/目标ID、PC、路径描述符 |

新核对 @1F833：先清原 E4D9/FAB9（行为计数/目标）；
读取 F479 路径描述符，高字节非零时按高字节减1选择
busy 数组字节并清零。该入口在本段内未见再次写回 F479。
TS `release` 目前删除 path/pathSlot。必须进一步核对调用者、
后继覆盖以及原滞留描述符，区分“池已释放”与“寄存器仍有值”，
不能直接假定两者等价。@20C7F 原 52 先地图选择器、清行为、
调用 1F833，再读目标及扫描40路径槽；与 43/54 的占地清理
不是同一个操作。详细旧证据见 MIGRATION-81/82/85/109/112
和 formats/CINEMATIC_PATH.md、CHNA_OPCODES.md。

## 3. 统一状态模型的最小契约（待迁移）

- 单一权威 live slot 存储：原ID/type、位置、占地、方向、GF、
  delay、行为PC、目标、路径描述符、caption/contact 和原未识别列。
  保留字段宽度/回卷，不能让多个独立对象各写一份同一原状态。
- 持久 resident roster 和 live actors 的字段不同；原版地图重载
  从 resident words 重建，不将旧地图动画/路径误当持久字段。
- 路径池具有独立 busy/lease 状态；空路径、未到达、已到达但尚未
  消费FF、已释放但描述符滞留分开建模，绝不按是否有 path 一刀切。
- 操作按原调用顺序迁移：查找、占地处理、copy/swap、路径释放
  或保留、持久数值更新、事件继续。原本合法 no-op 不是异常；
  原本执行 scratch 的路径也不能擅自改为 no-op。
- 脚本 owner、field cursor、battle恢复共享同一世界状态；合法的
  嵌套/跨图调用帧要保存原调用者及可恢复位置，不靠旧剧情 ID。
- 对未确认行为仍明确停止，不发明 slot190 默认字段、路径释放
  或全66列含义；不将任何原 map/actor 特例放进通用代码。

## 4. 最小验收矩阵

以真实原函数适用状态为准，不假定以下笛卡尔积均可达：

| 维度 | 覆盖 |
|---|---|
| 查找 | map-first/party-first/current/selector 高位；命中、重复、未命中、ID0、slot190 |
| 槽状态 | 0..4 跟随者、独立lead、slot4临时/恢复、隐藏源、目标休眠槽 |
| 路径 | 无lease、分组在途、终点未消费、终止已释放、池满、替换/取消、原失败位置写入 |
| 操作 | type/position/edit、招募、离队、交换、远端迁移、普通/GO/BN/TS/MT加载 |
| 恢复 | 普通/脚本/离屏/battle分派、嵌套调用、同头alias及跨图、源状态不可变约束 |
| 观察值 | 各原列读写、原PC/anchor/方向/GF/占地、路径池busy/描述符、roster/技能/背包、RNG |

复用 `tests/mapwWorldRuntime.test.ts`、核心 CHNA 会话相关测试、`verify-chna-party-lifecycle-85.mjs`、
`verify-chna-path-81.mjs`、最新固定415组与正式621地图头探针；
保存最小合法上下文的本地测试快照，禁止剧情种子冒充自然进度。
自然 112 完整链已在113阶段重跑通过，专项日常不重复播放。

## 5. 当前优先根因

固定415组：13次 path lookup miss、1次 facing fallback、
1次 allocated live path transfer。正式地图探针新增2次 path lookup
miss和1次动画frame范围停止。合计15次lookup miss可能包含缺剧情
前置seed，不把每次都算成独立引擎bug。先核对上述两个原选择器及
slot190完整生命周期，再整组处理路径与招募/离队/转场；避免按这15个
用例增加 ID 白名单。其它控制scope、媒体绑定、事件预算独立归类。


## Batch 114 实体选择及路径租约（部分语义）

`OriginalEntityLookup`、`OriginalLookupScratch`、`OriginalPathLeases`
集中迁移原选择器与40槽 busy/descriptor 分离；moving/hidden source
43、moving follower54、live17/13 不提前释放路径；52 取消和新搜索
覆盖区分；21/55 可读取原初始slot190。5组原招募/离队、3 scratch
探针、历史生命周期/路径、715核心断言、953依赖零违规。
固定415组344提交48battle21停止2预算；1040迁移阻塞移至预算，
680明确scratch种子越过55后停52。未迁移原500B buffer/alias、slot190
路径写入、诊断、slot4全生命周期和全部原列。详见 MIGRATION-114.md。


## Batch 115 共享原路径字节与游标

原40×500缓冲池与busy/cursor独立于actor；52/53/39/3B保留原描述符，
旧descriptor alias可消费/释放重分配槽，隐藏slot4保留在途状态至覆盖/换图。
slot190原16列初始化、满池直接写位置及合法起点路径接入同池；
原零起点超出解码网格的14例仍明确停止。621真实头路径重放一致
（1248步/615正交合并），3原资源scratch独立探针，724核心测试、
963依赖零违规；固定415组344提交48battle21停止2预算。
非DOS差分，未完成整个函数簇。详见 MIGRATION-115.md。


## Batch 124 原位置编辑与完成度

live FFFF/1F774->1CBC9共用placement，保留原目标、
F479/PC及raw buffer/cursor/busy，4新增核心；
781核心、1021依赖零违规；415两策略不退化，
47原动作/47旧固定战果提交。自然202/ref239恢复，
ref242原ORC1 10次phase1实际胜利、265更新690帧，
战后续行至1532普通帧/187脚本提交，112逻辑断言
一致；两历史RGBA哈希不同，严格验收仍失败。
179/185部分执行、6仅解码，252原入口/63关系，
非完整函数数或全游戏完成率。详见 MIGRATION-124.md
及 engine/COMPLETION_STATUS.md。


## Batch 127 原phase10共享路径

原35468/30DD9/33D0B/33091共用40路径池，原slot
顺序、递归RNG、FF与无槽/到达隐藏，奖励区别。
126同48种子48/48阶段完成，解决21阻塞，402路径
更新及1500迟滞更新；三原ORC108完整胜利提交。
796核心、1032依赖零违规；47原固定/47旧战果，
66物理动作六胜利回归。266地址/89关系，179P/6D
不变。32B9F全局选择及完整调度/occupancy/终局
时序待闭合。未重跑自然链/浏览器。详见
MIGRATION-127.md 与 engine/ALPHA_ROADMAP.md。


## Batch 128 原type7阶段生命周期

35CBE/GF404/32C6F phase5与22..26共用原20槽，
实际目标锁、独立计时/动画、属性清理。27实际
ORC108技能/RNG组合，22组分配25效果全释放，
5组原roll0不分配，九selector/六效果类型，
14748效果主scan、24周期伤害、11310主scan/
11912动作GF draw、376实际选中动作。804核心、
1042依赖零违规；47原固定/47旧固定及127路径/
退场回归通过。273地址/102关系、179P/6D不变。
完整普通phase5、HP显示/死亡/复活、并发调度、
满槽/占地/终局等仍待迁移；未重跑自然及浏览器。
详见 MIGRATION-128.md。


## Batch 149

原CEF9 live dword与packed type分离，混合map/combat物理ID owner、绝对52/53共享路径及34998内层GF/MAPW帧。真实ORC9初始战斗诊断种子下两组完整原回调各123命令、68内帧、4对话、@@及原寄存器恢复通过；显式outer/EBX/8B2A seed，非自然正计数战斗。937核心、1174依赖零违规；47固定、145存档、146媒体回归通过。184P/1D不变，真实70正式入口仍blocked；后续接通实际外层调度、冻结、回调与结算。详见 [MIGRATION-149](../MIGRATION-149.md)。


## Batch 150

30153/1F3CC证实常规已置flag56非模态尾部继承EBX=4(物理槽1)。显式开发诊断接入已提交serial-host idle scan；真实ORC9缩短计数两组各3主扫描/68内帧/4对话/123角色命令，@@同步数值/背包，继续2原动作至败北，原47/25及返回脚本@@提交。完整600种子32扫描早败(568剩余)，78动作continuation不减timer，失效8B2A到期明确停止。941核心、1187依赖零违规，47固定/145/146/149回归通过。正式正计数70 guard保留，184P/1D不变。需继续真实并发外层、8B2A、教程与模态/延期/胜利。详见 [MIGRATION-150](../MIGRATION-150.md)。


## Batch 151

实际主扫描锁存8B2A及passive phase5 GF所有权；完整原600计数在高HP诊断serial host达到599扫描，12敌方动作/939continuations，68内帧/123命令/4对话正常@@，实际phase5 timer保留并继续到609扫描。944核心，1190依赖零违规。正式70 guard保留，184P/1D不变；非DOS并发、非自然通关。详见 [MIGRATION-151](../MIGRATION-151.md)。


## Batch 151

完整600计数诊断以显式HP4000/flag56/初始寄存器、原资源实际599主扫描+12动作(939 continuations)触发。31CC0证据由真实phase5槽123/offset492恢复，非猜串行动作最后slot。嵌套68帧/123命令/4对话及@@发布，原持续效果保留elapsed203/scans413，返回同一战斗至609扫描/scans423。944核心、1190依赖零违规，Batch150及145回归通过。正式70仍guard，184P/1D不变；非自然主线/DOS完整并发/胜利。详见 [MIGRATION-151](../MIGRATION-151.md)。


## Batch 152

首战原flag56/0205（CHNA5/17）教程进入正常播放器：两页原字库panel、14/41等待、0F draw-only、@@发布flag，战斗数值/GF/RNG暂停。两实际固定battle完整教程/败北提交及已置旗跳过。20C66去掉错误bit0准入，修复连续4A加载bank后51阻塞。949核心/1195依赖零违规/47固定/151完整计数回归通过。正式70 guard保留；184P/1D不变。详见 [MIGRATION-152](../MIGRATION-152.md)。


## Batch 153

正计数70进入正常串行播放器，首教程/原600计数/嵌套对话与68内帧/@@/原战果接续；未知寄存器保留opaque，实际main-scan与serial-host投影明确区分。原solo种子32扫描败北提交；HP4000/attack201诊断队伍1303扫描/23动作实际胜利并提交。353D1 FALL敌方phase11群体恢复真实通过。951核心、1195依赖零违规、47固定、151/152回归；185P/0D，不是完整率，原并发/modal/延期与自然主线仍未验收。详见 [MIGRATION-153](../MIGRATION-153.md)。


## Batch 154

真实首胜checkpoint继续东行，经201原197的471电影帧/原TS511和完整演出正常@@；修复脚本独立主角GF双零footprint及原连续dword field碰撞/区域边界。自然新增124操作/104 field frame/21提交脚本，任务63/flag504，511(11,22)，1637稳定checkpoint精确往返；原队伍属性/经验/库存/钱继承，原时钟各恢复1HP。954核心/1198依赖零违规/47固定/145存档回归。185P/0D仍非严格完成率。详见 [MIGRATION-154](../MIGRATION-154.md)。


## Batch 155

正式field PDA/装备owner，原46/53/54教程、12组开发/制造历史、原费用/材料/装备属性及v1可选development bank。自然基地合法制造11绷带，511→481→479→477→202实际ORC14双幸存胜利56动作/3062扫描/7治疗，研究bank继承；后续实际进入ORC13，未到247。955核心/1203依赖零违规/47固定/145存档及Chromium实际PDA通过。185P/0D不变；原DOS菜单、组合/野外消耗品、自然通关仍待完成。详见 [MIGRATION-155](../MIGRATION-155.md)。


## Batch 156

真实Batch155战后存档西行，经原903/ORC13双幸存胜利（70动作/3457扫描），继续原247完整演出/ORC2（54动作/3471扫描）实际胜利并提交506，202(56,24)/2068frame。通用修复身份绑定的演出type2随行参战及真实动作2→0返回，其他类型显式保护。原PDA合法补给、成长及研究bank继承。956核心/1203依赖零违规；185P/0D仍非完整率。详见 [MIGRATION-156](../MIGRATION-156.md)。


## Batch 157 — Alpha收敛优先级

实际重跑415固定shared（344@@/48 battle/21 stop/2 budget）及621 header（322 field/1 battle/3 stop/295 N/A）；不以其比例作为游戏完成率。原25131 flag50/25180 flag49及真实ref0201、原配方首匹配和等级门槛/库存交换接入正式PDA组合。519可选无序对双序原数据全验证，诊断fixture非自然剧情；957核心/1204依赖零违规/47固定战斗/145 checkpoint。自然基线仍156。五个Alpha功能包优先，精确DOS差分后置，按公共根因合并而非逐剧情/逐指令重复开发。详见 [MIGRATION-157](../MIGRATION-157.md)。


## Batch 158

原49/5F自动sample与movie解耦；原固定23非正常样本集中重跑7正常@@/14 scratch stop/2 budget，4真实音效修复、3旧测试媒体owner补全；不与历史415直接混算。55原电影18604帧全部解码，988/989原1403各150帧及TS990正常提交。958核心/1204依赖零违规/47固定/145存档。自然基线156，185P/0D不变，保留未知raw origin保护。详见 [MIGRATION-158](../MIGRATION-158.md)。


## Batch 159

上一批14个slot190停止样本经真实原43招募参数、实际MAPA演员和正常activateParty构造独立队伍上下文后，10@@/4合法战斗；ORC7胜/ORC53败均完成原返回提交。原lookup/path保护不变；无自然历史承诺，部分招募参数与演员取自不同房间。不将旧空队伍样本的停止算成待实现指令。详见 [MIGRATION-159](../MIGRATION-159.md)。


## Batch 160

自然首战至247全部重放；原236/七次捕捉/237铁丝/248/250正常提交。12BB5 EB19与12A36 ABC1字幕owner分离，保留独立主角与临时slot4不同所有权，原地图预扫描miss仅不画；实际2982frame/524，493对话199，961核心。详见 [MIGRATION-160](../MIGRATION-160.md)。


## Batch 161

原终止portal与同一bit28后续源事件解耦：152DB仅镜头/脚本续扫描，15355..1548C终止。实际自然radio→原199改装→正常装备→返回202/247再战胜利，517及476原ID10/type16/ref196提交；5345frame、双Lv5，962核心。详见 [MIGRATION-161](../MIGRATION-161.md)。

## Batch162 — 结果阶段的敌方演员

2FA10结果返回与2FAE9/34587地图恢复之间仍允许原绝对52/53及21；已结算native bank拥有1C/56、路径和0F结果视图。不得伪造freeze、额外主扫描、剧情结果；仅resident敌方phase0且共享pool。实际ORC4后19个结果draw，复验checkpoint字节相同。逆换队伍槽全演出、其它actor/phase仍有界。详见 [迁移记录](../MIGRATION-162.md)。

## Batch163 — 动态事件位与动作内MAPW

bit28格可由动态实体标记，152E3允许区域表零匹配，不能将其等同未知匹配操作。普通动作global-frame由同一script全局列seed MAPW并按顺序返回旗标变量；数值RNG owner不变。物理、phase11、phase15及携带回程共享；真实田野路三战6次记录的实际旗标变化。完整原并发仍未验收。详见 [迁移记录](../MIGRATION-163.md)。

## Batch164 — 独立玩家与随行加载

地图8000位只改变跟随槽type3/17；独立主角由1480C..14853初始化并独立绘制。特殊GF>23的探索输入遵循22740与226F0原分支，仍检查几何与owner。详见 [迁移记录](../MIGRATION-164.md)。

## Batch166 — 结果绘制无需先移动

完成native结果bank可在首个0F yield前进入既有结果owner，保持2FA8B..2FAA8清理与1F4E0 draw-only，不追加主扫描。真实ORC22首个结果画面可绘且结算正常。详见 [迁移记录](../MIGRATION-166.md)。


### Batch 167
TS恢复及成长零项已接入；原63战果恢复成功，败北@@提交，胜利后原50883路径仍需正确前置演员上下文。原62的F6地图特效及action62/84080000尚未迁移。参见 `docs/MIGRATION-167.md` 与机器报告。自然通关验收未提升。


### Batch 168
F6/F5地图tint owner、原敌方phase15物理普通攻击、先放置后GF新几何检查。原291招募四伙伴并诊断加载893，CHNA15/48291完整前奏→ORC62→ORC63→55176/6E连续通过，3535电影帧，存档往返。诊断属性增强，不冒充自然通关。参见 `docs/MIGRATION-168.md` 与机器报告。下一阶段集中自然主线集成。

## Batch 172

原region root @15320 设置2317=31C（slot199）；CHNA0A @1F380..1F3A7 只写其conversation dword。独立regionConversation保留至room transfer及checkpoint；不写follower0、不冒充slot190 lookup scratch。真实region322写324后完成，306/ORC6胜利及最终存档仍保留324。其他未知current selectors继续保护。见 [MIGRATION-172](../MIGRATION-172.md)。
