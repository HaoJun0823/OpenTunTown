# OpenTunTown Batch289 — 已提交战后更新的逐帧音频演出

## 范围与设计
从 Batch288 继续。生产改动限于 ChnaWorldSession、OriginalGame、OriginalVictorySequence 和 player/main。新增可选“确认并播放战后更新”，不取代原来的“继续”立即提交和无声只读预览。使用一次实际验证成功的20步事务；捕获独立帧副本和逐步日志，先生成完整画面计划，再把已提交的准确音频日志后缀交给画面时钟。旧音频保留在普通队列，重复提交拒绝。整个脚本仍停在48恢复等待点，演出完成或跳过后才推进；存档仍在原脚本结束后可用。不是20步逐步发布真实世界状态，而是先提交事务到草稿、再演出。

跳过或加速/减少动态效果时，不播放尚未呈现的采样，但按顺序发出未呈现帧中的停止请求，以避免已经启动的声音因跳过而遗漏原停止命令。隐藏页面中的正式演出暂停，并需要玩家恢复。若事务验证失败，保持288的兼容回退；若事务成功但画面预检失败，保留有效状态和旧立即继续音频路径，不重做事务。继续采用60ms宿主画面节拍，尚非DOS声卡/硬件刷新精确时序。保持原存档格式1、依赖锁及全部591项历史合同定义。

## 原资源核心专项
实际使用原版场景300/ORC16的隔离战斗，每次27次行动。原版EXE及既有地址字节合同、MAPZ GF1057方向0原始指令和真实WAV资源再次核对。第2步F9播放140（10916 PCM字节），第7步F9播放138（5316 PCM字节）、F8停止140。三请求注入实际恢复回调的诊断边界，并非ORC16原演员自然产生的音效。
成功路线20帧与独立渲染逐帧一致、12种不同RGBA、14演员、280次槽访问、78次MAPW、114次位移、78次GF绘制。音频准确转交第2/7/7帧，普通队列未重复出队，恢复等待点仍拥有脚本，重复演出申请拒绝。演出后最终存档与288直接结算一致：
`d46bf05f21f6aa907976e831b86e6d2d7887949963cea174bc6ef8c8ed2bc8df`。
第20步注入未知presentation效果，全部事务拒绝、不产生音频，继续原剧情，最终存档与288回退路线一致：
`23ac30e709525a47c8eab0f55879d3eafe0f83006abab0e0d5344a9f200e25b5`。
两条路线均通过存档回载及连续8帧逐次存档比较。

## 实际浏览器
最终独立HTML由Chromium set_content加载，导入真实CHS.zip，原标题像素与历史一致。由同一原版接触诊断种子完成三场实际ORC16战斗；选择正式播放器按钮确认和演出。测试仅挂接诊断种子、注入上述真实GF请求、记录实际OriginalAudioPlayer.dispatch及在第2帧通过暂停按钮控制时钟，不替换advance或渲染。
- 完整播放：20帧顺序一致，第2帧暂停后重新绘制、等待、恢复无重复音效；暂停画面与核心第2帧RGBA哈希一致。第2帧Web Audio启动140，第7帧启动138并实际停止140，三个请求有运行中的音频上下文和采样日志。
- 暂停跳过：只显示第1、2帧；已播放140收到停止请求，没有播放未到达的138。真实日志有显式停止。最终存档与完整播放逐字节一致。
- 晚期异常：第20步故障，0演出帧、0新采样请求，玩家可见回退通知，存档与288兼容路线一致。
三路均通过实际文件下载及重新载入，除正式浏览器挂接时原本就有的screenTextStyle `{ink:170,shadow:161,plain:false}` 和对应校验值外，全部序列化字段与核心诊断存档一致。页面错误0，外部网络请求0。仅验证浏览器音频设备调度及事件日志，没有进行物理扬声器录音或DOS时钟比对。加速/减少动态效果和隐藏页的分支已实现，跳过语义有核心测试，但未分别完成真实浏览器专项验收。

## 自然首战
原123真实路线加入--post-restore-289开关：从原标题、序章、自由地图、真实ORC1胜利到新入口，10行动、828战斗帧、259回调；20次更新、220槽访问、46次MAPW、51次位移，镜头0→20，RNG164、金钱520，脚本242正常结束及回载。该场20帧只有1种RGBA，未产生新GF采样请求，不能算作自然音效动态演出。最终检查点与288正式状态路线逐字节一致：
`074cc234fd70f141635bf69604b0a19fa088377ea7e4bb2d65ec5a6d53be357b`。
第一次自然验证在新入口后将先前已排队的sample12和221误算作新队列泄漏，断言失败；只修订验证器，在进入新入口之前记录并清空旧队列，再完整重跑通过。没有修改生产逻辑来消除这两条合法音频。未独立重跑288旧兼容首战路线。

## 构建、审计和限制
核心TypeScript编译、独立播放器编译通过，离线核心1273/1273（新增5项），架构1359导入零违规，原版函数台账审计通过（IDA完整导出仍不可用，partial不升级）。正式Vite typecheck/build缺vite/client，Vitest未安装。独立HTML两次构建逐字节一致：
`adedb6e5a520a8dee24f3c025b37e8a51db0e29265ce9bc88737e0176cef532a`。
尚未执行591项完整发行验收及393项自然冷启动合同；正常速度对白遗留问题、真实返位期间完整复合回调、DOS时序/双盘CD BIN和移动真机仍待完成。不能用隔离战斗、原始GF注入和单次自然首战代替完整自然通关认证。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch289-player.html
OTT_HOST_FIXTURE=host-fixture.json OTT_HOST_CHECKPOINT=host-success.json OTT_HOST_FALLBACK_CHECKPOINT=host-fallback.json node tools/verify-post-restore-playback-289.mjs <TunTown目录> host289.json
python tools/verify-player-post-restore-playback-289.py OpenTunTown-Batch289-player.html <CHS.zip> host-fixture.json host289.json host-success.json host-fallback.json browser289.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural289.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
```
详细报告见 docs/validation/post-restore-playback-*-289.json。原始游戏资源、诊断fixture及生成存档仅留本地，不随源码发行。下一阶段优先处理真实返位期间的实时复合回调及其GF副作用，随后跨章节验证战斗恢复。
