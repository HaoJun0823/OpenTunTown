# Batch 129：正常玩家启动入口

基线 `8421e50`。按实际用户试玩要求调整玩家入口，
与原函数语义迁移分离。未改变战斗数学、脚本内容、
地图/场景数据或既有native函数成熟度。

## 正常使用

1. 在现代浏览器打开独立HTML，选择CHS.zip、CHT.zip
   或完整TunTown安装目录。只在本机内存读取，不上传。
2. 载入后调用原OriginalGameResources.boot()，
   实际执行原ref4/ref2至menu，显示原704标题图、
   原菜单文本及可点击标题选项。无需点原启动或选择场景。
   前置影片和等待只在启动加载中逐次执行逻辑callback，
   不等待真实wall-clock；不注入预制标题/剧情数据。
3. 点击「冒險展開」（无障碍名「开始游戏」），调用
   selectTitle(0)，原ref1/ref500自然开始。原存档选项
   「繼續旅程」明确disabled。
4. 自动推进影片、有限等待、普通场景帧、原连续战斗
   计量槽和敌方AI。对话、选择、可中断的确认等待保留
   用户输入。方向键/WASD、空格、鼠标及D-pad可操作。
   fast开关每次最多推进8个演出callback（不是跳剧情）。
   普通战斗直接启用nativeFrames，不自动回退数值兼容；
   我方以普通攻击、原技能/道具按钮或选择控件操作；
   战果用继续冒险提交。仍非DOS完整战斗renderer。
5. 暂停、全屏、返回标题（未保存进度须确认）、更换资源。
   调试工具默认折叠，显式打开后可选择手动帧及独立地图
   诊断；独立诊断不继承自然主线。数值兼容仅开发者入口。
6. 导出问题报告为本地JSON，含build、scene/leader、
   事件/最近CHNA trace、原脚本状态、队伍、RNG、战斗
   阶段与最近160个操作/错误。不会跳过阻塞；报告不是
   存档，不包含游戏档案字节，也不自动上传。用户可自行
   发送报告。重新打开页面仍需重新导入资源。

## 实际症状、证据、修复

原shell载入成功后停在调试器，正常入口需要多次手动按钮。
将同一个OriginalGameSession作为唯一玩家会话，而非
独立剧情实现。公开只读fieldInputReady，保证上一帧
扫描续接完成才接收新的交谈。自动时钟暂停于用户输入，
后台标签/失焦清除按键，不积压自动catch-up。

首轮bootstrap探针在第162次原callback遇到60000
可中断等待，原标题前置splash并非剧情选择。直接到
标题的明确host策略是逐次确认该启动等待；不跳过
游戏内对话、菜单选择或原panel确认。真正的原标题
仍由原ref2/原资源生成。最终浏览器标题hash与既有
参考完全一致。

## 验收

- 新 `tools/verify-player-launch-129.py` 运行实际
  独立HTML/CHS.zip：非法ZIP拒绝且可重试；导入自动
  标题、调试默认隐藏、继续旅程禁用；原标题RGBA
  sha256 `164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362`。
  测试机导入至标题4.53秒，仅当次测量，不是承诺。
- 实际点击开始游戏，用户时钟自动演出及等待；
  对话不自动跳过，60次可见确认（含非panel的
  可中断等待），原ref500 panel hash保持
  `084916bd2831a5962c595ac0abfbce96314544648db961d1011bacf323cf13d4`。
  原自然场景8、自动普通帧、持续方向键、暂停稳定、
  实际下载JSON且字段正确；手动模式不改变场景，
  独立202→264→201原区域路径通过。返回标题
  hash精确一致，390px手机视口无横向溢出。
  Chromium零pageerror、零HTTP(S)请求。检查
  标题/场景/手机截图仅留本地。
- 自然核心回归 `verify-original-native-battle-123.mjs
  --continuous` 从新游戏到首战胜利并后续自由移动
  成功：1532普通帧、187个已提交脚本、10实际原动作、
  money520、rng164、奖励20/XP4/创意3。旧Batch112
  两个战后画面hash仍不匹配；独立MAPW重放及旧hash
  idle-only反事实通过，不能冒充DOS差分。
- 804/804离线核心、1043静态依赖零违规、独立
  HTML TypeScript构建成功。标准Vite缺vite/client、
  Vitest权限拒绝；原机DOSBox/IDA全量未具备。
  本环境管理员禁止Chromium file://直接导航，使用
  同一最终HTML字节set_content测试；未单独重测
  CHT/目录导入、完整浏览器战斗、音频/全通关。

本轮为用户正常游玩和问题采集改造，不提高原指令/原
函数完成计数。原存读档、完整战斗渲染、音效、精确
硬件时序和全部剧情仍待迁移。下一步恢复128的原
战斗生命周期迁移，以实际玩家问题作为集成验收。

## 复现

```sh
npm run build:core
npm run test:core
npm run build:player -- "$R/player129.html"
python tools/verify-player-launch-129.py "$R/player129.html" "$CHS" "$R/browser129.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural129.json" --continuous
npm run audit:architecture
```

旧110浏览器脚本对应历史手动调试UI，需在对应版本
复现；129正式入口用新脚本。未发布原资源或截图。
