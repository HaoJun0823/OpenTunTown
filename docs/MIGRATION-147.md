# Batch 147：导入本地 IDA 元数据，独立屏幕寄存器与索引色滚动

基线为用户提供的 12-01 Batch146 源码（672aa31e45847e3cdefb8cf95e52ee68366ffad7）。保持通用引擎、原数据权威和零剧情白名单。本轮优先处理影响核心执行的剩余分派语义。CD BIN 不作为本地开发先决条件；最终光盘与 DOS 实机差分留本机。

## 证据与迁移

- 用户提供 IDA 9.3 schema1 元数据；原 EXE 442647 字节、MD5/SHA256 均匹配旧台账。`audit-native-registry.py --ida-export` 验证 1313 实际函数（历史记录1312），原399登记入口中392唯一归属、7无唯一归属。唯一可解析直接调用边2725，未解析调用记录34。只保存已登记入口的归属与统计，不随源码发完整元数据，不把 xref、函数名或函数归属等同语义完成。
- 09 @1F343：bit15 清除后为显式物理槽，缺 bit15 则取 52317 当前槽；2818A 两次仅扩展各坐标字低8位，写 BF59/C279 独立屏幕基准，而非地图位置。新增 OriginalBattleActionRuntime.screenPosition 与 BattleActionScriptSession 路由；严格要求已绑定战斗槽，不按实体ID查找，不制造缺失槽。335B6 在调用脚本后先恢复调用槽屏幕寄存器，再做原清理；只恢复调用槽，不回滚其他槽写入。无静态09地址见证，当前仅合成的已绑定战斗动作上下文，不宣称通用 field/全部200槽。
- 71 @2123A：同一 arena 从 +963 向0正向复制 0x3D90 个 dword，即63040字节，随后12783刷新64000字节 VGA 可视范围（不是改调色板）。最后960字节不变。源 +64000..64002 三字节仍无实际初始化证据。OriginalIndexedScroll 将 native bytes/known mask 与 Web显示分离；未知字节继续未知，在显示投影中保留该位置上一次画面，不伪造原内存值。明确种子可精确复制三字节，反复 shift 传播未知标记，redraw 只重置可视域。未知不是0填充或按剧情补丁。
- 1E @1FA94 调用1CEA2、11B0D、11E84、12783、2C9B4、2DB45；11E84 bit7禁止绘制，bit0进入仅地图图像绘制。ChnaWorldSession 只在有权字段绘制后登记快照，惰性生成与播放器共用的索引色 field compositor；71只修改此缓冲并产生 present 等待，不额外更新 sweep/camera/RNG。播放器正常与加速播放都给 present 边界一次展示机会。影片、文本层、图像独占、战斗切换等不冒充 field buffer；无owner显式停止。仍非全局持久 4MiB arena、未证明跨会话尾字节和完全原机绘制/刷新顺序。
- 新导出定位到156E0（scene_load_map）：156E0 test 5234D,2；156F0 AND 5234D,FC。1497A 的149C1 与20ACB的20AFF均直接调用此函数。旧实现转场继承全部控制位，可能使已释放图像的bit0/1在普通地图永久残留，进而阻塞71。按原条件清除这两位并保留其他位，接入地图转场与4A；同步 host mapImageControl 镜像。测试穷举256种控制值，真实释放后TS路径合成回归断言清零。

## 实测与限制

最终代码 core TS 编译通过，Node严格断言适配器923/923（146=915），1165 imports 零架构违规；独立播放器编译通过。真实静态目录71共221处（CHNA14 198、CHNA16 23）；选择三个实际段落的原始1E/71对，在原 scene5独立诊断种子下各推进两次，6次64000字节逐位置断言、未知3字节标记、重复run不重复执行、实际合成RGBA与present边界通过。未取得自然进入这些后期演出的前置状态；非跨完整剧情段落或 DOS 像素差分。无owner的真实71显式拒绝。见 `docs/validation/indexed-scroll-147.json`。

在最终显示控制位补丁前，本批已运行真实47固定战斗全部提交（134 phase1、18 phase11、5 phase15），真实11地图 checkpoint 往返、23拒绝与门户迁移；146的媒体/倒计时诊断回归通过。最终补丁后重跑核心、真实71诊断、架构与独立播放器，未重新完成全套真实战斗/存档及浏览器回归。自然新游戏验证运行超时，只确认本轮开场4脚本到scene8，不登记首战通过；146历史自然结果保留。标准typecheck/build仍缺vite/client，npm test找不到vitest；离线适配器和独立编译不是完整Vite/Vitest。无真实DOS、CD及IDA交互差分；旧JSON存档可能带历史显示控制位，恢复时不猜测其原始状态。

184P/1D（09/71 D->P；70正计数仍blocked）。不提升I/V/R。下一阶段优先70的实际ORC9倒计时冻结、嵌套执行和调用方恢复，然后分阶段扩大自然主线验证。保留原时序、并发战斗、完整显示arena、CD/DOS存档等缺口。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-indexed-scroll-147.mjs "$T" "$R/scroll147.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json --output "$R/native147.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed147.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint147.json"
node tools/verify-media-interlude-146.mjs "$T" "$R/media147.json"
npm run build:player -- "$R/player147.html"
```

用户自备原始资源和 IDA JSON；不发布原数据、EXE、完整逆向清单、截图、CD镜像或本地分析报告。
