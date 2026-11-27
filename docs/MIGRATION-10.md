> 批次11：独立普通物理攻击实验已实现，仍未接入真实战斗调度/胜负，见 `MIGRATION-11.md`。

# 批次10：ORC战斗定义、原版计算片段及战斗请求

累计源码覆盖包，含批次01–09及新增代码。备份原工程或建立Git分支后覆盖根目录。
不包含原版资源、DOS EXE、光盘、字体、原存档或依赖；独立HTML另外交付。

## 体验
Chrome/Edge打开 OpenTunTown-scene-demo-10.html，选择完整CHS/TunTown。
ORC.EXE自动读取（也可通过战斗面板单独选择，重新载入资源会重置实验状态）。
1. 选择场景672（大都市企業），画面获得焦点后按E。
   原版场景实体脚本启动119号战斗请求。虚拟机在1F暂停，
   点击“查看原版战斗定义”查看四名敌人、生命值、动作和实体绑定。
2. 点击“初始化实验槽”，默认cap999、随机余数0，使用原版整数算法。
   推进1 tick，主唱行动槽499->504；推进60 ticks可观察不同属性增长。
   选择敌方定义、输入实验目标防御4及效果位0x40000000，
   查看普通攻击40、扣减36、效果位计算18。
   这三个数值是局部算法实验结果，不是最终攻击或HP变化。
3. 点击剧情面板“取消本轮”，撤销尚未提交的剧情草稿；
   没有战斗胜利/失败伪造按钮。未迁移结果分支，不会擅自继续剧情。
4. 无活动战斗请求时，可手动读取1..172号原版常规战斗定义。
   0号特殊结构目前明确拒绝。原有地图/NPC/道具/装备、DOS部分恢复、
   Web存档、剧情跨场景及商店功能保留。

## 新增文件及模块
- src/core/battle/BattleCatalog.ts：ORC战斗、敌方和行动定义。
- src/core/battle/BattleMath.ts：攻击低word累加、物理防御、
  六位效果组优先顺序、初始/递增行动槽整数计算片段。
- src/demo/BattleLab.ts：原版数据实验面板，与正式状态隔离。
- ChapterScripts / ScriptVM / ScriptLab：1F普通/TS请求事件与暂停。
- tests/battleRuntime.test.ts：11个新单元测试。
- tools/verify-battles.mjs：完整真实ORC及3个原脚本案例。
- docs/formats/BATTLE_ORC.md：原版函数地址、字段、边界与算法证据。

## 验证
- 全部迁移源码及原始/新增测试严格TypeScript编译通过。
- 117/117 Node test + strict assert适配测试通过。
  未执行正式Vitest、原工程Vite完整构建及DOS逐帧/内存对照。
- 173战斗目录项中172个常规定义、748绑定、110个不同敌方定义、
  150行动均已按对应结构解析；748行动引用全在目录范围。
- 原始场景672、159、1296的战斗请求及实体绑定验证通过。
- Chromium实际入口672 E键→119，四名原版敌人匹配、整数推进、
  局部效果位计算、取消；入口159手动绑定真实CHNA9 index90→114，
  六名敌人匹配且3个远程编辑头撤销。无JS异常/网络请求。
- 原版交易17个案例、装备5组存档重算、DOS部分恢复、
  Web JSON下载/导入、NPC、场景599→591、门口6→7→6回归通过。
  浏览器以交付HTML内容注入，不是file://双击实测。
- 固定策略实体扫描：424引用=226正常结束+43战斗暂停+
  146其它停止+9空脚本；原本的43个未实现opcode1F现在可识别。
  1469独立入口=348正常结束+85战斗暂停+1036其它停止。
  战斗暂停不计为剧情完成，不能据此宣称整体游戏完成率。

## 尚未实现
ORC第0定义、完整原版战斗初始化/队伍与随行实体重建、
原始RNG、AI、精确行动调度、命中判定、正式HP变更、技能和消耗、
战斗动画/位置写入、所有战斗结果及结果脚本恢复。
这是可验证的战斗数据和局部算法基础，不是完整可玩战斗。
下一批优先恢复原版随机流、完整角色状态以及最小可执行的一次行动，
然后再接入真实战斗结束与剧情返回。

## 本地复现
原工程根目录安装锁定依赖后：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-battles.mjs "/path/to/CHS/TunTown"
node tools/verify-items.mjs "/path/to/CHS/TunTown"
node tools/verify-save.mjs "/path/to/CHS/TunTown"
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
node tools/verify-scene-vm.mjs "/path/to/CHS/TunTown"
node tools/scan-scene-scripts.mjs "/path/to/CHS/TunTown"
node tools/scan-vm.mjs "/path/to/CHS/TunTown"
```
详见 docs/validation/*-10.json。
