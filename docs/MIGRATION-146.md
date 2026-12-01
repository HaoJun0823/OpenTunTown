# Batch 146：原光盘条件与战斗定时剧情契约

基线 `d5142c9fcaf31486bd160991a2a5d588cea6585c`（Batch145）。继续以通关Alpha的公共
缺口为优先，不按角色/剧情ID扩大正式引擎准入。
本轮完成74有界执行路径，核实70是战斗外层倒计时
与嵌套CHNA而非扩展胜负返回。真实70仍未闭合。

## 原媒体条件

- 212F5读取期望音轨数和fallback word，调用
  2F194(0)。2F19E比较81F8驱动器数，不存在
  即返回0；不改8268。实际原始模式0/驱动器数0
  与现有资源-only Web owner一致。
- 完整TOC查询先在8268写音轨数；即使成功读到
  不匹配的光盘，currentCode也应更新。212F5
  零返回或count不等跳原fallback（21342/1EFD7）；
  匹配则保存20E6表地址、1DF8D期望数并继续。
  `OriginalCdMedia`明确区分no-drive和completed
  TOC count，不伪造表地址、媒体或原硬件IOCTL。
  实际Web host没有MSCDEX设备，明确提供no-drive；
  missing probe服务仍停止。实际硬件错误若已部分
  改写8268不在有界投影内。
- `ScriptVM`以独立media寄存器副本执行74，
  75/76复用同一规则与更新后的current/accepted
  count。21348 mode!=1分支；21360 mode1且
  count不等时accepted=37h取第一ref，否则第二。
  不因无光驱而无条件跳过74/重试脚本；原内容决定
  分支和等待。OriginalGameSession所有正式脚本
  接入原资源模式0/无驱动器seed（不只开场）。
  不开启真实CD模式，实际媒体跨脚本可变状态仍待
  迁移；当前生产no-drive不改变accepted count。
- 原四处74（CHNA1 3567/3734、CHNAB 27994、
  CHNAF 52531）分别执行无驱动器、完整TOC不符、
  完整TOC匹配，共12组，真实原分支目标完全符合
  原字节、进入原wait/end；不伪造实际光盘。
  诊断在显式媒体mode1/scene5 seed验证分支，
  不是完整CD剧情自然运行。核心测试还覆盖
  74->76同一VM、缺probe、原seed不可变。

## 战斗定时事件

21221读取901B倒计时、901F嵌套脚本引用，再跳
1FADD。普通1FAC9清两dword。1FADD读取实际
encounter、可选TS及原胜负fallback，不能把前两
参数当战斗编号或结果。VM新增带interlude字段的
正式battle request；保留原普通1F不带此字段。

原3012C外层先检查已有结果，30460/352F7/
31C75/2FBC1，再经过教程/菜单处理到30285。
901B=0跳过；非零DEC，仅结果1时INC恢复2。
故初始1会DEC到0并不调用，600在第599次
真实outer callback才进入候选扫描。
与内层action global frame或GF draw不是同一
计数器，不能直接用Web逻辑ticks冒充原计时。

302AB读AC95、EBP从0以4递增。每行先测试继承
EBX所指FDD9.bit19（不是EBP当前行），再检查
EBP行bit31。若bit21或bit28则跳30377推迟；
此前已置的bit26不撤回。否则置bit26。
若继承bit19成立，则所有行跳过，但仍进入嵌套
script分支。当前不能凭猜测选EBX槽。
`planOriginalInterludeFreeze`显式接受继承flags，
按物理槽顺序投影并保留defer前缀写入。

30305设置898A.bit1、保存2317/7684、2317=8，
1EF71(901F)，返回后恢复两寄存器并清mode bit。
30343遍历仍active的槽清bit26；3036D清901B，
901F保留。`finishOriginalInterlude`只表示真实
nested owner完成后的寄存器契约，未实际执行该
嵌套脚本。所有helper保持纯数据，避免伪造事件。

静态目录覆盖唯一实际70：CHNA1/40000、
[600,1013,9,40278]；正式场景274原请求验证。
901F=1013解析至CHNAA/4162，原回调图30节点，
包含GF、路径52/53、到达判断、5C、对话、type/
record编辑与库存交换等。ChnaGraph增加可能的
callback edge（count>=2），不把它视为result
或已实现的嵌套返回。原70正倒计时在正式battle
构造前明确停止，避免把普通战斗伪装成支持70。
仅明确counter0可复用普通owner；原ORC9/
scene274和ORC1/scene202各5个实际native
扫描、数值/GF/MAPW/path全相等，作为诊断
验证零倒计时退化语义，不修改原脚本、不宣称
实际600计数剧情已执行。

## 画面剩余缺口

71：2123A使用5BF3现有buffer，从+963复制
63040字节到起点，末960 visible bytes保留，
最后3个源byte在+64000..64002。11618调用
15EE4的DPMI 0501分配4MiB，无已证实尾部初始
值；不能以透明、黑色或0猜填。12783最终呈现
64000字节。原有221处71大量和1E交错，需要
共享persistent indexed buffer和原绘制顺序。
09独立BF59/C279的寿命及raw物理槽规则仍待迁移。
两者本轮只核实依赖，不增加假执行路径。

## 验证

915/915离线核心（+11），1161静态依赖无违规。
4处真实74×3分支、实际70请求、599次纯outer
counter步、冻结延迟/继承寄存器/清理断言通过。
两组counter0对照均为5实际native扫描。
47/47固定战斗（134 phase1、18 phase11、
5 phase15），145存档11地图/52操作/23拒绝及
202->201传送对照通过，保留原有未闭合场景停止。
无IDA全量导出或DOS差分，原证据用本地LE字节
反汇编；标准Vite/client缺失，Vitest权限拒绝，
离线core及standalone HTML构建通过。
开发中浏览器测试版本号替换误改历史hash字符串，
最终脚本只改版本断言，保留原历史像素裁判。
未覆盖真实CD硬件及浏览器完整战斗链。

自然开场/跨图/招募/首战/战后回归通过：
四处145实际checkpoint替换仍一致，10动作、
259续接/269视图/20声音请求，
RNG164、520金钱、187脚本/1532场景帧。
原历史RGBA差异保留，不改历史裁判。
真实ZIP浏览器原标题/开场/音乐/地图/设置/
145导出及标题继续/错误文件保护/逐字节再导出/
诊断/回标题/移动布局通过，零page errors/
HTTP请求。并非完整自然通关或原CD剧情验收。

## 台账

185分派项中182P/3D：74由D到P；70虽能
产生typed request及零counter有界入口，但唯一
实际positive资源仍blocked，保守保留D。09/71
仍D。399原生入口/处理点、
223核验直接调用关系，不等同完整函数。
下一阶段继续70外层调度/嵌套CHNA、71共享buffer
和09屏幕寄存器；优先以145存档支持自然主线扩展。
原完整通关、CD设备、并发战斗、原机时钟、原DOS
存档与版本迁移未闭合。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-media-interlude-146.mjs "$T" "$R/media146.json"
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint146.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed146.json" --continuous
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural146.json" --continuous --visual-134 --resumable --checkpoint-145
npm run build:player -- "$R/player146.html"
python tools/verify-player-visual-146.py "$R/player146.html" "$CHS" "$R/browser146.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/media-interlude-146.json`。
发布不含原素材、实际checkpoint、图像/音频、
完整反汇编或IDA数据库。
