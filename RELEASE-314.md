# OpenTunTown Batch314 — 静态地图角色返位修复与 ORC9 原计时回调

## 范围与真实基线
从Batch313自然终点scene81/frame9785恢复，SHA-256 `368bd61bb12bdb3d0e33d9f30fb0f9f31e5aa8b3c8ad2fa95df289547eb353fb`；真实原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。本轮新增生产修复、3个核心回归测试、当前自然路线、只读审计及冻结证据。源码与播放器均为314；依赖锁、原资源和存档格式1不变。直接接续，不重新执行旧107份检查点冷启动链。通过普通方向、指针、合法道具、原AI及原脚本执行；不注入角色、位置、属性、旗标、计时器或战果。自动输入不等于人工正常速度游玩。

## 一、实际发现的生产缺陷与修复
第一次沿原NPC路线出现额外自然ORC36（scene417/ref921 proximity），旧验证策略试图攻击处于nativeExit的敌人，被引擎正确拒绝。保留初始失败报告。修正验证器使用生产`alive`判定，不改变游戏规则。第二次真实获得ORC36和ORC8胜利，但ORC8正式返位候选因`Invalid native battle GF selector`失败，断言要求非空返位不得用回退。保留真实失败报告。
实际原scene417/slot35/actor273，field16=0、field06=0x0101、behavior378、位置5000，无GF cursor；是需要路径返位的静态WSK角色。原EXE @1C76A读取F159，@1C770掩码0x7FFF，@1C779零分支跳至@1CBC8 RET。@2FEF7设phase2及方向，@2FE7D路径推进、@2FE99释放后的GF调用仍遵循该零分支。原版并不要求该角色有GF编号。
- `MapwWorldRuntime.battleReturnGf`为低15位为零的原静态角色使用已验证的live.pose或原packed WSK pose，不编造cursor。
- `projectOriginalEvacuationGf`保留原路径移动/释放与方向，零选择器不进入GF目录、无新帧/声音/游标；只允许明确的phase2静态seed，无显式cursor或动画寄存器。其他GF及路径边界仍严格拒绝。
- 返位阶段draw标签表示实际移动/释放调用边界，不代表静态角色发生图像帧变化。最终恢复仍由原有候选所有权及普通恢复规则验证，不提交无关角色或路径银行。
- 两处生产文件、两个测试文件实际更新，新增3项测试（含0/0x8000、拒绝非法静态seed及真实packed投影/compound路径测试）。初始新增合成测试错误使用fixture不支持的WSK，修正为有效packed WSK；最终全部通过。
- 在修正的核心上从完整冻结种子重跑，前置scene417/after-546存档与旧失败尝试逐字节一致，ORC36/8全部行动记录、战斗数值和奖励相同，唯此前失败的返位现在实际候选应用。ORC8 evacuate slot35，33阶段/33帧，正式恢复20步。无按scene、actor、剧情ID绕过。
- 原版指令只读核对新增8个字节窗口，包括零GF、返位、phase11及HP提交与计时器。同步更新52处原台账源行锚点，不改变185项partial语义覆盖分级。

## 二、真实主线
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| orc8 | 9785 | 417 | 9994 | 242 | 35 | 3 |
| road20 | 9994 | 78 | 10075 | 97 | 16 | 3 |
| orc20 | 10075 | 78 | 10120 | 50 | 6 | 1 |
| road9 | 10120 | 412 | 10180 | 75 | 18 | 3 |
| orc9 | 10180 | 412 | 10242 | 66 | 5 | 1 |

累计530次普通输入/等待调用，80条完成脚本，457普通地图帧差。调用数与地图帧不同。
经417、原actor546/ref121及652/ref132，途中实际ORC36与剧情ORC8；flag557提交，临时队员按剧情离队。门户414/78，actor473/ref130触发ORC20，flag553/551提交。经80/412，actor467/ref133触发ORC9及原计时回调，最终记录91。不同于历史176的旧路径、旧战斗数值，本轮保留真实新增遭遇战及最终状态。

| ORC | 行动 | 主战斗帧 | 幸存 | 金钱 | 经验 | CP | 返位阶段 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 36 | 48 | 1420 | 4 | 102 | 40 | 7 | 0 |
| 8 | 53 | 1383 | 5 | 104 | 48 | 0 | 33 |
| 20 | 58 | 2374 | 3 | 105 | 61 | 6 | 46 |
| 9 | 94 | 3038 | 4 | 140 | 91 | 0 | 20 |

四胜253行动/8215主战斗帧，451金钱/240总经验/13 CP。各一次真实正式恢复确认、20步后续恢复，共80步；ORC8/20/9真实非空返位候选应用（slots35/30/57），ORC36无返位角色。四场恢复步访问、分派、位移、绘图、声音均0，RNG在各自20步中不变，不能称为实际活跃MAPW扫描。ORC20角色562战斗结束HP0，后续普通地图进程中恢复6HP；最终四名正式成员全部存活，满HP/MP。

## 三、phase11与HP提交
253次行动逐次记录（152普通攻击、82敌方行动、19绷带使用）。19次合法item331 phase11临时对象分配/一次命中/释放，库存39→20。实际返回治疗命中量合计635，选择时HP与动作后HP差合计619；4次二者不同，不能把选择时HP当作命中时数值。保留所有行及差值供核对，不断言逐次差异原因或重新复现历史176旧HP carrier错误。ORC20实际两次phase11治疗正常完成。静态原字节@32239..3226C证实flag8条件下pending 12039复制至11D19/12359，清flag并清计时字段；@330D1..3312B原临时库存输入。当前旧176的live caster一致性保护未被更改。

## 四、ORC9真实原计时回调
原request `{"counter":600,"reference":1013}`，无诊断计时器/寄存器种子，生产serial-host。主扫描599触发，计数器从600正常递减至2保持，进入mode3，currentOffset=8（物理slot2），dispatch来自真实serial-host slot28/phase1；未知原saved dword仍null，不伪造。
72次实际host callback推进中主扫描恒599，存档不可用；累计123现场命令/68内部帧。正常结束计数器0、引用1013保留、mode1及原未知值恢复、suspended=false，随后真实战斗继续至3038扫描、94行动并胜利。该证据属于serial-host，不证明DOS硬件/并行时间完全一致。原@30292 DEC 901B/@302A5 INC、@30318选择物理槽、@30328原回调调用均重新核对。
## 五、最终自然存档
scene412(158,28)、frame10242、RNG5092、记录91、区域会话324、1401元、122CP、20绷带、道具124×1，物品125已不在最终库存；强化伞155。四人满血满魔：
| 角色 | Lv | HP | MP |
|---|---:|---|---|
| 大米435 | 12 | 68/68 | 26/26 |
| 562 | 9 | 55/55 | 16/16 |
| 三剑客563 | 11 | 65/65 | 20/20 |
| 乐乐1 | 12 | 80/80 | 37/37 |
技能表实际新增562技能148、乐乐技能12。存档SHA-256 `ec2f24c108badd7aa7e00c1821e6c4c6d5fcec6d9a18c583ffab9330c4c595fa`，另行交付。

## 六、实际回归与限制
- 核心编译成功、1321/1321离线核心测试、15/15原台账测试；架构1361导入零违规（临时本机TypeScript5.8.3而非锁定版本）；原EXE台账审计通过，完整IDA导出仍不可用。
- 修正后的完整5阶段从同一冻结seed独立实际重复执行，5报告/11检查点全部字节一致。错误种子/非空输出/篡改检查点实际拒绝。11检查点分别两次回载且各8普通帧对照（88），实际Chromium导入用户CHS.zip并对ORC8、20、9后三份检查点重复导入/实际下载字节一致/暂停稳定；页面错误0、外部网络请求0。没有在浏览器真实重打整条战斗路线。
- 两次独立Build314生成字节一致，SHA-256 `3cf767f4dc7cdd36d9e39f337f045a64aee52bd5759b744309b48d82fc9cd960`，与Build307不同。
- 标准typecheck/Vite build仍缺vite/client（退出2），Vitest不可执行（127）。604项全量发行合同、393项历史冷启动闭包、189历史检查点、DOS差分、双盘BIN、移动真机、完整自然通关仍未闭合。遗留mode1 BF59/AA01、活动快速路径及0x1F嵌套剧情所有权未新闭合。未复跑全量固定战斗。原商业资源、生成存档、编译缓存和依赖目录不打入源码。
## 七、复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-314.mjs <TunTown目录> validation-runs/current314 <Batch313-natural-checkpoint.json>
node tools/verify-natural-current-314.mjs validation-runs/current314
node tools/audit-timed-native-314.mjs <TunTown.EXE> native314.json
node tools/audit-natural-combat-314.mjs <TunTown目录> validation-runs/current314 docs/release-evidence/314/baseline-return-failure.json combat314.json
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current314 reload314.json docs/validation/natural-current-continuation-314.json
npm run build:player -- OpenTunTown-Batch314-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch314-player.html <CHS.zip> validation-runs/current314 browser314.json docs/release-evidence/314/browser-index.json
```
下一阶段从scene412/frame10242通过原门户420，继续region134的ORC21及结果期跟随者field12编辑、inverse party swap和剧情离队。
