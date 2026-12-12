# OpenTunTown Batch281 — 战后撤离角色 GF 返位预览

## 范围与原版依据
从用户的 Batch280 继续，仍为候选版。新增 `src/core/battle/OriginalEvacuationGf.ts`；在原有 `BattleEntryGeometry` 数值返回样本、`MapwWorldRuntime`、`ChnaBattleSession`、`ChnaWorldSession`、`OriginalGame` 和播放器之间增加只读预览投影。原来的路径计算、实际48奖励/地图恢复、剧情、战斗规则、随机数、存档格式和依赖锁未改。591项合同只更新版本身份，现有验收状态不升级。

原 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。本轮读取原LE代码字节及反汇编，未执行DOSBox/IDA。
- @2FCB3 清理返回计时和路径池；@2FE7D 调用1D10F；@1D28A 成功移动（配对步长也是一次）后调用1C756 GF；@1D161..1D180 FF释放路径；@2FE8F 清EE39，@2FE99再次调用1C756；@2FEA4调用2FBC1复合更新；@2FEE0最终写入目标，该分支不绘制GF。
- @2FEF7设置phase2，2FF35绘制；若实际结果阶段有明确匹配的GF游标，使用该显式种子，否则按真实MAPZ重建phase2的首帧。重建种子不是DOS实际进入战斗时保存的角色姿态。保持局部FC/FB寄存器，尚未复刻完整寄存器更新和延迟门。拒绝未知外部副作用、资源缺失、路径失败、目标直接写入及不支持的几何，保留原数值恢复。
- 对每个真实返回阶段建立只读GF绘制，FF释放重置游标；多角色按既有注册顺序；使用实际WSK/MAP资源及原战斗背景，其他角色保留终局姿态。保留原地图48恢复后的确认入口，另增可选“播放返位预览”；不增加强制确认，不重跑结算。因为场景157实际路线超出战斗视口，预览采用独立跟随首个返回角色的镜头，非原版镜头实现。60ms为宿主演出近似；加速/减少动态效果可直接完成，结束后返回同一真实地图等待。预览不是原版2FBC1实时动画，不能称为完整原版返位动画。

## 实际验收
- 核心编译通过，全局TypeScript工具；离线同步断言1243/1243（新增6项）。架构1350导入零违规。原版注册表185分发表项、401已知入口、492/778源引用、225依赖通过，已更新实际源码锚点位置。正式typecheck/build缺vite/client（TS2688），Vitest未安装。离线断言不替代正式锁定工具链。
- 独立HTML两次构建逐字节一致，SHA-256 `3979ce700aded24391773ff238b3629ccf381ee8a73cbf9e86832eb8da8a61f4`。
- 真实原版资源隔离诊断战斗：按旧92合同原版level30成长行建立强诊断队伍，实际CHNA/ORC/随机数，执行原核心native battle。场景157 ORC40，角色slot29/ID6001，29行动，82格移动，82次移动绘制+1释放，85个投影帧，84个不同RGBA；场景274 ORC37，角色slot56/ID6008，25行动，90格移动，89次移动绘制+1释放，92个投影帧，90个不同RGBA。合计172格、173次GF绘制、177帧真实渲染；无partial。独立的跟随镜头不改真实状态；旧固定镜头试验157只有1个不同画面，274有45个，故不作为发行预览。
- 两个正式48恢复等待通过：读取/渲染预览前后世界、脚本、trace和event一致；深拷贝可修改而不影响原数据；最后确认后原脚本成功提交，原队伍、金钱、旗标、物品、角色恢复一致；两条完整战斗结果行与独立编译的Batch280基线逐字段一致（报告SHA见验证摘要）。这是诊断种子隔离战斗，不是自然通关，不是DOS像素差分。
- natural-opening 123合同完整实际运行：10行动、828战斗帧、259回调、战后金钱520、RNG164、场景202、普通帧1532、187脚本提交。报告和检查点分别与280逐字节一致，SHA-256 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa` / `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。首战不是新增返位预览的自然触发证据。
- Chromium使用最终发行HTML set_content与真实CHS.zip。场景157独立诊断地图，注入核心真实生成的85帧及恢复wait/advance测试替身，暂停/恢复、画布输入不改测试状态、跳过/加速恢复同一画面、仅继续触发一次确认通过。零页面错误及外网请求。不是自然浏览器打完这场战斗；非file://导航或真机测试。
- 最终发行HTML加速浏览器原标题、两个自然对白、尾部像素差分各41及隔离滚动确认回归通过。390px视口无溢出；零页面错误及外网请求。

## 阻塞及后续
- 不包含原版完整返位时序、2FBC1复合回调及20次恢复后实时更新，其他角色、实时画面和原硬件计时尚未同步。下一批优先调查复合回调的状态所有权、实际副作用和可复现差分，而非循环播放静态帧冒充实现。
- Batch280正常速度自然逐字浏览器测试未通过，保留原记录，未宣称本轮修复。591项发行合同与393项自然冷启动合同未全量重跑；DOS像素/时序对照、自然返位浏览器全流程、移动真机、缺失两张CD BIN的音轨验证均未闭合。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch281-player.html
# 从独立Batch280目录 build:core，复制本轮 tools/verify-victory-return-baseline-281.mjs 到其 tools/：
node tools/verify-victory-return-baseline-281.mjs <TunTown目录> baseline.json --native
# 回到Batch281：
OTT_RETURN_BASELINE=<baseline.json绝对路径> OTT_RETURN_FIXTURE=<本地fixture.json> node tools/verify-victory-return-gf-281.mjs <TunTown目录> return.json
python tools/verify-player-return-gf-281.py OpenTunTown-Batch281-player.html <CHS.zip> <本地fixture.json> browser.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> battle.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
python tools/verify-player-speech-fast-281.py OpenTunTown-Batch281-player.html <CHS.zip> docs/validation/speech-tail-natural-279.json docs/validation/speech-scroll-browser-278.json fast.json
```
原始资源由用户自行提供。原始游戏文件、生成的本地存档、预览fixture及截图不随发行；只发布验证摘要与代码。见 `docs/validation/victory-return-*-281.json`。
