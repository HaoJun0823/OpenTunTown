# OpenTunTown Batch282 — 战斗 2FBCC 共享实时类型修复

## 范围及原版依据
从用户的 Batch281 候选版继续。本轮生产核心只修改 `src/core/scene/MapwWorldRuntime.ts`，补齐复合回调的一个真实状态所有权缺口；不冒称完整 `2FBC1` 已实现。不修改战斗结算公式、剧情内容、随机数算法、存档格式、依赖锁或591项合同定义（仅更新baselineBatch/playerBuild为282）。

原 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。读取本地原LE代码并反汇编，不运行DOSBox/IDA。@2FBC1先调用2FC27（11B0D镜头、2FBCC MAPW、11E84绘制及34A99/34EC9/350B4 HUD），再调用2FC46（12783、2C9B4、2DB45刷新/硬件节拍）。@2FBCC以AC95物理槽顺序，FDD9 mask2及D219非零为门，@2FC03减少D539 AH，@2FC10将AL装入AH并调用1CFB5，不按角色类型跳过。@1D37D MAPW10通过位15选择目标槽，@1D3A6将16位类型零扩展为dword，@1D3A9写CEF9，@1D3AF调用1CBC9；MAPW11 @1D3B5调用CHNA共享1F5E3服务，@1F81C写同一CEF9并走GF更新。可复查签名见真实数据验证工具。

旧版对CHNA15类型写入有显式liveTypes列，MAPW10/11却只写打包field08，导致随后读取实时类型、恢复记录和依赖实时列的逻辑仍使用旧值；且旧MAPW仅接受0..255。现在同一事务草稿复制liveTypes，统一类型写入入口；已有显式列或宽类型的MAPW写入更新该列，CHNA继续显式写入，保留宽字直至已有的恢复低字节投影；普通窄MAPW且无显式列的旧打包投影保持不变，场外仍限8位。GF刷新恰好一次，任何后续槽失败时整个草稿不发布。原版完整动态占用、跨槽/非保留所有权、GF其它寄存器、定时回调出版限制等仍受已有安全门约束。未放宽未知副作用或把完整dword实时世界、原硬件调度冒充实现。

## 实际验收
- 核心编译成功，离线同步断言1247/1247（新增4项，含宽值、MAPW10直接/指定槽、MAPW11、旧窄值、同一回调后续槽失败回滚）。架构1350导入零违规（临时全局TypeScript链接，不入发行）。原版注册表185分发表项/401已知入口/492+778源引用/225依赖核对通过。正式typecheck/build缺vite/client（TS2688），Vitest未安装，未计为标准工具链通过。
- 真原资源静态扫描621个不同可链接MAPA头，25个mask2非零行为槽，15个不同MAPW程序，静态图0个问题。仅两条适用真实类型写入，均为场景200 slot28 ID437 MAPW455，PC8及PC30（MAPW11，当前头选择400，类型2及7），没有发现真实宽值写入。隔离诊断设置原始PC及CHNA15显式种子0x0305（773），未自然触发。独立281模块保留错误773，恢复低字节5；282得到2及7，恢复低字节2及7，打包原背板5不变。两版相同诊断种子的GF画面、一次绘制、PC推进、RNG5052及草稿未修改断言通过；共验证8个真实WSK帧。无种子普通窄值路径也通过。宽值使用合成向量覆盖，不声称原剧情宽值已触发。最初测试把有/无CHNA种子的GF帧相等作为断言，发现CHNA本身额外绘制一帧，修正为相同种子的新旧对照；未改变引擎以迎合测试。
- 真实资源隔离战斗合同91：场景200 ORC14、场景300 ORC16，各20/27行动，1127/2229次2FBCC更新，2643/8608次指令，2628/10841次移动；其中场景200执行1次原MAPW11。两场战后提交成功，完整报告与独立281基线逐字节一致，SHA-256 `4fc542b6b2584609d76616a3cf22d20fb14ac433663031bd79b4f033eb83f1fd`。既有激活诊断种子，非自然战役或DOS时序。
- 真ORC108合同137：6种动作/表现组合的同步完成与逐回调执行结果一致（26/17/29/17/34/17回调），20行动前缀含693次暂停，动作取消/重新开始、无效目标、后期回调失败回滚通过。未宣称完整并发调度器或自然通关。
- natural-opening 123合同完整运行，10行动、828战斗帧、259回调、战后金钱520、RNG164、场景202、普通帧1532、187脚本提交。报告/检查点分别与281逐字节一致，SHA-256 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa` / `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。未自然触发本轮显式类型交叠诊断。
- 独立HTML连续两次构建逐字节一致，SHA-256 `beca03001226a337bc5f8b233464f7b46150748f88d363564f0f232f1dda55b5`。Chromium使用最终HTML set_content及真实CHS.zip，原标题、两段自然对白、原尾部像素差分各41、隔离滚动确认回归通过。390px视口无溢出，0页面错误、0外部网络请求。未完成新类型交叠的自然浏览器触发，未重跑281的返位浏览器隔离测试（源码预览层未修改），非file://导航或真机验证。

## 阻塞及后续
Batch283优先处理战后20次实时更新的实际所有权和阶段边界，继续核对2FC27/2FC46而不是把宿主帧当作DOS硬件节拍。此次仅修复2FBCC共享类型列的一个子问题，尚无完整2FBC1、动态占用/全部GF、原版返位实时同步或复合回调的DOS像素/时序对照。Batch280正常速度自然逐字浏览器测试仍待解决；591项发行合同、393项自然冷启动合同未全量重跑；移动真机、自然返位浏览器流程及缺失CD BIN音轨仍未闭合。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch282-player.html
# 在独立Batch281目录 build:core，再从282目录：
node tools/verify-battle-live-types-282.mjs <TunTown目录> live-types.json <Batch281/.lsk-check绝对路径>
node tools/verify-chna-battle-mapw-91.mjs <TunTown目录> mapw91.json
node tools/verify-resumable-battle-137.mjs <TunTown目录> resumable137.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> battle.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
python tools/verify-player-speech-fast-282.py OpenTunTown-Batch282-player.html <CHS.zip> docs/validation/speech-tail-natural-279.json docs/validation/speech-scroll-browser-278.json browser.json
```
91合同可在独立281目录重复并比对报告SHA。原始资源、生成的存档/检查点和诊断素材留在用户本地。见 `docs/validation/battle-live-types*-282.json`。
