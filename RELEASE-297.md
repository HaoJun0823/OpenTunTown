# OpenTunTown Batch297 — 空保留演员集合返位事务与跨场景恢复回归

## 范围与生产修复
从已交付Batch296源码继续（未交付的上一轮临时工作未保留）。生产TS改动仅 `src/core/scene/ChnaBattleSession.ts` 的 `victoryReturnGfPreview` 一处守卫：`if(this.mapDraft?.slots.length)` 改为 `if(this.mapDraft)`。只有已经拥有战斗地图草稿时，才尝试既有复合返位投影；不构造虚假的演员或视觉资源。原版2FEA4先调用2FBC1、2FEA9独立比较计时、2FD2F扫描整个路径池；2FBCC没有保留演员并不意味着不执行返位循环。复用原291名义15计时单位/轮、严格大于1200的退出分支及293-296状态/音频事务。不修改原路径算法、角色数值、剧情、存档格式1、依赖锁及591项历史合同定义。缺失草稿或投影拒绝仍保留旧兼容路径。新增1项测试覆盖空MAPW集合、实际共享路径释放、F9/F8直接GF声音收据、源状态隔离；未测原DOS硬件计时。

## 独立296/297恢复矩阵
真实原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`，专项工具重新验证返位原字节合同。旧chna-battle-97.json只用来定位47个真实固定CHNA引用，不复用结果。独立编译296作为对照，使用相同原数据、真实ChnaWorldSession/OriginalGameSession、原SM0队伍及两场原成长30级队伍诊断；不指定战斗结果。
- 49数值路线：原47个固定引用的弱队伍败北及场景157/274的强队伍胜利，37个不同地图，CHNA1、CHNA2。213次行动、6454战斗帧，49份存档与独立296一致。48路8帧续行；场景686第4次更新触发新脚本，两会话一致到达脚本等待点，只计3次普通帧存档比较。合计387次逐帧存档比较。
- 6连续GF路线：157/ORC40、274/ORC37胜利；56/ORC19、513/ORC22、603/ORC115、1246/ORC85败北。实际enableNativeFrames(true)和原动作分支，6份最终存档与296一致、48次续行比较一致。第一次native验证器误调用仅允许数值模式的enemy，修正为scriptedEnemy(true,true)后独立296及297均通过，不改游戏逻辑。
- 合计55条路线、4胜51负，435次回载后逐帧存档比较，全部最终检查点哈希一致。败北不进入胜利20步等待、不增加奖励，胜利正常确认及提交。以上是隔离诊断，非完整章节自然到达或DOS差分；仅覆盖两个CHNA资源章节，不声称15章全量。

## 真实原生视觉返位改善
两场强队伍真实连续GF胜利：ORC40 29行动/1411帧/RNG5552/金钱1086；ORC37 25行动/1243帧/RNG5480/金钱1122。两场均只有1个撤离角色、0个保留行为演员。296独立返位85/92阶段，正式演出只有恢复20帧；297按现有名义计时在第81轮（1215单位）退出，保留未释放路径证据、最终写目标坐标而不额外绘制。实际原生战斗基底渲染83返位帧+20恢复帧，每场103帧、84种RGBA；两个候选均通过恢复所有权及正式20步提交，最终存档不变。无人工补造战斗背景、无注入声音请求。数值模式缺视觉时仍安全使用20帧演出。只有名义计时，不将81轮视作真实DOS必然结果。
另重跑296的ORC16三路线真实资源混合诊断（原相机/调色板诊断基底及GF1057注入），完整103帧、缺视觉20帧、第20步故障20帧的完整JSON报告与296相同，保存原混合返位/音频和回退覆盖。

## 实际浏览器及自然首战
实际Chromium set_content加载最终HTML，导入真实CHS.zip，原标题哈希与历史一致，6份原生战斗检查点使用实际文件输入、下载和重复回载，全部通过且暂停画面稳定；页面错误0、外网请求0。未注入浏览器会话用于该存档测试。
实际 Chromium 另以原场景157/ORC40接触种子及原成长30级数据执行真实连续GF战斗，使用真实战斗视觉bank（每帧含多角色），未注入视觉或音频请求。正式完整演出103帧、暂停及重绘、3帧后跳过、下载回载均通过，完整和跳过存档逐字节一致。暂停第2帧与核心RGBA哈希一致。实际宿主正常执行原30153/0205战斗教学，双方寄存器发布旗标56，核心无教学对照未设置此旗标；核实教学完成、原屏幕文字样式及旗标56后，其他所有序列化字段一致。初次测试驱动未处理教学wait，后续首次存档断言也未考虑教学旗标；修订测试驱动和独立预期后通过，没有修改生产游戏逻辑。未证明自然剧情到达该场或物理音频/DOS时钟。
自然原标题至ORC1胜利，本轮初次执行中断，独立重跑成功：10行动、828帧、259回调，20步恢复、金钱520、RNG164，报告及检查点与296逐字节一致，回载成功。检查点SHA-256 `355f7ceefb0352704ec0a9230a1faa4b77e56e05925896d00c21f768b2dc1805`。自然首战没有测试本轮两场长返位自然演出。

## 构建及剩余边界
核心TypeScript通过，1297/1297离线核心断言，1361个架构导入零违规，原函数台账审计通过（IDA完整导出不可用，partial不升级）。独立HTML两次构建逐字节一致：`1eab48b6008ce1bf706093375c30132aaab1249ca2f9661add590a789da15e12`。正式Vite typecheck/build缺vite/client（退出2），Vitest未安装（退出127）。591项发行合同、393项自然冷启动合同、正常速度对白遗留问题、完整自然原生战斗返位、DOS硬件时序、双盘CD BIN及移动真机尚未闭合。后续重点扩大到CHNA其他章节及含保留演员的真实原生胜利视觉，不以诊断通过冒充自然通关。发行包不包含原版资源、诊断种子、生成存档或依赖目录。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch297-player.html
node tools/verify-cross-scene-restore-297.mjs <TunTown目录> matrix297.json --all-fixed
OTT_RESTORE_CHECKPOINT_DIR=. node tools/verify-cross-scene-restore-297.mjs <TunTown目录> native297.json --native
# 将本轮验证器复制到独立解压的296工程；独立编译，再运行上述两组进行差分。
node tools/verify-committed-return-playback-296.mjs <TunTown目录> mixed297.json
python tools/verify-player-cross-scene-297.py OpenTunTown-Batch297-player.html <CHS.zip> native297.json . browser297.json
OTT_SCENE=157 OTT_RESTORE_FIXTURE=fixture.json OTT_RESTORE_CHECKPOINT_DIR=. node tools/verify-cross-scene-restore-297.mjs <TunTown目录> native157.json --native
python tools/verify-player-native-return-297.py OpenTunTown-Batch297-player.html <CHS.zip> fixture.json native157.json 157-40-28-strong-native.checkpoint browser-native297.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural297.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
```
详细JSON位于docs/validation/cross-scene-restore-*-297.json。原游戏资源及生成存档仅留本地。
