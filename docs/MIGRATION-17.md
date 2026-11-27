> 批次18：真实区域链指向场景200/498，原保存场景498的战斗1已可提交；78为旧人工绑定，详见 `MIGRATION-18.md`。

# 批次17：首个可保存的 Web 胜利实验

累计01–17源码覆盖包；备份原工程后覆盖。独立HTML另行交付。
不包含原版EXE/LSK/存档/音频/字体。原版正版资源仍由玩家本地选择。

## 使用

1. 打开 OpenTunTown-scene-demo-17.html，选择原版TunTown文件夹
   或包含原版安装的CHS.zip。
2. 选择入口78「決鬥街」，点击「入口78 · 可保存胜利实验」。
   旧「不保存预览」仍保留。需要真实原版配对存档、ORC和随机流。
3. 多角色运行时保持原版AI及原始游标0。初始化、推进到就绪，
   对第一个存活敌人使用普通攻击或执行敌方AI，完成每次行动。
   已验证向量10次行动、结果2。
4. 点击「继续原版战后剧情」，继续三个原版对白至@@。
   已提交 Web 队伍状态显示创意点3、RNG156、经验和剩余HP。
5. 导出Web JSON，重新打开引擎并加载相同原版资源，导入JSON。
   可切换入口692自然触发141，并用已提交队伍状态初始化实验。
   141及其他战斗目前不支持继续正式提交。

## 实现

- src/core/battle/WebBattleProgress.ts：独立、可验证的队伍状态；
  受限胜利结算，成长数值写入及装备重算。
- DosSave.ts：原版MP与创意点字段。
- BattleRuntime.ts / BattleSettlement.ts：保留实际入场随机游标。
- SceneWorld.ts：战斗入口基线恢复、敌方类型3、主角动作23。
- ScriptVM.ts：验证后在48暂存恢复/奖励，继续真实后续2A/0B/@@，
  只在指定终止位置提交。其他结果仍安全预览。
- WebCheckpoint.ts：V1兼容及V2战斗状态。
- 浏览器宿主：明确的可保存实验入口、已提交队伍状态显示、
  检查资源/队伍兼容性、下一战斗继承状态、重复提交保护。
- 类型3默认不绘制，剧情显式动作仍可预览。
- 测试、工具及说明见 WEB_BATTLE_PROGRESS.md / validation/*-17.json。

## 验证结果

201/201累计Node test+strict assert适配测试通过（新增7项）。
严格TypeScript编译通过，16个真实资源验证/扫描工具通过。
指定424条初始实体引用的路径扫描仍289结束、43战斗暂停、
83其他停止、9空脚本；本批提高可保存状态能力，不增加该统计。
最终HTML以两个独立Chromium页面验证真实ZIP、胜利提交、导出、
重载导入、拒绝错误来源、第二战斗继承状态及取消、V1兼容、
DOS部分恢复、NPC对话、跨场景及交易。
最终测试0 JS异常、0 HTTP(S)请求；未执行正式Vitest、完整Vite
构建、DOS实战逐帧对照、操作系统本地双击、Safari/Firefox或真机测试。
第一轮测试重复注入同一文档超时，改用全新页面后通过。
所有源文件与测试均为独立重实现，不写回原版文件。

## 后续

扩大可提交结算范围，完成自然触发链、真实队伍状态（技能学习/
复苏/异常状态/装备修改）、胜败完整恢复；随后推进原版战斗
动画与实际输入、音频、跨平台兼容性。当前仅一个已验证胜利
可保存，不宣称已经支持完整章节或任意战斗。

## 复现

```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-web-victory.mjs "/path/to/CHS/TunTown"
node tools/verify-settlement.mjs "/path/to/CHS/TunTown"
node tools/verify-restore-transfer.mjs "/path/to/CHS/TunTown"
```
