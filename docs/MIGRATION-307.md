# OpenTunTown Batch307 — 有界 MAPW 快速路径退出及屏幕寄存器朝向

## 范围与设计
基于已交付 Batch306。生产修改仅 `src/core/scene/MapwWorldRuntime.ts`，新增6项离线核心测试、原资源专项及实际浏览器存档对照。构建身份307，保留原始资源、剧情、战斗数值、依赖锁、存档格式1、604项正式发行合同和393项历史冷启动闭包。本轮没有将猜测的战斗坐标写入世界或存档。

## 原版字节及调用证据
实际 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。逐字核对10段原代码：
- @1D847 保存行为PC，@1D864调用1D10F；@1D10F在F479的AH为零时清描述符返回，原始FF终止分支@1D161..1D180释放busy字节、清描述符。@1D8A1判断F479为零先于BF59屏幕比较，@1D8C7恢复PC并只在仍有描述符时退回2字节。普通有路径循环上限20及无净位移释放规则未更改。
- @1D904直接比较原BF59与AA01的无符号dword，JA选择4，否则6；@1D92F调用1C756一次。与CHNA20E80带sprite偏移、钳位的朝向逻辑不同。@28372以原行字节余数乘2减viewport像素形成AA01；@2F8C9/2F8CE将另一物理列BF61直接复制入AA01，说明不能由当前战斗队伍地图坐标简单推定AA01。
- @1D935/@1D98A扫描扩展足迹的bit29；@1D9AE直接调用1EF67，仍要求完整嵌套剧情所有权。未开放31/0x1F。

## 实现边界
1. mode1（普通战斗及复合返位回调）的28/0x1C：只允许没有F479描述符或独占活动缓冲当前字节明确为FF；不读取viewport、不移动、不额外绘图，终止时保留缓冲残余字节/游标及目标。拒绝移动中的、陈旧或有其他载体别名的描述符，绝不把未知路径伪装成正常结束。
2. mode1的30/0x1E：仅接受调用者拥有的单次 `BattleMapFacingRegisters`，提供uint32 BF59及AA01。缺失、非法或未绑定槽拒绝；不持久保存输入。普通战斗及返位宿主目前尚未自动捕获这些寄存器，因此常规未提供输入的mode1仍被守卫拒绝。不是完整原版战斗朝向迁移。
3. mode2（20次恢复地图回调）拥有普通地图碰撞、leader及viewport，允许28使用既有普通路径处理（含活动路径及终止），30使用原始字节锚点像素和无符号比较，保留非整格偏移，不加入GF sprite偏移。普通探索的30也使用同一原始字节锚点算法。未知GF效果及嵌套脚本仍受既有事务守卫保护。
4. 6项新增核心测试覆盖无描述符、独占FF、移动/别名拒绝、缺失/非法/无符号等值和边界寄存器、非整格坐标及mode2 20步（含实际移动一步再释放）。保留源状态、RNG及已有路径安全规则。

## 真实原资源隔离专项
两个bank扫描28/30/31分别有104/1/1个不同指令地址。按不同原地图header统计，只找到MAPW9的6个未标mask2隐藏演员，各有30/31引用，共12条；没有静态保留演员引用这三项指令，不排除运行时赋值。选取真实scene300的14个已有phase2保留演员，单独调度各自副本，绑定原MAPW1 PC6地址1414的28，或原MAPW9 PC4地址2182的30（后继31在2184）。原字节不修改；寄存器及终止/移动缓冲是受控诊断输入，而非DOS捕获。14次无路径退出、14次FF释放、14次移动拒绝、42次显式朝向（等值、左侧无符号负值及反向），逐次核对GF实际解码与WSK图像、PC、事件、RNG、源状态。14次缺输入和31拒绝。另14次实际mode2 20帧独立投影，共280帧，检查每个原GF绘制及程序后继地址，使用长延迟保留同一所有权。首跑mode2测试预设第一帧派发，但源倒计时为255，实际正确等待；修正诊断种子为当前到期的0后重跑通过，未修改生产行为迎合测试。
旧304真实GF变体专项也重新执行（本轮未提供独立303比较模块），仍为14演员两种变体分支成功、6个隐藏演员初始化拒绝。调整验证器接受新版明确BF59/AA01守卫错误，继续确认未提供输入时后继30原子拒绝。

## 函数台账
33项Live MAPW有界入口23→25，尚无入口10→8。注意25包含需要显式mode1寄存器的30，不能视为25个可自动调用的完整战斗服务。新增三个可执行rel32调用位置1D864→1D10F、1D92F→1C756、1D9AE→1EF67；共229条文档证据关系、207个不同关系、4处显式直接调用字节校验。修正175处源码行号锚点（84+91），原185分派仍全部partial，401登记入口及归属不变，IDA完整导出仍不可用。

## 实际回归及构建
- 原生混合ORC16真实资源受控接触及强化队伍：29次行动、2411战斗帧、3撤离及14保留演员，83+20帧完整返位/恢复，78种RGBA，核心完整报告与304逐字节一致；未在自然战斗触发新增28/30或注入新音频。
- 自然标题至ORC1胜利：10行动、828战斗帧、259回调、20步恢复，报告与303逐字节一致。检查点 `355f7ceefb0352704ec0a9230a1faa4b77e56e05925896d00c21f768b2dc1805`，与302冻结起点一致。未重跑305全部25个后续检查点。
- 实际Chromium分别加载306与307独立HTML，导入真实CHS.zip和上述自然检查点。原标题、存档回载RGBA、实际文件下载、重复导入及暂停画面一致，页面错误0、网络请求0。未在浏览器实际执行新增隔离MAPW分支或混合返位全流程。
- 核心TS编译通过，1318/1318离线核心，15/15台账测试，1361模块导入零违规。原版函数台账审计通过。两次独立HTML构建逐字节一致，SHA-256 `20878782c1b8a69244bb0183a379833abd304f8c859ae73d98583e50642ae79f`。

## 未完成项
正式Vite typecheck/build缺vite/client（退出2），Vitest未安装（退出127）。604项发行合同全量、393项冷启动闭包、55条跨场景矩阵、305后续自然检查点及306滚动对白专项本轮未重跑。仍缺189历史检查点、mode1实际活动快速路径及AA01宿主寄存器寿命、1F嵌套脚本、完整IDA调用图、DOS精确时序、全自然通关及移动真机。源包不含原始商业资源、生成存档或依赖目录。

## 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
python tools/test-native-registry.py
npm run build:player -- OpenTunTown-Batch307-player.html
node tools/verify-mapw-shared-307.mjs <TunTown目录> shared307.json
node tools/verify-map-variant-304.mjs <TunTown目录> variant307.json
node tools/verify-cross-scene-restore-298.mjs <TunTown目录> mixed307.json --mixed --native
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural307.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
python tools/verify-player-checkpoint-307.py <Batch306-player.html> <Batch307-player.html> <CHS.zip> natural307.json.checkpoint browser307.json
```
报告见 `docs/validation/mapw-shared-*-307.json`。下一步优先从305冻结自然链继续训练、决斗及后续主线；再核对完整AA01及BF59战斗寿命、活动快速路径与嵌套剧情所有权。
