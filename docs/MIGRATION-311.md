# OpenTunTown Batch311 — 三剑客招募、区域 CHNA0A 与自然 ORC6 胜利

## 1. 基线及范围
基于用户上一轮的Batch310源码、真实独立存档及原CHS.zip。本轮直接恢复场景341/frame6970，SHA-256 `e691a36f0b9166c307ac225ba406ff736b33e1afb70bf1c2e1727386966fb20f`，与Batch310冻结终点完全一致；原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。恢复时校验真实资源身份、检查点完整性与自然状态。此次**未从原标题重新执行旧72份检查点**，不把前批冷启动证据算作本批实际执行。新增自然路线、原字节与真实存档边界验证及冻结记录；不修改生产 `src/`、已有 `tests/`、HTML模板、依赖锁、原商业资源或存档格式1。源码基线311，播放器Build307。

## 2. 实际自然路线
`verify-natural-middle-311.mjs` 从历史172自然导航派生，使用真实方向输入、门户、指针交互及碰撞扫描，接入正式胜利恢复 `resumeBattle(false,false,false,true)`。没有直接注入队员、位置、旗标、道具、属性、随机数、战果或剧情请求。使用自动方向和快速确认演出，不等于人工正常速度游玩。

| 阶段 | 起始帧 | 终点场景 | 终点帧 | 普通输入/等待调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| approach | 6970 | 344 | 7374 | 479 | 78 | 3 |
| recruit | 7374 | 344 | 7375 | 2 | 1 | 1 |
| region-road | 7375 | 306 | 7688 | 374 | 64 | 3 |
| orc6 | 7688 | 306 | 7802 | 143 | 31 | 1 |

累计998次普通输入/等待调用、174条完成脚本、832普通地图帧差；输入调用数不等于地图帧数。
- 原actor535实际点击slot24、ref476，16对白；正常region328、门户333、344及region326，抵达344(111,20)。
- 普通受阻方向6经原接触扫描选择actor337/slot13/ref323（collision），原34对白/125等待后actor563（三剑客）进入队伍slot1，原旗标534/535/536、记录85。真实Lv7 HP45/45 MP12/12，原两成员保留；总成员数2→3。报告中的partyCount为原队伍跟随列计数，不包括slot4主角。
- 真实门户363/frame7487、region322原12对白/65等待及重复区域进入后，首次在scene363(52,19)的frame7634提交边界观察到regionConversation由未设置变为324；正常到scene306/frame7688仍为324。
- 原region325实际触发ORC6，战后原24对白/152等待（包括正式恢复确认），原旗标539/540、记录79。三剑客在原脚本结算后离队，总人数3→2；不是战斗阵亡。

## 3. ORC6 原版道具及战后恢复
真实使用上批已合法组合的124（消毒水炸弹），phase11/action48命中actor560：原HP/maxHP 36896，原谓词重置最大HP为5，一次数值命中伤害4，命中后HP1；后续真实战斗获胜。原库存列3的126×99清空，其他库存列保留，17脚本回调/16帧更新，临时对象释放；道具124可重复使用，数量1→1。
实际24行动、1039主战斗帧，三名队员全部幸存；原奖励40元/36总经验（每人12）/13创意点。本次未消耗绷带。旧172报告25行动/1060主扫描、46绷带，与当前实际结果不同；不人为匹配历史战斗数值。
正式地图恢复确认1次，原撤离槽19、22、25、26、27；22阶段复合返位候选真实应用，无回退。20步后续恢复，RNG7064→7064，访问、分派、位移、绘图、声音均为0（真实空扫描，不能宣称有MAPW动作）。regionConversation324保留于跨地图、战斗结算及实际回载。

## 4. CHNA0A 原字节及存档边界
新增 `audit-region-register-311.mjs`：
- 校验真实原EXE身份及LE代码文件偏移+0x9e00的两个原始字节窗口：@15320..1533B、@1F380..1F3A7。
- @15320写入当前实体字节选择器2317 = 0x31c（199×4）；@1F380读取原操作数，若高位设置则使用显式物理选择器；@1F39E零扩展参考值，@1F3A1写入E7F9+selector。区域保留列199与普通跟随者及lookup scratch190不同，不应误认为一个实际在场队员。
- 原真存档324字节级往返。独立诊断分支仅在拷贝的JSON负载中测试存档验证器，并重新编码正确校验值：-1、32768、字符串"324"及null均实际拒绝；缺省、0和32767可回载并逐字节导出。三份允许边界诊断的队伍和lookup scratch与真实源一致；源存档未变化。
- 这些隔离验证不并入自然路线，不证明未验证的原DOS读/初始化语义，也不替代DOS实机差分。当前代码已有172迁移，本批验证它而非声称新增该机制。

## 5. 冻结、独立重放及回载
新增 `replay-natural-current-311.mjs`，接受严格冻结的Batch310存档，创建新输出目录，依次真实运行四个阶段。初次分段实际执行后，由公共索引函数生成冻结报告；第二次使用完整包装命令独立真实重跑，4报告及8检查点全部字节一致。`verify-natural-current-311.mjs` 只读核对种子、报告链及检查点payload，不冒称运行游戏。错误种子、非空输出目录、末尾添加空格篡改检查点均实际拒绝。
8份新检查点各两次核心回载，初始RGBA、事件、8普通帧与逐帧导出一致（64普通帧对照）。实际Chromium导入原CHS.zip，完成三剑客加入、区域寄存器写入后、ORC6胜利后三份存档的重复导入/真实下载/暂停稳定验证，原标题哈希匹配、页面错误0、外部网络请求0。没有在浏览器全量游玩自然路线或其他5份检查点。

## 6. 最终自然存档
scene306(36,21)，frame7802，RNG7064，记录79，双Lv9；大米HP58/58、MP19/19，新增技能13；乐乐HP68/68、MP29/29，新增技能15；661元、87创意点、47绷带、道具124×1、原强化伞155保留。regionConversation324。
真实检查点SHA-256 `d1de1f45f82fafacf87ea4d82ddc2242a93d527d6473a25a28ad53c35132d2b1`。另外提供独立JSON自然存档供用户用匹配的CHS原资源回载及下轮开发；不打入源码包。

## 7. 实际构建及限制
核心TS编译、1318/1318离线核心测试、15/15原函数台账测试及真实EXE台账审计通过；临时链接本机TypeScript 5.8.3后架构审计1361导入零违规（非锁定5.9.x工具链）。依赖锁未修改。正式typecheck/Vite build仍缺vite/client（退出2），Vitest执行不可用（退出127）。两次独立HTML构建均与Batch310/309/308/307播放器逐字节一致，SHA-256 `20878782c1b8a69244bb0183a379833abd304f8c859ae73d98583e50642ae79f`。未发现必须改变生产引擎的新阻塞。
185原版分派仍全部partial，完整IDA导出不可用；未推进307遗留mode1 BF59/AA01宿主寄存器寿命、活动快速路径及0x1F嵌套剧情所有权。604项全量发行合同、393项历史冷启动闭包、189历史检查点、DOS差分、双盘BIN、移动真机及完整自然通关仍未闭合。未重跑全部固定战斗及地图拒绝合同。

## 8. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-311.mjs <TunTown目录> validation-runs/current311 <Batch310-natural-checkpoint.json>
node tools/verify-natural-current-311.mjs validation-runs/current311
node tools/audit-region-register-311.mjs <TunTown目录> validation-runs/current311/orc6.json.orc6-victory.checkpoint region311.json
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current311 reload311.json docs/validation/natural-current-continuation-311.json
npm run build:player -- OpenTunTown-Batch311-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch311-player.html <CHS.zip> validation-runs/current311 browser311.json docs/release-evidence/311/browser-index.json
```
报告见 `docs/release-evidence/311/`。源码包不含原版商业资源、生成存档、编译临时目录或依赖目录。
下一步由scene306/frame7802进入原region258白眉剧情，验证field GF FA标志的真实推进、actor562加入与三剑客再会，并向北区战役推进。
