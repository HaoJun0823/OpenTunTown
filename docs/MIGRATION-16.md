> 批次17：入口78/战斗1普通胜利已可在原脚本@@后提交Web状态，详见 `MIGRATION-17.md`。

# 批次16：显式动画、原版音效、胜利对白接续及恢复区研究

累计源码覆盖包，覆盖原工程前请备份或建立Git分支。
独立HTML另交付。无原版EXE/LSK/音频/存档或字体。
继续坚持用户本地正版资源驱动、独立TypeScript引擎，
当前仍不是完整游戏或全部平台兼容版本。

## 使用

现代Chrome/Edge打开 OpenTunTown-scene-demo-16.html。
选择原版TunTown目录或玩家自己的CHS.zip。
WAV/WAV.LSK现在是可选自动资源，完整CHS.zip选择
23个引擎资源+2个存档。资源全部本地读取，不上传。

胜利脚本复现（明确的人工入口，不是已完成的自然触发剧情）：
- 选择入口78 決鬥街，点击剧情执行实验室的
  “入口78 · 战斗1原字节码复现实验”。
- 可勾选“启用脚本音效预览”。默认不自动播放。
- 多角色战斗面板保持AI模式、原始游标0，初始化，
  推进至就绪，队伍攻击第一个尚存敌方或执行敌方AI，
  每次完成行动。十次行动获得结果2。
- 点击战后剧情分支预览。逐次继续三段真实对白，
  第二段前执行五个0x56步和原版12号音效。
  0x46/48预览赏金+20；仍在0x48的完整恢复边界停止。
- 全事务previewOnly，无金钱/成长/地图/存档实际提交。
  同样保留真实入口692战斗141的战败0x47/25预览路径。

音效试听：输入1..580的原始音效ID（默认12），点击试听，
调音量或停止。341/388不支持，给出明确错误。
单播放实例，不是原版六通道调度。背景音乐/CD音轨未实现。

## 代码及验证

Animation.ts、SceneWorld.ts、ScriptVM.ts、ChapterScripts.ts：
0x56显式步、0x1C首帧游标、普通GF、F9/F8及FA事件，
非战斗可用子集。主视图使用固定脚本游标和预览占用格；
未知真实游标/复杂效果仍安全停止。
WaveArchive.ts / WaveLab.ts：真实WAV PCM检查和本地试听，
OriginalInstall.ts：可选WAV根目录选择。
BattleRestoreTransfer.ts：66列、五队伍槽、标记实体、
全局尾区及标量中间态复制，未接入正式战斗保存。
新增tests/animationCursor.test.ts、waveArchive.test.ts、
battleRestoreTransfer.test.ts及sceneRuntime测试。
14项新增测试，累计194/194 Node test + strict assert适配通过；
迁移源码及累计测试严格TypeScript编译通过。
15项真实资源验证/扫描工具通过。原ZIP25个选定文件逐字节
与独立提取一致。WAV 580条中578条通过PCM验证。
424初始实体引用中289结束、43战斗暂停、83其它停止、
9空脚本。较批次15多63条到达结束，但仅代表指定路径覆盖。
Chromium验证完整ZIP、12号音效试听/脚本触发、实际播放进度、
战斗1真实字节码复现三段对白和回滚、自然141战败、309 NPC、
599->591跨场景、DOS部分恢复、Web存档及鞋店交易。
0 JS异常，0 HTTP(S)请求。使用HTML内容注入及文件选择，
未做本地系统双击、多浏览器/真机或DOS实战对照；
未运行正式Vitest与完整Vite build。
所有新算法、证据和报告见docs/formats及validation/*-16.json。

## 下一步

@34587后续实体/队伍恢复、成长/技能真正提交和可持续游戏状态；
当前大多数真实战斗仍受特殊绑定、行动状态及真实时序限制。
不能宣称完整章节或游戏通关。优先完善真正的战斗闭环，
同时逐步扩展音频/移动端/渲染与稳定性。

## 复现

```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-settlement.mjs "/path/to/CHS/TunTown"
node tools/verify-waves.mjs "/path/to/CHS/TunTown/WAV/WAV.LSK"
node tools/verify-restore-transfer.mjs "/path/to/CHS/TunTown"
node tools/scan-scene-scripts.mjs "/path/to/CHS/TunTown"
node tools/verify-install-zip.mjs "/path/to/CHS.zip" "/path/to/CHS/TunTown"
```
