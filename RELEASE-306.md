# OpenTunTown Batch306 — 滚动对白逐字显示及中间确认

## 范围和设计
基于已交付305（Build304）。修改 OriginalSpeechBubble、OriginalSpeechPlayback、ScreenText、NativeGameUi、player/main；新增6项离线核心测试和静态、实际浏览器验证器。保持原地图/战斗/脚本状态、存档格式1、资源、依赖锁和604项正式合同定义。播放器身份更新为Build306。

原版EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。核对原 @2E544 对 $$ 的退出判断、@2E553 计数、@2E574 中间确认调用、@2E57F 与 @2E5B2 两个4次循环、@2E5E1 显示服务、@2E5F7 80单位等待、@2E600 循环及 @2E631 行坐标减16。原有278稳定窗口布局保持；新投影使用同一合法的原始控制流，生成逐字绘制及四个4px文字上移姿态。宿主对移动文字裁切到气泡文字区域；边框/尾巴不动。不是原版完整显存矩形复制或背景查表的逐像素复刻。

新增独立宿主滚动游标：普通确认先补全当前段，再进入下一段，最终才确认脚本。非零16位显式计时覆盖沿用303的名义绘字节拍，提前确认不会推进显示或剧情。四个滚动姿态各采用一个60ms宿主节拍；实际DOS循环中80计时单位等待、扫描输入及显存刷新未精确迁移。skipPause仅对最终完整段有效，中间等待仍必须确认。加速/减少动态效果即时补全当前段但不跳过中间门控；不取消原加速/手动兼容语义。重复渲染不回卷；同事件布局变化时保守补全当前段；新事件重置所有游标。复杂控制、肖像、电影、自动关闭和未支持的布局仍走原兼容路径。未改写CHNA指令或商业资源。

## 静态全章对照
15章、1469个静态根、9646个对白面板；9334个旧单页及190个未支持布局分类不变。122个原有滚动布局全部实际用原字节独立绝对行模型核验：3098个原始字形、247个确认窗口、2904个绘字帧、158次滚动共632个4px姿态。247个稳定窗口的规范化哈希全部与278历史报告一致；逐帧核对位置、字形代码、墨色和阴影，原字体资源均存在。每个面板执行独立宿主游标检查，显式计时120下提前确认不绕过等待、最终skipPause资格正确，且源指令不变。该验证不代表122个自然剧情事件或DOS画面实际通过。

## 实际Chromium
两次独立运行最终HTML，导入真实CHS.zip，从原版标题进入自然开场、确认面板、自由地图，实际点击三个NPC。303既有自然测试全部重跑通过；10410的19组22字形画面哈希及核心状态哈希均与303一致；原定时10332、自动确认10562、10310键盘确认、10354加速、10024减少动态效果与传统界面回退通过。浏览器使用虚拟时钟控制真实宿主interval，并非全程现实时间正常速度。

第二次运行在真实到达的自然NPC对白会话上挂接原CHNA2偏移35687、opcode27、4列2行的真实滚动指令。只替换诊断事件getter及最终确认计数stub，使用真实宿主UI、原字体/画布、按钮和时钟。不是自然触发35687，也不把stub计数当作实际该脚本完成。
- 普通：首段实际绘字1/2/3/5/6/7/8，7个不同画面。中间确认开始滚动4/8/12/16px四个不同画面，移动字形数8/8/8/4，末段稳定显示5个字形。暂停中绘字和滚动均不变化；滚动文字区域之外的实际RGBA逐字节保持不变。等待期间核心状态哈希不变，只有最终一次确认计数。
- timer120及skipPause：每两节拍进入下一绘字组，提前确认不改变当前画面。首段完成后即使继续计时也不自动确认；玩家确认后四步滚动，最后一组绘制完成的下一节拍仅自动确认一次。核心状态稳定。
- 加速及减少动态效果：两种模式均立即完成当前段，保留中间确认，无回卷，最终只确认一次。恢复真实事件getter和advance后，原自然10024事件仍未被诊断消费。
两次自然NPC结果完全相同；页面错误0，外部网络请求0，390×844视口无横向溢出。原生滚动面板实际演出验证完成，但仍无自然触发该滚动的全剧情E2E、物理移动设备或DOS像素对照。

## 回归及限制
核心TS编译通过；1312/1312离线核心（新增5项滚动播放及1项裁切），1361模块导入零架构违规，原版函数台账审计及15项台账测试通过。185个分派项仍是部分实现，401登记入口不等于已移植401个函数，IDA完整导出不可用。自然首战从标题重新执行，10行动、828战斗帧、259回调、20次恢复，金钱520、RNG164，回载通过。完整报告与300逐字节一致，检查点与302/305自然基线起点一致：`355f7ceefb0352704ec0a9230a1faa4b77e56e05925896d00c21f768b2dc1805`。本次未重跑305后续全部25份检查点或55条跨场景战斗矩阵。
独立HTML实际两次构建逐字节一致：`487caa3afbaf3ee6ddce1eb7fbe74e61b652ac45cc242d8c7b6348e0c916b87c`。
正式Vite typecheck/build缺vite/client（退出2），Vitest未安装（退出127）。604项全量发行合同、393项严格冷启动合同、189历史检查点、复杂对白/肖像/电影完整闭包、DOS硬件时序及双盘CD BIN、正常难度全剧情通关、移动真机仍未完成。

## 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
python tools/test-native-registry.py
npm run build:player -- OpenTunTown-Batch306-player.html
node tools/verify-speech-scroll-playback-306.mjs <TunTown目录> static306.json
python tools/verify-player-speech-clock-306.py OpenTunTown-Batch306-player.html <CHS.zip> docs/validation/speech-reveal-natural-280.json single306.json
python tools/verify-player-speech-scroll-306.py OpenTunTown-Batch306-player.html <CHS.zip> docs/validation/speech-reveal-natural-280.json browser306.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural306.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
```
实际报告位于 `docs/validation/speech-scroll-playback-*-306.json`。原游戏资源、生成存档及依赖目录不随源码发行。下一阶段回到战斗MAPW共享服务剩余调用边界，随后推进训练与决斗自然主线。
