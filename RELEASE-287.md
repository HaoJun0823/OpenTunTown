# OpenTunTown Batch287 — 战后事务 GF 音频副作用

## 范围
从已发布 Batch286 继续。生产代码仅修改 `src/core/scene/ChnaWorldSession.ts` 的战后20步事务准备与事件发布路径；维持地图、战斗、CHNA脚本、存档版本1及依赖锁。新增两项核心测试、原资源专项验证器及浏览器存档回归。普通玩家流程仍不默认调用 `applyPostRestoreUpdates`，只读演出保持原状。

## 实现
原版 @341C5 调用20次复合回调，GF F9/F8 播放/停止采样请求已有解码和宿主音频队列。286事务拒绝所有 sound 副作用；287允许格式合法的 GF sound 事件，检查槽位、16位采样ID和播放参数，继续拒绝其他未知效果。先完成20步、RNG链、pendingScript及世界状态校验，再将逐步摘要与独立 sound 事件按原顺序发布到事务事件日志。使用既有 OriginalGame 音频增量读取机制转换为 sample-play / sample-release；不新增播放器声源，不在预览中触发声音。重复提交及过期事务继续拒绝。此处是完成20步后的事件批量发布，并非逐帧原版声卡时序。@2FBC1 等原版地址字节合同由专项工具核对。

## 真原资源及对照
原版 MAPZ GF1057、方向0，连续7步实际解码并验证 WSK 图元与 WAV.LSK 采样。第2步 F9 140 1（10916 PCM字节），第7步 F9 138 1（5316 PCM字节）、F8 140。解析结果与原始小端字一致。真实场景300 / ORC16 隔离诊断胜利入口沿用286的20步投影；该场原保留演员本身未自然产生音频，因此将上述真GF请求注入诊断发布边界。独立编译的286 ChnaWorldSession 在第2步拒绝，0音频队列项；287依次发布3条，真实 OriginalGameSession 增量音频收集输出 play140 loops1、play138 loops1、release140。未连接实际音频设备，不算自然触发或浏览器有声演出。

第20步分别注入未知presentation效果、越界播放参数、非法槽位，3种均拒绝，源状态/事件/音频队列无变化；预览0音频，修改预览副本不影响提交；重复提交拒绝，增量队列只消费一次，@@结束及checkpoint回载不重播。两项新增核心测试中也覆盖 GF 实际指令解码与事务守卫。

## 状态及存档回归
真实 ORC16：27行动，胜利后20步、14演员、280槽访问、78 MAPW指令、114位移、78 GF绘制；14个槽均有状态变化，镜头0→20，RNG5624不变，金钱1010不重复结算。原脚本@@提交完成。事务存档与286哈希相同：
`d46bf05f21f6aa907976e831b86e6d2d7887949963cea174bc6ef8c8ed2bc8df`。
完整状态及RGBA回载一致，继续8个地图帧与8次再次导出完全一致，5种损坏存档仍拒绝。

自然首战123路线真实重跑退出0，报告 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa`，检查点 `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`，均与286记录一致。自然路线未启用新诊断事务。

## 构建和实际浏览器
核心 TypeScript 编译通过；离线核心1264/1264、架构1356导入零违规、原函数台账审计通过（IDA导出不可用，partial状态不升级）。正式 Vite typecheck/build 缺 vite/client，Vitest 不可用，不能宣称标准工具链或591项发行合同通过。独立HTML两次构建逐字节一致：
`a9c8d10aef1d05efc13ac3ce6ee99febfeb0b76aff6c78471ee2c68059ca707a`。
实际Chromium用 set_content 加载最终HTML，原始 CHS.zip 导入、原标题像素、自然首战存档真实文件导入/下载、重复加载和暂停画面均通过，存档及RGBA与286一致，无页面错误或外网请求。没有注入浏览器会话；没有验证本轮音频事务在自然浏览器战斗中的实际播放，也没有重新执行286全部坏存档浏览器合同。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch287-player.html
node tools/verify-post-restore-audio-287.mjs <TunTown目录> audio287.json
# 独立解压并编译286，再传入旧核心模块路径，重现旧版拒绝
node tools/verify-post-restore-audio-287.mjs <TunTown目录> baseline286.json <286的.lsk-check/src/core/scene/ChnaWorldSession.js>
node tools/verify-original-native-battle-123.mjs <TunTown目录> opening287.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
python tools/verify-player-checkpoint-287.py OpenTunTown-Batch287-player.html <CHS.zip> opening287.json.checkpoint docs/validation/checkpoint-browser-286.json browser287.json
```
详细JSON报告见 docs/validation/post-restore-audio-*-287.json。保存原始安装资源及运行fixture于本地；发行包不包含原游戏资源或存档。

## 下一步
Batch288 优先研究受控正式流程启用、剩余外部副作用与原版逐步时序；不要仅以事件队列成功代替DOS音频/返位对照。仍待同时带真实返位及动态演员的胜利样本、正常速度对白遗留问题、591项发行及393项自然冷启动合同、移动真机、CD BIN及正式Vite/Vitest验收。
