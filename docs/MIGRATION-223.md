# OpenTunTown Batch 223 · 玩家体验修订版

基于 Batch222。版本栏与问题报告统一223。
玩家只需替换独立播放器HTML，重新选择原版资源并导入之前的OpenTunTown存档。
源码开发者使用完整223包，或将增量包覆盖到确切的222工程。

## 本轮改动
- 原版匿名材料GF1256使用WSK1025/frame0（17×13，MT，221个色号255像素）。
  Batch214恢复真实材料点击时同时显示了这个占位矩形。当前玩家默认将经过
  完整签名检查的占位矩形呈现为小型菱形，使用原参考调色板选择颜色。
  原角色、原指针范围、脚本、道具、保存格式和其他粉色艺术像素均不变。
  设置中可切回原始占位方块进行诊断。核心原始索引色渲染默认仍为原模式，
  不修改历史原版raster合同。滚动/其他原呈现回调未声明完整DOS等价。
- 原始像素、Scale2x边缘平滑、柔和缩放、CRT扫描线。
  Scale2x并非xBR；不冒称xBR实现。原320×200输入及截图底层画布保留，
  Scale2x使用独立640×400显示层。滤镜不写入模拟或存档。
- 战斗胜利经验、金钱、创意点分别可设1/2/3/5倍，默认1。
  在战斗入口捕获选项，实际胜利的共享结算中应用，仅给原本应获奖励者。
  不修改敌方定义、战果、随机数、剧情奖励或历史存档；不会重复发放。
  经验额外奖励受原20000增长边界保护，金钱额外奖励受99999余额上限、
  创意点额外奖励受uint32边界保护。选项属于设备偏好，不改变存档格式。
  localStorage不可用时仍可在本次会话设置。
- 触屏方向键长按、指针释放/取消/失焦清理、点击移动/交谈切换、
  快捷暂停/全屏、不支持原生全屏时CSS沉浸模式、安全区与窄屏布局。
- 载入资源页面列出CHNA1.EXE、CHNA2.EXE等文件及Steam正版购买链接。
  不保证所有现代商店包装都直接兼容，使用实际原版资源。
- 标题继续旅程及存读档说明更新。支持现代OpenTunTown稳定地图检查点；
  不直接兼容DOS存档，不在未提交剧情或战斗中保存。

## 实测
61份真实历史存档逐像素对照：30份画面有可见占位修正，10662个索引色255
像素消除，所有改动均位于已验证占位范围内，存档字节不变。
原场景137原剧情实际拾取510/511，输出存档精确复现原历史SHA256。
第一场真实自然战斗默认1倍精确复现Batch218存档；显式3/2/5倍专项同样
10次实际动作、RNG164、胜利提交，奖励经验每人6、金钱40、CP15，存读档往返。
Chromium新版完整player-main回归及新增移动端体验专项通过。实际场景156粉色
占位像素442→0；四种滤镜、原画布不变、设置不修改存档、触屏长按及释放、
320/390/844宽度布局通过；零页面异常、零外部请求。
1078核心断言、32协调器测试、5发布审阅测试、7台账测试及原生台账审核通过。
3项新增正式专项，当前527项清单。未重跑527项全集或正式Vite/Vitest；
用户报告此前本机测试全通过，本轮不冒称已取得其最新完整报告。
当前环境仍缺锁定工具链依赖。移动端为Chromium触屏仿真，不是iOS真机验收。
实际浏览器环境阻止file://导航，使用既有set_content离线测试方式，
未独立验证各浏览器file:// localStorage持久化或沉浸模式真机表现。

## Native evidence and packaging
Original source anchors moved in the touched files only; 99 ledger references relocated without semantic-status changes. Strict native registry audit remains 185 dispatch/401 known entries/1268 source references/225 dependencies. No original installation assets included in public source or player. Keep prior final checkpoint unchanged. Historical release guides are archived scope, current player guide supersedes their version/count. Marker screenshot comparison is a private diagnostic artifact using user's supplied assets, not included in public distribution.
