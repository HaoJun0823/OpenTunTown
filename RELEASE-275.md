# OpenTunTown Batch 275 — 单页半宽空格对话自动换行

## 本轮范围
从用户上传的 Batch274 继续，选择原版对话显示这一相邻根因。
生产 TS 源码只修改 `src/core/graphics/OriginalSpeechBubble.ts`。
不改 CHNA 解析、剧情、战斗、RNG、资源选择、存档格式、依赖锁。
仍为候选版，不把历史通关或验收证据计为275全量通过。
原591项合同及历史种子定义保持完全一致，仅更新 baselineBatch/playerBuild 为275。
原版安装包、IDA数据库、原始字形、图片、音频及本轮生成的游戏存档均不随发行。

## 原版证据和实现
原 TunTown.EXE SHA-256：
`1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。
直接核对用户提供的 EXE 代码页与既有原地址证据：
- @2E2C0..2E2EF：ASCII 空格推进X 8；独立半宽计数累计两次才减一列，
  即使两次空格间有普通字形，计数仍保留。空格减列到零不走字形自动换行分支。
- @2E457..2E46A：普通字形推进X 16、减列，零时转@2E31C。
- @2E31C..2E34D：减剩余行、推进Y 16、重置X、列和半宽计数。
  最后一行结束进入原页控制路径，本轮不模拟分页。
- 只对已识别的面板opcode、无肖像、仅全宽字形及ASCII空格的单页安全布局新增规则。
  空格使剩余列为零、超出面板宽度、额外页等保持可读回退，不模拟原下溢或越界写。
  显式换行、颜色、变量、选项、分页、肖像等复杂组合不在新增范围。
  排版使用局部token副本，不改原文本、offset、事件及游戏状态。
  不实现原逐字节拍及完整DOS像素等价。

## 验证
- 核心编译成功（全局 TypeScript 5.8.3）。
- 离线同步核心断言 1206/1206 PASS；新增2项测试，更新1项274旧断言：
  已有的混合空格安全样本原先要求回退，现在要求精确字形坐标；
  仍检查直接文本和带格式控制的输入回退。初次运行旧断言失败后作此明确修订。
- 架构静态审计1336导入，零违规；独立HTML连续两次构建逐字节一致，
  SHA-256 `954ed8f28f69f5092a84336d36a7775d62f50931d0417664f46ea21d193b9c71`。
- 真原数据：15章、1469个不同目录入口的静态图扫描，9646个不同面板地址；
  其中180含ASCII空格，7满足本轮纯字形/空格及几何条件。
  与实际274编译模块对比，9640个布局投影相同、6个从回退变为合法布局。
  6个样本跨4章，全部字形在实际CHAIN字库存在。
  独立行模型按 glyphCount+floor(spaceCount/2) 校验坐标、行数及字形顺序。
  见 `docs/validation/speech-spaces-275.json`。
  三个样本为selected-entity，当前NativeGameUi未新增其anchor绑定；
  两个为screen opcode35，一个为current-entity；它们的浏览器自然触发尚未验证。
  此处是静态排版投影覆盖，不是六条自然剧情已通过。
- Chromium加载本轮独立HTML，先拒绝无效ZIP，再实际导入用户CHS.zip并进入原标题。
  标题RGBA SHA-256与历史基线相同：
  `164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362`。
  无页面错误、无外部网络请求、390px视口无水平溢出。
  file://导航因当前环境管理员策略被阻止，改用历史set_content方法加载同一HTML；
  非实际file://导航成功或移动真机验证。见 `docs/validation/player-launch-275.json`。
- 执行原发行清单 natural-opening 对应的123工具实际成功（退出0）：
  从原始启动、序章、自由移动到ORC1首胜，10行动、828战斗帧、259回调，
  金钱520、RNG164，最终普通场景202、坐标184/25、frame1532、187次脚本提交。
  生成真实本地检查点，SHA-256
  `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`。
  仅记录摘要和哈希，不发布快照。
  274模块替换后的对照运行因本轮执行时限未完成，不能宣称新旧存档逐字节相同。
- 另执行历史102工具：序章3159次推进、59对白、场景8的16普通帧等前缀断言通过，
  但第230行旧隐藏主角断言失败；替换回274原排版模块后，同一断言同样失败。
  不计为完整102通过，不修改该历史断言。

## 阻塞与后续
- 正式 npm typecheck/build 因缺 vite/client 类型定义失败，Vitest 未安装，
  无法将离线断言替代正式锁定工具链。未改依赖锁、未宣称标准构建通过。
- 本地未运行IDA或DOSBox；此次使用已存证地址及用户提供原EXE字节。
- 两份CUE已提供，但对应TUNTOWNA.BIN、TUNTOWNB.BIN未提供，
  因而不能从本轮附件恢复CD音轨或进行完整双盘DOS实际对照。
- 265自然通关旧封存存档及274目标真实存档不在本次附件内，
  未重跑591项合同或393自然冷启动合同，不把首战通过冒充整条自然链。
- 下一步优先用真实游戏进度复现本轮6个候选中的实际可达对白，
  继续迁移有原证据的换行、半宽与控制字节组合；独立处理selected-entity anchor。
  完整返位GF、20复合回调、原版DOS差分和真机依然未闭合。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
npm run build:player -- OpenTunTown-Batch275-player.html
node tools/verify-speech-spaces-275.mjs <TunTown目录> <报告.json>
python tools/verify-player-launch-275.py OpenTunTown-Batch275-player.html <CHS.zip> <浏览器报告.json>
node tools/verify-original-native-battle-123.mjs <TunTown目录> <开局报告.json> --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
```
如需逐布局重做274对照，可从独立274目录编译其原模块，
用 `--baseline=<274编译后的OriginalSpeechBubble.js绝对路径>` 运行排版审计。
请把报告及生成检查点留在本地验证目录。原始资源必须由用户自行提供。
