# 引擎库存与技术债（Batch 97）

本表按下一步工程职责整理，并不代表功能完成率。保留已证实语义；不要把历史剧情样本变为引擎白名单。

| 区域 | 已有基础 | 尚需通用化 |
|---|---|---|
| 资源 | LSK/YJ/YJ2、MAPA、MAPZ、CHNA、ORC、WSK 等原解析器 | 统一资源装配、版本检测、MAPWA |
| 地图 | SceneCatalog、SceneTriggers、OriginalMarkedPath、SceneGraphics、SceneWorld | SceneWorld 内的旧招募及演出策略；移除阶段化门户白名单；全局世界事务 |
| 剧情 | ChapterScripts、ScriptVM、原变量/旗标/物品/菜单操作 | 操作码全语义、任务外部请求、通用脚本会话和跨场景续演 |
| 行为 | MapwArchive 两bank全33布局、MapwVM 15个状态型处理器、MapwWorldRuntime 18项有界服务；旧兼容执行器 | 通用 MAPW/MAPWA VM、统一实体和调度、33项执行入口的完整副作用、CHNA调用栈与全局调度 |
| 战斗 | BattleCatalog、BattleRuntime、EnemyAI、伤害、RNG、结算等 | BattleOneScope/FieldEncounterScope 等限制，多人队伍，所有技能、战败与返回 |
| 存档 | DOS Save 原结构解析；历史 V3/V4 重放；共享恢复原语 | 通用世界快照、迁移器、长期存档容量、跨场景实体/VM 状态 |
| 物品 | ItemCatalog、PdaDevelopment、PdaCombination、InventoryExchange | 任意物品使用、商店经济和全 PDA UI |
| 时钟与演出 | GameClock、WorldRecoveryClock、动画、电影部分解析 | 全局原调度、完整音频/影片、DOS 差分 |

## 已迁出的专用实现

`docs/source-moves-74.json` 记录 64 个文件的旧路径→新路径。包含 ContinuousCampaign、PostBattleTwoCampaign、ReviewedRoad、ReviewedResident、各任务事务、Hansen/Chick/Duck/Rice 等专用行为与路线、部分战斗种子。旧名称和导出保留，源码主体未改写。

仍留在 core 的混合模块举例：SceneWorld、ScriptVM、BattleRuntime、BattleSettlement、BattleOneScope、FieldEncounterScope、WebBattleProgress、RecruitmentPreview、BaseMoviePlan、TrainingMoviePlan、MoviePlayback、WebCheckpoint。它们仍被通用路径引用，需要有证据的语义提取，不能仅为形式边界强行移走。

## MAPW / MAPWA 全量审计（75）

两原行为文件共726目录项，724项完整静态扫描；33/33操作数布局已从原分派表核对。原621不同地图头中的383种行为引用全部完整扫描（MAPW357、MAPWA26），无bank范围外引用。MAPW200原回指目录8、401遇异常字440，均不在MAPA实体静态引用内，保留诊断。
MapwVM通用执行15项状态指令；原文件7356次隔离执行验证、11535次未实现服务请求原子保持；其中13种状态操作码实际可达，21/25仅合成验证。18项需要原世界服务，尚未真正接入。详细语义见 formats/MAPW_OPCODES.md，报告见 validation/mapw-audit-75.json 和 validation/mapw-vm-75.json。

## 下一步依赖顺序

原行为指令表及通用控制VM已建立。下一步把兼容层既有动画、标记路径与移动规则抽为通用世界服务，首先覆盖3/7/12/2/11/13，再完成其他服务；并逐步完善通用场景事务与 CHNA 外部事件。每一项都在不同原程序上验证，旧存档重放作为守门测试，不再按照访问某个住宅定义新阶段。

## Batch 76 实际世界运行审计

257条原记录/238程序的120次以内有界测试：201实体移动、114地图头、
4845移动事件、65跨地图迁移、8次目标地图重新加载继续执行。
232项无阻塞，25项阻塞；其中零足迹13，未实现16视口路径12。
独立真实8鸭槽序120轮/932移动。不是完整世界或原DOS差分。
下一步先处理这两类阻塞与19/26主角相对路径，后续统一接触脚本。

## Batch 77 对照与新服务
同一257条原记录的120次以内测试中25个旧阻塞全部解除，
226实体/114地图头移动、5964移动事件。16为原随机地图路径而非
视口路径；12实体共享RNG120轮/333移动/24抽取。19/28原程序1
测试绑定及29/30原隐藏模板测试激活已验证；26仅合成测试。
17/18/31/32尚未接入，完整接触和全局调度仍有待完成。

## Batch 78 脚本桥
17/18/31/32有界入口；33/33入口不等于完整语义。原40接触实体
测试2实际战斗请求，2原偏移阻塞；6隐藏模板隔离触发（4战斗、
2 CHNA0x1E阻塞），370原17分派CHNA1/116到0x55阻塞。
原18合成验证。两份原对话请求隔离@@提交。下一步通用CHNA语义
审计、外部服务及ORC战斗结算，完成世界续演与真实玩家入口。

## Batch79 CHNA 审计
原119布局、15章1469/1469静态目录入口，58006不同指令地址；963原引用语境均完整，scene203反向矩形保留错误。固定无场景seed探针355结束、85战斗、1029停止。0D/16原分支实测，55通用有界预览、1E显式更新请求非执行。详见 formats/CHNA_OPCODES.md 及 MIGRATION-79.md。

## Batch80 共享场景服务
13项CHNA有界共享服务，415原引用310结束、307新事务提交、44战斗请求；11有界更新、23 draw边界。原306非队伍12轮115移动。当前最直接缺口0x27/0x38及0x52路径、25轮时钟、全队伍、嵌套、战斗结算；旧HTML保持兼容入口。

## Batch81 剧情自动行走
38/39/3A/3B/52/53/21有界语义接入；415引用312结束、308提交、45战斗请求。838移动、39路径搜索、48位置设置、261有界更新。原156/109两条连续路径及@@提交、78/130原战斗20请求；0x27和第25轮回调是明确下一缺口。完整原队伍/查找临时槽、辅助状态、嵌套/战斗仍待迁移。

## Batch82 通用转场
0x27普通及GO/BN/TS/MT有限投影；415引用334结束、330提交、45战斗请求，22旧转场阻塞解除。GO原跨章@@、GO两次加载到0x14、BN/TS后续明确阻塞，MT仅合成。5个25轮回调、30个其它停止、1事件上限仍存；全队伍/原临时查找槽、辅助服务、完整跨图栈和战斗结算待迁移。

## Batch83 原离屏与辅助指令
原离屏MAPW另33分派；114回调37085条指令（实见18种）；18项CHNA辅助语义，415引用342结束、338提交、45战斗请求；27停止、1事件上限、4结束但未提交。原25轮回调不是绝对时钟tick；仍缺party/时钟恢复/嵌套/战斗结算/其它辅助操作。详见 MIGRATION-83.md。

## Batch84 队伍数值与辅助指令
33原招募行、13原43地址、10角色、原552四槽分配；343/415结束提交、47战斗请求、24停止、1上限。原完整队伍运动/跨图、查找fallback、战斗结算/返回仍缺。期望音频配置及呈现请求不代表实际播放器完成。全项目复盘见 PROJECT_REVIEW-84.md。

## Batch85 原队伍生命周期
54离队及装备/成长技能行持久化，原148F0地图加载恢复原跟随者词，active follower纳入MAPW slot sweep。原552→531四队员，原54四次不同位置离队，435原381 120轮65步及再招募。415固定组343提交47战斗请求不变（该空队伍组尚未覆盖新增生命周期）。临时lead、多队伍完整调度、active路径离队、非identity roster和战斗通用返回仍缺。

## Batch 86 原时钟与临时主角
原60直接更新11C57数值，16动态读取共享时钟；1E不推进时钟。mainFrameClock为普通帧显式数值边界，尚未接通完整玩家主循环。activateParty从resident词构造新地图跟随者，38/3A与active followers共存。原slot190查找fallback仍未迁移。详见 MIGRATION-86.md。

## Batch 87 共享普通战斗与有界胜利返回
ChnaBattleSession绑定真实1F请求和BattleRuntime shared-ordinary数据形状模式。复用原数值行动/AI、通用area与MP/库存，原46/48有界成长和地图恢复，原1C/56仅独立GF演出请求。47请求45种ORC均装配，145行动41败北6状态阻塞，原1/2三次独立胜利@@提交。原47/25败北恢复、混合幸存者、完整并行数组和battle呈现/相机仍未迁移。见 MIGRATION-87.md。

## Batch 88 原普通战败与混合幸存者
47/25原败北raw byte撤退及有界恢复，原41次败北中40完成@@，781数值路径步、1次原target最终写回；两份真实原ORC混合胜利。原2D WAV资源请求，415组344提交47暂停。仍缺特殊状态、非战斗演员battle演出、0HP再入战、全DOS数组/计时及通用玩家入口。详见 MIGRATION-88.md。

## Batch 89 原战斗状态
selector1/3/12与原ORC flag、RNG、20槽有界效果池，47原请求均获得战果、46原败北提交；159行动、原201/253/304长时验证24行动990数值update、重复3次及到期。仍缺非战斗演员battle演出、0HP再入战、其它状态和完整并发/GF调度、玩家入口。详见 MIGRATION-89.md。

## Batch 90 静态非战斗地图演员
原field09 mask2恢复边界、逆交换后槽序1C/56、真实静态GF帧与隔离cursor，原scene513/ORC22失败分支完成@@。固定47请求全部战果与提交，159行动和89数值报告一致；原scene307/ORC10独立14行动胜利验证mask2显式游标保存。621关联header共26 mask2槽、25有MAPW仍拒绝；全66列/自动走位/路径覆盖、0HP再入战、完整主循环仍缺。详见 MIGRATION-90.md。

## Batch 91 战斗保留地图演员MAPW
原2FBCC独立mask2/delay分派、battle zero-footprint及共享RNG、34587有界overlay/路径释放PC+2。原scene200/300激活MAPW9后真实CHNA9/ORC14/16，25自治槽、3356数值轮、11251分派、13469移动事件、44抽取、22搜索，1胜1败均@@；3活动路径释放后实际探索opcode12继续。固定47战斗报告一致；仍缺2FD50撤离、完整入退场/动画调度、0HP再入战、玩家入口与快照。详见 MIGRATION-91.md。

## Batch 92 原战斗撤离与返回几何
2FD50/2FF41原筛选与动态登记、2F79B共享40路径槽、2F874最终写入、2FCB3/2FE44原胜利返回。固定47请求中11撤离、5地图、17登记1414数值步；原157/274等级30隔离胜利82/90步返回并@@。实际撤离坐标显式GF；622核心测试、883依赖，仍缺完整GF/2FBCC入退场时序、0HP再入战、玩家入口及快照。详见 MIGRATION-92.md。

## Batch 93 原零HP及复活
共享零HP入战按原type/flags及gauge资格，原32142/32152清败北位；三原ORC复活行动六道具实测109行动6胜6@@。原两组连续战斗54行动4@@，未重置HP/RNG，主角HP0实际攻击；627核心测试，883依赖，旧战斗及原撤离/MAPW/时钟回归一致。仍缺其它持久状态、显式自主GF及完整调度、玩家入口与快照。详见 MIGRATION-93.md。

## Batch 94 自主MAPW/显式GF统一
原1C写全GF字清帧PC，56沿现有方向和游标；共享mapDraft不另建overlay，原行为PC/delay/path/target保持。原200/300共25槽、45显式操作、3路径恢复后继续，58006地址未见六ID直接引用，故为独立探针。629核心测试、883依赖，原415引用及历史战斗回归通过。详见 MIGRATION-94.md。

## Batch 95 战斗状态扩展
原selector5攻击减半、8/9/10共用周期回调及不同状态位、high-bit clear mask。原4技能实际生命周期、2原道具中毒解除、7原道具纯mask回调；88数值行动，9周期伤害，2清位后释放。633核心测试、884依赖，原固定47战斗及独立GF/复活等回归一致。详见 MIGRATION-95.md。

## Batch 96 原phase23/24/26与免疫
原selector2行动槽清零及67499 bit15、4闪避word加法及原备份恢复、11原备份rate倍增；原五技能独立生命周期及免疫共49行动，清位不立即释放phase23，恢复库存self haste合成验证。637核心测试、884依赖，固定47战斗不变，89/95状态仅新增3/9个guard字段。6/7保留阻塞，详见 MIGRATION-96.md。

## Batch 97 原撤退与装备物理效果
原selector6等级/免疫及实时retreat byte OR10、原phase16/10及header[5]数值路径，通用胜败/奖励恢复；selector7由MAPZ装备268/270 fields[11]真实绑定ORC40，原物理HP伤害加phase23。原场景192共241行动、4胜1败5@@、两装备效果生命周期，13撤退36延迟。642核心测试、885依赖，旧回归不变。12选择器已有观察数值形状，仍非完整并发/持久状态。详见 MIGRATION-97.md。

## Batch 98 原始启动与通用入口
原EXE pristine数值（500金钱、5:00、0随行、RNG0）、scene5→CHNA1/4 真实95影片帧及@@→ref2 0x50明确停止。OriginalGameResources/OriginalGameSession 统一装配和field sweep/clock/CHNA owner，原82独立诊断无注入触发ref130→ORC20实际败北→@@→继续普通帧。5房间150帧及原RGBA，648核心测试、925依赖、97固定审计逐JSON一致。新独立浏览器host已构建，Chromium本地访问被策略拒绝，未完成E2E；不声称自然开场已玩到战斗。详见 MIGRATION-98.md。

## Batch 99 原足迹区域分派与安装入口
`MapwWorldRuntime` 拥有原bit28/MAPA有界顺序分派及暂停索引，
`OriginalGameSession` 拥有region-root CHNA和pre-sweep续帧；
共享地图pack/load，无compat依赖。真实202→264→201、
1132↔1133、238足迹边缘及7→6。目录/ZIP选中同一80文件，
不读存档。654核心测试、927 imports零违规。
原0x50、未解region/actor接触、mid-sweep换图、完整音画及
自然新游戏仍缺。详见 MIGRATION-99.md。

## Batch 113 函数级迁移正式启用
ADR-009 与 AGENTS 已采用函数簇/根因驱动；三本台账位于 docs/engine。
实际原EXE核验185/185分派表项、176不同handler入口；191+1=192已知
原地址记录、12有证据的调用/服务关系，均不是IDA函数数。
CHNA 98存在有界执行路径、21仅解码；live/packed各33入口，battle
live当前22有界放行/11拒绝（不代表原适用性或完整率）。全部执行入口
保守P，未认证原完整闭包I/V。全量1312函数需IDA本地导出；CHS确有
.i64但本环境无IDA。已提供元数据导出脚本（语法检查）与导入工具
（5项合成测试通过）。原实体查找miss回退slot190、诊断helper
21647与1F833描述符/池状态为首簇取证重点。
最新415固定组344提交48战斗22停止1上限；47原战斗结算全通过；
621原头正式独立出生探针322正常295非适用(隐藏lead)1合法battle
暂停3停止；lookup miss跨组15次，不能等同15个引擎缺陷。
完整维护版112自然首战/续行断言本轮重跑exit0；无新剧情。
704核心测试、946依赖零违规、5导入合成测试；标准工具链仍受阻。
详见 MIGRATION-113.md 与 engine/ENTITY_LIFECYCLE.md。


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


## Batch 116 CHNA 通用指令扩展

22/64/65/67/68/69/6E/73 新增正式执行入口；106/119 CHNA 有route，
13仅解码。输入寄存器独立、真实canvas采样；6E nonreturning主循环
退出与@@不同；73按原map技能行移除。23实际地址40独立诊断场景，
736核心测试、967依赖零违规；固定415组仍344提交48battle21停止2预算，
47固定战斗结算通过，最新Chromium组合通过。无剧情进度、无DOS差分，
原输入菜单/时序、音频/技能指针/特殊栈上下文仍部分支持。
详见 MIGRATION-116.md 与三本台账。


## Batch 117 原战斗 phase15 动作 owner

新增 `OriginalBattleActionRuntime`、`BattleActionScriptSession` 和
combat GF FC/FB/FA/relative cursor，5A/5B/5C/5D/62/63/6D
进入独立可续接动作上下文。原ORC 72 phase15记录均定位并启动，
68 frame-required /4 stopped；340原操作数首步338合法暂停/2前进，
真实GF到FA暂停。745核心测试、977依赖零违规。113 P包括106既有
正式route及7 scoped route，6 D，非正式数值战斗集成；
2FC56/2FBC1、332B8、33B3F特殊分支及F6/1A仍待迁移。
详见 MIGRATION-117.md，不虚报完整动作或战斗完成。


## Batch 118 战斗动作真实回调

2FC56其他live槽GF sweep、332B8有序stock命中与RNG、
33B3F普通锁清理、F6/F5/F3/F2、palette/WAV，原72个
phase15动作体63到@@，58数值命中，2711续接3610GF帧。
StockHitSequence已被正式共享party stock数值服务复用，
但动作时序owner仍隔离，2FBC1/335B6完整闭包未完成。
754核心测试、990依赖零违规、47固定战斗结算通过。
8数值效果及1诊断actor绑定阻塞。无DOS差分，不宣称63场
战斗胜利或正式播放器已经使用新动作时序。详见 MIGRATION-118.md。


## Batch 119 正式 phase15 战斗动作接入

原GF映射表/正式交换槽与数值bank、原FA真实命中、暂存MAPW/RNG、
33B3F bit28锁语义修正、335B6有界screen restore/variant reset，
显式scriptedStock与Web实验入口。11正式原技能动作、16命中独立
复核、422回调803 GF帧、3真实CHNA战斗胜利并提交。757核心、
1009依赖零违规、47固定普通战斗通过。仍为bounded positive-power
stock，旧物理/敌方/普通stock保持原数值路径；无完整2FBC1/30D6F、
状态池并发及浏览器逐帧战斗，6 D不变。详见 MIGRATION-119.md。


## Batch 120 战斗数值位与共享持续效果

3238A通用stock flags、35CBE有界共享20槽效果分配、
FA草稿与正式pool唯一提交、35A40 selector3 gauge及phase、
2DB6A显式logical timer。72真实phase15脚本体71结束/1缺槽，
2786回调3748 GF帧、66命中回调；正式原phase11闪避/加速
期间17个原phase15动作、34目标回调23实际削减，原状态到期恢复。
762核心、1015依赖零违规，47固定战斗及89/95/96状态回归通过。
完整type7/31C75并发、物理与敌方动作及MP数值、帧时序仍未统一；
无完整自然通关或DOS差分。详见 MIGRATION-120.md。


## Batch 121 敌方原动作与实际槽登记

原AI stock决策/ABCD、35592规范化、phase15玩家/敌方共用
FA数值及效果提交、五队伍/实际MAPA槽/20效果预约登记、
CHNA15 type写+GF；36/38真实资源遭遇108动作，定向24+12
动作；原119实际4次type0->7->0，72动作体跨上下文均有
成功见证（双槽仍71/72）。766核心、1021依赖零违规、
47固定战斗提交。49/62特殊状态、完整31C75/phase1/11、
type7 GF/occupancy和未投影槽依然未闭合。详见 MIGRATION-121.md。


## Batch 122 phase11 临时槽与MP恢复

330D1/33296 type12临时GF与FA、同20槽type7分配排除、
3209F MP恢复、ABCD全队HP恢复、正式0/17类型提交。
72phase11中67/68有普通引用定义完成，4无引用；
104实际资源遭遇310敌方phase11动作；4双成员全体恢复
通过。772核心、1021依赖零违规，47固定战斗提交，
原phase15 11动作/3胜利回归恢复。完整31C75/phase1、
原type7画面与真实帧时序、特殊高word/满池覆盖仍待迁移。
详见 MIGRATION-122.md。


## Batch 123 原物理攻击

31001/356AB准备与FA数值分离、310CB原接近位、31EC3/
31FBD/326E9 phase1/2/3及home/锁、1CBD9扩展GF边界。
正式native mode 31+35物理动作及6次胜利；47固定请求
131 phase1/16 phase11/5 phase15均提交(全败北)，0旧
数值动作。777核心、1021依赖零违规，47旧固定回归。
额外自然开场复验已到scene202/ref239，CHNA5 0x720A
位置编辑因原path槽仍分配而停止；尚未自然首战。下一
步按共享path/实体服务闭合，不追剧情白名单。完整
31C75/30D6F、physical stock、并发/渲染未完成。
详见 MIGRATION-123.md。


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


## Batch 125 连续GF owner与战后画面因果验证

同自然入口旧558 MAPW更新两历史hash一致，原串行
823更新的差异仅11 mask2保留actor。31C75 phase0/
31E71共享idle GF，连续bank跨phase1/11/15，1CC4B
低HP variant切换重置PC，idle/action RNG journal。
47固定原动作战果全提交、66物理动作六诊断胜利。
自然连续10动作、558 idle/259 action、817 MAPW
逐次回放及11保留槽恢复精确，隔离idle-only反事实
重建旧post-victory hash；新两旧RGBA仍不相等，
不声称DOS差分。自然逻辑1532帧/187提交通过。
786核心、1024依赖零违规；257地址/68关系，
179 P/6 D不变。完整并发/时序/战斗渲染仍待迁移。
详见 MIGRATION-125.md。


## Batch 126 原 phase16 与30D6F返回

实际35449/3362A主循环phase16、50步计数、GF/
方向、同33B3F普通清理、30D6F guard/gauge/mod63。
2FC56其他actor GF不扣计数。真实ORC108三技能×
16原RNG游标：27完整phase16、18直接phase10
阻塞、3真实余2路径反应原子停止；1497次已提交
迟滞更新，27次返回抽取。790核心、1027依赖零
违规；47原固定与47旧固定战果、66物理动作六
胜利回归通过。261地址/74关系、179P/6D不变。
完整phase10共享path与其余30D6F调用点未闭合，
未重跑自然链/浏览器。详见 MIGRATION-126.md。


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
