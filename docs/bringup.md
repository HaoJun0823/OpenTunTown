> 批次 02 更新：原版资源和 EXE 已补齐。LSK/YJ_2 现状以 [MIGRATION-02.md](MIGRATION-02.md) 为准。下方旧结论如有冲突，视为历史记录。

# Bringup 日志

格式（每堵墙一条，跨会话记忆）：

```
## 编号：简短标题
- 症状：
- 证据：
- 根因：
- 修复：
- 验证：
- 日期：
```

---

## 1：ida-pro-mcp worker 反复失联

- 症状：连续调用 `func_query`/`analyze_batch` 时报 `Worker for session 'X' is not reachable`，`idb_list` 返回空 sessions。
- 证据：worker 进程随 MCP 会话空闲被回收；`idle_ttl_sec` 设为 3600 仍被回收（实际由 CodeBuddy 会话层管理，非 TTL 参数）。
- 根因：stdio MCP worker 生命周期短，跨 turn 调用易失联。
- 修复：发现 worker 在存活期间会注册 HTTP JSON-RPC 端点（`C:\Users\haojun0823\AppData\Roaming\Hex-Rays\IDA Pro\mcp\instances\instance_*.json` 记录端口）。写 `.analysis/bulk_export.py` 直接 POST 到 `http://127.0.0.1:<port>/mcp` 调用 `analyze_batch`（每次 10 个），11 秒导出全部 1,312 函数。注意：worker 提供的工具不接受 `database` 参数（传了会报 unexpected parameters）。
- 验证：导出 1,312 条记录（1,311 有伪代码），命名 1,312 个唯一地址；`.analysis` 已加入 `.gitignore`。
- 日期：2026-11-24

## 2：批量导出时 analyze_batch 只返回部分结果

- 症状：请求 40 个地址，每批只返回 10 条，330 条后停止。
- 证据：`ok=10/10` 重复打印，日志显示批次跨度 40 但每批仅 10 项。
- 根因：`analyze_batch` 单次上限 10 个 queries（文档未写明）。
- 修复：批次大小改为 10，共 132 次调用。
- 验证：得到完整 1,312 条。
- 日期：2026-11-24

## 3：大函数伪代码在 analyze_batch 中被截断

- 症状：`sub_11E84`（1,572 字节）的伪代码以 `/*... [8443 chars total] */` 截断。
- 证据：批量导出的 decompile 字段长度受限；`decompile` 单函数工具可返回完整 6,511 字符。
- 根因：`analyze_batch` 对单函数输出设有字符上限。
- 修复：对需要深挖的函数用 `decompile(addr, include_addresses=false)` 单独取完整伪代码（`.analysis/deep_dive.py`）。
- 验证：拿到完整 6,511 字符伪代码，逐分支梳理出 HUD 状态机语义。
- 日期：2026-11-24

## 4：YJ 块头字段含义误判

- 症状：初判 `+4=解压后大小`、`+8=压缩后大小`，但统计发现 11 块出现 `raw < packed`（与"压缩"矛盾）。
- 证据：WSK 前 6 块的 `packed_size` 恰等于块长（`offsets[i+1]-offsets[i]`），且 `magic=YJ_2`、`fill` 字节位置吻合；汇编 `0x1006c jnb` 表明 `raw >= packed` 才走解压。
- 根因：字段语义搞反了——`+8` 是**整块长度**（含 12 字节头），不是压缩后载荷长。
- 修复：重写 `docs/formats/LSK.md`：明确 `raw < packed` 表示未压缩直通，`raw >= packed` 才解压。
- 验证：未压缩块（WSK#238，raw=42 packed=54）的 payload 前 42 字节与预期完全一致，写成 Vitest 测试通过。
- 日期：2026-11-24

## 5：YJ_3 RLE 合成测试向量构造错误

- 症状：测试期望 `[0x77×4]` 实得 `[0x04,0x77,0,0]`。
- 证据：汇编 `10090 add esi,0Dh; 10093 mov dl,[esi-1]` 表明首字节是 fill、扫描从第二字节起；我的向量 `[AA][04][77]` 把 ctrl 放在了扫描字节位置。
- 根因：向量构造时控制字节位置放错（应在"命中 fill"之后）。
- 修复：向量改为 `[fill=AA][命中=AA][ctrl=04][fill2=77]`。
- 验证：`npm test` 10/10 通过。
- 日期：2026-11-24


## 6：迁移批次 01 — YJ_2 不能仅凭伪代码判定解压完成

- 症状：旧文档称 YJ_2 为 Huffman 解码，旧实验脚本未覆盖历史窗口复制。
- 证据：0x10364 间接跳转、0x103F5–0x1050A 长度/距离及回拷；完整 off_10020 和真实压缩样本缺失。
- 根因：F5 在间接跳转处截断；静态证据与运行验证混淆。
- 修复：拆为参数表、树、位流、字面量及回拷；未确认 selector 禁止猜测。
- 验证：合成用例通过；真实 YJ_2 端到端验证仍未完成。
- 日期：2026-11-25

## 7：实体区段前置表遗漏

- 症状：旧格式描述只有 22 字节记录，未说明独立前置表，并误写六个尾部 u16。
- 证据：0x14FD2 与 0x151DF 的 rep movsd；两边均有五次尾部 word 读/写。
- 根因：只关注单条记录，没有跟踪 ESI/EDI 的初始批量复制。
- 修复：独立前置 u32 数组加 N 条记录，字段含义不明处采用偏移命名。
- 验证：合成数据往返及边界测试通过，真实地图待核验。
- 日期：2026-11-25

## 8：当前环境的 Vitest 启动受阻

- 症状：Vitest 启动报 Cannot find module @rollup/rollup-linux-x64-gnu。
- 证据：原 ZIP 依赖中只包含 Windows Rollup native 包，运行环境是 Linux。
- 根因：依赖平台不匹配。
- 修复：用户本地按 lockfile 重新安装平台匹配依赖；本次不修改 lockfile。
- 验证：使用项目自带 TypeScript 全量 typecheck 成功；将同一批测试转译到 Node test/strict assert 适配器，28/28 通过（非正式 Vitest 运行）；build 未验证。
- 日期：2026-11-25

## 9：批次42 — TS5.9编译与世界时钟寄存器复用
- 症状：原项目5.9.3全量检查在MovieArchive的image赋值报TS2322；旧恢复时钟在高等级扣减及累计时间边界与汇编不符。
- 证据：5.9 typed array泛型推断；11DCE、11E51、11D8D实际EAX/EDX写入及复用。
- 根因：MovieArchive字段推断过窄；旧时钟模型忽略寄存器被后续分支和逐槽循环改写。
- 修复：显式Uint8Array标注；精确数值投影和逐槽扣减测试；原293BD小时循环仅数值隔离。
- 验证：项目5.9.3严格类型检查、独立HTML和347项Node测试通过；真实PDA、247战斗和SM形状验证通过。原ZIP仍仅含Windows Rollup native包，正式Vitest/Vite受阻；详见MIGRATION-42。

## 10：批次43 — 原撤退锚点与主角实际位置不是同一来源
- 症状：仅凭ORC退回锚点无法确定主角恢复位置。
- 证据：33C61..33C90替换原始字节位置的行余数，33DEE路径目标写回，1FF68读取逆序槽4，14A92重算镜头，34752恢复主角位置。
- 根因：随行锚点589DC与控制主角5BC49是不同来源，不能混用；旧数值引擎没有DOS路径位移。
- 修复：独立撤退目标与镜头/占用/装备数值投影，真实数值战斗接入只读候选审计；不解除25正式提交边界。
- 验证：原地图7020格、四个动作23方向首帧、真实SM形状合成向量、原247战斗回归、356项Node测试全部通过。

## 11：批次44 — 路径FF释放、原战斗碰撞分支与25之后脚本演练
- 证据：1D10F按路径字节执行，1DBD3战斗EDX=0；33DA6严格>600，33DEE非零目标且flags&2未置写回。
- 修复：隔离路径轮次/退出条件、普通实体几何与NPC占用子集；实际数值战败接入滑条及严格的独立原脚本余段演练。正式25仍停止。
- 验证：366项Node适配测试，真实SM0两NPC游标，原PDA及247、Chromium滑条/按钮/取消保护通过。详见MIGRATION-44。

## 12：批次45 — 统一战败恢复演练
- 证据：2060B捕获控制字节并OR14h，2061D按EBh/14h恢复；实际战斗背包结算随统一事务传递。
- 修复：当前原247的结算、候选地图、装备、独立余段及明确的世界时钟实验接入同一恢复草稿；正式25停止与V3保存保护保持。
- 验证：374项Node适配测试，65536控制字节组合，实际PDA/247及Chromium候选地图、时钟与取消回归。见MIGRATION-45。

## 13：批次46 — 恢复步行、507真实重试、独立操作日志存档
- 证据：CHNA2 4783→4BF1→4C61，九个原15修改、2A、1F；真实场景202区域18。
- 实现：限定区域逐格MAPW381、原507分支VM、实际重试战斗；独立恢复日志可重放验证，V3仍隔离。
- 验证：378项Node适配测试，真实资源20步/13指令/17行动重试；Chromium导出/导入及取消回滚。见MIGRATION-46。

## 14：批次47 — 第二战胜利结算、技能及原胜利后半段
- 原33E04/33F74：奖励20/16/6，按幸存者平分；341D4..34469：成长、空技能槽、升级才回满。
- 原4C67/4C69及4C6B..4F8F：独立胜利结算/候选地图及实际原VM后半段；真实命令重放才能从campaign进入。正式V3仍隔离。
- 383项Node适配测试；原资源5级诊断实战胜利21行动、31原后半段事件；1级成长使用合成测试向量。当前V3搜索范围仍无胜利。见MIGRATION-47。

## 15：批次48 — 原重复制造、正常等级1实战胜利
- 证据：277FB..27882研发历史及费用8000h位；绷带331首次200，重复免费，已研发产品无需材料。
- 实现：V3可选重复生产记录、原子批量确认、真实战术辅助与独立胜利重放记录。
- 验证：96首制+96复制、389核心适配测试；原资源等级1/41绷带/117行动双幸存胜利/31后半段事件/完整日志重放；Chromium全过程通过。见MIGRATION-48。

## 16：批次49 — V4 正式第二战胜利及连续探索
- 原506再入分支477D→4789→4FCF→550A，516未设置时正常@@；原202 slot73 CHNA8/876调查获得苹果323。
- V4从实际双幸存胜利日志重建，正式提交；限定地图真实步行、原调查、战后研发制造装备与技能槽保存。
- 394核心适配测试；实际16步、6区域指令、5调查指令，V4操作重放和Chromium全过程通过。见MIGRATION-49。

## 18：批次51 — 原版七只小猪巡回与铁丝交付
- 五种实际MAPW行为、任务计时与碰撞CHNA2/235、CHNA4/454，实际逐只捕捉；CHNA2/237原成功及超时分支已跑通。
- 新V4真实样例已取得铁丝92；620条操作完整重放。特殊猪原跨地图状态转移验证。524/516未擅自设置。
- 405核心适配测试；Chromium实际导入、捕捉、交付、导入导出通过。见MIGRATION-51。

## 19：批次52 — 大兵路后续剧情与无线电
原248/250、MAPW454两段大米返回路径、524/阿吉199及原任务64/68；实际V4重放。见 MIGRATION-52.md。

## 20：批次53 — 返回鬼屋實驗室及強化傘
- 原足迹首bit28事件格扫描、6次真实地图门户、原119开门。原199三阶段、61卸下151、990次计数达到1小时、306B置516。原155已取得，可真实装备；414核心适配测试，见 `MIGRATION-53.md`。

## 21：批次54 — 強化傘原返程与247再战
统一V4日志预算4096；原六次门户返程，原247/516真实再战、原550A后续验证。见 `MIGRATION-54.md`。

## 22：批次55 — 阿吉196与大米滾蛋
真实517后续路线202→201→476，原196前置及V0004全部280帧，原6A写入技能8、原27到481；见 `MIGRATION-55.md`。

## 23：批次56 — 原白眉挑战入口与大米滾蛋数值
实际训练后返程481→479→477→202→222，原250/516分支767A请求ORC4。原技能8/5 MP代价10、真实Lv3不足、独立Lv5单次命中数值验证。尚未提交第四战胜败；见 `MIGRATION-56.md`。

## 24：批次57 — 白眉全体技能及原败战恢复
ORC4流星雨ABCD目标、原随机数及库存；真实35次行动败战，原47/25边界与522后缀、明确08:00原时钟数值恢复。Web重建，未迁移原完整DOS恢复或胜利。见 `MIGRATION-57.md`。

## 25：批次58 — 原522重试与白眉胜利
原重复制造繃帶24个、真实33格、原技能11/9数值、98次真实原数值战斗取得双存活胜利，原46/48 Web重建及7884终点，521/记录63/五个远程实体激活。详见 `MIGRATION-58.md`。

## 26：批次59 — 通用道路策略、全局覆盖审计和V4重放优化
原381纯倒计时合并/占位缓存，3402条旧日志完整结果一致；40.85→11.75秒单次同机对照；8192操作上限。复用ReviewedRoad策略完成222→300真实82格与区域事件，3485条新存档。全局区域扫描620/621头、298个区域引用隔离探测。详见 `MIGRATION-59.md`。


## Batch 60
田野路四个原type22动态实体及MAPW9/10/17接触行为，原905→ORC15，实际Lv.5大米滾蛋及8次战斗行动草稿。退却/延时尚未移植，参见 MIGRATION-60.md 与 validation/batch-60.json。


## Batch 61
原ORC15退却、延时及奖励排除；实际14次行动胜利，原46/48及@@后提交，继续29格至(150,20)。详见 MIGRATION-61.md 与 validation/batch-61.json。

## Batch 62
原419跨章、322、908/909及MAPW445追踪；906/907实际13/23次行动双胜，原46/48及@@，300→306。3697条完整回放、445/445核心断言、实际Chromium。详见 MIGRATION-62.md。

## Batch 63
原日间世界时钟事务及10:10显式恢复基准；1620次更新9脉冲恢复满HP/MP，18格东部公路、原305/306/311及免费重复制造12个繃帶。详见 MIGRATION-63.md。

## Batch 64
更正63地图模板/实际远程修改混淆：原白眉胜利已激活306/6001。复用MAPW20、95格接触910/ORC18、45次行动五敌胜利，双Lv6及炸氣球学习。详见 MIGRATION-64.md。

## Batch 65
原炸氣球item10/ORC8 FALL五敌数值独立演练；复用原MAPW3/7，八只GF217普通鸭子，真实邻接459前两分支旗标802/803；实际30格西行至(4,21)，3856日志。详见 MIGRATION-65.md。

## Batch 66
原header bit8000/type3隐藏随行，原住宅门户足迹证明，459后两段804/805，实际306→312→320的469首段12句及913，320→322→318恢复type17。103格，3963日志。详见 MIGRATION-66.md。

## Batch 67
原319/321住宅支路、469第二分支、309瑞得夫妇473/474及892/948/895/298；复用隐藏随行及居民事务。实际210格、8门户、4193日志；新增可复现离线Node核心测试适配器。详见 MIGRATION-67.md。

## Batch 68
原309/359/360支路、311/314/315/361/362及313返回，复用原住宅隐藏随行、居民470/471/472三分支；192格、10门户、18原对话、4389操作，原361两居民模板同锚点尚待MAPW542/543动态迁移。详见 MIGRATION-68.md。

## Batch 69
原310豬舍/316出口；原围栏阻止目前邻接458，未写800/801。MAPW542/543原3/7、6/8、13，header selector 660→606实测两人跨房间；让开原路径后34/76步迁移，继续大厅55/97累计步，114格、4513日志。详见 MIGRATION-69.md。

## Batch 70
原@2D43A鼠标WSK矩形选人、@21C21/@1EDD0非邻接ref分派；实际豬舍458前两分支800/801；原307+308返回田野路，305南瓜博物館到达，97格、4门户、4617操作。详见 MIGRATION-70.md。

## Batch 71
南瓜博物館全部7次原门户，原7114由GF2267显示WSK65；原463置813、464拒绝购买、313明确菜单接受失鸡任务，真实15激活306/slot15/id438、置713、原34记录125。68格，4689操作。价格、MAPW500及找回多多尚待核验。详见 MIGRATION-71.md。

## Batch 72
原田野路region304/306返回，MAPW500原15/11/3/7/12/8/0；实际21步小鸡运动、314捕获道具120/703/记录126；313交付消耗120、奖励123阿摩尼亞、清126并跳公共@@0D48。127格、6门户、4820操作。详见 MIGRATION-72.md。

## Batch 73
原青草公路307/341及山姆家340/353/354，原315猜数字的菜单、变量、123→0A1B→481、奖励122；MAPZ原配方122+123→124、Lv5门槛、不扣CP。101格、5门户、4924操作。详见 MIGRATION-73.md。

## Batch 74
目标改为原资源驱动通用引擎；迁出64专用模块至compat/campaign，AST依赖检查；MapwArchive全目录静态审计699项（ID200回指目录异常显式报告）。487核心测试，原4924日志真实CHS与浏览器回归完全一致；标准Vitest/Vite仍缺Rollup Linux原生依赖。完整源码包不再需叠加旧项目。详见 MIGRATION-74.md。

## Batch 75
原MAPW/MAPWA分派全33布局，10/11/19/26可变长度，MAPWA第二bank；724/726目录项、383/383地图静态引用可完整扫描。MapwVM通用15状态指令，7356真实隔离执行、11535服务请求原子验证，18世界服务未实现。503核心断言，旧4924回归完全一致。详见 MIGRATION-75.md 和 formats/MAPW_OPCODES.md。

## Batch 76
通用MapwWorldRuntime接入8项有界服务，201真实实体移动、65迁移、8目标地图重载续演、8鸭120轮槽序测试。剩余零足迹、视口派生路径及其他世界服务保持显式阻塞。514核心断言通过，旧4924操作完整回归报告相等。详见 MIGRATION-76.md。

## Batch 77
@1D623证实16为原随机地图寻路；@1DC18证实零足迹跳过普通碰撞。新增16/19/26/28/29/30有界世界服务，同一257实体中25旧阻塞全部解除、226实际移动。12实体共享原RNG，原19/28及29/30另做隔离探针。525核心断言、4924旧存档完全一致。剩17/18/31/32。详见 MIGRATION-77.md。

## Batch 78
33/33行为执行入口（15状态+18有界世界服务）；新增MAPW→CHNA暂停/@@桥、原接触检测及有界动态目标覆盖。257旧对照逐项一致，40原接触实体2战斗请求、2偏移阻塞；独立6原隐藏模板、370分派与2原对话提交。534核心断言，4924旧存档完全一致。待CHNA通用语义/战斗续演。详见 MIGRATION-78.md。

## Batch 79
CHNA119布局、1469/1469目录入口静态图，0D原随机6项及16原时间75次探针，55有界面向、1E不可普通跳过的更新请求。543核心断言、原4924存档及78联合报告一致。详见 MIGRATION-79.md。

## Batch 80
CHNA与MAPW共享13项场景服务，415原引用310结束、307提交、44战斗请求；原306非队伍12轮115移动；550核心断言、4924旧存档及78联合报告一致。详见 MIGRATION-80.md。

## Batch 81
CHNA新增7项剧情路径语义，415原引用312结束、308提交、45战斗请求；838移动、39搜索、48显式位置设置。原156/109完整自动行走及@@，78/130战斗20请求。558核心断言、4924旧存档及78联合报告一致。详见 MIGRATION-81.md。

## Batch 82
0x27通用地图生命周期与跨章续演；原22个转场阻塞全部@@及提交。415引用334结束、330提交、45战斗请求。原147ED先pack，BN不跳过pack；GO原跨章脚本通过，TS保留音频，MT合成。567核心断言、4924旧存档及78联合报告一致。详见 MIGRATION-82.md。

## Batch 83
原25轮阻塞根因为1E80A离屏MAPW第二分派表（非时钟）。33入口迁移、114真实回调37085指令。CHNA18项有界辅助语义，415引用342结束、338提交、45战斗请求。原0x14重复case首次旧训练回归失败，合并到既有处理器后恢复4924原报告一致。582核心断言、847依赖检查。详见 MIGRATION-83.md。

## Batch 84
通用五槽队伍数值及43/61/66/6A/6B、辅助指令与音频配置请求。原33招募行、13原43实际探针、原552四槽连续招募；343/415提交、47战斗请求。588核心断言、854依赖、4924旧存档与78联合报告一致。详见 MIGRATION-84.md / PROJECT_REVIEW-84.md。

## Batch 85
原54离队、持久招募覆盖及原148F0跟随者跨图、active follower MAPW槽序。原552→531四跟随者、四次原54、435原381 120轮65移动、再招募读取修改行。核对1CD03对party直接返回，54没有已证实的path pool释放，因此活动lease离队明确拒绝。592核心断言、855依赖，415固定组343提交47战斗请求。历史84冻结，旧UI/4924不重跑。详见 MIGRATION-85.md / ADR-008。

## Batch 86
核对frame_step @11B08、CHNA60 @21068、CHNA1E @1FAA4→11B0D，离屏和剧情更新不等同时间推进。共享clock数值及动态16/30、原resident队伍激活、临时lead与followers共存。原2个60、5边界、scene4/10实走10/28步，85队伍报告一致，595核心测试、856依赖。415固定组343提交47战斗；历史分支不重跑。详见 MIGRATION-86.md。

## Batch 87
47原战斗请求全部装配，41实际败北6原特殊状态阻塞；原1/2三次真实数值胜利提交。合成断言599/599，868依赖，86原时钟队伍报告一致。标准Vitest/Vite未重跑。 详见 MIGRATION-87.md。

## Batch 88
原41败北中40恢复并提交、781数值步、1次33DEE失败搜索最终写回；3个原跨行目标保留byte remainder，2混合胜利，2D sample224验证；415组344提交，602核心测试及874依赖。标准Vitest/Vite旧限制未重跑。 详见 MIGRATION-88.md。

## Batch 89
原6特殊行动阻塞由selector1/3/12解除，47战斗结果46提交。原201/253/304隔离长时验证24行动990数值update、3周期伤害及到期。607核心测试、876依赖、415引用344提交、86时钟队伍一致。仍缺原满池覆盖/并发GF/非战斗演员。 详见 MIGRATION-89.md。

## Batch 90
原513非战斗GF阻塞解除，47/47原战斗@@提交，159行动及全部89战斗数值一致；原307/ORC10独立14行动胜利与mask2游标保存，621 header扫描26槽25行为拒绝，611核心测试/876依赖；标准Vitest/Vite旧限制未重跑。 详见 MIGRATION-90.md。

## Batch 91
Batch91原25自治槽3356轮11251分派、13469移动事件、44RNG/22搜索、2个原@@；3路径恢复后真实探索继续。615核心测试、876依赖。47固定组完整报告一致，7个原独立probe各增加11 mapRestore事件其余一致；标准npm test入口权限不足，直接Vitest仍缺Rollup native。 详见 MIGRATION-91.md。

## Batch 92
Batch92固定47战斗中11请求17撤离登记、13动态登记、1414步，等级30独立胜利两组82/90步返回；旧数值报告一致，仅新增几何字段。622核心测试、883依赖；原合成负向x0搜索失败走原finalWrite，正式移动测试使用x1，不掩盖fallback。标准Vitest/Vite旧依赖限制未重跑。 详见 MIGRATION-92.md。

## Batch 93
Batch93修复零HP入战错误guard及原e2100000h复活形状。两组连续原战斗54行动4@@；六原MAPZ道具109行动6胜6@@，实际败北位清除、普通繃帶/空槽拒绝、库存原子。627核心测试、883依赖；92原完整战斗/撤离等报告相同。标准Vitest/Vite旧平台限制未重跑。 详见 MIGRATION-93.md。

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

### Batch 99
原bit28区域不再一概阻塞：按原MAPA表顺序分派，支持有界CHNA/
cameraY/末尾门户。无匹配、actor交互、未知章节直接偏移、
门户后续记录及普通sweep中换图仍显式阻塞。ZIP和目录统一入口；
标准Vite/Vitest依赖缺失，Node核心与独立构建通过。
原启动仍停于0x50；缺BIN/IDA/DOSBox原机对照。见 MIGRATION-99.md。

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


## Batch 147

本地IDA元数据指纹核验1313函数，401登记入口/225核验调用，394唯一归属、7未解析；完整导出不入发行包。09已绑定战斗物理槽低字节符号扩展；71 field buffer移位与独立present，未知尾3字节保留unknown而仅host显示保留前像素。156E0释放位按原条件清除。184P/1D，不是游戏完成率。最终923核心、1165依赖零违规、独立HTML及6次真实诊断滚动通过；最后显示位修复前47固定战斗/11地图存档/146媒体专项通过。自然回归仅开场通过后超时，浏览器与DOS/CD未复验。70正计数仍阻塞；下一门槛为真实嵌套战斗callback及更长自然链。详见MIGRATION-147.md。


## Batch 148 — 定时战斗的回调不是普通地图脚本

症状：正计数70的正式入口仍阻塞。证据：原回调首条位置写通过，下一条类型字0x0305无法容纳于packed byte；原1F814附近写CEF9 dword，另一回调目标为实际战斗槽。根因：live actor所有权和类型列尚不完整。修复：独立嵌套生命周期、共享地图路径池及帧同步服务；未知处继续显式停止。验证：930核心断言及原始前缀诊断。仍待真实外层/5C/完整回调。详见 [Batch148](MIGRATION-148.md)。


## Batch 149 — live type宽度及战斗camera

症状：实际回调4174写0305时失败；初步通过后发现53步数因场景camera误用而改变。证据：1F81C全dword写，15218仅pack时截断，1CD4C/12A86/2FC56全值比较；20D4A读取实际BF59。根因：live列、packed列和battle camera owner混用。修复：分离暂态类型、显式共享物理ID/路径池/内层帧；要求battle camera一致。验证：实际两组回调各68内帧并正常@@，937核心及固定回归通过。仍非真实正计数调度。详见 [Batch149](MIGRATION-149.md)。


## Batch 150 — 原外层尾部寄存器与回调发布

症状：149独立回调不能继续正式战斗。证据：30153/1F3CC写EBX=4；常规30163/30194不改变EBX；回调正常@@恢复。根因：计数边界、freeze、脚本与numeric owner未接通，8B2A来源仍缺。修复：显式诊断carrier在已提交scan后暂停，同一物理actor/map/path、脚本/背包/RNG预验收后回接原战斗。验证：真实缩短计数两组完整败北返回并提交；完整600早败，失效8B2A及教程fail closed。详见 [Batch150](MIGRATION-150.md)。


## Batch 151 — 主派发8B2A与passive效果

症状：长计数到599扫描后因phase5效果未拥有而停；之前serial动作导致8B2A无效。证据：31CC0只在主非零phase写物理偏移，2FC7E排除该槽，2FCA7仅GF。根因：主派发与内GF寄存器、效果计时/动画的所有权混淆。修复：实际main scan latch、被动效果冻结/独立GF/原timer提交、允许释放后的物理slot。验证：完整600计数诊断到@@，原效果恢复并推进至609。仍不宣称完整原并发。详见 [Batch151](MIGRATION-151.md)。


## Batch 151 — 真倒计时中的效果派发与内层GF

症状：完整600诊断到599后出现活动type7效果，5C拒绝；旧初始8B2A也不能一直沿用。证据：31CC0仅非零主派发写8B2A，2FC7E按offset排除，2FC56对type7只走31E71；实际最后phase5槽123。根因：最后主派发及效果flags/GF与数值timer未分离。修复：主扫描提交证据、被动phase5真实载体/冻结、内帧GF-only及预验收发布。验证：完整600/599实际扫描，12动作/939 continuations，回调68帧正常@@，续战609扫描且效果恢复。正式guard保留。详见 [Batch151](MIGRATION-151.md)。


## Batch 152 — 首战教程及连续图像释放

症状：首次战斗没有原教程；正计数诊断要求预置flag56；Batch151自然开场第二图像释放报错。证据：30169/3017E调用原0205，CHNA5/17实际6C/14/41/0F/6C/41/@@；20C66无bit0门槛，156E0可清bits0/1。根因：外层嵌套presentation owner缺失，旧51 guard错误。修复：首扫描后的只呈现脚本暂停、真实字体panel和正常@@发布；51仅保留真实image owner/cache refresh guard。验证：949核心，两组原教程/败北提交及重复跳过，完整开场越过旧停止点，固定/完整600回归通过。详见 [Batch152](MIGRATION-152.md)。


## Batch 153 — 正式定时入口及敌方群体恢复

症状：正70只能显式诊断、回调后低HP恢复被旧guard拒绝。证据：2F2C0 mode1、30305..30339作用域、31CC0与实际caller、353BB/353D1恢复覆盖FALL及356DA无area mod5。根因：播放器nested event/尾部和原恢复目标侧所有权未接通。修复：normal serial-host正计数carrier、真实首教程续计数、音频/对话/内帧接续、明确opaque和派发证据、FALL phase11恢复。验证：原solo早败及增强队伍真600/真胜利提交、真实恢复命中、951核心/47固定/151/152回归。仍非DOS并发或自然主线全程。详见 [Batch153](MIGRATION-153.md)。


## Batch 154 — 返基地原GF零足迹及field边界

症状：自然首胜后原197/电影/TS511之后在CHNA1+3C6B的1C停止。证据：2812E无条件写packed GF足迹，27DEF允许零；3004F复制至临时slot4，GF405/3A原恢复。原27E07/21E0A每行是连续dword读取并按stride递增。根因：过严零footprint/矩形边界guard。修复：脚本owned独立主角双零姿态与有界连续行span，仍禁止未owned移动/越界；原路径不跳过。验证：真实202→201→197→511正常@@，任务63/flag504/原数值恢复，1637 checkpoint往返；954核心/47固定。自然前缀为修改前回归，后段修改后验证。详见 [Batch154](MIGRATION-154.md)。


## Batch 155 — 正常PDA物品所有权

症状：自然主线首胜返基地后缺正常研究/补给/装备入口。证据：26573 flag52、265F3/271BC/24AA7三原help calls，6E111/6E0F5原零bank、26704/26862原CP、277FB原repeat、24CAB属性。根因：已有纯数值service仅在冻结兼容host被接续，正常world/script/battle与checkpoint缺field menu owner。修复：原教程事务、稳定field menu、原资源开发/装备调用、v1可选持久bank。验证：真实基地3CP→2、520→320、11绷带，装备守恒，原checkpoint重载、实际Chromium、自然ORC14双幸存胜利且bank保持。后续ORC13已进入未完成，不宣称247。详见 [Batch155](MIGRATION-155.md)。


## Batch 156 — 原演出type2随行槽进入战斗与原返回

症状：实际原247完整演出后1F/ORC2阻塞roster/live-slot mismatch；接通入口后动作返回又拒绝persistent live type edit。证据：原2F5AC排除type3，2FFC3/300E8主角投影及交换，33969真实归type0，348DF..348EF恢复type17。根因：把exploration type17误作唯一活跃身份、事务不承认已绑定2→0。修复：保留原绑定type2/17，允许已绑定party返回type0，其他永久编辑继续拒绝；不改剧情或数值。验证：真实ORC13胜利、原247/ORC2双幸存胜利及506，实际库存与成长提交；956核心。详见 [Batch156](MIGRATION-156.md)。


## Batch 157 — 组合入口与Alpha收敛

症状：正式PDA缺组合；旧覆盖统计滞后。证据：原25131/25180/25186、2531A、25463..2549D与真实MAPZ。根因：纯配方service未接正式owner。修复：flag50独立解锁、原49教程、菜单原子交换；按实际材料列首匹配。验证：519原配方双序、等级/数量、两次正式合成与checkpoint、957核心；415和621原固定探针重跑。尚缺原特殊菜单状态与全自然通关，按共享根因集中收敛。详见 [Batch157](MIGRATION-157.md)。


## Batch 158 — 原自动sample分派独立与媒体探针

症状：4个实际剧情样本在自动音效处错误落旧base scope；另3个旧探针缺媒体owner。证据：20A19/2103C独立于20F8F、真实WAV及V0039。根因：49/5F误绑movie callback，旧探针非完整host。修复：正常共享分派/实际资源验证，扩展可选全服务探针并按类型确认。验证：4组无movie正常@@/18 sample请求，原23组7结束/14 scratch/2预算；55归档18604帧全解码，958核心/47固定。详见 [Batch158](MIGRATION-158.md)。


## Batch 159 — 固定探针的队伍上下文与菜单退出

症状：158剩余14组52落slot190，2组固定选择预算到期。证据：实际CHNA 52选择器及43招募见证、SM/ORC/MAPA原资源。根因：空队伍及重复第一项并非合法完整游戏上下文；非寻路指令未实现。措施：仅扩展诊断工具，原43/activateParty装配显式上下文、按实际菜单选择、可选原战斗续演。验证：14组10@@/4合法battle，2菜单@@；ORC7实际胜利/ORC53实际败北均@@，958核心/47固定。未修改引擎、无新的播放器发行；保留raw越界及formal7帧保护。详见 [Batch159](MIGRATION-159.md)。


## Batch 160 — 原主角字幕所有权与自然任务65/250

症状：真实七猪任务交付后，原250渐长主角字幕触发60字节保护。证据：12BB5/12BD9仅EB19预扫，12A36/12A72 ABC1直接2DF85。根因：把地图caption扫描限制误用于独立主角。修复：分离owner、map无有效终止窗口不画而不拒绝事务、独立正常文本按真实glyph裁剪。验证：7实际字幕、961核心、自然248/250完整提交，2982帧/64和68/524，493原199及checkpoint精确恢复。详见 [Batch160](MIGRATION-160.md)。


## Batch 161 — 终止门户与自然改装再战

症状：实际222(310,23)接触261/portal223/216重叠，旧fieldRegionHits错误拒绝后续匹配行。证据：原15355..1548C终止门户直接RET，脚本与镜头回152DB。修复：仅执行首portal及之前可达行，未知可达行仍保护。实际从radio自然存档重跑，七次换图进实验室、199三分支/993普通idle/强化伞装备、六次返程、247再战胜利517，5345帧/双Lv5；962核心、47固定、145存档。详见 [Batch161](MIGRATION-161.md)。

## Batch162 — 自然训练与战果路径

真实5345→5616阿吉训练，6108返程，6348近战存档；旧250/ORC4胜利后52停，修复原结果owner后6356/521/record63完整提交，双Lv7；6419进入300。下一实际障碍6600/cell16168 bit28无MAPA匹配。详见 [MIGRATION-162.md](MIGRATION-162.md)。

## Batch163 — 空匹配区域与战斗共享全局bank

原152DB→152E3无匹配正常返回，实际16168复跑成功；34998/2FBC1/2FBCC同一全局flags/variables，修复普通动作帧间同步及无CHNA body/携带回程保留。实际ORC15/16/17三胜，flag704真实写/清，6638进入306。详见 [MIGRATION-163.md](MIGRATION-163.md)。

## Batch164 — 室内隐藏与特殊GF输入

原148B6..14971只隐藏跟随槽，不隐藏独立主角；特殊GF>23保留原号，idle清PC。基础审计322→616正常；实际博物馆接受/捕获，交付在CHNA2B缺音频配置处保留阻塞。详见 [MIGRATION-164.md](MIGRATION-164.md)。

## Batch165 — 音频恢复与空区域

原14FA4..14FB6正常换图复制当前音乐至恢复bank，TS跳过。修复正式room/portal/CHNA提交；原2B恢复成功，小鸡交付123与后续猜数122。203第8行原逆序范围保持不匹配，621基础审计617 field。详见 [MIGRATION-165.md](MIGRATION-165.md)。

## Batch166 — 胜利分支与结局FA头像

ORC22胜利后0F无需前置52/53，复用完成的native result bank且yield前可见。原15章54025带FA头像；1F106/2E061参数投影至临时电影画面，原delta不变。46旧成功+22修复共47胜利请求；独立结局50989→55176/6E正常，3535帧/12图。详见 [MIGRATION-166.md](MIGRATION-166.md)。


### Batch 167
TS恢复及成长零项已接入；原63战果恢复成功，败北@@提交，胜利后原50883路径仍需正确前置演员上下文。原62的F6地图特效及action62/84080000尚未迁移。参见 `docs/MIGRATION-167.md` 与机器报告。自然通关验收未提升。


### Batch 168
F6/F5地图tint owner、原敌方phase15物理普通攻击、先放置后GF新几何检查。原291招募四伙伴并诊断加载893，CHNA15/48291完整前奏→ORC62→ORC63→55176/6E连续通过，3535电影帧，存档往返。诊断属性增强，不冒充自然通关。参见 `docs/MIGRATION-168.md` 与机器报告。下一阶段集中自然主线集成。

### Batch 169
自然新游戏17阶段重放至306/frame6638，实际继续307/frame6656；ORC5在frame6683触发，item127/action50零基础威力脚本暂阻塞。单草稿地图扫描通过676帧等价验证。详见 [MIGRATION-169](MIGRATION-169.md)。


## Batch 170

Native enemy zero-power phase15 stock actions now complete their real script without a fabricated numeric hit. Natural ORC5 witness: action50/item127, 43 callbacks, stock 2->1, no hit, cleanup successful. Phase11 special HP/stock writes are evidence only; pending HP semantics and natural material acquisition remain open. See MIGRATION-170.md and validation/natural-grass-170.json.

## Batch 171

Original GF1455/actor560 and GF1359/actor364 phase11 HP resets migrated with separate pending/trailing columns and atomic enemy stock clearing. Natural material route accepts the museum quest without unnecessary migrating resident conversations, completes capture/delivery and Ilona's number puzzle, and combines the original materials 122/123 into item124. 990 core, 47 fixed battles, 11 checkpoints and 23 rejection cases. See MIGRATION-171.md and validation/special-stock-171.json plus natural-materials-171.json. Full natural campaign and exact DOS comparison remain open.

## Batch 172

Natural contact recruit563 and original region322/CHNA0A slot199 register. Natural ORC6 victory via reusable item124, 3 survivors before original departure; scene306/frame7802/record79. 992 core, 47 fixed, 11 checkpoint, 23 rejects. See MIGRATION-172.md and validation/natural-middle-172.json. Segmented continuation, not full playthrough.

## Batch 173

Native field GF FA sets cursor bit29, no ordinary field damage callback; retains guards on unsupported effects. Natural scene301/258 recruits562, returns480, 477/135 activates record88, 344/330 recruits563 and activates record89. Frame9011, four party members. 994 core, 47 fixed, 11 checkpoint, 23 rejects. See MIGRATION-173.md and validation/natural-middle-173.json. Segmented natural campaign; no new battle or DOS parity claim.


## Batch 174 — Northern campaign

Natural scene364 ref339 and scene366 ref127/ref124 complete; ORC7/31 victories, scene105 frame9544 genuine checkpoint. Pointer approach radius corrected in verification driver only. Scene105 ref129 reaches ORC19; outcome unverified due to timeout. 994 core tests and 1205 imports with zero violations. See MIGRATION-174.md.


## Batch 175 — ORC19/34 and path pool copy

Actual ORC19/34 victories, scene81 ref131 and genuine frame9669 checkpoint. Explicit isolated path-pool copying preserves residual bytes and cursors; three natural segment reports and checkpoints match baseline. 996 core tests, 47 fixed battle commits, 1205 architecture imports zero violations. See MIGRATION-175.md.


## Batch 176 — Natural northern campaign and timed victory

ORC8, ORC20 and timed ORC9 actual victories; shared phase11 live caster carrier fix; natural callback at scan599, 123 commands/68 inner frames; task91, frame10060. 997 core tests, 47 fixed commits, 1205 architecture imports zero violations. See MIGRATION-176.md.


## Batch 177 — Natural northern campaign conclusion

Actual ORC21 victory and complete result CHNA; shared bounded live follower field12 write retained through inverse-swapped restoration; genuine scene399/frame10166, task92, two level12 members. 999 offline core tests, 47 fixed commits, 1205 architecture imports zero violations. See MIGRATION-177.md.


## Batch 178 — White Brow and Cat King

Natural region420, task92->93, member562 returns. Actor551/ref428 executes 72 dialogues and 998 movie events, recruits553 and commits task94; scene154/frame11320. Alternative original portals avoid unresolved route-budget boundaries and repeated ORC22. No core change; 999 offline core tests, 1205 imports zero violations. See MIGRATION-178.md.


## Batch 179 — Cat King pursuit and production history

Natural ORC23/39/24 victories, ref433/435, scene519/frame11747; PDA first aid and bandage manufacture; lifetime repeat metadata cap corrected using native produced-bit evidence, actual repeat count99->119. 1000 core tests, 1205 imports zero violations. See MIGRATION-179.md.


### Batch180 — ORC28 result direction

症状：钢毛战后 CHNA4/10208 停于恢复保护。证据：15/8000/800A/652/4，原1F86F写B5F9并调用1C756，方向变化重置EE39。修复：在结果实时战斗银行中执行受限朝向写入与GF刷新，不绕过恢复事务。验证：原战果一致，CHNA437完整提交，1002核心测试通过。详见 [Batch180](MIGRATION-180.md)。


### Batch181 — 战后非战斗演员与撤退演出

ORC29 首次于 CHNA11/18169 停止，第一次补丁仍因角色所有权错误而受保护。392 属于 scene157 非战斗地图槽27，714 属于 ORC29 战斗槽。复用原有地图草稿、共享路径池与GF服务，支持受限 type0 结果写入、显式路径及独立帧延迟。三次战斗报告一致；最终完整提交北区收复及会议剧情，1004核心测试通过。详见 [Batch181](MIGRATION-181.md)。


## Batch 183：ORC42败北演出
症状：CHNA5@56193因当前地图数字头选择器700而阻塞；后续@56665跨bank 55误用原槽4。证据：原MAPA selector700==当前header90140；真实ORC42结果bank主角物理slot2。根因：结果服务遗漏等价header、明确放置、跨bank朝向及隐藏类型。修复：共享结果owner和原路径池，映射sourceSlot至实际live slot，type0/3使用原GF服务，保留remote/unowned保护。验证：实际战斗结果一致，最终52结果绘制帧，任务98提交，存档独立重放完全一致。详见 MIGRATION-183.md。


## Batch 184：捕狗队与战后淡出
CHNA12@35535的15字段0由原1F7CB直接写AC99，保留原GF/路径；CHNA7@41388的02为战后调色板减法，独立于地图实体恢复。ORC44胜利、ORC43败北均实际执行，后者13步淡出到全黑并正常47/25，最终任务102。详见 MIGRATION-184.md。


## Batch 185：隐藏队员与音乐盒
CHNA7@44585隐藏驻留阿吉，旧普通战斗入口误拒绝type3。原2F5AC跳过type3战斗GF但保留五槽数值，348EF恢复随行type17。修复原身份与活动资格分离，隐藏队员保留HP/MP且不分经验或撤退。真实ORC45须选音乐盒对敌，既有3312C/3317C特殊语义接通。独立重放一致，任务104提交；详见 MIGRATION-185.md。


## Batch 186：无GF机关的自然验证
真梦家下水道1733为type16/GF0，field14=33531、field18=0，不能用普通鼠标框命中。原scanFieldContact已具备手动碰撞语义，仅修正验证驱动的引用核对（field18高位未置则field14）。实际763、761独立重放存档一致。没有修改引擎碰撞、地图或剧情。详见 MIGRATION-186.md。


## Batch 187：相邻区域的验证路线
553区域770入口与出口相邻，直接默认向右误出场；实际左移后重新触发通过。578桥上自动最短路线误入577，改用真实左移及776触发。仅新增验证驱动move有界方向输入；无碰撞补丁。对话765内出现原字节转义，暂不猜测修复。详见 MIGRATION-187.md。


## Batch 188：长路线执行预算
两次长路线验证触及外部执行时限，未形成完整报告，废弃中间结果；按原始入口拆为短段重放通过。无需修改碰撞、剧情或战斗。正常制造及猎师交互独立重放存档一致。详见 MIGRATION-188.md。


## Batch 189：原入口选择与长路线
泡泡街自动路线误入商铺1054，先向南移动后正常进入1007；旧基地正门阻塞需原337碰撞触发781，非引擎故障。长枯井路线38秒外部时限中断，拆分后实际ORC102胜利并下井。拒绝记录不计入自然进度。核心未修改。详见 MIGRATION-189.md。


## Batch 190：本地反馈定位与修复
正式类型检查10处报错修正，独立严格测试源码检查通过（临时Vitest声明非正式类型检查）。旧台账426引用重新定位并加强双表审计。phase16-126与interlude-148旧断言已被132/149证据替代，历史文件保留并增加当前合同。单人终局缺600/26/566/543角色、scratch190原始位置0；实际五人持续终局通过，不解除原始内存边界。详见 MIGRATION-190.md。


## Batch191 本机报告处理
未对齐地图字节锚点保留原生位移和DWORD碰撞，不篡改地图；phase11物理标志使用原库存能量与防御/闪避，不添加普通攻击。原MAPW 40角色专项无阻塞，phase11 68引用动作全部执行；原空上下文失败保留。详见 MIGRATION-191.md。


## Batch192 特殊ORC与结果姿态
原2F833在投影到位时写败北位不改HP；30F0D仅改变结果live type，GF刷新，不将结果态混入字段恢复；310CB按字节算物理目标，跨行不等于越界。真实22组连续诊断、场景738四原招募见证通过。未知原始内存、GF/WSK源数据异常保留显式证据。详见 MIGRATION-192.md。

### Batch193 — 对话未知字节与边界诊断
原规则空格单字节、其余双字节；旧未知低位token回退1字节导致重扫，可能误读控制或$$。改为保留双字节未知token，四项合成回归；场景7与slot190错误补充资源/网格定位信息，不解除安全限制。1022离线核心、19协调器、1207架构零违规；缺原CHS、EXE和自然存档，未重跑真实765、621地图或自然终局。详见 MIGRATION-193.md。


Batch 194: see `docs/MIGRATION-194.md` for the original resource fragment verification, formatted dialogue correction and bounded field draw diagnostics. Full scene execution, pointer extent and raw slot190 memory remain open.

Batch195: ordered lazy pointer scan, byte-exact facing coordinates and zero-footprint raw scratch stepping; see `docs/MIGRATION-195.md`. Nonzero-distance raw DOS search and natural ending remain open.

Batch196: see `docs/MIGRATION-196.md` for a bounded proof of the raw slot190 search failure branch and original numeric field diagnostics. Residual memory, conditional diagnostic wait and complete ending remain unverified.

Batch197: raw native pointer header reads, direct text controls, original diagnostic gate/raster and isolated CHNA53 continuation witnesses; see `docs/MIGRATION-197.md`. Mid-draw wait, raw out-of-block reads and complete finale remain open.

Batch198: actual CHNA15 path loop through temporary lead restoration passes a real-resource geometry-only fixture; native ordinary glyph shadow writes and style bit1 corrected. See `docs/MIGRATION-198.md`. Full ending and debug mid-draw continuation remain unverified.

Batch199: native direct-text clipping, bounded full-glyph outline and indexed 6C panel rendering. See `docs/MIGRATION-199.md` and `tools/collect-repair-inputs-199.py` for the explicit missing-resource supplement. No full ending or debug-wait completion claim.

Batch200: supplied full original CHS resources match all prior private hashes. Both sustained finale diagnostics complete, real panel/scene7 and clipped outline rendering verified; first natural victory reached, old idle-only postbattle raster oracle still fails. See `docs/MIGRATION-200.md`.

Batch201: exact Batch192/200 natural first-battle state differential; the 56-pixel idle-only raster difference is fully reproduced by native vs historical caption shadow. Independent dual raster oracle passes, strict natural opening restored, Chromium browser main/field-item/combination verified. See `docs/MIGRATION-201.md`.

Batch202: actual pristine prefix 17/17, missing middle natural bridge 51/51, 17 battles won, ten historical checkpoint hashes exact; original Batch181 seed regenerated and natural-182-01 passed. Explicit generated endpoint contract replaces the manual gap. See `docs/MIGRATION-202.md`.

Batch203: optional exact generated-seed dependency plan; actual late49/115 through natural-186-04, four historical boundary hashes exact. New current continuous ORC62 phase11/15 contracts pass, legacy retained. See `docs/MIGRATION-203.md`.


Batch204：当前清单325项；真实自然进度任务119、场景477、第35287帧。旧基地身份事务及电影锚点修复见 `docs/MIGRATION-204.md`。不将历史通过结果等同于最终补丁完整重跑，不宣称自然结局已完成。


Batch205：正式清单353项；28段新增自然路线、6场实际胜利、任务130/场景56/frame39052。生产引擎未修改。详见 `docs/MIGRATION-205.md`；不要将本轮产物合同验证称为完整353项重跑。


Batch206：清单375项，新增22段实际自然路线、10场胜利；任务134/135，场景979，第46016帧。生产引擎未修改，未完成自然结局。见 `docs/MIGRATION-206.md`。


Batch207：清单389项，真实任务137/138、场景202/frame48868；原版CHNA live field26无操作语义修复，14段自然路线和6场胜利。详见 `docs/MIGRATION-207.md`；自然结局未完成。


Batch208：清单415项，26段实际自然路线、8场胜利，魔法与治疗术教学及企业救援完成；真实任务145/scene738/frame56217。生产引擎未修改。见 `docs/MIGRATION-208.md`；自然结局未完成。


Batch209：清单436项；21段自然路线、1场实际胜利；完成红珊瑚、汤米及金属板剧情，乘船抵达不毛岛并进入金字塔。真实任务151/scene1272/frame58162，ORC90战前补给存档。生产引擎未修改，ORC90尚未自然获胜。见 `docs/MIGRATION-209.md`。


Batch210：清单443项；7段实际自然路线、4场胜利；完成金字塔宝石、玩具师伏击及原版剧情瞬间传送，任务153/154、scene987/frame60283。仅验收驱动新增可配置战斗预算，生产引擎未修改。详见 `docs/MIGRATION-210.md`。自由选择PDA传送、自然结局仍未验收。


Batch211：清单451项；新增8段自然路线、ORC54/55真实胜利；修复mask2保留地图演员战后路径所有权和原版宽类型写入的恢复投影。任务157、scene307/frame62725。详见 `docs/MIGRATION-211.md`。自然结局、全量验收与DOS差分仍待验证。


Batch212：清单458项；新增7段真实路线/战斗恢复及PDA装备操作。ORC56胜利，ORC57两次合法败北，任务仍157。按原EXE 30417/30454补齐连续战斗全败数值HP清零；原安装目录结构修正后新旧播放器实际浏览器验收通过。当前scene364/frame68178全员满HP/MP，详见 `docs/MIGRATION-212.md`。ORC57胜利、自然结局、全量验收及DOS差分仍待完成。


Batch213：清单468项；新增10段真实补给/探索/装备阶段，修复原type1普通交互及商店选择提交，技能16/135真实执行。两种装备状态共六次ORC57战败（独立试验，不计入主线续接），任务157仍未完成。最新scene364/frame70485满HP/MP装备存档；详见 `docs/MIGRATION-213.md`。


Batch214：清单478项；新增10段真实材料拾取、PDA研发、战斗及续接阶段。修复匿名type7原料标记渲染与实际鼠标交互。7份原料、401CP研发99万能绷带与99宙斯之雷，ORC57以25动作/1305主扫描实际胜利，正式任务158。最新scene364/frame75515，补给99但HP未满。见 `docs/MIGRATION-214.md`。全量验收、历史画面哈希与DOS差分仍待验证。


Batch215：清单489项；11段真实自然续接，ORC168/172/59/166/60五场实际胜利；天狼星与走狗原版入队、皮果及教堂完整演出、火山预警提交任务162/163。修复CHNA49原无法识别音效请求误中止剧情，保持严格PCM解码；最新森林scene746/frame78227满状态乐乐、三种高级补给99。下一阻塞CHNAE/30572真实放置足迹越界，未绕过。详见 `docs/MIGRATION-215.md`。


Batch216：清单502项；13段真实续接，ORC61/124两场胜利；修复隐藏type3角色原版边界放置与type0剧情队友战斗接入，33次森林洞穴门户过渡，完成火山避难演出并提交任务164。最新鬼屋中庭scene481/frame79816。详见 `docs/MIGRATION-216.md`。全量验收及自然终局仍待完成。


Batch217：自然主线已实际通关。新增14段真实续接，ORC148/165/62/63四战胜利；元素吸收适应仅修改验收工具，生产源码不变。ORC62/63自然决战各26/27动作，原版结局3535电影事件并实际提交0x6E；独立重跑报告及存档字节一致。正式清单516项，累计382段自然路线/准备。通关存档scene893/frame84817，原版保留任务167。详见 `docs/MIGRATION-217.md`。后续为全量验收及遗留差分，不宣称全功能等价。


Batch218：针对本机516项验收的4项FAIL完成源码定位和修正；native-registry、path-pool、natural-opening实测PASS，TypeScript测试收窄已修复但正式依赖环境待复验。保留历史画面哈希并验证匿名材料标记精确像素差分。新游戏重新生成存档后natural-base、natural-items通过。516项清单不变，未全量重跑；生产源码和播放器字节不变。详见 `docs/MIGRATION-218.md`。


Batch219：从Batch218新生成的物品研发存档实际重跑剩余66项前期依赖（全PASS），此前68项自然路线阻塞均已有实际通过证据。重新生成Batch181种子与历史SHA256逐字节一致；generated-seed checkpoint-181、natural-182-01实测PASS，后者报告与存档均匹配用户本机哈希。生产源码及播放器不变。仍保留单次完整新游戏至终局回归、8项PARTIAL及正式工具链/DOS差分待验收，详见 `docs/MIGRATION-219.md`。


Batch220：621地图头现620正常场景、1合法战斗暂停；当前owner的415固定引用358提交/50战斗/7停止，实际上下文补充后415/415至少一组执行见证（363提交/52战斗暂停，INFO）。旧区域24停止重跑后14提交/6战斗/4停止。Phase11实际MAPZ引用70/70有动作证据，另2无引用，不计已执行；原ORC62当前owner与119双角色专项重跑通过。原PARTIAL范围保留，新增2项独立上下文合同至518。生产源码及播放器不变，详见 `docs/MIGRATION-220.md`。


Batch221：剩余4条区域引用均由实际原43招募上下文完成提交，302区域键全部有至少一个执行见证（296结束/6战斗暂停，INFO）。ORC7原低HP恢复实际55→44→33→22→10→39，库存134从1到0，动作57/FALL三目标，独立重跑字节一致。两组敌方历史全集报告与用户本机哈希完全一致；结合ORC7及ORC62当前owner专项，122/122 phase11、38/38 phase15样本均具备动作见证，保留原PARTIAL。新增6项合同至524；生产源码与通关存档不变。详见 `docs/MIGRATION-221.md`。


Batch222：转入发布候选版。正式协调器15项冒烟12 PASS/3工具链BLOCKED；4项正式Chromium测试及真实结局存档额外浏览器读取保存通过。核心及播放器不变。新增只读发布预检/完整生成种子证据审阅工具，当前524项；最终一次本机回归见 `RELEASE-222.md`。DOS差分及对话765仍未验证。


Batch223：原GF1256/WSK1025粉色占位仅在玩家呈现层改为小菱形，原指针和任务不变；4种滤镜、可选胜利收益倍率、移动端及存档说明更新。61真实存档对照、默认及辅助首战、真实拾取、2项浏览器回归。当前527项，见 `PLAYER-223.md`。


Batch224 Beta：发布收尾，原版缓存有界化、资源导入预检、输入重复清理、版本统一。621原地图头两遍解码、61存档三轮画面、自然开局/材料/2400世界更新/终局精确复验，5项正式浏览器及额外真实目录导入通过。当前528项；公开Beta说明见 `RELEASE-224.md`，不宣称完整DOS等价。


Batch225：玩家报告的场景481合法GF14交互崩溃实际复现并修复；新真实路径和浏览器回归、音效时钟/通道生命周期与反向测试。1090核心断言；旧守卫恢复准确失败1项。默认开局及自然结局哈希不变。当前530项，见 `RELEASE-225.md`。


## Batch 235：实际升级与败北

参见 [MIGRATION-235.md](MIGRATION-235.md)。原数值所有者不变；两条真实浏览器路线通过，三个历史核心输出字节一致。初次升级浏览器在战果续演的诊断报告下载超时，根因未确定；最终通过可见确认及已有合法道具策略完成同一HTML复测。正式工具链缺失仍阻塞，完整548项、原版地图/记录及DOS差分未完成。


## Batch 236：地图与记录

参见 [MIGRATION-236.md](MIGRATION-236.md)。已定位原PDA第六/七项、MAPZ记录目录和原地图PCX及41地点框，实际两份只读存档通过。初次地图路径反斜杠转义、地名错误使用空名称字段及宿主hover背景均已修正；最终原资源及三项浏览器通过。地图传送、当前位置标记、首次使用教学与系统栏目未迁移。台账17处行号精确迁移，原语义状态不变。


## Batch 237：系统栏目及原地图定位

参见 [MIGRATION-237.md](MIGRATION-237.md)。六个原系统图元接入同一宿主存档、音频及返回标题所有者；35项原区域锚点、1495个场景入口全量资源验证。实际系统保存/文件读取、设置与返回标题通过；首轮测试选择器与外部同名保存按钮冲突，修正验收限定范围，播放器未改变。最终浏览器4/4。独立音量合成增益测试通过；原系统未迁移设置、原首次说明、地图旅行及正式锁定工具链仍待完成。


## Batch 238：原群体恢复

参见 [MIGRATION-238.md](MIGRATION-238.md)。复核原单次计算/五物理槽/末槽EBP扣除，接入两个确证群体道具，保持旧单体数值。实际三份诊断库存副本只加药水，不改HP/任务等；四次群体交易、6个输入输出独立重跑字节一致、三个浏览器存档与核心一致。神圣治疗术及31个历史已学技能未置地图入口bit30，仍保持技能页只读。原恢复音效/演出、完整正式工具链及DOS差分未完成。


## Batch 239：原恢复音效与五项首次栏目说明

参见 [MIGRATION-239.md](MIGRATION-239.md)。原23C98读取54D29两词，实际WAV106/1；成功恢复的原末回调条件决定音效，数值输出保持字节一致。五项原CHNA说明复用现有原事务教学所有者，完成@@后提交，设备侧新增说明开关不冒充原210C完整行为。初次截图发现宿主确认控件遮挡长说明，改为画面下方并复测。原300等待及DOS完全演出仍待迁移。


## Batch 240：原背包整理、丢弃及快捷键

参见 [MIGRATION-240.md](MIGRATION-240.md)。23266八轮属性掩码稳定排序，23071禁止丢弃位、23224逐件交换。现代紧凑库存不插入原分类标题；实际任务161 15→13项，仅库存变化，独立存档字节一致。首轮空格测试目标未出现，改为已知绷带且明确等待教学后同一HTML通过。最终三项浏览器、五项专项通过，保留旧自然存档。原完整分类标题/快捷键/演出、正式工具链及DOS差分仍待迁移。


## Batch 241：原控制位跑步与生命值模式

参见 [MIGRATION-241.md](MIGRATION-241.md)。原0x02/0x80接入既有字段存档控制字节，256值保留其他位，实际场景四向GF1/22、设置反转恢复原字节。宿主持键采样比例10/20而不增加世界帧，非DOS精确时钟。真实三恢复目标及自然ORC55首回合四队员显示血条。初次播放器构建误修改旧诊断meter变量，修正目标作用域后通过；最终三浏览器、六专项通过。1DF89及2191B昼夜插值调用已定位，尚未实现；正式工具链及DOS差分待完成。


## Batch 242：原MAPW昼夜变化

参见 [MIGRATION-242.md](MIGRATION-242.md)。原初值6DF89=1关闭，原MAPW2在6/7/19/21时写入RGB目标与低字节过渡值，实际运行确认19/21/7点改变。新增字段可选2191B/218D3整数投影，保持CHNA原缓冲不变，4000/脚本颜色/图片等所有者保护；名义30回调非DOS时钟对照。双跑2551帧除新增寄存器外整payload相同，五个浏览器画面哈希及八次实际渐变更新通过。首次专项缺renderer导入，修正验证驱动后通过。核心1159、六专项通过，旧设置存档字节不变。完整原跨场景/菜单时序、地图旅行与DOS差分待完成。


## Batch 243：原PDA地图旅行及转场音乐

参见 [MIGRATION-243.md](MIGRATION-243.md)。原296F7 MSB优先flag1门禁、29734 J键、2977B原41区域→33入口表，复用1537A原打包装载所有者。真实task161全部41区域、解锁后历史输入1次、连续3次旅行通过；两锁定存档拒绝不变。初次实际断言发现field音频重读不可变catalog，现由scene-load携带实际词；原6区域初始2→实际56。核心测试与验收编译目录不同，首次修复后需明确build:core。实际浏览器先误取消读档确认，修正测试驱动后J及3触屏旅行、原PCM510、实际音乐列表、四存档及画面哈希通过。45次核心、6份独立复跑存档一致，旧215-08自然门户路线字节一致。原淡出700等待、完整战果、精确时序及DOS差分待完成。


## Batch 244：原版胜利及升级面板预览

参见 [MIGRATION-244.md](MIGRATION-244.md)。33F96原88,52,144,80框与588BC文字，34271原88,28,144,144升级框与588F3文字，原MENU边框、数字和ORC相邻成长行只读投影。稳定胜利后、原48前宿主预览，不改46/48/47/25所有者。真实ORC60 Lv25→26、赏金70、XP各14；原框52/68边框及翻页画面哈希恢复，原续演一次结算。真实ORC57败北无奖励。三条旧自然输出SHA不变。原资源合成显示向量含技能9但非实际自然学习。初次构建修正报告重复kind、manifest批号；原renderer签名变化导致旧行匹配不全，唯一锚点修正后审计通过。1169核心、8专项、2浏览器，原48计数/音效/等待与DOS差分仍待完成。


## Batch 245：原战果等待、计数与音效

参见 [MIGRATION-245.md](MIGRATION-245.md)。原2/3/4 RTC秒等待，340BE逐CP、50计时单位、9012 PCM247与奖励>>2低字循环参数、2103C释放；124A8原奇偶HUD327/328及306数字。只读宿主60ms近似调度及一次性播放/跳过，原46/48数值事务不变。初次原图元全屏断言错误：原274+48=322，已有索引裁剪安全保留46列。真实两次ORC55完整/跳过557→567，实际各一次音效播放与释放；ORC60零CP Lv25→26自动升级页，无247。预览前后原battle/script/party/position完全相同，原续演实际一次奖励。核心1175、6专项、3浏览器；原硬件时序、全量及旅行过渡待完成。


## Batch 246：原地图旅行过渡演出

参见 [MIGRATION-246.md](MIGRATION-246.md)。原29760/29765先PCM510，
2976A调用2DA0A，2976F/29774等待700原单位；7600初值5、
75F5初值10，逐六位色通道饱和减5。宿主冻结RGBA、
普通37/快速16回调、逐级减色后黑屏，禁止转场输入/读档/
存档，提前一次音效后复用243原提交。真实四区域静音提交
字节一致；复跑原41区域、6份历史存档一致；实际四次
浏览器旅行85采样零差异，原普通暂停/输入冻结、四目的地
画面/音乐/存档一致。首轮浏览器驱动误找安装进度条，
修正为真实读档按钮后通过，播放器未改。1180核心、
3专项、清单572，正式工具链、全量、DOS/真机未完成。
原10等待仅作证据，名义宿主回调不宣称精确DOS计时。


## Batch 247：原胜利音效及升级音乐

参见 [MIGRATION-247.md](MIGRATION-247.md)。原46 @33E04读896E四词3,221,3,1，按实际prepared胜利事件直采样一次；34267调用20179配置8976十词XMI48×1，实际解码604ticks、54投影音符。可选宿主升级页暂时配置并恢复之前实际音乐词，不恢复播放游标，不写存档。真实两次ORC60完整/暂停跳过预览，XMI48启动/恢复96、46 PCM221 channel3各一次；ORC57败北无两种请求。两历史数值存档与245资源报告字节一致。1181核心、9实际专项、3浏览器，原47/25退场GF、25淡出及48完整时序仍待迁移；正式工具链和DOS差分未完成。


## Batch 248：原败北撤退GF及恢复淡出

参见 [MIGRATION-248.md](MIGRATION-248.md)。原47 @33C51 variant4、33D2E/1D10F实际路径、33D81 variant2、33DEE写回及五槽隐藏；25调用2DAAD/2DA0A，原7600=5，非PDA700计数等待。原路径观察者不改返回值，复制连续GF/真实槽映射，初始/逐扫描/最终展示，独立60ms近似调度，13级淡出后原47/25照旧提交。首次实际演出通过，强化初始面向及锚点检查后两次最终真实ORC57完整/跳过通过；22扫描、59格步、65GF绘制、37/3实际采样，败北无奖励，历史natural-212-06存档字节一致。1185核心、5专项、579清单；完整敌方GF、原计时超时、全量、正式工具链和DOS/真机仍未完成。


## Batch 249：原46准备与战果演出衔接

参见 [MIGRATION-249.md](MIGRATION-249.md)。显式胜利resume选项在实际46后PC已推进、一次性宿主wait；真实prepared plan及原221音效事件，宿主245/247展示后原48继续，不写新存档字段。ORC55原draw等在46前，初次测试过早断言，改为真实可见边界等待，两次复跑通过。ORC60升级和ORC55完整/跳过均先221再48音乐/247；三次实际保存重载。自然215-07显式暂停仅多一个wait，默认与历史SHA一致；旧212-06败北数值一致。新用例199→200，旧不变。1188核心、8专项、580清单；败北47/25宿主演出尚未接到对应原指令，原48完整时序、正式工具链、全量及DOS/真机仍待完成。


## Batch 250：真实47撤退与25恢复边界

参见 [MIGRATION-250.md](MIGRATION-250.md)。显式败北续演在实际47完成后、25原PC未消费前各一个宿主wait，保留中间原GF/对话；真实47 plan与248复制GF投影逐字段比对，25取原实际中间画面淡出。实际自然ORC57 45行动、双等待1→3，原25提交瞬间各一次retreat/restored/map-restore，历史SHA一致，249真实46自然回归不变。实际两次浏览器16动作败北，完整24撤退/13淡出，跳过仅首帧但仍原对话确认，两个实际确认日志各一次，存档往返精确。修正@@断言、212实际入口、原中间对话和瞬时事件日志验收，不改最终生产HTML。1192核心、7专项、581清单；原48完整时序、原硬件差分及全量仍待完成。


## Batch 251：原48金钱与创意点事务草稿

参见 [MIGRATION-251.md](MIGRATION-251.md)。真实33F8B金钱先加、340BE逐CP、340E1剩余、34123才调用341D4经验成长；显式48暂停在实际金钱draft后，原46 plan保留，独立CP一单位/剩余接口严格校验；结束原restore及@@不变。两真实自然ORC55/60与旧SHA一致，旧46及47/25自然回归；3浏览器完整/跳过/升级，ORC55两份浏览器最终存档同SHA。首次三并发标题等待超时，减少并行同HTML重试通过。1196核心、10专项、584清单；经验与逐级成长仍在最终原事务应用，宿主升级展示未分段迁移，正式工具链、全量及DOS/真机未完成。


## Batch 252：原341D4经验与逐级成长

参见 [MIGRATION-252.md](MIGRATION-252.md)。实际341D4先五槽XP再按物理槽逐级，12处原指令与真实ORC60成长表核实；复制计划最终与旧postParty逐字段一致，48草稿在CP后应用XP/成长，原最终装备清理和地图恢复仍照旧。首次编译可选sourceSlot类型修正，实际物理槽绑定仍严格。两新自然与旧46/47/25历史存档SHA一致，3实际浏览器同251存档；多级六步/技能写入仅合成测试。1199核心、10实际专项、587清单；原48最后画面恢复、正式工具链、全量及DOS/真机待完成。


## Batch 253：真实48地图恢复确认及返位采样

参见 [MIGRATION-253.md](MIGRATION-253.md)。原34183/34188返位/恢复、341C5原20次2FBC1为复合回调，不能静止图冒充。48实际成功恢复后一次宿主wait，原combat释放、原PC未推进后继指令，实际原地图绘制，保存禁止；原返位路径实际观察者不改变结果。真实ORC60/55 25/6扫描，27/8数值样本独立原网格复算一致，两自然历史SHA不变，旧46/47/25在本轮中间构建实际回归。最终2真实浏览器恢复地图及独立存档往返通过；ORC55跨版浏览器哈希不同不宣称字节等价。1201核心、7专项、590清单；原完整返位GF/20复合回调、正式工具链、全量及DOS/真机未完成。


## Batch 254：发行验收修订，播放器253不变

参见 [MIGRATION-254.md](MIGRATION-254.md)。实际253帧62725经一普通tick复现252帧62726完整保存SHA；DOM实际暂停冻结首个可保存帧，完整/跳过ORC55两浏览器同SHA。旧构建号解析unknown、254验收编号与253运行时身份冲突、审阅误拒13个声明存档输出均修正，保留严格哈希。49基线及9最终补充协调器、8直接实际求值，共59不同合同48 PASS/3 INFO/4 BLOCKED/1 PARTIAL/3 UNVERIFIED。真实终局217-14再跑历史SHA不变。真实SM0/MA0补回后菜单通过，四隔离缺上下文有真实诊断补充；原coverage保持PARTIAL。1201离线核心、35协调器、6发行、591清单；锁定npm缺缓存、完整自然链/DOS/真机及253原返位复合回调仍未完成。


## Batch 255：冷启动验收分段及首段实际通过

参见 [MIGRATION-255.md](MIGRATION-255.md)。新增严格保留身份的`--max-new-cases`边界暂停；实际两合同小测试续接通过。生成种子自然393依赖合同首24后resume6，30 PASS/363 PENDING；29新生成存档、58实际产物哈希及28真实前序参数核实，natural-172-orc6到场景306帧7802任务79，历史SHA精确。原源指纹不变、运行时253不变，保持此255冷链续接。实际审阅未完成而非最终认证，1201离线核心、35协调器、6发行、7注册表、1336导入零违规，591清单、正式锁定工具链、DOS/IDA/真机及原返位完整时序未完成。


## Batch 275：单页半宽空格对话布局

参见 [MIGRATION-275.md](MIGRATION-275.md)。原2E2C0/2E2EF半宽独立计数、2E457全宽减列自动换行、2E31C重置。真实15章9646面板，6改善、9640投影一致；1206离线核心、1336导入零违规。原版ZIP浏览器标题及正式natural-opening首战合同通过，旧102第230行断言在274/275相同失败，274首战对照未完整执行。正式锁定工具链、全量及自然对白/DOS/真机未完成。缺CD BIN。保留未知复杂控制及页边界回退。

## Batch 276：CHNA 1D 指定角色气泡

原1FA68查独立再查map，miss回map0；原1F974独立+10/+10，1F0AC地图GF X、ID1皮肤。只读锚点复用当前live世界，不写原寄存器，隐藏/空槽保留文本。实际62事件53可用，四场景，最终502/339/9提交；两段275/276 Chromium A/B 原状态及基础画布相同，实际气泡新增。1212离线核心、1342导入无违规，正式工具链/全量及DOS仍阻塞。见 MIGRATION-276.md。


## Batch 277：原版单页换行及颜色控制

参见 [MIGRATION-277.md](MIGRATION-277.md)。原2E312..2E362行复位和紧邻##吸收、2E36B..2E38C颜色、独立半宽计数。真实15章9646面板：2753新增、6893一致；343自然对白中61新增地图投影，首战报告及检查点与275一致。1216离线核心、1342导入零违规；浏览器276两个既有气泡回归一致。正式工具链、全量合同、复杂分页/DOS/真机未完成。


## Batch 278：原版长对白滚动

原2E541..2E642底行滚动和确认等待，保留窗口内字形颜色。静态122新增/247窗口，9524一致；1223离线核心、1342导入零违规；首战与277报告及存档一致，新增滚动未自然触发。真实资源隔离浏览器阶段确认门通过，原有两段自然对白一致。详见 MIGRATION-278.md。仍为候选版，正式工具链、全量、DOS逐帧及真机未闭合。


## Batch 279：原版气泡尾部及边缘定位

原版GF有符号偏移、四种MENU尾部及屏幕上下边界规则；48230受控布局差分，219自然尾部，29内嵌坐标修正，1230离线测试，1343导入零违规。两段自然浏览器尾部像素隔离验证、首战报告和检查点与278一致。未全量验收，参见 [MIGRATION-279.md](MIGRATION-279.md)。


## Batch 280：单页对白逐字显示及确认门

参见 [MIGRATION-280.md](MIGRATION-280.md)。原2E443..2E4ED绘制等待与满列跳过，60ms宿主近似；208自然普通对白投影，8116静态布局，1237离线断言，1346导入零违规；首战与279逐字节一致，加速浏览器回归通过，正常速度浏览器自然交互未闭合。专用timer、skipPause、滚动及未知控制保留旧路径；正式工具链及全量合同、DOS差分和真机待验。


## Batch 281：战后撤离角色 GF 返位预览

原1D28A移动绘制、2FE8F/2FE99释放重置，真实原版GF与WSK只读投影。原48恢复等待中可选播放，独立跟随镜头为宿主辅助，其他角色冻结。两场真实隔离胜利172格、177帧、280完整结果行一致，1243核心、1350导入零违规，自然首战报告与检查点一致。最终HTML隔离预览确认门通过；原2FBC1/20复合更新、DOS时序/自然返位浏览器及全量未闭合。参见 [MIGRATION-281.md](MIGRATION-281.md)。


## Batch 282：2FBCC共享实时类型

@1D3A6/@1D3A9及@1F81C共同写CEF9。MAPW10/11覆盖已有CHNA15实时类型，宽字保留至已有恢复投影，窄值旧路径保持，整次草稿原子发布。621地图头/25保留演员/15程序，两条真实MAPW11隔离差分，1247离线断言；3356次隔离更新及自然首战与281报告一致。完整2FBC1及20次实时恢复更新未迁移。见 MIGRATION-282.md。


## Batch 283：战后20次地图更新只读投影

@345B1清898A battle bit0、@3466D写独立5BEB=2；@341C5 20次复合回调按原2FBCC倒计数与槽序执行受限MAPW，使用恢复后的普通地图碰撞。真实ORC16胜利wait，14演员/78指令/114位移/20帧(12不同)/0光栅拒绝；不提交草稿。1250离线核心、1350导入零违规、原91与自然首战报告/检查点一致；最终HTML真实资源隔离交互与暂停一帧像素对照通过。完整原回调及全量/DOS/真机仍未闭合。见 [MIGRATION-283.md](MIGRATION-283.md)。


## Batch 284：战后连续演出

参见 [MIGRATION-284.md](MIGRATION-284.md)。原GF返位及恢复后20步只读投影顺序合成，逐帧预检，局部旗标/变量/RNG/失败回滚覆盖。真实ORC40/37共217帧，ORC16独立动态回归及自然首战报告/检查点一致；1255离线核心、1356架构导入零违规。双阶段浏览器隔离通过，动态双阶段真实样本及正式状态提交未闭合。


## Batch 285：战后共享状态事务

原48恢复wait以源世界和VM寄存器为共同所有者；重新准备20步、核验副作用/RNG链及VM寄存器，再一次性提交草稿与20条独立事件。同一wait禁止重放；预览副本不参与提交。真实ORC16 14演员78指令114位移保留至@@。第20步注入外部效果原子拒绝；验证器初次因期望对象引用被修改而失败，深拷贝后重跑通过。1259离线核心、1356导入零违规、默认ORC16与自然首战哈希一致、两类浏览器隔离预览通过。正式Vite/Vitest及完整DOS时序未闭合，不默认启用事务。见 [MIGRATION-285.md](MIGRATION-285.md)。


## Batch 286：事务存档与路径缓冲校验

原48诊断事务经@@提交后，真实ORC16存档及后续8帧回载一致。旧首战存档三活动槽/三释放槽；旧reader接受槽1 cursor42（FF41），新reader拒绝而保留有效路径和已释放残余。11地图、62操作、50导出、23拒绝，1262离线核心；真实文件导入导出/坏文件保留旧游戏通过。默认自然首战哈希不变。正式工具链/DOS/全量及默认事务仍未闭合。详见 [MIGRATION-286.md](MIGRATION-286.md)。


## Batch 287：战后 GF 音频事务

20步诊断事务验证后按序发布 F9/F8 音频请求，预览与失败不出队。真实 GF1057 三请求注入 ORC16 的诊断边界，286拒绝/287一次性发布，3类晚期失败回滚；回载无重播。1264离线核心、1356导入零违规，自然首战及存档与286一致，真实浏览器导入/导出通过。非自然音频实播，默认事务、DOS时序和正式全量尚未闭合。见 [MIGRATION-287.md](MIGRATION-287.md)。


## Batch 288：正式战后事务确认入口

玩家直接继续冒险及原战果演出统一恢复wait，由实际宿主确认时尝试20步原子事务；失败保留兼容恢复并显示原因。ORC16四次诊断对照：两条成功路线存档与287一致，晚期失败与旧兼容一致；自然ORC1真实启用20步，220槽访问、46指令、51位移，回载成功。1268离线核心、1356导入零违规，实际浏览器诊断确认、下载和回载通过。旧兼容首战哈希一致。仍非完整硬件/音频/返位时序或全量验收。见 [MIGRATION-288.md](MIGRATION-288.md)。


## Batch 289：正式战后更新逐帧音频演出

新增可选确认并播放入口：准确事务帧与音频日志转交宿主画面时钟，暂停/跳过及结束后继续剧情，旧立即继续和无声预览保留。真实ORC16核心20帧、12种RGBA，GF1057三条原请求注入诊断回调；浏览器完整/跳过/晚期拒绝通过，实际Web Audio分帧启动和停止；自然ORC1最终存档与288一致。1273离线核心、1359导入零违规。非DOS精确时序或全量验收。见 [MIGRATION-289.md](MIGRATION-289.md)。


## Batch 290：返位复合回调共享路径池

只读返位投影按原顺序同步MAPW更新，共享40槽路径池，支持直接GF继承真实WSK初始化。场景300原资源混合诊断83轮、85帧、73种RGBA；真实ORC16数值胜利因全池持续占用触发安全回退，85独立GF阶段保留、原剧情及奖励正常。1277离线核心、1359导入零违规，自然ORC1及浏览器存档对照与289一致。硬件超时、真实副作用及正式提交尚未迁移。见 [MIGRATION-290.md](MIGRATION-290.md)。


## Batch 291：返位复合回调计时退出

按原34137帧等待15、2FCC2累计清零、2FEA9严格大于1200分支做名义计时投影；81轮退出并保留忙路径及最后GF姿态。真实混合场景前82帧与290一致；真实ORC16诊断胜利83阶段，投影RNG5632而正式仍5624。1280离线核心、1359导入零违规、自然首战及浏览器存档回归一致。非DOS实测时序或正式返位状态提交。见 [MIGRATION-291.md](MIGRATION-291.md)。


## Batch 292：返位 GF/MAPW 音频隔离与寄存器证据

返位直接GF及显式MAPW回调分支支持F9/F8只读记录，原调用顺序、超时后请求排除及前后旗标/变量/RNG证据。GF1057真实三请求、MAPW202真实方向指令诊断解码、五请求注入及三类晚期失败验证通过；83帧/81轮与291一致。1285离线核心、1359导入零违规，自然首战及浏览器存档回归一致。仍未正式提交返位状态或实际播放返位音频。见 [MIGRATION-292.md](MIGRATION-292.md)。


## Batch 293：返位候选恢复所有权

34587候选恢复仅传递mask2行为演员及旗标/变量/RNG，战斗路径池不导入；调用现有恢复并与正式旧恢复检查所有权。真实ORC16候选14个演员变化、1个路径描述符清理、3个撤离演员回归地图基线，候选RNG5632而正式5624，其他世界数据隔离通过。1289离线核心、1359导入零违规，首战存档与292一致。仍未正式提交候选或完成DOS等价验证。见 [MIGRATION-293.md](MIGRATION-293.md)。


## Batch 294：候选返位恢复的20步续行及存档

内部保留通过293所有权验证的候选，在显式诊断确认下复用20步原子事务；过期/重复/有声候选拒绝，普通玩家路线不切换。真ORC16 81轮返位＋20步、RNG5624→5632→5640、280槽访问、79指令、95位移、77GF；新活动路径1，保存/回载及8帧续行一致，浏览器实际下载和坏路径拒绝通过。1292离线核心、1359导入零违规。293旧恢复报告及自然首战不变，非DOS精确时序或自动提交。见 [MIGRATION-294.md](MIGRATION-294.md)。


## Batch 295：正式返位候选选择与音频事务

正式恢复确认自动尝试私有候选，直接结算/奖励演出均构建候选；验证成功后发布返位F9/F8前缀及20步更新，失败回退旧基线。真实ORC16四场诊断，三成功路线存档与294一致，晚期失败无残留音频；鼠标输入所有权同步及浏览器实际回载通过。1294离线核心、1360导入零违规。返位音频仍集中发布，自然首战本轮超时未完成，非全量认证。见 [MIGRATION-295.md](MIGRATION-295.md)。


## Batch 296：完整返位演出与逐帧音频同步

正式候选音频与已验证返位视觉的私有收据绑定；83返位帧＋20恢复帧，绘制后出队，跳过保留停止请求，缺视觉及事务失败安全回退。真实ORC16数值诊断加镜头/调色板基底，原GF三请求注入，实际浏览器103帧完整/暂停跳过和Web Audio日志通过。295/296独立自然首战报告与存档一致，补齐295超时。1296离线核心、1361导入零违规；仍非完整原生战斗视觉/DOS时序或全量验收。见 [MIGRATION-296.md](MIGRATION-296.md)。


## Batch 297：空保留演员集合返位事务与跨场景回归

统一已有战斗地图草稿的返位计时及状态提交，不再要求MAPW保留演员非空。真实ORC40/37连续GF核心103帧正式演出，49数值+6连续GF诊断路线最终存档与296一致；37场景、CHNA1/2，435次回载后逐帧存档比较。1297离线核心，1361导入零违规，自然首战报告及存档与296一致。详见 [MIGRATION-297.md](MIGRATION-297.md)。


## Batch 298：混合演员原生返位与终章双战恢复专项验收

真实ORC16原生GF胜利，3撤离+14保留演员，103帧正式演出、8帧回载比较及Chromium完整/跳过通过；CHNA编号15终章ORC62/63诊断双胜、各20帧正式恢复、后续脚本及核心/浏览器存档回载通过。两个核心报告与独立297逐字节一致。1297离线核心、1361导入零违规，无生产TS修改。不是自然通关或DOS时序验证。详见 [MIGRATION-298.md](MIGRATION-298.md)。


## Batch 299：主动跳过战后演出及音频事务

旧缺视觉回退在加速确认时立即发布未显示音频；新版跳过不捕获演出帧，只抑制新已提交play，保留stop及前后正常脚本声音。真实ORC16三路核心及Chromium四个即时组合通过，独立298复现多余声音，普通103帧/跳过回归及原生混合与终章核心报告一致。1299离线核心、1361导入零违规。尚非自然通关/DOS精确时序或全量验收。见 [MIGRATION-299.md](MIGRATION-299.md)。


## Batch 300：引擎完整性阶段审计

不改生产代码，播放器保持299字节不变；185P/0完整闭包，401登记地址/394有历史归属/323不同owner，修正汇总及证据路径，新增6台账测试。15章原资源1469静态根、967引用、MAPW724/726及383/383实际引用；1299离线核心、1361导入零违规。14快速合同10 PASS/4 BLOCKED，正式自然首战存档与297一致。完整591/393未执行；见 [MIGRATION-300.md](MIGRATION-300.md)。


## Batch301：发行验收专项整合

604项合同，新增13项，实际选定27项 BLOCKED 4 / INFO 1 / PASS 22，原591项及393自然依赖不变；新专项本地生成检查点和浏览器诊断输入、复核稳定证据。运行时仍299。见 [MIGRATION-301.md](MIGRATION-301.md)。


## Batch 302：当前正式恢复策略的早期自然剧情基线

复用301真实首战检查点继续基地、合法研发制造及ORC14/13/2自然胜利，终点scene202/frame2068/flag506。新增180行动、9990战斗帧、60次正式恢复；ORC14/13候选提交，ORC2无撤离演员走普通20步。六份检查点实际浏览器回载及48次逐帧核心对照通过。修正历史累计制造验收向量，冻结独立新基线，不修改604项正式合同和旧哈希。1299离线核心、6项新验证器测试，运行时不变、Build299保留。见 [MIGRATION-302.md](MIGRATION-302.md)。


## Batch 303：正常速度单页对白及原计时分支

显式计时覆盖保持绘字等待，普通确认先补全再提交，skipPause在可验证单页普通自动时钟下完成绘制后自动确认。原EXE分支字节与7组名义计时边界通过；真实Chromium原标题至自由地图及三个NPC交互通过，10410有19组/22字形。1302离线核心、1361导入零违规、15章静态报告与280一致，自然ORC1报告与300、存档与302首战一致。Build303；尚非完整DOS时序或复杂对白闭包。见 [MIGRATION-303.md](MIGRATION-303.md)。


## Batch 304：MAPW1D原版GF变体共享服务

原1D8DF→31E85的E8调用字节核验，开放保留演员及恢复投影的有界0/2/4变体，直接GF忽略高字、相同变体不清游标；14个真实保留演员诊断28分支通过，6个静态隐藏MAPW9演员强制GF初始化仍拒绝，后继1E仍守卫。战斗MAPW23/33有界，185项仍partial；1306离线核心、15台账测试，原生ORC16及自然首战报告与旧基线一致，实际浏览器回载通过。见 [MIGRATION-304.md](MIGRATION-304.md)。


## Batch 305：当前正式恢复策略的道路、实验室及ORC2再战

304真实首战续行重建302六段精确基线；自然捕猪、无线电、实验室升级、回街及ORC2再战至scene202/frame5345/flag517。四场自然胜利、90行动、4661战斗帧、80次正式恢复；25检查点重复一致、200次核心逐帧比较及25份浏览器回载通过。新验收按撤离集合而非编号确认候选；1306离线核心、7项工具测试、15台账测试。运行时不变，Build304保留。见 [MIGRATION-305.md](MIGRATION-305.md)。


## Batch 306：滚动对白逐字与四步位移

122个原版滚动面板，247稳定窗口与278一致；2904绘字阶段、632四像素滚动态姿势由独立原字节模型校验。真实自然NPC浏览器回归及原CHNA2/35687隔离演出通过；普通/定时/暂停/即时及边框裁切，未改变核心状态。1312离线核心，1361导入零违规，自然首战与300及302起点一致。Build306；非DOS显存/计时精确迁移。见 [MIGRATION-306.md](MIGRATION-306.md)。


## Batch 307：有界 MAPW 快速路径退出与屏幕寄存器朝向

新增28/0x1C空描述符、独占FF终止分支及30/0x1E显式BF59/AA01朝向输入；mode2复用普通地图路径及原字节锚点。原资源14演员受控测试、42朝向、280恢复投影，1318离线核心；原生ORC16及自然ORC1历史报告一致，浏览器存档回载一致。1F仍拒绝；mode1移动中路径及寄存器自动捕获尚未闭合。见 [MIGRATION-307.md](MIGRATION-307.md)。
