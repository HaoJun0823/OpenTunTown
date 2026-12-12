# OpenTunTown Batch288 — 正式战后20步状态事务接入

## 范围
从已交付的 Batch287 继续。生产改动仅在 `ScriptVM.ts`、`ChnaWorldSession.ts`、`OriginalGame.ts` 和 `src/player/main.ts`。保留原版数据驱动路线、战斗数值、CHNA剧情、存档版本1、依赖锁及全部591项历史发行合同定义。新增4项核心测试、真实资源宿主验证器、浏览器验证器及自然首战可选验证分支。无原版游戏资源、运行fixture或生成存档随发行。

## 实现及设计选择
- `presentRestore` 成为独立的恢复等待所有权；跳过战果原画（直接48应用）也会产生一次 `resultMapRestored` 等待，不需要先进入0x48奖励演出。
- 实际播放器“继续冒险”以及手动诊断“执行原战果续演”启用此等待，原版战果播放路线沿用原来的延迟奖励入口。直接路线因此新增一次恢复地图确认。
- `OriginalGameSession.advance()` 在该等待且尚未应用时调用原285/287的20步事务，成功后才推进原脚本，最终仍由原@@或正常结束边界提交。无预览资格的静态场景也可执行20次更新；预览资格不是事务资格。已提交过的事务不得重复应用。
- 失败若仍保有同一未应用等待，则沿用原恢复状态继续，不发布部分状态和音频，并记录可见的兼容回退通知和诊断结果。已经发布或等待改变的异常不得作为兼容回退吞掉。
- 普通预览始终只读。诊断结果不加入存档格式。低层历史 `resumeBattle()` 无恢复等待的兼容入口维持原语义，以保留已有验证和工具使用。
- 这是原 @341C5 所含20次复合更新的现有支持子集接入正式流程；并非逐帧硬件时序，不迁移此前未支持的复合效果、返位期间完整实时回调或声卡等待。音频仍为验证后批量发布。无完整 DOS 对照，不宣称像素/时序等价。

## 原资源宿主验证
真原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。再次核对341C5、345B1、3466D、1DBD9、2FBC1、2FC27等字节合同。
以真实原版场景300/ORC16的隔离接触种子，执行4次独立真实资源诊断战斗，每次27行动，使用真实 OriginalGameSession 的 resumeBattle/advance 处理结算及脚本结束。宿主初始挂接属于测试诊断入口，不是从标题自然到达ORC16。
- 直接结算和延迟原画奖励两条路线均20步，14演员、280次槽访问、78次MAPW、114次位移、78次GF、镜头0→20、金钱1010、RNG5624。最终存档逐字节相同，且与287手动诊断事务存档同一哈希 `d46bf05f21f6aa907976e831b86e6d2d7887949963cea174bc6ef8c8ed2bc8df`。
- 原GF1057的三条真采样请求（play140、play138、release140）按287方法注入诊断回调发布边界，宿主确认后实际增量队列仅出队一次。ORC16自然保留演员本身未产生这三条声音；无实际音频设备验证。
- 第20步注入不支持的presentation效果，状态及音频完整拒绝，实际宿主继续正常脚本；金钱1010不变、镜头0、0条sweep和0条音频。存档与独立旧兼容路线相同，哈希 `23ac30e709525a47c8eab0f55879d3eafe0f83006abab0e0d5344a9f200e25b5`。
- 两个成功路线及失败路线均通过真实checkpoint回载、RGBA和8个普通场景帧的逐次存档比较。首次校验因未定义可选chnaCaptions字段（序列化会省略）存在形状差异而失败，改为与286一致的JSON规范化后通过；没有改动存档读取器或省略实际有值字段。

## 自然首战：新流程确实启用
在原123自然路线增加显式 `--post-restore-288` 验证分支。真实原标题→序章→自然剧情→ORC1胜利：10行动、828战斗帧、259回调；恢复wait后真实宿主提交20步，220槽访问、46次MAPW、51次位移，镜头0→20，RNG164不变、钱520、队伍1名跟随者。正常脚本242结束，普通地图继续运行并导出存档，回载再导出逐字节一致。新检查点 `074cc234fd70f141635bf69604b0a19fa088377ea7e4bb2d65ec5a6d53be357b`。允许新状态改变旧显示哈希，不把新旧世界冒充一致。
另完整重跑旧兼容123路线（不加新开关），首次并行超时，在独立重跑成功：
报告 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa`；
检查点 `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。
两者均与287记录一致。

## 实际浏览器
实际Chromium加载最终独立HTML并导入用户CHS.zip，原标题哈希与历史一致。由真实原场景300接触诊断种子建立实际ChnaWorldSession，执行真实ORC16数值诊断战斗；使用正式手动模式战果按钮、只读地图预览、恢复确认、存档下载及实际文件回载。不替换游戏advance、事件或渲染getter；测试仅挂接真实种子和拦截宿主引用，并在故障场注入回调异常。
正常提交及第20步失败回退均通过，实际可见通知验证通过，两次下载与回载逐字节一致。浏览器正式beginBattle还设置原screenTextStyle `{ink:170,shadow:161,plain:false}`，所以与旧核心诊断的检查点哈希不同。剔除仅此已核实的原样式字段及相应校验值，全部其他序列化数据一致。无页面错误或外部网络请求。未自然浏览器通关ORC16，未验证原画奖励路线的浏览器自然演出或有声时序；两条结算路线的对照在真实核心宿主完成。

## 构建和审计
核心TypeScript编译通过，离线1268/1268，架构1356导入零违规，原函数注册表审计通过（IDA导出缺失，partial状态不升级）。正式Vite typecheck/build缺vite/client；Vitest未安装。独立HTML两次构建逐字节一致：
`7d6e378cf4739645cc3a6d731b44ec96c68ba7194c6a40926fee1175281f5e3a`。
不将离线断言、两条真实诊断或单次自然首战当作591项全量发行或393项自然冷启动通过。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch288-player.html
OTT_HOST_FIXTURE=host-fixture.json OTT_HOST_CHECKPOINT=host-checkpoint.json OTT_HOST_FALLBACK_CHECKPOINT=host-fallback-checkpoint.json node tools/verify-post-restore-host-288.mjs <TunTown目录> host288.json
python tools/verify-player-post-restore-host-288.py OpenTunTown-Batch288-player.html <CHS.zip> host-fixture.json host288.json host-checkpoint.json host-fallback-checkpoint.json browser288.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> opening288.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural288.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-288
```
报告在 docs/validation/post-restore-*-288.json。原游戏、fixture、生成的存档留在本地，不发布。

## 后续
Batch289 优先处理战后逐步表现与音频事件同步，以及真实返位期间未迁移的复合回调；扩展正式恢复事务跨章节胜利、回退和存档合同。正常速度对白遗留问题、完整DOS时序/双盘CD BIN、移动真机、591项发行和393项自然冷启动合同及正式Vite/Vitest仍待闭合。
