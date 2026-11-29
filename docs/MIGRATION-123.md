# Batch 123：共享物理攻击准备、移动、FA、返回

基线 `8ad661e`。按原普通物理攻击函数簇迁移。沿用此前
正式 phase11/15 事务、实际原槽位、GF、效果池、RNG、
MAPW 草稿与正式战果提交；不增加角色/场景特例。

## 原证据与实现

- 31001 / 356AB：从已选 ORC 动作与攻击列准备 power。
  party mod10 暴击抽取与阈值沿用已验证数值核。提取
  `preparePhysicalAttack`（只修改源、计数器、准备随机
  游标），`resolvePreparedPhysicalHit` 在实际FA入口消费
  已准备power，不重复抽mod10。旧数值路径复用同一准备
  函数，保留旧trace/RNG。暴击设置实际选择标记，FA清
  actionBits bit28；实际暴击variant在资源装备测试见证。
  仍保留现有串行complete对critical counter的边界，
  不声称完整native 32F10时点一致。
- 310CB / 310E7：根据目标槽阵型方向及实际footprint
  计算接近位置。目标方向4时目标BC39减16字节；否则
  加footprintWidth*4。11099低word=100F再加原方向
  displacement -16 / +24。拒绝越行或非法地图offset。
  原phase1从原home及variant4启动；31EC3使用AL/AH
  gate和31F61移动；到达时设置phase2/type20，真实
  actionKind1使用variant3/9，其余使用actionWord低/
  高byte。历史CHNA未种子actionKind0仍为有界默认
  selector，不能当成已完整读写原14BF9。
- 31FBD：清cycle位、31E71 gated GF、3200D消费FA，
  完整返回后设phase3/variant4/type0/target=home。
  326E9 gated回家，33B3F释放实际单体锁、设idle
  variant2、恢复阵型方向并实际draw。`physicalFrame`
  直接解释原phase1/2/3，不构造虚假的CHNA动作脚本。
  共享arrival/return和GF/移动服务也被5A/5B/5D使用。
  单次有界普通动作须有且仅有一个实际FA回调、回到home，
  否则拒绝提交。完整多hit物理、特殊phase21、并发
  31C75/30D6F、真实occupancy与frame pacing未闭合。
- 1CBD9：GF描述符不是固定11个variant。实际hero remap
  有36字节（17 entries）；目录指针顺序与物理顺序不同，
  含零洞。`descriptorDirectory` 从实际目录及最小指针
  边界得到有序distinct descriptors，扩展variant读
  不能穿越下个描述符；验证实际目的GF index。旧<=10
  读保持原有检查，不宣称整个MAPZ descriptor都已证明。
  这解决真实装备action13/20/40的扩展variant阻塞，
  未硬编码actor ID或GF编号。
- `executeOriginalStock` 增加明确includePhysical,
  复用现有真实slot/锁/数值效果bank与正式MAPW事务。
  `scriptedAttack` 和 `scriptedEnemy(true,true)` 走
  native route；AI选择/库存/RNG由原数值owner唯一提交。
  临时失败明确停止，不能退回数值捷径；历史API和UI
  数值模式仍保留。物理source/target状态、效果与RNG
  只提交一次，phase1/11/15历史日志字段phase15保留，
  新phase=1和physical准备/接近/返回证据。完整
  global 2FBC1并非本轮迁移，现有其他actor GF sweep
  和preserved MAPW是有界serial投影。
- 普通物理flags支持仍由既有84000000及原支持的
  physical-status shape决定。action3 phase11 physical
  stock以及action62 phase15 physical normal等非本轮
  普通phase1范围，不隐式改成phase1。五个phase1
  定义中实际有装备/敌方普通引用的1/13/20/40有见证；
  action2未发现常规装备或敌方normal引用，不宣称完成。

## 实际资源验收

- `verify-physical-123.mjs`：真实scene202三CHNA
  requests、明确原成长level8 roster。31原phase1
  动作，23 party/8 enemy，970更新、2550GF帧，
  3/3胜利并提交。实际phase链1->2->3->0，回home、
  正式RNG、MAPW次数和HP/准备/FA数值复核，无旧
  数值动作、无失败。测试使用原成长数据的独立种子，
  不等于自然战役等级或技能可达性。
- `--equipment`：真实MAPZ装备记录按actionId去重，
  通过calculateEquipment产生实际action13/20/40，
  35物理动作(26 party/9 enemy)、1152更新、2950
  GF帧，3/3胜利提交；另1个原stock动作。实际
  action20有一次暴击。上述两组三胜不是6个不同遭遇。
- `verify-native-battle-123.mjs`：47固定原CHNA请求、
  历史相同诊断party/入口seed全部选择新native route，
  131 phase1、16 phase11、5 phase15，0无native
  journal的旧数值动作，19068 GF帧。47/47战果提交
  全为败北后恢复；不宣称47胜利。旧47普通数值回归
  也全部提交。实际自然首战验收另列，不将固定请求
  当成自然通关。
- 777/777 core tests（+5）；准备与FA RNG分离、
  暴击、接近offset及越行、home/lock/实际游标、
  无FA原子停止、extended remap bound测试。
  1021静态依赖0违规。真实phase15 11动作3胜利/
  phase11 67/68引用、持续效果交互通过；71/72独立
  phase15体与历史119多槽见证的边界不变。
- 固定415：344 end /48 battle /21 stopped /2 budget；
  621地图头322 field/295不适用/3 stopped/1 paused；
  packed114 callbacks/37085 instructions。此轮未重跑
  native-scratch/input策略或所有121/122广扫，不能
  宣称其全部重新验证。185分派项仍113 P/6 D CHNA、
  33 P each MAPW。252已知原入口、60直接证据关系
  （非252独立IDA函数）。
- 独立HTML成功，Chromium110基础启动/地图/接触
  回归通过，pageerrors/network均空；新战斗动作
  Node核心验收，未逐帧渲染及浏览器战斗E2E。
  标准Vite缺vite/client，Vitest permission denied，
  使用core回退。无IDA/DOSBox差分、CD音频或完整
  自然战役结局。

## 自然开场额外检查

额外运行从原开场至首战的112自然回放。首次在场景509
旧assert期待 `chnaRestoredLead===undefined` 停止；115
已记录隐藏槽保留直到覆盖/加载，所以新验证器改为验证
原隐藏record、type3、position与path target。第二次已
通过该点，抵达场景202、region reference239，CHNA5
offset29194(0x720A)的0x15位置编辑因当前原path slot
仍分配而被既有守卫明确拒绝：
`Position edit with allocated path needs original repath semantics`。
尚未自然到达首战，不能宣称自然首战新模式通过。该
world edit guard及相关path pool源码本轮没有更改。
这是下一轮优先共享根因，而不是新增剧情/actor特例。

## 后续

优先闭合带已分配原path descriptor的live position
edit（原保留path与目标/占地重新设置语义），恢复完整
自然首战验收。随后推进原31C75/30D6F及真正连续实体
状态与全局帧；当前原动作覆盖不等于全部合法并发时序。
仍需剩余6个仅解码CHNA、原特殊战斗/存档/媒体服务及
完整战役到结局。不要把固定败北请求数量作游戏完成率。

## 复现

```sh
npm run build:core
node tools/verify-physical-123.mjs "$T" "$R/physical-123.json"
node tools/verify-physical-123.mjs "$T" "$R/physical-equipment-123.json" --equipment
node tools/verify-native-battle-123.mjs "$T" "$R/native-fixed-123.json"
node tools/verify-original-native-battle-123.mjs "$CHS" "$R/natural-123.json" # 当前明确停止于世界path position edit
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-formal-123.json"
node tools/verify-phase11-stock-122.mjs "$T" "$R/phase11-stock-123.json"
node tools/verify-phase11-status-122.mjs "$T" "$R/phase11-status-123.json"
node tools/verify-battle-actions-120.mjs "$CHS" "$R/action-bodies-123.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-123.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-123.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-123.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-123.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player123.html"
python tools/verify-engine-browser-110.py "$R/player123.html" /path/to/CHS.zip
```
