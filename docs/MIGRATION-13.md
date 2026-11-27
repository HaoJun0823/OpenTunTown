> 批次14：直接ZIP加载、原版像素显示适配及action67支持已加入，见 `MIGRATION-14.md`。

# 批次13：敌方AI行动选择、数量库存与部分道具效果

本ZIP为批次01–13累计源码覆盖包，覆盖原工程根目录前请备份
或建立Git分支。独立HTML另外交付。无原版游戏资源、DOS程序、
光盘、字体、存档或第三方依赖。

## 如何体验

Chrome/Edge打开 OpenTunTown-scene-demo-13.html，选择完整CHS/TunTown
（包含MAPZ.EXE、ORC.EXE、TunTown.EXE及SM/MA配对存档）。
1. 选择入口692，大都市企業。右移两格再按E，实际原版脚本
   触发141战斗。滚动至多角色战斗运行时面板。
   AI复选框默认开启；游标0是SM0的实际保存值。初始化后
   推进，队伍攻击E0并完成，继续推进并点击敌方AI行动。
   会选择尚未支持的捕狗隊員絕招，安全停止且不消耗该次库存。
2. 同一战斗将游标输入4（明确的实验值），重新初始化。
   推进至就绪、点击敌方AI行动，会自动选震撼炸彈，库存2->1，
   伤害33。完成后再推进、敌方AI行动、完成，伤害29，结果码1。
   这是原版数据及部分数值规则构成的实验，不是完整DOS战斗。
3. 入口78手动选战斗1，游标0，默认AI模式。
   每次队伍选第一位仍可参战的敌人，逐次完成，
   得到10次行动、558实验ticks、结果码2。
4. 如需旧版对照，取消勾选AI并重新初始化，才会使用强制普通攻击。
   取消剧情请求清空实验。所有实验仍不提交正式游戏胜负、HP或库存。

## 新增

- src/core/battle/EnemyAI.ts：七槽ID/count、三个选择组、
  原版概率及低HP恢复/撤退选择、随机消费、库存更新。
- PhysicalHit.ts：复用HP数值流程，加入5类限定flags的
  单目标非物理攻击/恢复及效果组；保留旧普通攻击路径。
- BattleRuntime.ts：actEnemy、库存、目标覆盖、共享RNG及安全停止。
- BattleRuntimeLab/BattleLab/main：AI初始化选择、库存和行动追踪。
- tests/enemyAI.test.ts及multiBattleRuntime.test.ts：16个新增测试。
- tools/verify-enemy-ai.mjs：完整真实库存引用扫描及三组
  连续实验、低HP恢复向量与停止事务验证。
- docs/formats/ENEMY_AI.md：对应原版函数证据和限制。

## 验证

- 迁移源码、原始/累计测试严格TypeScript编译通过。
- 156/156 Node test + strict assert适配测试通过（新增16）。
  未执行正式Vitest及原工程Vite完整构建。
- 110不同敌方定义，74非零库存记录，55种ID到ORC行动引用全部
  有效；23条的行动flags符合本次数值子集，不代表所有实际路径支持。
- 实际原版定义及声明基址随机流：入口78/战斗1正常实验结束，
  入口692/战斗141默认游标0正确停止，指定游标4的库存攻击、
  低HP土頭恢复向量、RNG/库存不提交的拒绝路径均验证。
- Chromium：真实141请求、原版AI选择与安全停止、道具扣减、
  击倒、两种结束状态、旧强制普通攻击对照、取消、NPC、旧119
  单次攻击、599→591、DOS部分恢复、Web JSON、交易回归通过；
  无JS异常和HTTP(S)请求。以交付HTML内容注入，不是file://双击。
- 旧原版ORC、装备5组、存档、17交易案例、7702字节随机流、
  场景/脚本扫描和跨场景等全部真实资源回归工具通过。
  424实体引用仍226正常结束、43战斗暂停、146其它停止、9空脚本。
  实验胜负不计为实际剧情完成。
- 无DOS原版实际运行/逐帧/内存对照。

## 未完成

原版完整AI状态机、撤退和延迟动画、群体/状态/MP技能效果、
真实队伍初始化、走位和命中动画、完整战斗调度和结果清理。
仍采用SM队伍投影、串行手动tick及声明基址随机流，实验结果
不写回原版或Web正式剧情。原版地图、过场、音频等亦尚未完整。
下一批优先研究真实请求141遇到的action67/flags80080000h、
特殊角色状态与技能效果，再继续战斗结束恢复和首个可玩剧情闭环。

## 复现
原工程按锁定依赖安装后：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-enemy-ai.mjs "/path/to/CHS/TunTown"
node tools/verify-battle-runtime.mjs "/path/to/CHS/TunTown"
node tools/verify-hits.mjs "/path/to/CHS/TunTown" "/path/to/asm_full.json"
node tools/verify-battles.mjs "/path/to/CHS/TunTown"
node tools/verify-items.mjs "/path/to/CHS/TunTown"
node tools/verify-save.mjs "/path/to/CHS/TunTown"
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
node tools/verify-scene-vm.mjs "/path/to/CHS/TunTown"
```
verify-hits第二个参数可选。参见docs/validation/*-13.json。
