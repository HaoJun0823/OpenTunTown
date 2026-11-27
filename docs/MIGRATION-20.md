> V0.21：隔离315分支可通过已验证Web恢复执行至原@@，仍全部撤销；定位真实入队前置链，详见 `MIGRATION-21.md`。

# 批次20：真实原版剧情执行至战斗请求

累计01–20源码覆盖包。覆盖原工程前请备份。
独立HTML另交付。无原版EXE、LSK、SM/MA、字体或音频。
正版资源仍由玩家本地加载，独立TypeScript解释执行。

## 使用

1. 在现代Chrome/Edge打开 OpenTunTown-scene-demo-20.html。
2. 选择原版CHS.zip或TunTown目录，恢复原版配对存档（498）。
3. 保持原主角坐标，点击「预览原版区域242 → 战斗1」。
   此入口临时设置315，仅为原版真实条件分支的隔离实验。
   已恢复三名演员，其中随行大米为原保存slot0。
4. 可勾选自动剧情帧（100ms预览节奏）及脚本音效。
   继续13段原版战前对白和1次等待；原52/53/21驱动
   大米走向(186,26)并返回(180,26)，共12格。
   实际执行至原1F战斗1请求，不从该指令直接开始。
5. 初始化多角色战斗；按以往方法推进就绪，攻击第一个
   活敌方或执行敌AI，完成每次行动。已验证10次行动结果2。
6. 接续三段真实战后对白，48暂存赏金后安全停止，全部撤销。
   本次完整演出实验不能保存胜利；原500金钱和场景不变。
7. 旧「从保存场景接续战斗1（可保存）」仍可单独使用，
   已验证提交500->520及Web V2导出/恢复。

## 代码

- CinematicPath.ts：原目标字节解析、同轴直线路径、步进、
  原脚本bit31硬阻挡足迹检查；拒绝绕障/混合轴/无路回退。
- SavedCinematicFollower.ts：独立演出世界中的实际保存
  大米slot0及同ID隐藏slot26投影；复用保存动画游标验证。
- ChapterScripts / ScriptVM / SceneWorld：0x52/53/21
  操作数/条件控制流、有限路径状态及已跟踪动画更新。
- main / scene-demo：原脚本移动可视化、真实路径状态、
  三名原保存演员。仍为预览，不改变正式Web队伍/原存档。
- tools/verify-cinematic-path.mjs：真实战前路径、挂起战斗、
  实际10次行动、胜利对白、恢复边界和回滚验证。
- tests/cinematicPath.test.ts、sceneRuntime.test.ts新增7项。
- docs/formats/CINEMATIC_PATH.md和validation/*-20.json
  记录原版证据、真实测试及限制。

## 测试

222/222累计Node test + strict assert适配测试通过，
严格TypeScript编译通过，19项真实资源验证/扫描工具通过。
指定424个初始NPC引用仍289结束、43战斗暂停、83其它停止、
9空脚本。新演出路径独立于该统计，未增加通用剧情提交范围。
实际最终HTML Chromium测试通过：本地ZIP、44个战前可见事件
（13对白、30画面请求、1等待）、实际12格移动、原战斗请求、
10次行动、3段胜利对白、预览回滚、旧可保存胜利、V2往返；
0 JS异常、0 HTTP(S)请求。
第一轮测试结束时有Playwright关闭future提示，
最终重测没有提示且所有页面断言通过。
未运行正式Vitest/完整Vite build、DOS逐帧对照、
Safari/Firefox/移动真机。未承诺任意存档及战斗可运行。

## 后续

当前已打通带合成315条件的真实战前脚本 -> 战斗 -> 结果
预览，但自然前置事件未打通，且演出后的胜利不能正式提交。
优先追溯CHNA5旗标315来源与真实触发条件，构建可持续
保存的自然事件链。随后扩大通用胜败恢复范围、路径规划、
动态跟随队伍及技能系统；不跳过未确认的原版机制。

## 复现

```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-cinematic-path.mjs "/path/to/CHS/TunTown"
node tools/verify-cinematic.mjs "/path/to/CHS/TunTown"
node tools/verify-saved-battle-one.mjs "/path/to/CHS/TunTown"
```
