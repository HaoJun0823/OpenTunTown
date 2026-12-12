# OpenTunTown Batch286 — 战后事务存档回载与活动路径终止校验（候选）

## 范围
从 Batch285 原源码包继续。生产逻辑仅修改 `src/core/save/EngineCheckpoint.ts` 的路径缓冲验证，保持 checkpoint version 1、原版战斗/地图/剧情规则、随机算法及依赖锁不变。默认游戏流程仍不自动应用 `applyPostRestoreUpdates`。不新增玩家状态提交按钮，不保存中间战斗或脚本。591项发行合同仅更新版本身份。

## 根因与修复
原40×500路径池的 busy/cursor/bytes 为共享缓冲，不是每个演员独享的绝对路径。已有原版67AE9、6C909、6C939、1D10F等语义见 `OriginalPathPool.ts` 和项目台账。旧 checkpoint reader 仅检查500字节范围及任意位置有FF，未检查当前busy游标之后是否还有终止字节。损坏文件可经完整校验进入地图，在后续读路径时触发 `Native path missing terminator`。新增 `validateCheckpointPathBuffer` 保留旧的字节/游标合法范围，对活动缓冲要求从当前游标（含当前位置）能够读到FF；已释放缓冲保留原游标与残余字节，不按独占所有权推断，不修补数据；显式拒绝null/其他畸形bytes。此为现代存档校验，不新增原版路径运动规则。FF本身处于当前游标仍合法。

## 真实 ORC16 战后事务回载
复用285的场景300、ORC16隔离诊断胜利测试及原字节合同。原 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。在诊断初始种子中加入原EXE的普通地图输入/lookup/方向寄存器及实际章节，而非事后补造缺失状态。27次战斗行动胜利，真实48 wait执行20步（280槽访问、78 MAPW指令、114位移、78 GF绘制），经原@@正式提交。仍通过285的第20步错误注入、复制隔离、重复提交、奖励及脚本确认门断言。由真实提交后的世界/脚本构造诊断宿主（host frame=0、1条该脚本完成记录），用正式checkpoint导出/读取接口验证，不写入正式自然路线历史。
- 存档41395字节，SHA-256 `d46bf05f21f6aa907976e831b86e6d2d7887949963cea174bc6ef8c8ed2bc8df`。14演员状态、完整世界和脚本、画面、镜头20、RNG5624及金钱1010保留，导出不改变源。重载时无额外音效重播（仅容许音频configure）。未回载宿主和回载宿主逐帧执行8次普通地图tick，状态、地图画面、事件、音频及8次再次导出逐字节一致。无活动/脱离路径槽，不能算作活动路径恢复样本。
- 5种损坏payload（悬挂脚本、RNG、演员倒计数、全局变量、非法路径游标）重新计算checksum后仍拒绝。首次比较失败仅因JSON省略 `chnaCaptions:undefined` 属性；将验证器改为与既有checkpoint145一致的JSON规范化再比较，未改实际引擎状态或降低任何持久字段断言。
- 本轮真实ORC16仍未覆盖旗标/变量/RNG实际变化或同时带返位演员的胜利样本，不能推断这些分支的完整原版等价性。

## 真实活动路径及旧版兼容
使用上一轮本地自然首战存档（本轮重新生成字节一致）。场景202、frame1532，3个活动槽、3个已释放槽。活动槽1 cursor2→FF41，槽2 cursor10=FF10，槽3 cursor4→FF40。读取旧有效存档并再导出逐字节一致；两个从同一存档回载的宿主继续8帧，全部状态/画面/事件/音频及8次再次导出相同。故意把槽1游标改为42并重新计算checksum：独立导入285旧checkpoint reader、使用相同资源合同，旧读取器接受；直接路径解码拒绝（missing terminator）；286正式读取器提前拒绝（busy path cursor past terminator）。原合法存档及当前会话不变。测试专用损坏文件不发布。

## 其他验证
- 离线同步核心1262/1262（新增3项），核心TypeScript编译成功。架构1356导入、零违规；原生台账185分派、401已知入口、492/778源引用、225依赖通过。正式 `npm run typecheck`/`npm run build` 缺vite/client（TS2688），`npm test` 缺Vitest，不能宣称锁定正式工具链通过。
- 实际原资源 `verify-engine-checkpoint-145` 重跑：11个诊断地图全部回载通过，62次继续操作/50次再次导出比较，202→201跨图回归通过，23个旧拒绝项目全部通过。
- 自然开局123合同重跑退出0：10行动/828战斗帧/259回调、金钱520、RNG164、场景202(184,25)、普通帧1532、187次脚本提交。报告 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa` 和检查点 `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef` 与285逐字节一致。此自然路线未使用诊断事务。
- 独立HTML两次构建逐字节相同，SHA-256 `9fba61af8ade73c3c5783d6753ca7e68b18e79f5c3db7641ac5c3365b01807b9`。Chromium导入真实CHS.zip，从原标题经真实文件输入、下载按钮回载ORC16事务存档；导出文本（忽略播放器添加的末尾换行）相同；拒绝损坏路径存档后原存档与画布完全不变；加载旧首战活动路径存档并再导出；重新加载ORC16画面和导出均相同，暂停画面稳定，零页面错误/零外部网络请求。未注入/替换浏览器session；但战后存档来自隔离核心诊断，非浏览器自然打完ORC16。使用set_content加载实际HTML，不宣称本地file://导航或真机通过。

## 局限与下一步
本轮是状态持久化及现代存档边界修复，不启用默认20步状态事务。仍需原版复合回调外部副作用/真实返位时序、同时带动态演员的完整胜利样本、正常速度对白遗留问题、正式Vite/Vitest工具链、591项发行合同、393项自然冷启动合同、DOS对照/移动真机/CD BIN。下一步继续处理复合回调副作用及安全的自动状态提交，先保持现有默认流程兼容。没有修改原版函数的partial状态。原游戏、临时fixture、完整自然报告及存档只留本地，发行不包含它们。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch286-player.html
OTT_POST_CHECKPOINT_FIXTURE=/tmp/post286.checkpoint node tools/verify-post-restore-checkpoint-286.mjs <TunTown目录> post286.json
node tools/verify-engine-checkpoint-145.mjs <TunTown目录> rooms286.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> opening286.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
# 最后一个可选参数是独立编译的285旧reader，用于复现旧版接受坏游标。
OTT_BAD_PATH_FIXTURE=/tmp/bad286.checkpoint node tools/verify-path-checkpoint-286.mjs <TunTown目录> opening286.json.checkpoint path286.json <285编译后的EngineCheckpoint.js>
python tools/verify-player-checkpoint-286.py OpenTunTown-Batch286-player.html <CHS.zip> /tmp/post286.checkpoint opening286.json.checkpoint /tmp/bad286.checkpoint browser286.json
```
