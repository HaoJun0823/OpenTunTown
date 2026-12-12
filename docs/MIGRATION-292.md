# OpenTunTown Batch292 — 返位 GF/MAPW 副作用隔离及寄存器证据

## 范围
从已交付 Batch291 继续。生产代码修改限 OriginalEvacuationGf.ts、MapwWorldRuntime.ts、ChnaBattleSession.ts 和 player/main.ts。新增5项离线测试、真原资源专项及浏览器回载验证器；保持原始数据驱动路线、存档版本1、战斗结算、依赖锁及591项历史合同定义。源包不含原商业游戏资源、生成的存档、诊断种子或依赖目录。

## 实现及设计选择
原版 @2FE7D/@2FE99 的直接返位GF绘制先于 @2FEA4 所调用的 2FBC1/2FBCC 地图更新。本轮复用已有 F9/F8 解码：
- 直接返位GF仅在真正绘制的move或release阶段收集原16位采样编号和播放参数；重建的phase2准备姿态不重播以前的音频，最终坐标写回没有音频。其他未支持的GF效果仍拒绝。
- 保留行为演员的MAPW绘制只在返位复合投影的显式deferReturnSounds分支允许F9/F8，普通战斗调用仍沿用原来的拒绝守卫。
- 校验请求归属、有效16位操作数和支持的事件种类。按每轮直接GF→MAPW回调的真实执行顺序记录音频，未执行的超时后阶段不进入effects.audioRequests；合成的延长轮及最终坐标写回不重复直接GF声音。晚期异常不返回部分事务结果。
- effects.registers保留投影前后的独立旗标、变量和RNG证据，并传给战后预览摘要。读取或修改该副本不改源游戏状态。没有将忙路径、占地、GF游标或寄存器写入真实恢复事务。
- 播放器仅在有复合投影音频记录时提示记录数量；原无声预览不调度音频设备。F9/F8是已知请求的参数记录，不是全部采样已预加载或可播放的保证。原状态提交及实际分帧音频仍待处理。暂不改变原地图重载@34587、正式20步更新、名义计时、宿主节拍或普通战斗回调。
- 完整GF阶段仍预计算；即使未执行阶段出现未知效果，当前仍可能保守拒绝整段。没有解决原DOS精确硬件时序或完整返位状态迁移。

## 真原资源专项
原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`，重新核对原返位及计时分支字节合同。
1. 原MAPZ GF1057方向0，使用受控几何样本真正调用新版返位GF解码，连续7次移动绘制再释放，获得第2步F9 play140 loops1（10916 PCM字节），第7步F9 play138 loops1（5316 PCM字节）和F8 stop140。直接对照小端原始操作数及真实WAV.LSK样本，三请求一致；准备和最终阶段没有请求。这是原资源动画受控解码，不是原剧情中撤离演员自然使用GF1057。
2. 真场景300中保留演员槽19的MAPW202程序，原指令地址5450、相对PC302、opcode2、方向0。诊断性替换该演员的GF为1057并设置已绘制一次的实际游标；保留真实MAPW方向指令。普通battleMapSweep拒绝音频，新显式返位分支执行该真指令并解码play140 loops1，无须伪造callback声音，诊断源保持不变。这是有控制的原资源组合，不是自然剧情。
3. 原场景300/ORC16的混合返位样本，诊断镜头与291一致、3撤离演员、14保留行为演员。81轮、83帧、72种不同RGBA、1134槽访问、315指令、426位移、304次GF绘制。全部83个RGBA哈希和81个更新摘要与291历史报告完全相同。原始混合样本没有自然声音请求。
4. 同一混合样本的隔离注入对照：将上述真实请求绑定到直接GF阶段及MAPW回调证据边界，按序保留5条请求（第2轮2条、第7轮3条；直接GF在同轮MAPW之前）。第82轮的合法注入请求因81轮计时退出未进入结果；最终坐标阶段无音频。第81轮分别注入越界参数、非保留演员归属和未知presentation效果，3类均拒绝，源状态不变。不能把这些注入请求描述为自然音频播放。

## 真实诊断胜利及状态
重跑291的真实ORC16数值诊断胜利（调整诊断镜头），27行动、2229战斗帧，进入原48恢复等待。复合投影81轮、83阶段、忙路径[1,3]，记录RNG5624→5632；正式提交仍为5624、金钱1010，后续脚本正常结束。本场没有自然音频请求；没有native visual bank，实际预览图像为0帧，不能算作混合返位完整演出成功。状态收据不是正式存档状态，原恢复继续使用旧已验证逻辑。
合成测试另验证旗标和变量变化记录、音频复制隔离、常规战斗拒绝守卫、非法owner、非法参数、晚期未知效果及直接GF释放阶段等边界。

## 自然首战与实际浏览器
真实原标题→序章→自由地图→ORC1胜利，10次行动、828战斗帧、259回调、正式20步恢复更新，220槽访问、46指令、51位移；金钱520、RNG164、存档回载成功。检查点与291逐字节一致：
`074cc234fd70f141635bf69604b0a19fa088377ea7e4bb2d65ec5a6d53be357b`。
该路线未自然触发本轮混合返位声音。
实际Chromium加载291及292独立HTML，导入真实CHS.zip和本轮生成的首战检查点，通过原标题、回载RGBA、文件下载、重复导入、暂停画面一致性检查。页面错误0、外部网络请求0。此处未验证混合返位浏览器播放或物理音频设备；不能算作自然混合胜利或DOS时序验证。

## 构建与审计
核心TypeScript编译通过，1285/1285离线核心断言（新增5项），1359个架构导入零违规。原版函数注册表审计通过；初次运行因新代码导致源码行号变化失败，更新两张台账共52处精确源码位置（包括1个已变化的函数签名锚点），重跑通过，原有partial覆盖状态不升级，IDA完整导出不可用。正式Vite typecheck/build缺vite/client，Vitest未安装，不能把离线断言当成正式锁定依赖工具链全量通过。独立HTML两次构建逐字节一致：
`3dc5e8be845f69e70e1e93acfc5d01554f0d47701ebd555c44d0684c1567163e`。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch292-player.html
node tools/verify-return-effects-292.mjs <TunTown目录> effects292.json
node tools/verify-return-timer-victory-291.mjs <TunTown目录> victory292.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural292.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
python tools/verify-player-checkpoint-292.py <Batch291-player.html> <Batch292-player.html> <CHS.zip> natural292.json.checkpoint browser292.json
```
专项JSON见docs/validation/return-effects-*-292.json；历史291报告保留不改写。诊断数据及本地生成存档不随源码发行。

## 后续
Batch293优先核实34587地图重载对保留演员、旗标、变量、随机数及共享路径池的真实继承边界；先建立正式状态事务的正确所有权，再考虑音频播放。完整DOS计时、返位状态提交、正常速度对白遗留问题、591项发行合同、393项自然冷启动合同、双盘CD BIN及移动真机验收仍未闭合。
