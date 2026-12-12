# OpenTunTown Batch299 — 战后演出主动跳过与音频事务专项修复

## 范围与设计
从已交付Batch298继续。生产修改限OriginalGame.ts及player/main.ts，新增2项离线核心测试及实际Chromium专项验证工具；历史296验证工具新增可选参数，未加参数的核心报告逐字节不变。存档格式1、原版数据、依赖锁、战斗规则及591项发行合同定义不变。

根因：旧版加速或prefers-reduced-motion确认战后演出时，仍先构建演出帧，再立即跳过。若缺失返位视觉，已提交的返位音频前缀通过兼容普通队列即时发布，导致未显示的采样也会播放。新版在正式恢复入口传入skipUnshown，先收集之前的脚本队列，执行与普通确认相同的原子恢复事务但不捕获演出收据，验证成功后仅抑制新提交的sound.play，保留sound.stop及其他正常事件，推进准确的音频游标，再继续原脚本。失败的候选事务不发布任何局部事件，兼容恢复仍按原规则尝试。正常播放、手动继续、只读预览不改变。正在播放时若切换为即时演出，绘制也不发布尚未显示的采样，既有跳过停止保护保留。后者没有单独做运行中切换的浏览器测试。选择减少不必要的视觉准备及抑制未播放声音属于现代宿主设计，不冒充DOS实测时序。

## 实际原资源核心
沿用296的真实场景300/ORC16数值诊断，原版接触种子、MAPW激活与原GF1057解码请求。三个主动跳过样本各27行动/2229战斗帧，真实GF请求注入候选边界，第2轮play140，第7轮play138/stop140，另在后20步注入受控请求；测试前队列保留sample12。
- 完整画面及缺视觉路线：候选applied，金钱1010/RNG5640，两次停止140保留，未显示的play140/138不发布。
- 第20步故障：候选拒绝，旧恢复成功，金钱1010/RNG5624，只保留兼容事务真实提交的停止140，不发布失败候选前缀。
- 三路均0返位捕获、0播放帧、既有sample12保留、存档回载成功。前两路检查点与294–296候选诊断一致，第三路与296回退一致。
- 新增合成测试覆盖缺视觉跳过、前序音频顺序、候选/旧基线均失败时无局部发布。原296普通演出三路完整报告逐字节一致。
本项属于真实资源受控数值诊断及注入音频，不是自然原生战斗声音、物理声卡或DOS时序对照。

## 浏览器差分与正常播放回归
实际Chromium加载原CHS.zip及独立播放器，从相同ORC16受控数值胜利进入正式结果界面。旧298的加速+无视觉路线成功复现多余play140/play138，随后stop140。新版加速/减少动态效果×有/无视觉四个组合，均仅发布stop140，0捕获、0演出帧。受控预先启动真实WAV140无限循环，Web Audio运行日志确认实际explicit-id停止，未将原游戏音频文件打包。四路最终检查点完全相同，且与独立298对应路径一致，真实下载/回载成功。
普通速度再次执行296的103帧完整播放和暂停3帧后跳过，原GF声音顺序及暂停不重播均通过，两个检查点与四个即时模式一致。浏览器检查点哈希 `6e248731fcef73a0793bc6c8c151afc170d5e99c1688aad556b95e01f67451c5`；与核心相比保留已知原屏幕文字样式差异，其余字段一致。三份浏览器报告页面错误0、外部网络请求0。普通播放为数值战斗加诊断镜头/调色板，非原生战斗画面自然回归。

## 原生及终章回归
重新执行298真实原生混合ORC16（29行动/2411帧、103帧恢复、RNG5704、8帧续行）及强化诊断终章ORC62/63双战（5/6行动、76/80战斗帧、各20帧恢复，脚本完成），两份核心报告均与298逐字节一致。本轮没有重新执行自然首战、37场景55条全矩阵、原生混合/终章浏览器回归，保留历史记录，不冒充本轮全量通过。终章仍为强化诊断，非正常难度自然通关。

## 构建及遗留问题
核心TypeScript编译成功，1299/1299离线核心测试（新增2项），1361个架构导入零违规；原函数台账审计通过，185个分派表项均为partial、已登记401个原地址，不等于全部函数迁移或完整语义覆盖；IDA完整导出仍不可用。独立HTML两次构建逐字节相同，SHA256 `ceda912c3238615b9dcd321b4216747d48fa7aea9d3b8777d970a796392a107e`。正式Vite typecheck/build因缺vite/client退出2，Vitest未安装退出127。591项发行合同、393项自然冷启动合同未全量运行；正常速度对白（Batch280历史自然测试未闭合）、自然原生返位声音及正常难度完整主线、DOS硬件时序、双盘CD BIN、移动真机、全量IDA调用闭包审计仍待完成。下一阶段优先统一审计证据与缺口，按实际阻塞推进，不用批次数量替代完成率。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch299-player.html
OTT_RETURN_CHECKPOINT=host.checkpoint OTT_RETURN_FIXTURE=fixture.json node tools/verify-committed-return-playback-296.mjs <TunTown目录> host299.json
node tools/verify-committed-return-playback-296.mjs <TunTown目录> skip299.json --skip-unshown-299
python tools/verify-player-return-skip-299.py OpenTunTown-Batch299-player.html <CHS.zip> fixture.json host299.json host.checkpoint browser299.json
python tools/verify-player-return-skip-299.py OpenTunTown-Batch298-player.html <CHS.zip> fixture.json host299.json host.checkpoint baseline298.json --baseline-298
python tools/verify-player-committed-return-296.py OpenTunTown-Batch299-player.html <CHS.zip> fixture.json host299.json host.checkpoint normal299.json --build=299
OTT_RESTORE_CHECKPOINT_DIR=. node tools/verify-cross-scene-restore-298.mjs <TunTown目录> mixed299.json --mixed --native
OTT_FINAL_CHECKPOINT=finale.checkpoint node tools/verify-final-restore-298.mjs <TunTown目录> finale299.json 50205 --party
```
专项JSON见docs/validation/return-skip-*-299.json。原版游戏、诊断fixture及生成检查点仅留本地，发行包不含商业游戏素材、依赖目录或编译缓存。
