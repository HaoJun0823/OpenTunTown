# OpenTunTown Batch304 — MAPW1D 原版 GF 变体共享服务与调用证据

## 范围和工程决定
基于 Batch303。生产代码仅修改 `src/core/scene/MapwWorldRuntime.ts` 和 `src/core/scene/Animation.ts`，新增4项离线核心测试。原资源、剧情、战斗数值、存档格式1、依赖锁及604项发行合同既有定义不变，源码/播放器构建身份更新为304。以原版实际调用证据扩展共享服务，不按角色或场景编写生产特判；诊断样本与自然执行明确分离。

## 原版字节合同
实际 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。
- `1D8DF` 读取MAPW操作数，将其移至GF高字并与F159高字比较；相等直接走1D8FC，不调用重置；`1D8F7` 的E8相对调用实际目标为 `31E85`。两分支均在原分派器消耗opcode之后继续消耗2字节操作数。
- `31E85` 保留F159低字，写入GF高字，EE39清零，清D539的AH而保留其他位。此次映射为变体、动画游标和剩余延迟；完整原生66列寄存器仍未闭合。
- `1CBD9` 比较描述符标记4647h，非重映射描述符在 `1CCF2` 返回原动画ID，不读取变体索引。新增 `startMapVariantCursor` 保留0/2/4变体输入的检查；对直接GF选择原方向资源，对重映射使用既有有界解码。低HP的2/7自动选择、FC/FB前缀和短跳、未知绘图/音频效果及其他高字仍不完整，不扩大既有保护。
- 在保留演员及战后恢复的有界MAPW分派中允许十进制29（0x1D），使用同一 `setVariant`：相等时不清游标和已重载的延迟；不等才清游标及剩余延迟。切回战斗高字2时使用已有phase2标记；切换本身不画图，下一次明确GF调用才绘制。未支持的变体和后继指令仍拒绝完整草稿。

## 实际资源证据及限制
MAPW9起始地址2178（MZ+512数据内），实际指令29、操作数2、下一地址2182；后续为30、31、0。全原地图头按不同header扫描发现6个静态绑定演员，scene200的槽58/59/66/67、scene300的槽59/60，均为隐藏type3、mask0。将其分别隔离强制置mask2的6次初始化均被原有GF保护拒绝，报 linked/tile-shift or animation flag effect；不改变保护、不虚构战斗图像。首轮验证尝试直接初始化该集合失败，最终报告保留全部6个拒绝结果。
另取原scene300的14个真实保留演员（原GF215/216及真实MAPW501/502/503/508等），仅在隔离副本中绑定实际原MAPW9、PC0并单独调度目标演员。初始化使用真实GF、真实WSK及地图资源，原始程序字节不改。14个同变体2分支保留游标和重载延迟、14个从诊断变体0切换至2分支清零游标和剩余延迟、PC均为4、事件均无绘制。原姿态、位置及其他状态不变。与303编译版比较，同样14个样本均被旧分派守卫拒绝29；新版仅接受当前有界分支。真实直接GF215/216在0/2/4下的首个解码步骤及WSK图像一致（14个样本）。每个样本等待原重载延迟后，后继opcode30仍按既有守卫原子拒绝；源状态不变。以上为真实资源控制组合，不是自然保留演员原程序或自然战斗胜利。
新增4项离线测试：重复相同变体、2→4→2直接GF及游标、战后20步有界恢复使用同一服务、不支持的7原子拒绝。全部通过。未为得到通过而降低原GF验证限制。

## 调用台账
新增1D8DF→31E85显式原E8调用位置1D8F7的字节核对；登记地址仍401（394有历史IDA归属、323不同owner、7未解析）。226条证据关系（204个不同from/to），其中新增1条带可执行字节核验的直接调用位置，不代表完整调用图。更新188处因源码变化漂移的精确锚点及三个函数条目引用；新增战斗MAPW范围计数校验及显式rel32目标字节校验，2项新增台账测试通过。33项Live MAPW中有界战斗入口22→23，尚拒绝11→10；23不等于23个完整原生指令闭包。185分派项仍全部partial，IDA完整导出不可用。

## 实际回归
- 自然标题至ORC1首胜，10行动、828战斗帧、259回调，20次正式恢复；金钱520、RNG164，完整报告与303逐字节一致，检查点与302自然前缀起点一致。未重跑302后续全前缀。
- 原生混合ORC16：原资源接触诊断与强化诊断队伍，29行动、2411个战斗帧、3撤离演员、14保留演员、83返位帧+20恢复帧、78种RGBA，金钱1010、RNG5704，存档回载与8帧续行通过。完整报告与299逐字节一致，不含新诊断MAPW9绑定或人工战斗视觉/音频。该隔离路线不是自然通关。
- 实际Chromium加载303/304独立HTML，导入用户CHS.zip和真实自然ORC1检查点，原标题、回载RGBA、实际下载、重复回载及暂停稳定通过，页面错误0、外部网络请求0。未在浏览器中执行新诊断变体分支或重新自然打完首战。
- 核心TS编译通过，1306/1306离线核心测试、15/15台账测试、1361模块导入零架构违规，原版函数台账审计通过。两次独立HTML构建完全相同。

自然检查点SHA-256 `355f7ceefb0352704ec0a9230a1faa4b77e56e05925896d00c21f768b2dc1805`。混合ORC16检查点SHA-256 `ba9d150bab9c6eb10edb3242852f836843cda7f24400f3c35f19224e6e938f43`。播放器SHA-256 `6b2179674005405198ffe9bf06ab423a80d035e721a2808cd11bf35459e037f4`。

## 未完成项
正式Vite typecheck/build缺vite/client（退出2），Vitest未安装（退出127）。本轮未重新运行604项完整发行合同、393项冷启动依赖、55条全跨场景矩阵、302自然前缀续行或303完整对白浏览器专项；不能以历史记录替代本轮验收。189历史检查点、完整原生GF低血量/前缀及其他战斗MAPW（尤其1E/1F）、完整调用图、DOS精确时序、正常难度自然通关、双盘CD BIN和移动真机仍待完成。

## 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
python tools/test-native-registry.py
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch304-player.html
node tools/verify-map-variant-304.mjs <TunTown目录> variant304.json <独立编译303/.lsk-check/src/core/scene/MapwWorldRuntime.js>
node tools/verify-cross-scene-restore-298.mjs <TunTown目录> mixed304.json --mixed --native
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural304.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
python tools/verify-player-checkpoint-304.py <Batch303-player.html> <Batch304-player.html> <CHS.zip> natural304.json.checkpoint browser304.json
```
原资源不随源包发行；完整新证据见 `docs/validation/map-variant-*-304.json`。下一阶段优先沿302正式策略推进自然主线基线，并继续核实战斗MAPW1E/1F的实际领导者坐标/嵌套脚本所有权，复杂对白随后处理。
