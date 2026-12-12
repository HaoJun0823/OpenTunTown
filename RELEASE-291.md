# OpenTunTown Batch291 — 原版返位计时退出投影

## 范围及证据
基于已交付 Batch290。生产代码限 MapwWorldRuntime.ts、ChnaBattleSession.ts 和 player/main.ts；新增3项离线核心测试、3个专项验证器。存档版本1、战斗结算、依赖锁及591项历史合同定义不变。真实原EXE SHA-256：`1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。

直接核对原LE代码：
- @34137 在胜利返位之前将75F1设为15；@34183调用2FCB3，@34188随后恢复地图。
- @2FCC2 清75ED，发生在路径池重置及路径申请之前。
- @2C602/@2C608，原计时回调分别增加75E9（帧等待）及75ED（累计值）。
- @2DB45 非快速分支等待75E9>=75F1，然后清75E9；快速分支跳过等待。
- @2FEA4 执行2FBC1后，@2FEA9比较75ED与0x4B0，@2FEB3为JA，严格大于1200时优先退出，不执行本轮的全池忙检查。
- @2FEE0 调用占地清理服务1CD03，随后将目标FAB9直接写入位置BC39。该出口没有额外GF调用或释放整个寻路池。

本轮采用确定性名义模型：每次已执行的复合回调累计15个原计时单位；因此第81轮累计1215时退出。未模拟真实路径准备耗时、上一帧残余计数、回调工作时间、快速模式硬件中断或完整2FBC1声画服务。不能将81轮当成原DOS必然轮数，也不能把计时单位直接当毫秒。继续保留宿主播放节拍及只读预览；真实游戏世界、路径池、RNG、奖励与脚本不受投影影响。最终显示投影只直接写目标坐标，保留最近一次实际执行的GF姿态，保留忙路径证据，无额外回调；并非完整原版占地清理或状态提交。原GF阶段仍预先解码，因此后续未支持的GF仍可能导致保守回退。原独立返位未应用本轮共享复合计时模型。

## 新增边界测试
三条真实调度合成断言全部通过：第80轮恰好1200且池清空，正常退出；第81轮1215且池恰好清空，仍优先标记计时退出；第81轮池仍忙，保留未释放缓冲、禁止新增GF和回调、源状态不变。既有共享池延长及拒绝守卫继续通过。离线核心1280/1280。核心TS编译通过，1359个架构导入零违规。首次架构检查缺本地typescript模块，链接本机全局TypeScript后重跑通过；首次函数台账因新增源码导致行号漂移失败，按实际源码修正52处精确锚点（仅行号）后重跑通过，IDA完整导出不可用，partial状态不升级。

## 真实资源混合投影
场景300/ORC16，诊断视口(0,0)，与290相同的5次种子更新、3个撤离演员及14个保留行为演员。独立编译290后用相同资源、样本与初始状态进行差分。290的83轮改为291的81轮，前82个投影阶段（准备+81次回调）完整对象相同；与290历史报告相比，前82张RGBA哈希、前81次回调摘要全部一致。
291：83帧，72种不同RGBA，1134槽访问、315 MAPW指令、426位移、304 GF绘制，所有光栅分支受支持；忙路径[1]，未结束撤离角色槽28从16140直接恢复16136，保留上一GF姿态，少执行2个历史预计算阶段，最终未再执行回调。随机数5148不变，重复投影确定、原源状态不变。这是原资源隔离投影，不是完整自然战斗或DOS计时差分。

## 真实诊断胜利
复用290调整视口的真实ORC16数值战斗，27行动、2229战斗帧，进入实际48恢复等待。290在501轮安全预算内未清空路径池；291在81轮按名义计时退出并生成83个演出阶段，忙槽[1,3]（包含未完成撤离槽28），投影随机数5624→5632，源世界/脚本/历史不变，最终正式提交随机数仍5624、金钱1010。诊断数值战斗无native visual bank，实际预览图像帧为0；不能宣称完成了真实战斗的混合返位渲染或浏览器全流程。另一个隔离混合样本已成功渲染83帧。

## 自然首战与实际浏览器
真实原标题→序章→ORC1胜利，10行动、828战斗帧、259回调；继续使用289正式20步更新演出入口，220槽访问、46次MAPW、51次位移，金钱520、RNG164、存档回载通过。自然检查点与290逐字节相同：
`074cc234fd70f141635bf69604b0a19fa088377ea7e4bb2d65ec5a6d53be357b`。
此自然路线未触发本轮混合返位超时，不计作新增机制自然验收。
实际Chromium加载290/291独立HTML，分别导入用户CHS.zip及真实首战检查点（290的检查点与本轮重跑逐字节一致），原标题、回载RGBA、文件导入/导出、重复导入、暂停稳定均通过；页面错误0、外部网络请求0。仅旧存档浏览器回归，尚未验证本轮混合返位浏览器完整演出。

## 构建及限制
独立HTML连续两次构建完全一致：
`65c3a934e7ce3c43a2794a6339e3d9c0287c23735fec28b6fecf3b5a5f565734`。
正式Vite typecheck/build缺vite/client，Vitest未安装。原版硬件实际计时、返位完整副作用及正式状态事务、正常速度对白遗留问题、591项发行合同、393项自然冷启动合同、DOS双盘CD BIN及移动真机验收仍未闭合。源包不包含游戏原始资源、诊断fixture、存档或依赖目录。保留290历史专项验证器及报告不改写，旧83轮断言应在290源码上复现。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch291-player.html
node tools/verify-return-timer-291.mjs <TunTown目录> compound291.json <独立编译290/.lsk-check/src/core/scene/MapwWorldRuntime.js>
node tools/verify-return-timer-victory-291.mjs <TunTown目录> victory291.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural291.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
python tools/verify-player-checkpoint-291.py <Batch290-player.html> <Batch291-player.html> <CHS.zip> natural291.json.checkpoint browser291.json
```
详见docs/validation/return-timer-*-291.json。下一阶段优先迁移返位GF及MAPW真实副作用的事务边界；不能直接将只读投影RNG或忙路径写入存档。
