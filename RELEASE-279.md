# OpenTunTown Batch279 — 原版气泡尾部及边缘定位

## 范围与原版依据
从 Batch278 接续，仍为候选版。生产修改限于 `OriginalSpeechAnchor.ts`、`OriginalSpeechBubble.ts`、`NativeGameUi.ts` 和播放器版本标识。剧情、原始字节解码、确认提交、战斗、随机数、存档及依赖锁均不变。591项发行合同只更新版本身份。

原 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。直接核对原始 LE 代码页字节及反汇编，未运行 IDA/DOSBox。
- @1F0AC..1F1F1、@1F974：原版角色锚点和 GF 有符号纵向绘制偏移；不是从图片高度估计。保留276的指定角色查找规则。
- @203EF、@20BFC..20C35：屏幕坐标、电影面板禁用角色尾部。
- @2E154..2E233：上下方向、纵向偏移/位置阈值及原图元分支；MENU.WSK 9/63为下方气泡的主角/NPC尾部，62/21为上方气泡主角/NPC尾部。各8×9像素，45不透明像素，无背景查表。原始坐标偏移、bit15强制上方分支及无效偏移安全抑制。
- @2E92D..2E9E0：32位无符号位置选择、下溢保护和上下边界，底边预留分别为行数×16+8、行数×16+19。保持滚动各阶段的矩形及尾部一致；屏幕边缘裁切尾部。不扩大不支持的对白布局集合，不对未知GF偏移伪造尾部。

## 实际验收
- 核心编译及离线同步1230/1230断言通过（新增7项）；架构1343个导入零违规。原版函数注册表审计185分发表项、401已知入口、492 matrix/778 registry引用通过，不等同原语义全量验收。未改历史合同测试的断言。历史批次专用工具应使用对应批次编译模块（例如276的锚点对象字段投影与279不同）。
- 独立HTML两次构建逐字节一致，SHA-256 `6e1270a7b759e58eb7aabdf214835ea4c72f2f7cda256f1145b706bc0085a638`。
- 实际15章1469入口完整遍历，无未完成入口。9646不同面板地址×5受控锚点，共48230组静态差分，47280支持、950不支持；42403改变、4877支持且不变；41201尾部新增、69抑制、9456矩形改变，统计可能重叠。610滚动投影、47905稳定阶段。另独立检查1340个真实内嵌屏幕坐标，1202支持、138不支持，其中29矩形修正、1173不变，无尾部。字形/颜色/边框相对坐标及阶段数与278保持，几何由独立寄存器模型核对。不是真实地图位置或DOS像素验收。
- 原natural-opening 123合同完整通过：343对白、226地图文本门、2缺锚点、224比较、223支持、1不支持，219新增尾部（21号124次、62号91次、63号4次），4支持且不变。该路线无新矩形变化或长对白滚动。10行动、828战斗帧、259回调、金钱520、RNG164、场景202、普通帧1532、187脚本提交。战斗报告和实际本地检查点与278逐字节一致，报告SHA-256 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa`，检查点SHA-256 `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。两条历史legacy render诊断差异保留。仅发布摘要与哈希，不发布存档或原始资源。
- Chromium独立HTML实际导入用户CHS.zip，原标题哈希与278相同，正常50次确认到场景8两个指定对白（CHNA1偏移10286/10332，selector26/1）。原始尾部21号坐标122/131，62号170/141。测试工具临时仅屏蔽当前279的单个尾部绘制命令，用实际MENU图元及VGA色盘独立计算期望像素，全像素一致；分别41像素改变、29新增不透明像素。不含尾部的不透明像素数、原文/基础画面/事件/世界/脚本哈希、面板矩形和字形统计与历史278浏览器记录相同。不是实际DOS或完整278像素A/B。
- 隔离注入真实CHNA2偏移35687长对白（非自然触发），两个稳定阶段8/5字形，矩形/尾部不变，中间确认0、最终1；新事件复位、画布确认、传统UI回退通过。无外部网络请求、页面错误，390px视口无横向溢出。浏览器以set_content加载实际发行HTML，未验证file://导航或移动真机。测试hook只存在于验证工具，不随生产播放器执行。

## 阻塞与后续
正式npm typecheck/build仍缺vite/client，npm test缺Vitest；离线测试不能代替正式锁定工具链。591发行合同及393自然冷启动合同未全量重跑。219个尾部投影中只有两个自然对白进行上述浏览器像素校验。122段长对白自然触发、DOS差分、逐字显示/输入时序、完整滚动动画、战后GF返位、20复合回调、移动真机均未闭合。缺两张CD BIN，完整音轨未验。下一步优先按原版证据推进逐字显示和确认时序，保留复杂控制及未知输入的安全回退。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
npm run build:player -- OpenTunTown-Batch279-player.html
node tools/verify-speech-tail-279.mjs <TunTown目录> static.json --baseline=<Batch278编译后OriginalSpeechBubble.js>
node tools/verify-speech-tail-279.mjs <TunTown目录> battle.json --natural=natural.json --baseline=<Batch278编译后OriginalSpeechBubble.js> --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
python tools/verify-player-speech-tail-279.py OpenTunTown-Batch279-player.html <CHS.zip> natural.json docs/validation/speech-scroll-browser-278.json browser.json
```
原版资料由用户提供，报告和生成的检查点请保存于本地验证目录。见 `docs/validation/speech-tail-*-279.json`。
