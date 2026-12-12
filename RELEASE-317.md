# OpenTunTown Batch317 — 猫王追击、原PDA制造与累计历史独立性

## 1. 范围与真实基线
从Batch316真实自然检查点scene154/frame11502/记录94继续。种子SHA-256 `996bf720ed00284579812a2153656c654157b8a1826f0d9e2d2e4b188e4cc453`；原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。本轮新增当前自然驱动、原PDA及急救箱的实际交易专项审计、冻结账本、报告和可重放入口。生产src/、原有tests/、HTML模板、依赖锁及存档格式1未变；源码基线317，播放器仍Build314。直接接续冻结种子，未重跑旧自然冷启动链。所有实际移动、可见指针、碰撞、战斗行动、PDA菜单均使用当前生产接口，不注入剧情旗标、属性、位置、道具或战果。自动输入/快速确认不等于人工正常速度游玩。

## 2. 当前自然续行
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| orc23 | 11502 | 154 | 11511 | 17 | 9 | 1 |
| road521 | 11511 | 521 | 11684 | 347 | 176 | 2 |
| contact | 11684 | 523 | 11746 | 72 | 10 | 2 |
| orc24 | 11746 | 524 | 11870 | 137 | 14 | 2 |
| prayer | 11870 | 519 | 11878 | 10 | 2 | 2 |
| pda | 11878 | 519 | 11878 | 0 | 0 | 1 |
| clue | 11878 | 519 | 11923 | 49 | 5 | 1 |

632普通输入/等待调用、216条完成脚本、421普通地图帧差，11检查点标签（9种不同状态）。实际actor545指针/ref429，ORC23；正常往521道路中触发ORC39，导航预算为1000次搜索上限（未改变核心碰撞或条件），第一次实际路线即成功。经523普通碰撞337/ref430，8对白20等待；经524实际指针8000/ref433，40对白237等待，ORC24；519原场景菜单交易后与8000/ref435继续对白6次等待51次。白天路线无第四场战斗，未触发静态图中可能出现的ORC26。记录94保留。

## 3. 战斗与原恢复
| ORC | 行动 | 主战斗扫描 | 幸存 | 金钱 | 总XP | CP |
|---|---:|---:|---:|---:|---:|---:|
| 23 | 45 | 1212 | 5 | 108 | 77 | 7 |
| 39 | 24 | 719 | 4 | 82 | 58 | 6 |
| 24 | 111 | 3254 | 4 | 238 | 98 | 10 |

3胜、180行动、5185主战斗扫描，428金钱/233经验/23CP。实际106普通攻击、58敌方行动、16治疗道具（149 damage、16 heal、14 miss、1 noop）。16次phase11绷带治疗均单次命中、合法消耗、释放临时对象，库存16→0；治疗结果量544HP，选择时至动作结束HP净增541，两次存在差值，保留原始记录，不擅自认定差值根因。ORC23临时角色560参与战斗，后续四名正式成员全部存活。三次正式恢复确认，各20次后续更新，共60步；均无撤离槽、访问/分派/位移/绘制/声音为0，RNG不变，因此是实际空扫描而非新验证的活动MAPW回调。不同于历史179的实际行动与幸存数，本轮不强求旧结果。

真实原CHNA静态图：
- scene154/ref429，chapter4/8676，408节点，实际ORC23原调用chapter13/10936。
- scene523/ref430，chapter4/8680，103节点。
- scene524/ref433，chapter4/8692，477节点，实际ORC24原调用chapter13/13740。
- scene519/ref435，chapter4/8700，154节点，含未实际触发ORC26的静态分支。
原图静态可达不等于全分支实际执行。

## 4. PDA 真实交易与重复制造
原EXE @277FB窗口重新核对：原指令test [EBX+1E0F5]，对应原生产位集；@27807检查价格bit15，@27817将价格临时寄存器3316清零，@27821跳至27882，跳过首次材料路径。既有 `PdaDevelopmentCatalog` 的累计repeat uint32审计元数据不是原DOS的历史计数，库存仍99。原group0成本[1,3,20,35,85,105]，row2=331繃帶、stage1、价格原字0x80C8，row9=351急救箱、stage4、原价格字0x8100；两者首次材料为空，重复费为0。

在scene519/frame11878通过普通菜单完成6次交易：
| 操作 | 数量或CP | 结果 |
|---|---:|---|
| group0研究 | 3 CP | stage1→2 |
| group0研究 | 20 CP | stage2→3 |
| group0研究 | 35 CP | stage3→4 |
| 制造row2 | 29 | 重复计数70→99，库存0→29，费用0 |
| 制造row9 | 10 | 首件256，余9件免费，库存0→10 |
| 制造row2 | 20 | 重复计数99→119，库存29→49，费用0 |

CP155→97，金钱2191→1935，原地图帧11878及RNG4732不变。原始实际报告保存每次menu before/after和完整返回值。`audit-natural-pda-317.mjs`绑定冻结账本、真实前后检查点、原EXE和原产品定义。累计超过99真实成功，且不存在实际库存超过99。

从已冻结的真实制造后存档创建独立临时分支（不进入主线）：
1. 尝试制造51绷带（库存49+51=100），完整批次拒绝，菜单投影和关闭后存档字节不变。
2. 正常制造50，库存准确达到99，累计重复次数119→169，金钱、CP、地图帧和RNG均不变；重新导入/导出字节一致。
3. 再制造1被拒绝，完整已满库存检查点字节不变。
三个操作使用真实菜单，不修改或构造特殊存档。原始冻结主线仍库存49、重复计数119。现代批量操作的原子性边界不等于证明原DOS菜单可一次制造99。

## 5. 独立急救箱实用测试
从最终scene519/frame11923主线存档另行恢复，普通菜单选择真实物品351。原数据action45、flags=0xE2100000、basePower30、单目标HP；实际两次原教学wait后选择乐乐slot4，RNG4732经一次draw到4736，remainder7，治疗38HP（46→84/85），库存10→9。原菜单frame11923、钱、CP、研究和生产记录不变，分支存档可字节一致回载。`audit-natural-first-aid-317.mjs`保存实际offer/receipt/哈希。未把这次使用写入主线，也未宣称急救箱战斗使用已验证。主线仍10个急救箱，乐乐46HP。

## 6. 最新真实主线存档
scene519(47,11)、frame11923、RNG4732、记录94、区域会话324、1935元、97CP、49绷带、10急救箱，124×1及155×1，装备155/218/6/6/0；group0 stage4，重复记录row2=119、row9=9。
| 角色 | Lv | HP | MP |
|---|---:|---:|---:|
| 大米435 | 14 | 76/76 | 30/30 |
| 土头562 | 11 | 65/65 | 18/18 |
| 迅猛龙553 | 11 | 65/65 | 18/18 |
| 乐乐1 | 13 | 46/85 | 40/40 |
检查点SHA-256 `388172aa497cf37d6d9d9b977f7c8366d985640319aa6562e911ce3fefbdc30e`。单独交付，仅适用于匹配的原版资源。

## 7. 实际回归与限制
- 完整7阶段从冻结种子独立重跑，7报告/11检查点逐字节一致。错误种子、非空目录、篡改检查点实际拒绝。
- 11检查点两次核心回载，初始RGBA/事件和各8普通帧对照一致（88帧）。实际Chromium导入原CHS.zip并对ORC23、ORC24、制造后、最终线索四份检查点导入/实际下载/暂停稳定；页面错误0、外部网络请求0。未在浏览器实际重打战斗或操作PDA。
- 核心编译成功、1321/1321离线核心测试、15/15原台账测试、真实EXE台账审计通过；架构1361导入零违规。本机临时TypeScript5.8.3非锁定版本；标准typecheck及Vite build缺vite/client（退出2），Vitest不可执行（127）。
- 两次独立HTML构建与Build314字节一致，SHA-256 `3cf767f4dc7cdd36d9e39f337f045a64aee52bd5759b744309b48d82fc9cd960`。未发现需修改生产引擎的新缺陷，不为验证器升级伪造新播放器版本。
- 185原分派仍partial，完整IDA导出不可用。604项全量发行合同、393历史冷启动闭包、189历史检查点、DOS实机差分、双盘BIN、移动真机、完整自然通关未重新验收或完成。遗留mode1 BF59/AA01、活动快速路径、0x1F嵌套剧情所有权未新闭合。原商业资源、生成检查点、编译缓存及依赖目录不进源码。

## 8. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-317.mjs <TunTown目录> validation-runs/current317 <Batch316-natural-checkpoint.json>
node tools/verify-natural-current-317.mjs validation-runs/current317
node tools/audit-natural-pda-317.mjs <TunTown目录> validation-runs/current317 pda317.json
node tools/audit-natural-first-aid-317.mjs <TunTown目录> validation-runs/current317 first-aid317.json
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current317 reload317.json docs/validation/natural-current-continuation-317.json
npm run build:player -- OpenTunTown-Batch317-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch317-player.html <CHS.zip> validation-runs/current317 browser317.json docs/release-evidence/317/browser-index.json
```
下一阶段从scene519/frame11923继续原region1226 ORC27、portal518、actor652/ref437 ORC28，重点核对结果期敌方方向字段写入与GF刷新所有权（历史180的通用修复）。
