# OpenTunTown Batch318 — ORC27/28、真实急救箱战斗使用及结果期GF方向刷新

## 1. 范围
从Batch317真实冻结检查点scene519/frame11923/记录94继续。种子SHA-256 `388172aa497cf37d6d9d9b977f7c8366d985640319aa6562e911ce3fefbdc30e`，原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。本轮新增自然续行驱动、只读结果方向观察、原MAPZ直接GF序列核对、实际battle-entry/restore边界审计与冻结账本。生产src/、已有tests/、HTML模板、依赖锁及存档格式1未变；源码基线318，播放器仍Build314。直接接续真实检查点，未重新执行新游戏冷启动全链。所有移动、原区域触发、指针交互、战斗和提交均使用当前生产接口，未注入旗标、角色、位置、道具、数值或战果。自动输入/快速确认不等于人工正常速度游玩。

## 2. 实际自然续行
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| orc27 | 11923 | 519 | 12036 | 117 | 4 | 1 |
| road518 | 12036 | 518 | 12094 | 70 | 12 | 2 |
| orc28 | 12094 | 518 | 12095 | 1 | 1 | 1 |

累计188普通输入/等待调用、17条完成脚本、172普通地图帧差、4检查点标签（3种不同字节状态）。原scene519区域1226触发特殊ORC27（returnScript41871），8对白、169等待、1战斗。胜利后正常通过原门户518。scene518实际可见指针命中actor652/ref437，18对白、27等待、1战斗，原特殊ORC28（returnScript10528）。原剧情提交后稳定存档scene518(166,28)/frame12095，记录94保留。

## 3. 实际战斗与恢复
| ORC | 行动 | 主扫描帧 | 幸存者 | 金钱 | 总XP | CP |
|---|---:|---:|---:|---:|---:|---:|
| 27 | 46 | 1020 | 5 | 108 | 74 | 10 |
| 28 | 42 | 1506 | 4 | 105 | 22 | 3 |

2胜、88行动、2526主扫描帧、213金钱、96总XP、13CP。58普通攻击、25敌方行动、5治疗道具（80 damage、5 heal、3 miss）。ORC27临时角色558加入战斗，五人存活；ORC28四人存活。两次正式恢复确认各20次后续更新，共40步；无撤离槽，访问/分派/位移/绘制/声音为0，RNG在恢复扫描中不变。实际空扫描，不宣称新增活跃返位回调证据。当前结果不强求历史180的行动和经验数。

本轮输入策略优先对符合低HP条件的成员每场使用一次真实已拥有急救箱351；随后普通绷带331，非强制制造效果。实际治疗：
| 战斗 | 原道具/动作 | 目标HP前→后 | 恢复 | 库存前→后 |
|---|---|---|---:|---|
| 27 | 351 / 45 | 34→66 | 32 | 10→9 |
| 28 | 351 / 45 | 26→58 | 32 | 9→8 |
| 28 | 331 / 21 | 32→65 | 33 | 49→48 |
| 28 | 331 / 21 | 24→59 | 35 | 48→47 |
| 28 | 331 / 21 | 35→66 | 31 | 47→46 |

全部5次phase11实际单次命中、合法消费、临时对象释放；累计返回治疗量与HP差同为163。其中两次急救箱共64HP。此为真实自然主线的战斗道具使用，区别于Batch317的独立场外测试。

## 4. 结果期方向GF真实观察
`audit-natural-direction-318.mjs`核对实际EXE SHA及四个最小原代码窗口（只记录地址/哈希）。@1F7BC mask 0x7FFF；@1F86F写原B5F9方向，@1F876调用1C756；@1C77F..1C79B比较B919，方向改变时清EE39并保存新方向。本轮并非再次迁移函数全部语义。
- scene519/ref1226原静态图resolved chapter12/start40015、742节点，实际ORC27指令chapter12/41313；原图另含未触发ORC60分支。
- scene518/ref437原静态图chapter4/start8708、169节点；ORC28指令9934，结果期CHNA 0x15在10208，操作数[0x8000,0x800A,652,4]，随后0x48在10330。
- 实际`resultActorDirection`调用一次。角色652、物理槽41、type0、phase0，HP0/220但结果演员仍驻留；动画1254/variant0，方向6→4。返回1帧、0声音；方向变化前后整个战斗数值snapshot深比较一致，地图frame12094保持，检查点不可用。实际`battle-result-direction`事件与原source指令对应，不是伪造帧。
- 直接读取原MAPZ.EXE的DOMO数据（原资源哈希`d289b355a013410c07597eb064f3cbe706bf30077e3eba52eb333ddc66822e39`），独立解表：目录24、描述符14488，非remap，方向6的FD+完整几何记录37526..37538、方向4的37512..37524，二者后接FFFF。
| 字段 | 修改前 | 修改后 |
|---|---:|---:|
| 方向 | 6 | 4 |
| 原GF序列入口 | 37526 | 37512 |
| 下一偏移 | 37538 | 37524 |
| spriteId | 1023 | 1023 |
| frameWord | 32768 | 0 |
| flipX | true | false |
| offsetX | -17 | -22 |
| offsetY | -21 | -21 |
| footprint | 4×1 | 4×1 |
逐字段比较实际前后native frame、游标、返回图像与独立原字节直接解释，一致。独立解释器仅针对本次观测的直接GF描述符，不宣称同方向推进、复杂remap、其他控制指令或原DOS渲染时钟重新验证完成。

## 5. 精确恢复边界与失败诊断
最初新增的一条审计断言错误地将早于NPC交互的稳定地图记录方向4与最终恢复方向6比较，实际被拒绝。未发生游戏错误；记录`boundary-assumption-diagnostic.json`。为了确认真正的恢复所有权，`audit-natural-direction-boundary-318.mjs`从冻结scene518-ready另行执行原互动，临时只读观察实际`beginBattle`前displayWorld和`resultMapRestored`等待边界，原生产函数各只调用一次，并在finally还原包装。
| 字段 | NPC交互前 | 真实战斗入口 | 结果期活跃GF | 正式地图恢复 |
|---|---:|---:|---:|---:|
| 方向 | 4 | 6 | 4 | 6 |
| 原动画 | 1156 | 34059 | 1254 | 34059 |
| type | 0 | 0 | 0 | 3 |
战前原剧情已改动方向及姿态；flags0（无mask2保留）的652在地图正式恢复边界相比真实战斗入口只改变type0→3，其余记录的方向/行为/动画/frameWord/flags不变。结果期临时GF不泄漏至packed地图。恢复边界检查点不可用；之后普通CHNA提交并稳定导出。单独边界重放报告及最终检查点与冻结原运行逐字节一致。精确边界报告的唯一差异断言已实际核对，未改变生产逻辑。

## 6. 最新真实自然存档
scene518(166,28)、frame12095、RNG5964、记录94、区域会话324、2148元、110CP、46绷带、8急救箱、124×1及155×1；装备155/218/6/6/0。研究组0保持stage4。
| 角色 | Lv | HP | MP |
|---|---:|---:|---:|
| 大米435 | 15 | 44/80 | 32/32 |
| 土头562 | 11 | 40/65 | 18/18 |
| 迅猛龙553 | 12 | 68/68 | 20/20 |
| 乐乐1 | 14 | 90/90 | 44/44 |
检查点SHA-256 `be8c53c3f1230f8fcf5d8e8ff0cd8466d3785e648654a3571259cebe36957c98`。单独交付，使用匹配的用户原资源。未强行补满HP。

## 7. 实际回归与限制
- 完整3阶段从相同冻结种子独立重放，3报告/4检查点逐字节一致。独立ORC28边界重放另一次一致。错误种子、非空输出目录、篡改检查点实际拒绝。
- 4检查点两次核心回载，初始RGBA、事件及每份8普通帧逐帧导出一致，共32帧比较。实际Chromium导入原CHS.zip，ORC27、scene518-ready、ORC28三份检查点导入/下载/暂停稳定，页面错误0、外部网络请求0；未在浏览器重打战斗或完整结果演出。
- 核心TypeScript编译成功、1321/1321离线测试、15/15台账测试、实际EXE台账审计成功；架构1361导入零违规。使用临时本机TypeScript5.8.3（非锁定5.9.x），标准typecheck/Vite build缺vite/client退出2，Vitest不可执行退出127。
- 两次独立HTML构建与Build314逐字节一致，SHA-256 `3cf767f4dc7cdd36d9e39f337f045a64aee52bd5759b744309b48d82fc9cd960`。新增审计工具而非生产引擎补丁，没有为版本标号重建无实际变更的运行时代码。
- 185原分派仍partial、完整IDA导出不可用。604项全量发行合同、393历史冷启动闭包、189历史检查点、原DOS实机差分、双盘BIN及移动真机、完整自然通关未重新验收或完成。遗留mode1 BF59/AA01、活动快速路径及0x1F嵌套剧情所有权未新闭合。原商业资源、生成检查点、编译缓存及依赖目录不进源码包。

## 8. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-318.mjs <TunTown目录> validation-runs/current318 <Batch317-natural-checkpoint.json>
node tools/verify-natural-current-318.mjs validation-runs/current318
node tools/audit-natural-direction-318.mjs <TunTown目录> validation-runs/current318 direction318.json
node tools/audit-natural-direction-boundary-318.mjs <TunTown目录> validation-runs/current318 validation-runs/direction-boundary318
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current318 reload318.json docs/validation/natural-current-continuation-318.json
npm run build:player -- OpenTunTown-Batch318-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch318-player.html <CHS.zip> validation-runs/current318 browser318.json docs/release-evidence/318/browser-index.json
```
下一阶段从scene518/frame12095继续actor542/ref438→CHNA1108，ORC25/ORC29及第二次北区战役结束，重点核对真实非战斗地图角色392的结果期type/GF/path所有权、独立帧延迟与后续电影、记录127/128及场景156的稳定提交（历史181的通用实现）。
