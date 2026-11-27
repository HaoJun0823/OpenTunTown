> 批次16：已打通战斗1胜利脚本中的0x56，新增原版WAV音效及独立恢复区验证，见 `MIGRATION-16.md`。

# 批次15：战后结算、角色成长表与真实结果脚本预览

本ZIP为批次01–15累计源码覆盖包；覆盖前请备份或建立Git分支。
独立HTML单独交付，不包含原版游戏资产、DOS程序或第三方依赖。
仍是部分原版规则实验引擎，需玩家自己合法拥有的原版游戏数据。

## 本批新增

- src/core/battle/GrowthCatalog.ts：ORC第二目录34个ID、
  24个共享/独立表、561条16字节成长记录及属性增量投影。
- src/core/battle/BattleSettlement.ts：逆交换五槽、存活人数、
  赏金/经验/创意点、敌方HP恢复与类型3清理候选。
- BattleRuntime.ts/BattleCatalog.ts：从实际完成的战斗生成
  结算投影，按需读取真实成长表。
- ChapterScripts.ts/ScriptVM.ts：识别0x46/48/47/25，
  在真实当前0x1F事件上接续原结果脚本；全事务previewOnly，
  未迁移的地图恢复指令处安全停止。
- ScriptLab.ts/BattleRuntimeLab.ts：战后报告、仅当前剧情
  实验可接续、结果预览撤销而不提交。
- tests/battleSettlement.test.ts、tests/sceneRuntime.test.ts：
  14项新增测试。
- tools/verify-settlement.mjs：真实资源两组结算、脚本续执行
  与成长向量复现。
- docs/formats/BATTLE_SETTLEMENT.md：原版函数、字段和边界。

## 如何体验

Chrome/Edge打开 OpenTunTown-scene-demo-15.html。
选择原版TunTown目录，或用户自己的CHS.zip（无需解压）。

真实战败分支：
入口692→右移两格→E→战斗141。
多角色战斗运行时保持AI模式、原始游标0，初始化，
依次推进就绪、选择队伍普通攻击或执行敌方AI，
每次完成行动/提交HP。4次行动后结果码1。
点击“执行战后剧情分支预览（不保存）”，实际到CHNAG
+0D82/+0D84，预览0x47并在0x25恢复边界安全停止，
暂存状态撤销。不会提交实际战败的队员、地图或金钱。

胜利奖励实验：
入口78手动选战斗1，原始游标0、AI模式，初始化。
10次行动后结果2；赏金20、总经验4、每人经验2、创意点3。
当前手动选择战斗无绑定剧情请求，预览按钮禁用。
Node工具另在明确指定的CHNA2原始偏移384Ah验证真实
1F成功分支、原对白及后续0x56停止；不声称自然触发已打通。

## 验证结果

累计180/180 Node test + strict assert适配测试通过。
迁移源码及累计测试严格TypeScript编译通过。
13个真实资源验证/扫描工具通过（包括本批新增工具）。
Chromium实测原ZIP加载、141战斗结果预览、撤销、战斗1
奖励与无关脚本隔离、普通NPC提交、599→591跨场景、
DOS部分恢复、Web存档导入/导出、商店交易均通过；
无JS异常及HTTP(S)请求。以交付HTML内容注入，
没有实际操作系统file://、移动真机或多浏览器验证。
正式Vitest及完整Vite构建、DOS实战对照尚待完成。
424个实体脚本引用仍226正常结束、43战斗暂停、
146其它停止、9空脚本；预览不计入剧情完成。

## 下一步

继续逆向@34587的保存/重载覆盖区与实体清理，建立
可提交的战后队伍、成长、地图及剧情状态事务；
同时解决真实CHNA2胜利分支0x56（原版后续动作）。
当前多数战斗仍有特殊绑定状态、技能或时序未迁移，
不能宣称完整战斗或真正可玩章节已经完成。
最终仍以独立引擎、正版数据本地加载和跨平台稳定运行为目标。

## 复现
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-settlement.mjs "/path/to/CHS/TunTown"
node tools/verify-enemy-ai.mjs "/path/to/CHS/TunTown"
node tools/verify-battle-runtime.mjs "/path/to/CHS/TunTown"
node tools/verify-install-zip.mjs "/path/to/CHS.zip" "/path/to/CHS/TunTown"
```
