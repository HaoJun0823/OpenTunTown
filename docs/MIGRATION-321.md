# OpenTunTown Batch321 — 鬼屋咨询、学校入口与原败北恢复

## 1. 范围与真实基线
从Batch320冻结自然检查点scene421/frame14128/记录96继续，种子SHA-256 `a344855326399cdb353d843b36cd49c032064a8d9cb12336fff0ac72f4b60344`，原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。新增真实自然路线驱动、败北47/25与原CHNA结果期专项审计、独立主角恢复测试和冻结账本。生产src/、已有tests/、HTML模板、依赖锁和存档格式1不变；源码基线321，播放器仍Build314。直接续行真实检查点，不重新执行旧自然冷启动链。通过生产普通移动、门户、真实指针、战斗输入及脚本提交，不注入位置、旗标、人物数值、道具或战果。自动输入/确认不等于原DOS实时速度。

## 2. 实际自然续行
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通调用 | 完成脚本 | 检查点标签 |
|---|---:|---:|---:|---:|---:|---:|
| road515 | 14128 | 515 | 14303 | 208 | 33 | 3 |
| road522 | 14303 | 522 | 14514 | 220 | 9 | 2 |
| teacher | 14514 | 363 | 15291 | 1095 | 320 | 4 |
| haunted-road | 15291 | 480 | 16083 | 992 | 205 | 7 |
| haunted | 16083 | 480 | 16084 | 1 | 1 | 1 |
| patrol202 | 16084 | 202 | 16305 | 247 | 29 | 5 |
| road521 | 16305 | 521 | 17660 | 1498 | 143 | 7 |
| school | 17660 | 421 | 17962 | 355 | 53 | 3 |
| entrance | 17962 | 273 | 18071 | 128 | 19 | 2 |
| corridor | 18071 | 275 | 18178 | 125 | 18 | 2 |

累计4869普通输入/等待调用、830条完成脚本、4050普通地图帧差；36检查点标签（27种不同字节状态），114对白、274等待、1场战斗。
- 经420、515、522正常离开学校。原场景522区域712于frame14789使队伍[552,559,435,1]变为[1]；原场景365区域713于frame15172使队伍变为[435,563,1]。
- 经367/365/363、301/223/201/476/478/480，真实actor26指针互动ref714，记录96→97（提交frame16083、稳定导出16084）。
- 通过481、原区域110进入479，再经477/202/222/300/344/364/366/521，沿516/421返回学校。实际普通门户273成功进入校内，未打开被守卫的门或修改碰撞。
- scene273原区域716触发普通ORC42（returnScript56193、special=false）。实际败北后继续原剧情，记录97→98，原门户275成功，稳定导出scene275(72,19)/frame18178。无强制历史败北或重置战果。

## 3. ORC42的真实数值结果
实际7次行动、405主战斗扫描、outcome1。3次敌方攻击、4次我方攻击，其中2次伤害、2次miss；全体三名队员HP0，无胜利奖励、无治疗道具消耗，金钱2786、CP133、绷带32、急救箱6不变。自然输入沿用前批低HP治疗策略，未主动选择败北；本次实际攻击时序没有执行治疗。
原结果bank中主角sourceSlot4映射物理战斗slot2，跟随者435/563的sourceSlot0/1分别映射物理0/1。数值败北不等于游戏结束，原脚本继续负责地图恢复。

## 4. 47/25实际败北事务
原scene273/ref716静态图解析chapter7/27214，711节点。CHNA5的实际原结果入口56193：
| 原偏移 | 指令 | 操作数 |
|---|---|---|
| 56193 | 0x15 | 700, 32776, 8000, 0 |
| 56203 | 0x15 | 700, 65535, 8000, 8392, 0 |
| 56665 | 0x55 | 8000, 1 |
| 57047 | 0x47 | 无 |
| 57049 | 0x25 | 无 |
原selector700与活动scene273均解析到header90140，动态结果命令使用规范化live selector32768。静态图只证明布局和可达，结合真实生产命令/提交证据验收，不等价全分支执行。

实际0x47准备和0x25执行前各有一个真实presentation wait。两边界frame18110、RNG8120、金钱2786、CP133一致，同一败北retreat plan未更改。分别实际尝试重复resume和导出检查点，均拒绝且可见状态/trace不变。0x25暂停时trace尚未包含实际0x25执行；确认后原脚本提交一个battle-retreat、一个outcome1 restored结果及一个原0x25 map-restore事件。胜利专属20次恢复扫描不适用于此败北事务。

| 撤退计划原角色 | sourceSlot | 起点 | 目标 | 计划move |
|---|---:|---:|---:|---:|
| 435 | 0 | 7404 | 7328 | 19 |
| 563 | 1 | 8108 | 8024 | 21 |
| 1 | 4 | 8820 | 8720 | 25 |

原anchor8372，retreat plan 26 sweeps、合计65 move，三条路径均found，无finalWrite fallback。这里是实际生产败北准备的plan结果，不宣称逐帧DOS撤退播放已验证。

## 5. 原结果演出和跨bank所有权
实际提交80条battle-result-path（8000有54、364有26，含原路径搜索及步进回执）、23条battle-presentation、3条type修改、2条follower behavior修改。54次实际结果画面320×200 RGBA读取，40种不同哈希，无partial；frame18110固定，检查点始终不可用。
`audit-natural-result-owner-321.mjs`从真实scene273-ready冻结检查点另行完整执行corridor，临时只读包装生产方法，每次原方法只调用一次，finally还原。真实7次被观察调用：
- resultActorType(8000)由3变0；原live map placement将其位置写至8392。
- resultMapFacing(8000,1)实际目标主角sourceSlot4→physicalSlot2，live screenX104、GF offsetX -24，返回方向4。
- 两次resultMapFacing(8000,364)实际返回方向6。
- 角色364从type0→3，角色8000从type0→3。两条跟随行为写入563→373及435→381。
所有被观察方法前后数值snapshot完全相等，7次数值哈希相同。独立重放的完整corridor报告和最终检查点与冻结主线逐字节一致。未新增按角色ID硬编码生产规则；不宣称其它所有owner分支、原占用或DOS时钟完全等价。

## 6. 败北后普通恢复
正式主线存档保留三名队员HP0。为了确认它可以继续游玩，`audit-natural-defeat-321.mjs`另行恢复该真实检查点，仅发送8次普通等待；frame18178→18186，worldTime 12:29→12:30，实际main-frame clock day-recovery pulse amount7，三名队员HP分别0→7。库存、金钱、CP及记录98保持不变。该测试分支没有写回正式主线，也未使用治疗道具或直接写HP。

## 7. 最新真实主线存档
scene275(72,19)、frame18178、RNG8120、记录98、区域会话324、2786元、133CP、32绷带、6急救箱、124×1、155×1；装备155/218/6/6/0。
| 角色 | Lv | HP | MP |
|---|---:|---:|---:|
| 大米435 | 15 | 0/80 | 32/32 |
| 角色563 | 11 | 0/65 | 20/20 |
| 乐乐1 | 14 | 0/90 | 44/44 |

检查点SHA-256 `6f03aab9b2b1d410a095fe1fcf711c08297542ab83e17293417fcd6bdf27e863`。使用匹配的用户原版资源；正式存档并未被恢复测试分支替换。

## 8. 实际回归与限制
- 同一冻结种子完整独立重跑10阶段，10报告及36检查点逐字节一致；另一个真实corridor所有权重放也一致。错误种子、非空目录、篡改检查点实际拒绝。
- 初次冻结账本比较被验证工具的JS/JSON字段差异拒绝：败北没有胜利专属currentRestore字段，但新生成内存对象包含undefined，JSON序列化时省略。改为仅在字段存在时写入；原报告、原检查点和原账本字节保持不变。修正后首次及独立重放均通过冻结校验。诊断随源码保存，不是生产引擎故障。
- 36份检查点分别两次核心回载，初始RGBA/事件及各8普通帧一致（288帧）。Chromium实际导入原CHS.zip，对记录97、scene273-ready、记录98三份检查点执行实际导入/下载及暂停稳定验证，页面错误0、外部网络请求0。未在浏览器完整重打ORC42或复走路线。
- 核心编译成功、1321/1321离线测试、15/15原台账测试、真实EXE台账审计通过；架构1361导入零违规。本地临时TypeScript5.8.3（非锁定版本），标准typecheck/Vite build缺vite/client（退出2），Vitest不可执行（127）。
- 两次独立HTML构建均与Build314逐字节一致，SHA-256 `3cf767f4dc7cdd36d9e39f337f045a64aee52bd5759b744309b48d82fc9cd960`。本轮仅新增验证及复现能力，未发现必须改变生产引擎的新阻塞。
- 185原分派仍partial、完整IDA导出不可用。604项全量发行合同、历史冷启动链、完整自然通关、DOS实机差分、双盘BIN、移动真机、遗留mode1 BF59/AA01、活动快速路径、0x1F嵌套剧情所有权未重新验收或新闭合。原商业资源、生成检查点、编译缓存和依赖目录不进入源码。

## 9. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-321.mjs <TunTown目录> validation-runs/current321 <Batch320-natural-checkpoint.json>
node tools/verify-natural-current-321.mjs validation-runs/current321
node tools/audit-natural-defeat-321.mjs <TunTown目录> validation-runs/current321 defeat321.json
node tools/audit-natural-result-owner-321.mjs <TunTown目录> validation-runs/current321 validation-runs/result-owner321
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current321 reload321.json docs/validation/natural-current-continuation-321.json
npm run build:player -- OpenTunTown-Batch321-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch321-player.html <CHS.zip> validation-runs/current321 browser321.json docs/release-evidence/321/browser-index.json
```
下一阶段参考历史184：从记录98、scene275/frame18178继续普通时钟恢复、经276/274/420/515/522等原道路，推进鬼屋区域721、记录99/101、捕狗事件ORC44，取得音乐齿轮item523并回学校触发原区域735、ORC43及记录102。依据实际状态推进，不强制历史胜负。
