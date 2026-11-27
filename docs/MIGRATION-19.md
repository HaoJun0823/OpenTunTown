> V0.20：原区域242的隔离315分支已通过真实直线路径推进至原1F战斗1，并验证胜利预览；详见 `MIGRATION-20.md`。

# V0.19：保存动画游标、战前演出与指定音效通道

本包是累计01–19源码覆盖包，覆盖前备份原工程。
独立HTML另行交付。未包含原版资源文件、存档、音频或字体。
仍遵循玩家本地正版数据、独立Web运行、不执行DOS程序。

## 体验

打开 OpenTunTown-scene-demo-19.html，选择原CHS.zip，
恢复原SM0/MA0（保存入口498）。保持原保存位置，
点击「预览原版区域242战前演出」。
本入口明确临时设置旗标315，仅用于验证真正的原脚本分支，
并非自然完成前置剧情。可以勾选自动推进剧情帧和脚本音效；
原版对白及41等待仍手动继续。实际运行24个画面请求，
包括10次已知角色/镜头更新、14次仅绘制；原版两段对白；
WAV234指定通道3实际播放。到原0x52路径初始化处停止。
全部暂存状态撤销，原金额500和保存位置不变。
仍可使用原V0.18「从保存场景接续战斗1（可保存）」，
完成已验证胜利及三段战后对白并提交、导出/导入V2。

## 新源码

- Animation.ts：受限保存动画游标验证/重建。
- DosSave.ts / SavedAnimationCursors.ts：SM动画相对游标、
  上一朝向、更新间隔、待切换动作、状态检查。
- CinematicCamera.ts：独立镜头目标/逐格更新。
- SceneWorld / ScriptVM / ChapterScripts：明确预览范围的
  12/13/0F/1E/2C/2D/2E、延迟计数、画面与音频请求。
- ScriptLab / main / WaveLab：预览入口、逐帧/可选自动推进、
  保存相机、原版指定通道音效及取消清理。
- tests/animationCursor.test.ts、cinematicCamera.test.ts、
  sceneRuntime.test.ts新增8项测试。
- tools/verify-cinematic.mjs：真实原始数据的游标/脚本/帧/音效验证。

## 测试结果

215/215累计Node test + strict assert适配测试通过。
严格TypeScript编译通过；18项真实资源验证/扫描工具通过。
既有指定NPC路径扫描仍289正常结束、43战斗暂停、
83其它停止、9空脚本。新增演出子集仅为明确预览范围，
不夸大为通用脚本支持或整游戏覆盖。
最终独立HTML经Chromium验证原版ZIP、保存游标、24帧、
两段对白、原WAV234的实际playing事件、原始停止位置、
撤销、自动推进后取消及旧战斗胜利提交/存档往返。
0 JS异常、0 HTTP(S)请求；浏览器用HTML内容注入测试，
未运行正式Vitest/完整Vite build、DOS实战逐帧对照、
Safari/Firefox和移动真机测试。
真实SM数据和原脚本均未被改写。临时旗标315非玩家进度。
本批实现两名已知演员的有限动画调度、镜头和通道预览，
不包含完整NPC/队伍移动、原帧时钟、文字原版布局、
音乐、全通道AIL调度和新的正式战斗结算。

## 下一阶段

优先逆向0x52、0x53、0x21及原寻路/动态占用控制，
继续原CHNA2区域242战前演出至实际1F战斗请求；
随后追溯设置旗标315的前置剧情。
仍保留预览事务，直到完整自然路径及战后恢复获得验证。
不以强制旗标或人工跳过未知指令冒充可玩章节。

## 复现

```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-cinematic.mjs "/path/to/CHS/TunTown"
node tools/verify-saved-battle-one.mjs "/path/to/CHS/TunTown"
node tools/scan-scene-scripts.mjs "/path/to/CHS/TunTown"
```
