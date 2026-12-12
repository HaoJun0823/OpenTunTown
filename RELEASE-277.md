# OpenTunTown Batch277 — 单页对白换行与颜色控制统一

## 范围
从 Batch276 接续。本轮仅修改生产源码 `src/core/graphics/OriginalSpeechBubble.ts`，不改 CHNA 解码、事件文本、剧情、战斗、RNG、存档、资源选择、依赖锁。新增4项核心测试；旧格式控制回退断言改为验证安全格式组合。发行合同与种子保持原591项，版本字段277。仍为候选版。

## 原版依据
原 TunTown.EXE SHA256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。直接核对真实 EXE LE 代码字节（未运行 IDA/DOSBox）。
- @2E2C0..2E2EF：独立半宽计数，ASCII 空格推进8，每两次减一列，不触发全宽自动换行。
- @2E312..2E362：显式##及全宽自动换行共享2E31C行复位；非最终行推进Y16、复位X/列/半宽，再吞掉紧邻的一个##。只吞一次，不无限吞掉；最后一行走页控制分支。
- @2E36B..2E38C：C/M 设置颜色，不消耗宽度。安全布局内跨行保持颜色。
- @2E457..2E464：全宽字形推进16并减列、零时换行。
- @2E43D 解码可能丢弃未知低位字节；复杂控制组合要求 token 字节数与真实指令头/终止跨度完全匹配，不把解码后的邻接误当原始字节邻接。不改解析结果。空间溢出、额外页、变量、选项、肖像、未知控制继续安全回退。
- 仅静态完整文本投影，不迁移原始逐字时间、完整面板翻页/颜色寄存器副作用和原版像素合成；电影面板静态统计不等于播放器已使用该地图气泡路径。

## 验证结果
- 核心编译与1216/1216离线测试通过（全局TypeScript 5.8.3）；1342模块导入、零违规。原EXE native registry审计通过（185分发表项、401已知入口、492 matrix/778 registry源引用；不代表全部语义完成）。
- 独立HTML连续两次构建字节完全相同，SHA256 `4906dfcaaba87ba8e97fc770673d96ba4958203ac71954717f1b38b7a0a7747a`。
- 实际15章1469个不同入口静态遍历，9646个不同面板地址，9329个无歧义安全单页与独立字节行模型坐标/字形/颜色逐项一致，123个不安全无歧义面板拒绝，194个超出审计子集。实际276编译模块差分：6893一致，2753由回退新增可用布局，零既有布局退化；其中850含颜色控制、87吸收紧邻##、5含半宽空格。新增布局全部字形存在于真实CHAIN字库。初次审计发现1个丢弃未知低位字节的复杂流被新增支持，收紧字节跨度后保持原回退。详见静态报告；不宣称2753自然事件或DOS屏幕已通过。
- 保持历史123首战路线不变，测试专用只读观察器在真实 dialogue advance 前比较实际276/277投影，343次对白、226符合地图/文本门、224有锚点；163投影一致（含共同回退），61从回退新增显示，零退化，涉及8场景。61均可用offset+textHash匹配静态新增记录；activeChapter为世界活动章，不总等于实际脚本章。未做61个新增事件的浏览器逐帧验证。
- natural-opening 123合同本轮通过：10行动、828战斗帧、259回调，金钱520、RNG164，场景202，普通帧1532，187脚本提交。完整战斗报告及本地真实检查点与Batch275历史同名报告逐字节一致；报告SHA256 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa`，检查点SHA256 `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。保留旧123的两条legacy render hash不匹配诊断，未改成通过。未发布实际存档。
- 实际Chromium导入用户CHS.zip、原标题RGBA SHA256与276相同，正常点击至两段原版场景8指定对白。与历史276浏览器目标的完整报告字段一致（原文/事件/世界/脚本/基础画布哈希、气泡矩形、字形数量、边框及不透明像素计数）；无页面错误、外网请求；390px视口无横溢。此为既有两段浏览器回归，不是新增布局浏览器A/B。使用set_content加载实际独立HTML，不声称file://导航或移动真机通过。

## 未完成
正式 typecheck/build 缺 vite/client，Vitest 未安装；使用现有全局编译器离线运行，不改锁。591发行合同/393自然冷启动合同未全量重跑；原版DOS差分、移动真机、尾部/逐字/跨页完整时序、战后返位GF和20复合回调仍未闭合。缺两份CD BIN，无法验证完整双盘音轨。下一步优先研究分页边界与确认推进语义、真实新增气泡浏览器A/B，再处理尾部与时间控制；不引入猜测的原版状态。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
npm run build:player -- OpenTunTown-Batch277-player.html
node tools/verify-speech-controls-277.mjs <TunTown目录> static.json <Batch276编译后OriginalSpeechBubble.js>
node tools/verify-speech-controls-natural-277.mjs <TunTown目录> battle.json --speech-report=natural.json --baseline=<Batch276编译后OriginalSpeechBubble.js> --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
python tools/verify-player-speech-regression-277.py OpenTunTown-Batch277-player.html <CHS.zip> docs/validation/speech-anchor-natural-276.json browser.json 277
```
实际276比较模块需在独立276源码目录编译。检查点保留本地，不随源码发行。原始游戏资源必须由用户自行提供。
