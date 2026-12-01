# 架构契约（Batch 97）

## 目标与依赖

原始游戏数据 → 通用解析器 → 原语义运行时 → 世界状态/事件 → 浏览器适配。
兼容层只用于历史连续战役与旧存档的重放验证。

```
src/core/
  resource/ graphics/  原始字节、解码、渲染数据
  scene/ script/      地图、动画、行为与剧情语义
  battle/ item/ time/ 数值、战斗、物品、计时
  save/               DOS 存档及共享状态辅助
src/compat/campaign/
  save/ scene/ battle/  Batch 01–73 专用执行器与 V3/V4 兼容
src/demo/ src/viewer/  开发验证界面、资源查看器
src/render/ src/ui/ src/platform/  后续产品化适配
```

依赖只允许 frontend → compat/core、compat → core。core 不反向依赖 compat，不依赖 DOM/Node/Pixi 模块。`tools/audit-architecture.mjs` 使用 TypeScript AST 检查静态模块方向及本地路径；检查通过不代表全部逻辑已通用化。

## 运行时建设方向（尚待实现）

- 原文件装配统一为可只读加载的资源目录；原始程序 ID 和原指令地址是诊断依据。
- CHNA VM 产生通用状态/外部请求，统一处理对话、菜单、等待、门户、动画、战斗。
- MAPW/MAPWA VM 复用统一的实体寄存器、延迟、PC、路径与动画服务；原操作码语义不以角色名分支。
- 世界调度器统一原时钟和实体更新、原碰撞、鼠标命中及场景激活。跨场景事务保留真实状态。
- 战斗按 ORC 等原定义初始化、行动、结算；正式进度支持多人队伍和可恢复的通用世界快照。
- 未知行为或分支明确报告，不静默跳过，不伪造剧情状态。场景专用预期值保留在回归测试。

## 当前实现

现有独立 HTML 仍是历史兼容运行版。Batch 74 的主要变化是职责和路径整理、MAPW 通用静态扫描、发布包及回归门槛。尚未替换旧 NPC 执行器或改写 V4 存档。SceneWorld、ScriptVM、BattleRuntime 等仍有混合耦合，详见 ENGINE_INVENTORY.md。

渲染层优先维持原生像素表现；现代 UI、Pixi 后处理和桌面/移动适配不应改变已验证的原游戏语义。

## Batch 75 通用行为接口
`MapwArchive` 支持 MAPW/MAPWA 两bank及原33项操作数布局；`MapwVM` 执行15项状态型操作，统一相对PC、旗标、变量、双时钟及原延迟字节。其他18项按原指令发出未完成服务请求，不推进PC。完整世界服务与旧兼容层仍待替换。详见 formats/MAPW_OPCODES.md。

## Batch 76 世界行为草稿

MapwWorldRuntime 在 core/scene 内依赖通用 MapwVM、SceneWorld、
AnimationCatalog、OriginalMarkedPath、ErrandLeadPath，不反向依赖compat。
基于原记录构造槽状态，原操作码分派至8项有界服务；
tick与槽序sweep都保持输入状态不变，未知服务原子阻塞。
跨header记录迁移与packed PC重新加载已实测。
现有历史浏览器入口仍不使用此通用世界服务；完整接触、
全局时钟、地图生命周期及原存档持久化仍待接入。

## Batch 77 原随机和相对状态
MapwWorldState持有显式randomCursor、leader原网格锚点及viewportX，
统一槽序共享原随机数流。OriginalMarkedPath通过显式原语义选项
处理零足迹及bit28方向预标，默认保持旧兼容调用不变。
MapwWorldRuntime接入14项有界服务；未接入17/18/31/32。
下一步统一脚本分派、接触规则和动态程序，再完善正式世界调度。

## Batch 78 MAPW→CHNA
通用行为世界状态持有pendingScript、activeChapter及共享bank
patches。MapwScriptSession以原reference解析CHNA，沿用ScriptVM，
暂停其他槽；只在原@@与有界同地图安全事务时提交。战斗与复杂
演出未完成，保持诊断/暂停；需要通用脚本继续栈、同一世界调度与
战斗接口。核心无compat依赖。现有demo仍为历史兼容入口。

## Batch 79 CHNA 指令与静态图
ChnaOpcodes提供原119分派地址及条件目标位置；ChapterScripts解析全部布局，ChnaGraph独立跟踪活动章和场景章。ScriptVM以显式原RNG/世界时钟执行0D/16；MapwScriptSession事务提交游标。显式朝向上下文及世界更新请求不会假造完整演出，尚需通用世界调度/战斗续演。

## Batch 80 共享场景事务
ScriptVM显式worldService，ChnaWorldSession通过MapwWorldRuntime统一实体字段、GF游标、显式lead、相机和非队伍有界sweep。@@才提交；原输入不变。完整party/25轮回调/嵌套/渲染暂不接入，旧兼容路径不变。详见 MIGRATION-80.md。

## Batch 81 共享剧情路径
ChnaWorldSession 复用 MapwWorldRuntime 标记路径、原GF和路径池；ScriptVM的0x21直接查询共享目标/anchor。原临时lead投影占用slot4直到3A，区别move与place；仅支持明确单lead，不假造队伍/原临时查找槽。完整路径池scratch、地图生命周期、25轮回调及战斗结算仍待迁移。

## Batch 82 地图生命周期
ChnaWorldSession通过MapwWorldRuntime.chnaTransition复用SceneWorld原header写回与加载，原目标地址pack、路径lease清理、显式lead/相机重建。ScriptVM动态sceneId/sceneChapter，普通加载保留活动章，GO按新场景解析。BN离场标志、TS音频配置、MT有限palette寄存器。跨图隐式父槽和复杂调用栈拒绝，原表现与全队伍待接入。

## Batch 83 离屏MAPW与CHNA辅助状态
PackedMapw独立实现原1E80A/1E8E7分派，按MAPA第三原头目录执行，远端packed与当前live服务不同；原force-next phase30保留。ChnaPalette原VGA缓冲、共享elapsed及控制寄存器、媒体条件与wait元数据。新世界事务显式装配，未迁移完整时钟/队伍/原渲染/媒体加载；旧兼容层不变。

## Batch 84 通用队伍数值与辅助请求
ChnaParty解析原五槽数值、DOMO招募行+ORC成长+MAPZ装备；ChnaWorldSession共享招募、技能/装备/CP/恢复及期望音频配置。宿主请求明确记录，不代表实际播放。原full party sweep/转场仍拒绝；原通用战斗及玩家入口需接入。详见 MIGRATION-84.md 与 PROJECT_REVIEW-84.md。

## Batch 85 原队伍持久化与离队
ChnaPartyState分离五槽数值、resident follower load words及可变招募行。MapwWorldRuntime按active roster+非队伍槽序执行原MAPW，原27清源槽并按148F0重建目的跟随者（原spawn/dir、type17或3、GF/行为/对话/接触/延迟，PC清零）。54独立世界+背包事务、原装备返还、数值槽压缩、可变招募行保存；路径已占用的离队明确拒绝，原代码未见pool释放。完整lead/临时槽/嵌套/战斗仍待迁移。engine/legacy分支契约见 ADR-008。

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

## Batch 100 原始标题图像
原50/4A/4B/4C有界显示组，原704渐显及35屏幕文字预览；真实Chromium标题canvas哈希一致。663核心测试、930依赖零违规；标准Vite/Vitest仍受阻。0x51与菜单输入尚未迁移。见 MIGRATION-100.md。

## Batch 101 原生标题选择与新游戏剧情
ref4/2/1实际@@，原标题外部选择接通ref500；51有界资源刷新、LE媒体寄存器、270F音乐word、4F字幕及57重复范围。真实3157步、2380影片请求、59对白到scene8/CHNA5+2B23 0x6C；ref500仍未提交。666核心断言、930依赖，Chromium真ZIP及原标题点击到V0007通过。见 MIGRATION-101.md。

## Batch 102 原版序章提交与初次自由移动
6C/5E有界原字形绘制（CHAIN.DSK）、原14/41等待与面板确认；ref500真实@@，场景8正式提交、10:31；修正原HUD bit4误作移动锁，保留control52。真实自然16帧四向移动；Chromium整段序章及两次方向输入通过、面板RGBA hash与Node一致。673核心断言、939依赖。完整战役、互动/音频/存档仍未完成，见 MIGRATION-102.md。

## Batch 103 原鼠标NPC交互
通用live WSK矩形、当前field14低15位、原朝向/恢复与pre-sweep owner，右键单轴方向及站立修正。真实自然场景8三次点击618/617/614全部@@、5对白、22普通帧；Chromium完整序章及实际点击/右键通过，677核心断言、941依赖零违规。静态路径探针未接通8→9，不声称自然首战已达。见 MIGRATION-103.md。

## Batch 104 原键盘及碰撞分派、自然引导
原27DD5位探测、1EC2A三路接触、field14/18高位与零GF硬占用；真实场景8空格618@@及301帧自然跟随MAPW23到505→504，实际ref504推进1125事件至草稿502/CHNA5+4A47 0x29阻塞（未@@，正式场景8）。独立152/56/663原碰撞756/639/653均@@。684核心断言、946依赖零违规；Chromium实际序章/Space及独立碰撞分段验收，合并测试预算已修正但未重跑。详见 MIGRATION-104.md。

## Batch 105 原临时主角寄存器与首个队员
修复29操作暂存队伍方向而非slot4、43允许原合法0×0 GF足迹。自然ref504 1131次推进（260等待/121对白/750影片帧）真实@@，场景502正式提交、10:50、队员395原GF33344/MAPW445；后续12普通帧主角/队员均实际移动，累计9脚本提交、351普通帧。686核心测试、946依赖零违规；最终Chromium完整104组合入口回归成功，ref504后段为Node验收。详见 MIGRATION-105.md。

## Batch 106 原图像释放与鬼屋中庭
51合法释放后27 TS真实换图、4B新帧重新建立图像所有权。自然502区域108/111完整@@、记录60、原712图像与4800等待、502→504共享头TS，再由758@@和普通portal到481鬼屋中庭、10:55；队员395持久状态保留。累计33次脚本提交（含重复条件返回）及429普通帧。689核心测试、946依赖零违规，最终Chromium旧组合回归通过；新剧情为Node真实验收。自然首战尚未触发。详见 MIGRATION-106.md。

## Batch 107 原机关与同头MAPW续扫
迁移原type5/24接触不自动转头或重启动画，以及单次同头且槽数/身份/队伍不变的MAPW普通续扫。自然481/113、空格114、鼠标115正常@@；原MAPW370自动116，81事件（61图像/16等待/4对白），481→507 TS正式提交并续六帧；累计37脚本提交、453普通帧、10:56。693核心测试、946依赖零违规，最终Node和Chromium既有组合回归通过。新中庭段为Node实际资源验收；自然首战、跨头续扫仍待实现。详见 MIGRATION-107.md。

## Batch 108 原钥匙及空标注清理
通用24原selector清空已为空的标注寄存器，23持久标注仍阻塞。自然507/120四次推进正常@@、flag143、原钥匙接触清除；普通portal507→480并在真实锁门632触发109，推进68事件至草稿509/CHNA1+5E63 39重入阻塞，正式场景480、flag144仍真、11:00，累计58脚本提交（含重复区域）及523普通帧。694核心测试、946依赖零违规；Node真实验收与Chromium旧组合回归通过。后续核对3A后的隐藏临时槽4位置/目标及39/21/3B/3A重入。详见 MIGRATION-108.md。

## Batch 109 临时槽重入与鬼屋自然出口
保留3A后已到达无租约的隐藏slot4寄存器，支持同事务39/21/3B/3A重入；54已到达且未消费终止字节的队员离队时保留休眠slot3租约。自然ref109完整171事件@@，509正式提交、395离队、记录61、144原脚本清除；509→481→479→477约翰的路，11:08、普通帧660、累计69次提交。697核心测试、946依赖零违规，Node全回归及Chromium旧组合回归通过，新剧情为Node真实验收。自然首战仍待验证。详见 MIGRATION-109.md。

## Batch 110 地图文字标注与自然初识大米
迁移23非队伍地图标注、24清理、同章节保留/换图与切章清理、CHAIN原字形索引色渲染。自然477/138@@、原portal至202，继续真实ref238→CHNA5初识@@、76事件（25对白/51等待）、记录71、flag309、MAPW438，主角202/(102,25)、11:20、886普通帧、112脚本提交（含重复区域）。700核心测试、946依赖零违规，完整Node到202并独立连续试跑至初识、Chromium旧组合通过；最终合并脚本未全重跑。自然搬运与首战仍待验证。详见 MIGRATION-110.md。

## Batch 111 长事务与原主角标注
共享CHNA有限默认预算8192，23/24独立领队标注复用原字形。自然202/239搬运至506正式@@，240事件（23对白/217等待）、310/154/50；原107/141及完整原出口返回202，继续原238招募分支，14个真实头顶文字RGBA对照通过，停CHNA5+7082/43源角色状态限制，正式记录71/空队伍，11:51、1446普通帧、171脚本提交。703核心测试、946依赖零违规，最终完整Node与Chromium旧组合通过；新增终点断言未整套重跑。自然入队/首战仍待验证。详见 MIGRATION-111.md。

## Batch 112 原招募终点路径与自然首战
43只放行已到达且一致的终止lease，原隐藏源保留路径，目的队伍不复制旧目标/租约；实测435 slot26/23788/9步/lease2。真实202/238正式@@、记录62/311/315、大米435/381；正常输入触发202/242、ORC1，10行动胜利2、经验各2、金钱520、创意3、RNG164，原46/48及@@、525置位315清除。战后5公开输入恢复日常field，202/(184,25)、11:56、1532普通帧、187脚本提交。704核心测试、946依赖零违规；自然Node及独立诊断分别实际通过，最终合并脚本只语法检查；Chromium旧组合通过。详见 MIGRATION-112.md。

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


## Batch 129 正常玩家入口

载入原ZIP/目录自动执行ref4/2至原标题，点击开始
进入ref1/500；自动媒体/等待/场景/敌方时钟，
用户对话确认；调试/独立地图折叠分离，报告导出、
暂停/全屏/返回标题。真实CHS浏览器原标题及
ref500 panel hash一致，正常自动帧/输入/暂停/
报告下载/独立区域/重返标题通过，零pageerror/
网络；自然核心首战10动作、1532帧/187提交、
money520回归。804核心/1043依赖零违规。
存档、完整战斗画面和音效尚未实现；原函数
成熟度不变。详见 MIGRATION-129.md。


## Batch 130 本地音频与文字演示入口

129正常玩家入口增加原WAV六路混音和XMI预览
合成，原音频cue增量消费，不重复事务历史。
99目录项/87460音符解码，真实开场29个播放请求
全部调度、音频输出非零，标题及panel hash不变。
三档文字、Github地址、音量/静音/暂停/问题报告。
810核心、1052依赖零违规。原AIL音色/精确时序/
外部CD音轨和全战斗音效仍partial，未重跑自然首战。
详见 MIGRATION-130.md / formats/XMI_AUDIO.md。


## Batch 131

原HP显示寄存器12F27/32239共享迁移，群体目标筛选
修正bit19，F4记录原VGA填充请求。817核心、47固定战斗、
六复活道具及两组连续战斗通过；自然首战10动作、RNG164，
19个终局显示更新后继续至1532帧/187脚本。完整死亡/
保存动画、phase18、并发调度、原机像素和节拍差分仍待完成。
用户确认130音乐正常，Web/DOS速度差异留待时钟同步。
详见 MIGRATION-131.md。


## Batch 132

原受击GF variant5、FFFF恢复、普通死亡variant6及复活
variant2服务接入连续战斗，823核心、47固定战斗与自然
首战回归通过。纠正30D6F实际RET边界与独立30D89：
原126/127合并解释失效，迟滞/AI撤退不额外抽mod63；
实际30D89队伍调用/路径仍待实现。phase18命中特效和
完整并发死亡收尾未闭合。玩家反馈开场红发伙伴部分
表情缺失已登记 OPENING-EXPRESSION-001，音乐保持。
详见 MIGRATION-132.md 与 engine/KNOWN_ISSUES.md。


## Batch 133

原3226D命中特效type20与33861 phase18生命周期接入连续
战斗，共享type7/12/20二十槽池。829核心、39种GF四方向
156次完整释放、实际共享池/周期伤害/复活回归通过。
47固定战斗及自然首战仍通过。完整战斗光栅、池满覆盖、
残留寄存器和并发调度待闭合；开场表情和音频节拍问题
保持登记。详见 MIGRATION-133.md。


## Batch 134

原13670 FE人物附加层接入field renderer，真实开场6个
回调边界补绘。原13561/12D1D屏幕基址/帧偏移与有界
12934/12C37绘制pass投影，战斗已实际绘制GF快照；
phase1/11/15共365张动作快照验证。833核心、1084依赖
零违规，自然首战及浏览器标题/开场/自由移动回归通过。
完整DOS色彩、遮挡、HUD、并发调度及浏览器战斗全链
仍待闭合，OPENING-EXPRESSION-001待用户确认。
详见 MIGRATION-134.md。


## Batch 135

原12D1D索引色dispatch及F5/F6、map LUT、双索引
混合和12F27/MENU.WSK数字进入战斗预览绘制。
842核心、1100依赖无违规；39种GF/156方向单循环
4160帧、1680次图元检查，47固定战斗、10死亡复活
及自然首战通过。原自然首战109次非空命中数字图元
和326347查表像素操作通过；浏览器启动/开场/音频/
地图回归通过。逐行位移、HP条/状态图标、原完整
光栅/并发调度/DOS节拍仍待闭合。详见MIGRATION-135.md。


## Batch 136

原12F27血条和12B34状态图标由同一战斗状态驱动，
2B97E逐行位移使用原表及共享预览游标。851核心、
1112依赖无违规，192实际技能快照、544原素材光栅
诊断、47固定战斗及自然首战通过。新增下一场命中
数字/血条选项；浏览器启动/开场/音频/切换通过。
自然4000h触发与完整菜单、原交错光栅/并发调度
仍未闭合。详见MIGRATION-136.md。


## Batch 137

原phase1/11/15动作统一为可挂起generator，原
同步诊断入口drain同一执行体；标准播放器按
global frame/timer续接，不再整段计算后回放。
853核心、1114依赖无违规，6组真实资源140续接
及20行动/693续接比对一致，取消暂存命中及故障
不提交；自然首战10动作259续接269快照20声音
通过。浏览器标题/开场/地图回归通过（首战浏览器
全链未测）。仍单动作隔离，31C75并发调度与原
逐帧共享提交未闭合。详见MIGRATION-137.md。


## Batch 138

31C75 post-dispatch阶段检查、8FF7主扫描计数及
phase17防御/休息确认通过同一GF/numeric owner。
861核心、1124依赖无违规；16组实际ORC108诊断、
1066主扫描、12回血、16受击修正、10计量恢复，
47固定战斗及20连续动作693续接对照通过。
正常播放器入口保留，新增防御/休息。并发phase
调度、完整原菜单、真实DOS时钟仍待迁移。
详见MIGRATION-138.md。


## Batch 139

原304CF/352F7独立我方敌方选择锁存与32B9F、
32359释放，30A4C有界正向切换，接入同一战斗
owner。868核心、1125依赖无违规；实际双人8组、
1334已选中期间扫描、16敌方行动、24换人，
另6次实际选中致死释放。默认等待，实验持续
选择时钟；47固定战斗、137续接、138stance及
浏览器设置回归通过。仍单动作隔离，原完整菜单、
多phase并发与DOS时钟未闭合。详见MIGRATION-139.md。


## Batch 140

原3077A菜单布局、34EC9五图元/选中重绘、
EXE展开摆动表、3285E普通攻击矩形目标接通
既有native动作owner。874核心、1129依赖无
违规；8组实际双人/288菜单快照/32命令选择/
8目标攻击，另4组敌方行动期间菜单保持，
47固定及139选择回归通过。完整原modal
phase4/8/13/14/17与浏览器战斗菜单全链、
原机时钟、并发phase仍未闭合。详见
MIGRATION-140.md。


## Batch 141

31370原分类与六行列表、31BA6/31BC8缓存、
319B1确认、32BEF直接stock资格接入同一
native owner；恢复可复活败北目标发现。
882核心、1136依赖无违规，8组实际列表68
画面、16低MP拒绝、8目标动作；双人2组缓存
独立/共享，真实大米skill8扣10MP，6复活物品
经新列表执行全胜，47固定及20动作693续接
回归通过。原modal/全GF/特殊消耗/并发phase
仍部分；初始借用skill8的hero GF未绑定停止
已记录，不放宽准入。详见MIGRATION-141.md。


## Batch 142

原319B1确认/3356A低word清零/33574 bit4000
道具保留、32ED6学习先扣MP及32ABD实际目标
组选取接入同一native owner。888核心、1139
依赖零违规；17实际动作/4重复使用/2自我MP
恢复共743续接、4低MP拒绝。phase11/15
双方原组及直接跨侧目标通过。47固定、141
列表/六复活道具/137续接回归。修复源MP末尾
覆盖，仍原完整phase4/5/19/20及提前消耗
时点、GF/菜单/并发/原机节拍部分。详见
MIGRATION-142.md。


## Batch 143

原33896/338CE/33941消耗品phase19/20/21、
33B3F bit27延后释放及32ABD/350B4目标高亮
接通同一native action owner。895核心、1143依赖
无违规；双人双方向7消耗+2保留道具、56 carry
callback、7次FA后取消回滚及2同步/续接完全对照；
43真实定义共享23个action代表23/23完成。
90目标画面/600原角标/30remap tick。47固定、
137续接、141/142列表消耗、6复活道具及自然/
浏览器启动回归通过。仍party专用已证实分支，
敌方35795名字面板、phase5等待/早扣、原高亮
寄存器交错、全菜单/并发与DOS节拍部分。
详见MIGRATION-143.md。


## Batch 144

转向通关Alpha公共缺口。6F原21项PCX展示及72编号图
接通既有VM/呈现owner；38原图独立RLE哈希一致、
原CHNA15真实结尾片段12图/384减色/408等待及6E返回、
原6F+6E真实21图回归。900核心、1146依赖无违规。
181P/4D，385原入口/208核验调用；非完整函数数。
415固定344提交/48战斗/21停止/2预算，621地图头
322field/295非适用/3停止/1战斗；47固定战斗通过。
仍未迁移71完整buffer、70特殊战斗、74存档、09屏幕
寄存器、6F内部渐变及原机时序；自然完整通关未验收。
详见MIGRATION-144.md。


## Batch 145

正式engine field checkpoint JSON v1：完整已提交world/
script/party/GF/MAPW/path/scratch/camera/RNG/clock/
header edits/music及host历史。原resource fingerprint、
checksum、字段/资源校验；无seedRoom或剧情重跑。
浏览器保存/读取及原标题继续旅程选本地JSON。
904核心、1158依赖无违规，11实际地图往返、
52操作对照、23拒绝，47固定战斗通过。
纠正原74：实际MSCDEX audio TOC轨数检查而非保存
选择。181P/4D不变，390入口/216核验关系。
现代仅稳定普通地图边界，非DOS SM/MA、非活动
脚本/战斗续接。详见MIGRATION-145.md。


## Batch 146

74原CD音轨TOC条件的显式no-drive及completed-count
有界分支，75/76扩展到所有资源-only正式脚本。
4原74×3条件通过。70保留真实倒计时+callback typed
request；30285纯DEC/restore2、302AB继承EBX与
冻结前缀、30343清理契约，graph补nested edge；
唯一实际600计数ORC9仍blocked，零count两组实际
各5native扫描对照一致。71尾3byte与persistent buffer
依赖未闭合。915核心、1161依赖无违规，47固定战斗、
145存档回归通过。182P/3D，399入口/223核验调用。
无真实CD、完整70/09/71、DOS差分或完整自然通关。
详见MIGRATION-146.md。
