# OpenTunTown Batch278 — 原版长对白滚动与分段确认

## 范围与依据
从 Batch277 接续。生产修改限定于 `OriginalSpeechBubble.ts`、`NativeGameUi.ts`、`main.ts`，及播放器模板。保持原始 CHNA 解码、事件内容、剧情、战斗、随机数、存档格式、资源选择、依赖锁不变。原发行合同591项，仅更新版本身份278。仍为候选版。

原 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`；直接核对原始 LE 代码页字节，未运行 DOSBox/IDA。
- @2E258..2E27C：建立原始行数、列数与滚动计数。
- @2E312..2E362：普通换行及相邻##吸收；@2E457..2E46A：全宽列数耗尽转换行。沿用277单页及半宽空间规则。
- @2E541..2E642：底行结束检查$$；否则滚动计数、等待与窗口上移16像素行，重置列/半宽。仅在原等待边界保存稳定的字形行窗口，保留已经显示的字形颜色；底行滚动路径不吸收相邻##。
- @2E642..2E748：等待确认路径。播放器采用同一对话事件身份保存阶段游标，中间确认只更新显示，末段才执行原脚本确认。新事件重置阶段，关闭原版UI回退完整文本。不是原版逐字/逐像素滚动、等待动画或输入时序复刻。
- 支持无肖像、无autoClose、合法尺寸及明确字节跨度的00/1B/1D/35地图面板；显式页控制、变量、选择、肖像、复杂字节及越界仍回退；没有将电影对白走地图滚动路径。实际扫描未见显式page token，不把这一事实当作支持完整页控制。

## 本轮验证
- 核心编译通过；离线同步核心1223/1223（新增7项）；架构1342导入零违规；原版函数注册表审计通过（185分发表项、401已知入口、492 matrix/778 registry引用）。不等同全语义验收。
- 独立HTML两次构建逐字节一致，SHA-256 `11d6ae950989700746082cec1dbfd66d12d48cda461127dd68a519e20ba4fb9f`。
- 实际15章1469入口完整静态遍历，9646不同面板地址；实际277编译模块逐一比较，9334原有单页布局完全一致，122新增滚动布局（涉及9章），9524没有新增滚动。新增共247稳定窗口，使用独立绝对行坐标模型对照字形、颜色及坐标，并验证真实CHAIN字库存在。清洁非滚动8116、清洁不安全1、超出新增审计范围1407。以上不代表122段自然剧情触发或DOS像素对比通过。
- 原natural-opening 123合同完整通过：343次对白中226地图文本门、224有锚点；全部224投影与277一致，本路线未触发新增滚动。10行动、828战斗帧、259回调、金钱520、RNG164、场景202、普通帧1532、187脚本提交。战斗报告及本地真实检查点与277逐字节相同；报告SHA-256 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa`；检查点SHA-256 `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。保留历史两条legacy render诊断差异。未发布原资源或存档。
- Chromium实际独立HTML、导入用户CHS.zip及原标题，正常开局到两段场景8指定对白；两段报告完整字段及原标题哈希与277完全一致；无页面错误和外部网络请求，390px视口无横溢。
- 同一浏览器测试后半段为隔离UI测试：读取真实CHNA2偏移35687长对白，将其注入当前地图事件getter并以确认计数stub观测，非自然剧情、非真实脚本提交测试。两阶段8/5字形，画布不同，事件/世界/脚本哈希不变；中间确认计数0，最终1；画布点击、键盘及按钮确认门、切换传统UI回退、新事件重置均通过。测试注入只在工具内，发行播放器无此测试hook。使用set_content，未验证实际file://导航或移动真机。

## 仍未完成
正式npm typecheck/build缺vite/client类型，Vitest未安装；离线编译和测试不可替代正式锁定工具链。591发行合同及393自然冷启动合同未全量重跑。122段新增滚动的自然触发验证、原版DOS帧级滚动/逐字/尾部/显式分页、战后GF返位及20复合回调、移动真机仍待验证。缺两份CD BIN，完整音轨未验证。
下一步优先自然触发新增长对白，核对气泡尾部及角色高度抑制，再推进原时间控制和战后动画。原始资料由用户提供。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
npm run build:player -- OpenTunTown-Batch278-player.html
node tools/verify-speech-scroll-278.mjs <TunTown目录> static.json <Batch277编译后OriginalSpeechBubble.js>
node tools/verify-speech-scroll-natural-278.mjs <TunTown目录> battle.json --speech-report=natural.json --baseline=<Batch277编译后OriginalSpeechBubble.js> --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
python tools/verify-player-speech-scroll-278.py OpenTunTown-Batch278-player.html <CHS.zip> docs/validation/speech-anchor-natural-276.json browser.json 278
```
277比较模块需独立目录实际编译；检查点留本地。验证摘要见`docs/validation/speech-scroll-*-278.json`。
