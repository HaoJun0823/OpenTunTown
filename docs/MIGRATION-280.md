# OpenTunTown Batch280 — 原版单页对白逐字显示及确认门

## 范围与原版依据
从Batch279接续，仍为候选版。新增 `src/core/graphics/OriginalSpeechPlayback.ts`，接入 `NativeGameUi.ts` 和 `main.ts` 的宿主显示时钟与确认门；更新播放器模板身份。原版排版及尾部投影、核心剧情、随机数、战斗、存档和依赖锁均未修改。591项合同仅更新版本身份。

原TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。直接读取LE原始代码页及反汇编，未运行DOSBox/IDA。本轮证据：
- @2E286：A71C默认延迟或8160覆盖；@2E2C0：半宽空格无需等待；@2E312..2E391：换行及格式控制；@2E443..2E46A：先绘制字形，满列直接转换行路径，跳过该字形等待；@2E46A..2E4ED：等待75E9，默认延迟路径输入可令其归零。@2E642..2E748的完整确认定时器状态尚未实现。
- 仅对字节跨度可核实、无肖像、单页、原版位图可投影的普通地图对白建立累积绘制组；换行、半宽空格、C/M不单独形成等待，满列字形与下一组连续。逐组校验最终字形、位置和色彩，不修改原文或事件。
- 首组立即显示，宿主60ms节拍补全后续组。中间确认完成显示而不消费事件；下一次确认才走原脚本提交。加速演出和减少动态效果选项立即补全，焦点按钮拦截重复确认键。宿主显示时钟不推进核心游戏帧。60ms是本轮宿主近似值，非精确DOS定时周期。滚动、专用计时器、skipPause、自动关闭、肖像、电影及未知控制仍保持原有路径，不宣称完整动态对白还原。

## 实际验收
- 核心编译（全局TypeScript 5.8.3）、离线同步1237/1237断言（新增7项）、架构1346个导入零违规；原版函数注册表185分发表项、401已知入口、492 matrix/778 registry引用通过。正式typecheck/build缺vite/client（TS2688），Vitest缺失，离线测试不能代替正式锁定工具链。
- 独立HTML两次构建逐字节一致，SHA-256 `eb4f7164bb02c0fa92cd3072add61c30b94b1cf299d3dbf82144e4a3a85d4b43`。
- 实际15章1469入口遍历无未完成入口；9646不同面板地址，9334单页、122滚动、190不支持。单页8116符合逐字显示条件，1218排除。132750字形、120827绘制组，11923次满列等待跳过。独立原始字节寄存器模型核对字形顺序、位置、颜色、绘制分组和真实字库，使用受控锚点，不等于自然场景/DOS画面验证。
- 原natural-opening 123合同两次运行（未观测及只读观测）通过；343对白、226地图文本门、2缺锚点、1不支持、223可投影；208普通对白可逐字，11专用timer（含1 skipPause）、4独立skipPause保持旧显示。该观测为核心投影，非208次浏览器逐字验收。
- 10行动、828战斗帧、259回调、金钱520、RNG164、场景202、普通帧1532、187脚本提交。战斗报告及本地检查点两次均与279逐字节一致，报告SHA-256 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa`；检查点SHA-256 `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。只发布摘要及哈希，不发布本地存档。
- Chromium实际发行HTML以set_content加载，真实导入CHS.zip；加速模式复用279的自然对白回归：原标题、10286/10332两个自然角色对白、尾部像素差分各41、原文/基础画面/状态一致。隔离真实滚动对白35687中间确认0、最终1，传统UI回退，390px视口无溢出；无页面错误和外网请求。非file://导航或真机测试。

## 阻塞及后续
- 正常速度浏览器自然交互的完整验收未完成。初次测试误选带timer覆盖的10332，已改为检查普通地图NPC对白10410/10310/10354/10024；修订测试在180秒自然开局循环内未到达field，退出1（`AssertionError: natural field not reached`），没有完成后续普通NPC逐字交互断言；原因尚未定位。保留复现工具及失败摘要，不把未完成运行计为通过。逐字显示核心断言、独立静态模型及加速浏览器回归分别有效。
- 591项发行合同、393项自然冷启动合同未全量重跑；DOS精确周期/确认闪烁、专用timer/skipPause动态、滚动动画、自然长对白、战后GF返位、20复合回调、移动真机尚未闭合。缺两张CD BIN，完整CD音轨未验。下一批优先战后GF返位，逐字时序后续仍需DOS及正常速度浏览器验收。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
npm run build:player -- OpenTunTown-Batch280-player.html
node tools/verify-speech-reveal-280.mjs <TunTown目录> static.json
node tools/verify-speech-reveal-natural-280.mjs <TunTown目录> battle.json --natural=natural.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
python tools/verify-player-speech-fast-280.py OpenTunTown-Batch280-player.html <CHS.zip> docs/validation/speech-tail-natural-279.json docs/validation/speech-scroll-browser-278.json fast.json
# 待完整验收的自然浏览器测试：
python tools/verify-player-speech-reveal-280.py OpenTunTown-Batch280-player.html <CHS.zip> natural.json browser.json
```
原始资源由用户自行提供；原始游戏、生成存档及截图不随发行。报告见 `docs/validation/speech-reveal-*-280.json`。
