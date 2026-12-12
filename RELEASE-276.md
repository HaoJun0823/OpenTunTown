# OpenTunTown Batch 276 — 指定角色原版气泡锚点

## 范围
基于用户提供及上一轮生成的 Batch275。只改播放器显示路径：新增 `src/core/graphics/OriginalSpeechAnchor.ts`，接入 `src/player/NativeGameUi.ts`。沿用 274/275 版气泡排版；不改 CHNA 解码、脚本执行、战斗、RNG、存档模型、资源选择和依赖锁。保留原 591 项合同及种子，版本号更新为276。仍为候选版。

## 原版依据
- 实际 TunTown.EXE SHA256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`，通过原 LE 字节及已有地址核对（本轮未运行 IDA/DOSBox）。原 @1FA68 读取零扩展 selector word 并调用 @1FA1B；其独立 ID 表优先，其后按原地图槽顺序查找，包括隐藏、重复 ID 及 slot4 shadow。
- @1FA72 独立分支进入 @1F974，X=screenX+GF offsetX+10，Y=screenY+10，原气泡 base=0。地图命中进入 @1F0AC，X=screenX+GF offsetX，Y=screenY，GF Y 不参与锚点；地图 ID1 用 base0，其余用 base12。@1FA7E..1FA8F 原 lookup miss 由 scratch190 改到地图槽0，不是独立主角。
- 共享已有 lookupOriginalPartyFirst 和 map byte anchor，使用当前 displayWorld 的位置、镜头及 GF pose。原地图字节位置保留非对齐 remainder*2。临时主角用实际地图slot4，恢复后隐藏 shadow 不假装可见。隐藏/未准备姿势/空槽/非法位置返回 undefined；遵从原 first match，不跳过隐藏者另找同ID。仅地图画面、无战斗、原文未变化时由原 NativeGameUi gate 使用；已有字形覆盖与安全布局回退继续生效。此处为只读宿主投影，非原完整寄存器执行。

## 实际验证
- 核心 TypeScript 编译成功，全局 TypeScript 5.8.3；新增6项离线核心测试，1212/1212 PASS。架构检查1342 imports、零违规（初次缺本地 TypeScript，链接已有全局编译器后成功，不改变锁文件）。独立HTML连续两次构建逐字节一致，SHA256 `e794d8096d08d8a3faf63d72eee5bb255c160693bb0ec4d0f170df9694f4021b`。
- 真原数据自然开局：4459 次事件推进，62 次 CHNA 1D 事件，53 次可用位图气泡投影，9 次不满足完整布局/原文/场景等 gate 保持回退；四个场景8/500/501/502（32/6/3/12）。其中独立主角19次，地图演员34次（临时槽4六次）。原序章、三次鼠标交谈、键盘交谈、跟随引导到 ref504 后正式提交，场景502，frame339，9次脚本提交。每次选定对白独立计算坐标并核对输入状态不变；所有53次真实字形存在。两次自然验证报告逐字节相同；首次探针的可选临时检查点因包含MENU2资源身份不同于正常播放器，未用于浏览器，最终探针去掉MENU2并核对实际scrollFrame getter。原资源/检查点不发行。
- 实际 Chromium 双版 A/B：分别通过本地CHS.zip、原标题及正常开始/继续按钮到场景8两段1D。275均普通文本面板，276均原版位图气泡。首段 selector26 / offset10286，12字形、24边框，矩形(64,94,118,39)，4478不透明像素；第二段 selector1 / offset10332，7字形、18边框，矩形(128,104,86,39)，3230不透明像素。两版两个目标的原文、原基础画布、事件、报告世界及脚本状态哈希一致。两版均无页面错误和外部网络请求；390px视口无水平溢出。使用 set_content 加载独立 HTML，不声称 file:// 导航或移动真机通过。
- 详细数据 `docs/validation/speech-anchor-natural-276.json` / `speech-anchor-browser-276.json`。53次是实际事件上的投影验证，其中两次为真实浏览器 A/B；不是53次浏览器/DOS对照。未确认275的六个混合空格新样本均自然触发。

## 未完成
正式 npm typecheck/build 因 vite/client 缺失失败，Vitest 未安装。没有改锁文件或以离线回退冒充正式工具链。未重跑591项发行验收、393项自然冷启动合同、完整首战后路线及DOS对照。原1D的selector miss诊断副作用、原 actor flag mask 写入、完整独立 bank、尾部/高度、逐字节拍及复杂控制仍未迁移，当前仅支持已有可用字段。缺两份CD BIN，无法实际双盘音轨测试。275旧隐藏主角历史断言未在本批处理。后续继续统一显式换行/控制字节与自动换行，按原证据扩展安全子集；再完善战后返位GF及复合回调。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
npm run build:player -- OpenTunTown-Batch276-player.html
node tools/verify-speech-anchor-276.mjs <TunTown目录> natural.json
python tools/verify-player-speech-anchor-276.py <Batch275-player.html> <CHS.zip> natural.json browser275.json 275
python tools/verify-player-speech-anchor-276.py OpenTunTown-Batch276-player.html <CHS.zip> natural.json browser276.json 276
```
比较两版 targets 的 offset/selector/scene/textHash/baseFrameHash/eventHash/worldHash/scriptHash。原始游戏资源由用户自行提供；本发行不含原版资源、原始图像、音频或存档。保留既有合同内容，不宣称全量通过。
