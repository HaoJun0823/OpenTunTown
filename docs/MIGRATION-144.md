# Batch 144：后期 PCX 图像指令及世界资源复审

基线 `dd7d524ae0f49760dd4af3e9bcf280794c2e5917`（Batch143）。按通关 Alpha 优先级，
由长期战斗局部完善转向尚无正式执行路径的公共指令。
本轮实现 CHNA6F/72 的原始图像语义有界子集，
重跑固定415组和正式621地图头探针。
不修改剧情、跳过未知指令或假定自然通关。

## 原始证据与实现

- 21256..212AC：读取word编号，15683在MVE文件名
  的四个十进制位写入编号，经2DC32读取用户文件。
  清21E5/21E9裁剪偏移，调用15D79/15EA8/12783。
  OriginalPcx从用户安装读取对应路径；编号限制
  0..9999，原目录的实际1..12均通过。
- 15D79读取xmax/ymax+1，跳过128字节头；
  15E08..15EA7使用原C0为literal、>C0为repeat
  的边界规则。本轮限定实际320x200、8bit、
  单plane、无padding、零origin。逐行精确64000
  indexed像素，拒绝跨行repeat、截断和非证实尺寸。
  15EA8查0C000000后读768色分量，右移2为VGA6；
  原样本全部在精确末尾palette marker边界。
  2D9B3应用当前DAC；72只更新current，不改
  无关reference/fadeBase。沿既有movieImage及
  ChnaWorldSession呈现owner，原脚本继续由同一VM
  执行palette/变量/分支/等待。无第二套剧情运行器。
- 15CD0..15D78：从EXE原51C95表取21项，
  19字节/项，原文件名与末尾byte<<9等待值。
  5写原frameDelay，fadeStep设1，图像及reference
  palette读实际文件，末尾恢复fadeStep5。
  6F使用显式wait续接每张图像，不当作普通
  field update，不改变剧情数值。全部资源先校验，
  缺文件停止。当前有界展示投影使用实际原画面、
  顺序、delay和结束清屏/恢复调色板端点。
  原2DA0A/2DB31/2DAAD中间渐变未接通，host按
  512原tick约500ms预览，不声称原DOS频率。
- OriginalInstall只选择同一安装根的合法MVE/Sxxxx.PCX
  及DEMO/*.PCX文件；原素材不进入发行包。
  共38个320x200 PCX通过独立原字节规则解码
  像素/调色板哈希对照，另3个大图明确拒绝，
  不属于原21项序列。资源缺失时不写假图像。
- 剩余四个decoded-only入口记录新的读写契约：
  09由1F343读取当前/显式物理槽、两word的低
  byte符号扩展写BF59/C279，不是地图坐标；
  70在21221读取901B/901F后进入1FADD，
  特殊战斗返回生命周期未闭合；
  71在2123A复制63040字节（0x3D90 dword），
  源framebuffer+963，有三字节在可视64000之外。
  不能用猜测填尾代替共享buffer及绘制时序；
  74在212F5读期望媒体码及fallback，调用
  2F194原存档选择，匹配才写继续寄存器，
  否则原分支跳转。真实保存/加载owner仍缺失。
  以上保留明确阻塞，不将已读字节冒充实现。

## 验证

900/900离线核心（+5），1146依赖零违规。
实际CHNA15原54594开始的12图结尾片段，使用
scene5诊断上下文和已有3D/58产生的前置保存寄存器。
原循环执行384次palette subtract、408次等待，
12图全部逐次渲染、渐变到黑、最终原6E返回main-loop
并正常commit。重复render一致，钱、库存和旗标未被
人为写入；不是完整新游戏到结局，也不是实际自然
到达该片段的证据。原CHNA1/9437的6F+6E，
21个原EXE表项逐次实际显示、wait原值、最终清屏
和返回，缺编号PCX或demo资源两种诊断均显式停止。
原编号12等待60000，其他11张3000，由原脚本决定。
此段通过的是原脚本自身的384次减色操作，
不等同6F内部原生渐变已完成。

固定415组当前重新执行（--native-input --native-scratch）：
344正常提交、48合法战斗暂停、21停止、2预算到期。
756帧应答（440 update/316 draw）。21停止为
14 slot190 raw origin outside grid、4 control scope、
2 opcode57无该探针movie owner、1媒体seed。
此测试保留历史种子/服务差异，不能把后两类直接算作
正式播放器缺陷。原查找缺失的scratch语义及缺剧情
前置上下文须再分诊，不按场景ID放行。

正式621地图头、1495入口alias，本轮最新owner从原
初始寄存器独立出生，322 field、295不适用、1合法
battle暂停、3停止（scene7帧索引、702/738 scratch
raw origin）。与历史数量一致；这不是621地图通关
或完整自然覆盖。47/47固定战斗回归（134 phase1、
18 phase11、5 phase15）通过。真实ZIP浏览器标题、
开场、音乐、地图、设置、报告、诊断、回标题和移动
布局通过，零page errors/HTTP请求；没有浏览器结尾
或全战斗链验收。标准Vite/client缺失、Vitest权限
拒绝；离线core、standalone HTML及架构审计通过。

自然开场、招募、首战及战后剧情回归通过。
10动作、259续接、269快照、20声音请求，
RNG164、战后520金钱、187脚本/1532场景帧保持。
历史两处RGBA差异保留；未替换历史裁判。
该回归不是自然到达本轮结尾PCX段的证明。

## 台账与下一门槛

185分派项中181有部分执行路径，4仅解码。
6F/72只由D转P，未提升到I/V/R。原入口/处理点
385，核验直接调用关系208，不是已完成函数数。
原1,312全量IDA函数归属及DOS差分仍缺，
本地原LE字节用于核验调用与读写契约。
优先完成71实际buffer生命周期、70特殊战斗、
74持久化，以及09屏幕寄存器（无当前静态目录见证）。
另推进原phase5/敌方carry/并发等共享调度缺口。
现有自然首战不代替后续主线集成；新游戏至结局
仍未验收。已知开场表情和原机音频节拍保留。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-pcx-media-144.mjs "$T" "$R/media144.json"
node tools/verify-chna-world-97.mjs "$T" "$R/world144.json" --native-input --native-scratch
node tools/audit-formal-world.mjs "$T" "$R/formal144.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed144.json" --continuous
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural144.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player144.html"
python tools/verify-player-visual-144.py "$R/player144.html" "$CHS" "$R/browser144.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/pcx-media-144.json`。
不发布原商业数据、截图、完整逆向清单、IDA数据库。
