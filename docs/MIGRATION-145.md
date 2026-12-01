# Batch 145：正式引擎稳定地图进度与恢复

基线 `ac67c28b10bd09dab2b1902694ccb626ed0968c3`（Batch144）。
面向完整通关 Alpha 的持久化基础，不按剧情ID设计存档。
区别历史compat层V1–V4、原DOS SM/MA二进制与当前
正式OriginalGameSession。只迁移已拥有的运行时状态，
不伪造未知DOS内存、原生设备或活动战斗续接。

## 保存与恢复契约

- 新 `EngineCheckpoint.ts`，format
  `OpenTunTown-engine-checkpoint`，version1。
  源指纹为所有已选原资源按文件名排序、长度+FNV
  字节hash；排除DOS SAV。payload另有FNV/长度
  校验，均仅检测意外不符，不是密码学认证。
  core文本及browser文件字节分别限16MiB。
  拒绝旧格式、未知版本、资源不符、checksum、
  超深/超大/保留对象键及非法寄存器。无前向
  兼容或旧schema迁移承诺。
- `OriginalGameSession.checkpointAvailable` 只在
  普通field input-ready、无活动CHNA、battle、
  待继续MAPW/region、临时lead/隐藏lead、整屏图、
  持有鼠标sample时允许。`exportCheckpoint`不改变
  已提交状态。用户保存的是整个正式引擎当前
  owned world/script，不是历史preview journal，
  不允许在攻击结算、对话或未提交地图回调内偷跑保存。
- 以完整MapwWorldState序列化：保存原脚本money/
  flags/vars/recordIds/库存/audio、五slot队伍及数值、
  技能/装备/招募覆盖、leader/camera/active chapter、
  world/elapsed subtick、原packed sweep phase、
  原input/scratch、全部live actor pose/GF cursor/
  MAPW delay/path/target/contact、共享40×500路径
  缓冲与cursor/busy、detached descriptor、MAPW
  operand patch、retained slot4、VGA palette、
  已有caption/control/presentation字段。SceneWorld
  实例拆为按原MAPA header键的edited record/prefix
  及first music word；同一header alias自然共享。
  不复制原始图像/音频/脚本文件到发行物。
- 保存host mode、frameCount、已提交脚本引用。
  从JSON校验schema/identity/checksum后通过已有
  SceneWorld.fromEdits与实体codec恢复原字段宽度；
  校验场景/actor count、队伍原绑定、script/global
  flags/vars一致、RNG4字节游标、时间、camera、
  GF pose资源与cursor边界、VGA6、原path buffer、
  patch结构。`seedChna`只fork，不以seedRoom重置。
  保存时自身reader复验，不能导出自身无法读取的
  checkpoint。此为引擎自身checkpoint结构约束，
  非对任意伪造输入的原语义可达性证明。
- `OriginalGameResources.restoreCheckpoint`新会话
  直接采用恢复state，bootIndex4，无标题/开场重播。
  不重新执行已提交CHNA/MAPW/GF，不抽RNG、不
  replay奖励或旧音效，后续tick继续原共享owner。
  音频仅重新配置当前原曲，旧playback位置、样本
  通道、UI输入journal及历史presentation events
  不持久化；diagnostic mode保留，不冒充主线。
- 浏览器toolbar保存/读取，原标题继续旅程打开
  JSON文件选择。导入前校验并试原资源渲染，拒绝
  错误文件不替换有效会话；有效恢复默认暂停，
  可继续游戏。下载本地JSON，不上传资源/进度。
  原selectTitle(1)仍显式拒绝原DOS加载；现代
  入口独立，未把原74当作伪成功。
  开发期间实际browser下载发现错误的literal换行
  和busy状态后暂停的命中设置按钮未刷新，修正后
  重建并复验。

## 原生存档与74标签纠正

真实28C68写SM固定span 5A71C..6E149，
再从51EFD写MA长度；28CBD读SM、MA后重建地图
及原内存，现有DosSave只读取已证实字段。
本轮现代checkpoint不等同该原生文件过程。

Batch144及更早台账称74为“save selection”有误。
212F5读取期望word与fallback，调用2F194(0)。
2F194对照81F8驱动器数，2F0B4经DPMI INT31
AX0300调用实模式INT2F AX1510；0A audio disc
info，0B track info，first/last差+1写8268，
2F14C转换轨道地址再减150，连续轨道起点差写
track length，返回8268表地址或0。原74在成功后
比较音轨数，匹配保存20E6表地址和1DF8D期望值，
否则1EFD7跳fallback。原初始81F8=0，8268=0。
这不是存档选择。已更正当前opcode matrix、
registry和格式文档，历史记录/旧decoder名称保留
作为历史标签，不能据名称猜测语义。没有实际
CD设备服务，不伪造TOC；74仍decoded-only。
原09/70/71也保持decoded-only，无成熟度提升。

## 验收

904/904离线核心（+4），1158静态依赖无违规。
实际原资源11个独立地图完成JSON往返并逐字段
及RGBA比较；同一输入序列52次、其中39次重新
导出完全相同。含真实live path busy、202->201
portal，无重跑剧情、RNG或旧音效。
702/738原slot190、1132原region blocker在
两会话同样显式停止；672同样到合法战斗暂停。
23项拒绝包含损坏、旧格式、版本、不同实际资源、
checksum、非法actor/RNG/camera/party/palette/
path/frame/cursor、重复地图/music、活动owner、
held-input。失败不改变原有效checkpoint。
47/47固定战斗回归（134 phase1、18 phase11、
5 phase15）通过。标准Vite/client缺失、Vitest
权限拒绝，离线core/standalone build/架构通过。

自然链加入4处真实保存/恢复并替换当前会话：
- opening complete：scene8 / frame0 / 4 scripts，954562 字符，273 edits。
- cross-map field：scene477 / frame700 / 79 scripts，966276 字符，277 edits。
- recruited party：scene202 / frame1446 / 171 scripts，994069 字符，279 edits。
- victory continued field：scene202 / frame1532 / 187 scripts，996799 字符，279 edits。
所有原逻辑/图像门槛继续通过：10动作、
259续接/269视图/20声音请求，
RNG164、战后520钱、187脚本/1532帧。
活动战斗保存显式拒绝；最后继续4次
原输入回放比较checkpoint相等。旧原参考RGBA
差异保持原裁判。不是新游戏到全部结局。
真实ZIP Chromium测试通过：普通开场、保存JSON
下载、错误文件不改变当前会话、回标题从继续旅程
导入、暂停帧和画面hash保持、重新导出逐字节相同，
设置/诊断/回标题/移动布局正常，零page errors/
HTTP请求。该次浏览器checkpoint文件
954596字节；未做完整浏览器战斗全链。

## 尚未闭合

185项仍181P/4D；390原入口、216核验调用，
不等同完整函数数。无全量IDA或DOS运行差分。
后续优先用新的稳定进度推进主线；继续迁移
70特殊战斗、71真实buffer、09独立屏幕寄存器、
74真实CD TOC，以及世界根因与并发战斗调度。
现代checkpoint仅可完整ordinary field保存，
原DOS SM/MA、完整活动脚本/战斗存档、跨版本
迁移仍未闭合。开场表情和原机节拍问题保留。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint145.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed145.json" --continuous
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural145.json" --continuous --visual-134 --resumable --checkpoint-145
npm run build:player -- "$R/player145.html"
python tools/verify-player-visual-145.py "$R/player145.html" "$CHS" "$R/browser145.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/engine-checkpoint-145.json`。
发行不含用户商业原资源、实际checkpoint、图片、
音频、完整反汇编或IDA数据库。
