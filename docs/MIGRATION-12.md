> 批次13：默认原版AI选择子集与库存效果已接入，见 `MIGRATION-13.md`。

# 批次12：五槽队伍投影、多角色行动运行时及结果码

本ZIP为批次01–12累计源码覆盖包。请备份原工程或新建Git分支后
覆盖根目录。独立HTML另外交付；不包含原版DOS程序、资源、光盘、
字体、存档或第三方依赖。

## 体验
Chrome/Edge打开 OpenTunTown-scene-demo-12.html，选择完整CHS/TunTown
（包括 TunTown.EXE、ORC.EXE 和 SAVE/SM0.SAV、MA0.SAV）。
1. 选择入口692，大都市企業；画面获得焦点后向右移动两格，按E。
   实际CHNAG index43请求战斗141。进入“多角色战斗运行时”面板，
   点击初始化。队伍来自SM五槽部分投影；敌方匹配当前场景。
2. “推进至下一次就绪”后根据就绪项点队伍/敌方普通攻击。
   队伍可指定敌方目标；敌方使用原版五槽抽选及回退子集。
   “完成行动/提交HP”后才允许下一次行动。
   游标0，默认目标E0时，3次行动、75实验ticks得到结果码1，
   预测调用0xD82，但不执行。取消原剧情请求会清除实验。
3. 另选入口78，战斗定义ID填1，点击“读取战斗”，再初始化多角色
   实验。每次队伍攻击选择第一名未击倒敌方；11次行动、603ticks
   后得到结果码2。该例为手动加载真实定义，不是实际剧情触发。
4. 119等含特殊绑定状态的战斗会拒绝多角色实验，但前一批独立
   攻击面板及原版战斗检查器保留。原地图、NPC、跨场景、交易、
   DOS部分恢复、Web存档等原功能保留。

## 新增
- src/core/battle/BattleRuntime.ts：五槽投影、初始化RNG顺序、
  真实场景绑定、就绪扫描、串行普通攻击及结果码。
- src/demo/BattleRuntimeLab.ts：多角色生命值/行动槽、目标、
  待完成阶段、随机游标与追踪、结果码分支预览。
- DosSave.ts：读取五槽运行状态、保存状态位及效果字段。
- tests/multiBattleRuntime.test.ts：9个新增测试。
- tools/verify-battle-runtime.mjs：两组真实资源连续行动及拒绝案例。
- docs/formats/BATTLE_RUNTIME.md：原版汇编依据与实验边界。

## 验证
- 迁移源码及累计测试严格TypeScript编译通过。
- 140/140 Node test + strict assert适配测试通过；未执行正式Vitest
  和原工程完整Vite构建。
- 原始资源两组连续实验分别达到结果码2和1，核心与Chromium
  操作结果一致；无JS异常与HTTP请求。
- 原版141剧情请求、状态位拒绝、旧119攻击、取消、NPC、
  599→591、DOS恢复、Web JSON、商店交易、6→7→6回归通过。
- file://本地导航在当前环境被管理员策略阻止；Chromium以
  交付HTML内容注入验证，不宣称本地双击实测通过。
- 原版随机流7702可对照字节、装备5组、17交易案例、存档、
  ORC、真实场景与脚本扫描回归通过。424个引用仍为226结束、
  43战斗暂停、146其它停止、9空脚本；未把实验胜负计入剧情完成。
- 不执行原DOS程序；没有DOS实战内存或逐帧运行对照。

## 仍未完成
真正的目标场景队伍恢复、全部原版入场初始化和并行实体数组、
敌方AI行动选择、技能/道具、特殊状态、真实命中动画/时序、
战斗结束清理、奖惩、结果脚本恢复。Web串行阶段、敌方cap999、
初始回退游标0、SM保存队伍投影均是已披露的实验边界。
下一步优先还原 @352F7..35572 行动选择与 @35607 有数量的
行动/道具槽，再把特殊状态和真实结束恢复接入。

## 本地复现
原工程根目录安装锁定依赖后：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-battle-runtime.mjs "/path/to/CHS/TunTown"
node tools/verify-hits.mjs "/path/to/CHS/TunTown" "/path/to/asm_full.json"
node tools/verify-battles.mjs "/path/to/CHS/TunTown"
node tools/verify-items.mjs "/path/to/CHS/TunTown"
node tools/verify-save.mjs "/path/to/CHS/TunTown"
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
node tools/verify-scene-vm.mjs "/path/to/CHS/TunTown"
```
第二项verify-hits的反汇编路径可选。
