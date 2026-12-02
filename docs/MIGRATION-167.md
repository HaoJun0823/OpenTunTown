# Batch 167 — 最终战 TS 返回、成长零值与受保护敌人

## 范围与原生证据
Batch166 完整源码与原 CHS。最后自然进度仍163/306/frame6638。
真实原场景893（header169798，160×30，actor6000 slot17，原位置17232
与ORC62一致）是本次独立诊断地图。没有构造剧情演员或指定战果。

- TS：1FAC9..1FB51解析0x5354，1FAF0置2358，仍走普通2F2C0；
  34587/3465E调用28CBD，其28DAE进入14EFA；14F52检查、
  14F5F清标记，跳过14F71..14FB6两组音乐列重载。
  正式VM取消TS入口限制，保留request.special为本次事务一次性恢复策略。
  48/25在普通恢复同步地图current/saved两组及configure事件；
  TS保留当前与保存配置，不发重载事件。46不提前修改音乐。
  70与1F共享恢复接口；旧兼容入口不放开未知分支。
- 成长：34385..343AA在0/6停止，成长项6不写，0可以写。
  独立insertGrowthSkillSlot接受成长0；显式习得仍拒绝0/6，
  行容量校验不放松。原63奖励600经验从1升19时遇到10/13级
  两个0项，修复后完成真实46/48；技能栏有效前缀9,10,15,12,14,17。
- 敌人：2FAE9..2FB4B的胜利分支在2FB10检查67499&4000，
  2FB20检查type18h，2FB2D/37只隐藏不受保护的记录。
  复用BattleSettlement.type3OnVictory，许可已确认0x4000而仍拒绝
  0x1000/0x2000。受保护记录保留其入场地图状态，
  原62的该列为0xC069；完整原62胜利及特殊活体列尚未验收。

## 原资源诊断
- CHNA15/50739实际2A与50761/1F TS63；增强主角HP12000、
  attack4001，不修改敌人或结果。77主扫描，两次原phase1动作，
  结算100钱、600经验、10创意点；50769/46与50771/48完成，
  两组音乐列保持一致且无返回重配请求。战后实际对话后，
  50883/52因原slot190 raw origin超出地图停止。完整胜利事务
  未提交，不能称作自然通关。
- 同一入口初始属性败北，54主扫描、一次phase1动作；
  55390等待后原47/25恢复，最终55582/@@，回到field并提交。
- 62从50205前奏到50215/1C停止：GF35139原F6/F5需要地图
  tint owner。直接进入50243的1F TS仅用于诊断另一个独立阻塞：
  ORC62 normalAction62，flags84080000, phase15, basePower0，
  非当前普通物理攻击子集。不绕开该保护。
- 静态图表明15章原62与63及后续结局关系；未恢复缺少的自然
  转移演员（26/566/543/600等），不伪造原slot190状态。
  下一步迁移地图F6/F5、原area physical phase15、自然队伍上下文。

## 验收
978/978离线核心（新增3个测试：TS四分支、成长0、受保护敌人）。
47/47固定战斗完整回归；11地图checkpoint，23非法拒绝。
1205架构依赖零违规。185分派/401原登记入口/225依赖/1313 IDA审计。
独立HTML构建成功。185P/0D不变，未重跑全部胜利样本与结局，
未做完整浏览器/DOS差分、标准Vite/Vitest。原商业素材及存档不发行。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-final-battles-167.mjs "$T" "$R/boss62.json" 50205
node tools/verify-final-battles-167.mjs "$T" "$R/boss62-body.json" 50243
node tools/verify-final-battles-167.mjs "$T" "$R/boss63.json" 50739
node tools/verify-final-battles-167.mjs "$T" "$R/boss63-defeat.json" 50739 --defeat
node tools/verify-native-battle-123.mjs "$T" "$R/fixed.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/save.json"
npm run build:player -- "$R/player167.html"
```
诊断脚本记录真实停止与结果，不将退出码0视为全部通过。
报告 `docs/validation/finale-battles-167.json`。
