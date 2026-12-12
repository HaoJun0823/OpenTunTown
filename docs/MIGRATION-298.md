# OpenTunTown Batch298 — 混合演员原生返位与终章双战恢复专项验收

## 范围
从已交付Batch297继续。本轮是原生战斗视觉与终章正式恢复的新增验证批次；不修改生产TS、角色数值、剧情、原版路径/时序模型、存档格式1、依赖锁及591项历史合同内容。仅更新版本标识、追加四个验证工具及独立297/298对照记录。旧297报告保留，不将新增通过视为修复了一个生产缺陷。

## 真实混合演员原生战斗
场景300/ORC16，原版slot59接触、MAPW激活指令29/30/31、真实队伍与资源；使用受控初始位置、地图编辑及镜头种子，不代表自然剧情到达。原地图头章节2，引用906实际解析到CHNA编号9；两类章节标识分别记录。实际enableNativeFrames(true)，29行动、2411战斗帧，胜利结算RNG5696。17个原生战斗视觉演员、3撤离演员、14保留行为演员，返位帧至少20个视觉演员。无替代战斗背景、无注入GF音频请求。本轮实际没有自然返位音频，不能据此声明自然有声返位通过。

原正式事务实际发布：名义15计时单位/轮，81轮后1215单位计时退出，保留忙路径证据，83返位帧+20恢复帧=103帧，78种RGBA；全部14个保留演员状态发生变化。正式候选applied，金钱1010、最终RNG5704。检查点 `ba9d150bab9c6eb10edb3242852f836843cda7f24400f3c35f19224e6e938f43`，回载后连续8帧比较通过。独立297相同验证器报告逐字节一致，包括103帧哈希、事务及最终检查点。名义计时不是DOS硬件实测。

## 终章双战正式恢复
原场景893、CHNA编号15（CHNAF.EXE）、真实脚本入口50205。使用原版四次招募指令构造诊断队伍并直接进入该脚本；首领HP12000、攻击4001是显式强力诊断种子，非自然成长或正常难度。真实执行ORC62（5行动/76战斗帧）和ORC63（6行动/80战斗帧），不指定战斗结果，两次胜利均经正式恢复候选确认及20帧恢复演出。实际原剧情继续运行到field：49次对白、563次等待、3535次movie事件，终章脚本完成，最终金钱705。检查点 `cfeca19150c6ea483459ee588182aaa025a1e996e3036faaed478c7e0adbe109`，核心回载成功，独立297相同测试报告逐字节一致。本轮没有自然主线到终章、正常难度Boss挑战或DOS差分验证；movie事件数不是视频时长。

## 实际浏览器验证
Chromium加载最终独立HTML及用户原CHS.zip，原标题RGBA哈希与历史一致。以隔离原始接触诊断种子启动ORC16真实GF战斗，正式完整演出103帧、暂停重绘及3帧后跳过均通过。暂停第2帧RGBA与核心一致，完整/跳过浏览器最终检查点逐字节一致；真实教学旗标56正常发布，验证原屏幕文字样式及教学差异后，其余序列化字段和独立核心一致。两条路线的真实下载/重新导入成功。另在不注入会话的真实文件UI分别导入核心混合战检查点及终章双战检查点，逐字节下载、重复导入及暂停画面稳定均通过。两个浏览器报告页面错误0、外网请求0。本轮仅终章存档浏览器操作，不是浏览器自然通关终章。

## 构建和限制
核心TypeScript通过，1297/1297离线核心断言，1361个架构导入零违规；原函数台账审计通过，IDA完整导出仍不可用，partial状态不升级。独立HTML两次构建逐字节一致：`4842de1524a4b47a83a88c3ee8fc97296d398e973763f6a53206602d4b6421d7`。正式Vite typecheck/build因缺vite/client退出2，Vitest未安装退出127。自然首战本轮未重跑，保留297已通过的记录，不冒充298新增通过。591项发行合同、393项自然冷启动合同、正常速度对白、自然原生混合演员有声返位、完整正常难度主线终章、DOS硬件时序、双盘CD BIN及移动真机仍未闭合。源码包不含原版资源、诊断种子、生成存档、依赖目录或反汇编数据库。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch298-player.html
OTT_RESTORE_FIXTURE=mixed-fixture.json OTT_RESTORE_CHECKPOINT_DIR=. node tools/verify-cross-scene-restore-298.mjs <TunTown目录> mixed.json --mixed --native
OTT_FINAL_CHECKPOINT=finale.checkpoint node tools/verify-final-restore-298.mjs <TunTown目录> finale.json 50205 --party
python tools/verify-player-mixed-return-298.py OpenTunTown-Batch298-player.html <CHS.zip> mixed-fixture.json mixed.json 300-16-59-strong-native.checkpoint browser-mixed.json
python tools/verify-player-mixed-finale-checkpoints-298.py OpenTunTown-Batch298-player.html <CHS.zip> mixed.json 300-16-59-strong-native.checkpoint finale.json finale.checkpoint browser-checkpoints.json
```
将两个核心验证器复制到独立解压/编译的297工程进行同样测试及JSON字节比较。详细证据见docs/validation/native-mixed-finale-*-298.json。原游戏资源、诊断种子及生成存档仅留本地。下一步应优先检查全量验收阻塞、自然正常难度终章及真实时序差异，而非只增加批次数量。
