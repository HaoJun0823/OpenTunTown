# OpenTunTown Batch301 — 正式发行验收清单与战斗恢复专项整合

## 1. 范围与工程决定
从正式 Batch300 继续。仅修改验收协调器、审阅工具、诊断包装器、浏览器验证器的构建参数及清单/文档。未修改 src/、tests/ 核心运行时、原始数据、存档版本1、依赖锁或 HTML 模板。源码基线301，实际播放器仍为 Build299，协调器本轮重新构建的 HTML 与 Batch299/300 字节相同：`ceda912c3238615b9dcd321b4216747d48fa7aea9d3b8777d970a796392a107e`。不为审计批次虚构新运行时版本。

原591条合同逐对象完全保留；9份历史种子及201个旧排除条目未修改。新增13条合同，合计604；浏览器规则36→41；自然冷启动393个严格依赖（382个普通自然阶段）不变，未将诊断战斗插入自然通关链。快速配置仍为14项。新增合同仅覆盖选定的297–300近期专项，并不等于此前所有独立工具已整合。

## 2. 新合同与产物证据
- 新包装器 `tools/run-restore-contract-301.py` 用固定诊断模式和报告前缀生成私有种子/检查点；移除继承的 OTT_* 过滤/输出变量，避免外部环境悄悄缩减49条矩阵或使用错误输出位置。
- 新合同明示前置、输出清单与历史报告引用；12个私有生成产物（10份固定SHA256存档、2份本轮诊断输入）。协调器检查依赖及每个必需产物的真实字节哈希；审阅工具复核产物、实际下游参数和浏览器加载的本轮构建。旧合同定义和生成种子严格规则不改。
- 核心确定性报告与历史对应JSON全量比较；浏览器比较明确列出的稳定画面、存档和事件字段，实际 Web Audio 时间戳不作为确定性基线。脚本本身仍必须成功通过断言。
- 初次27项运行中，49条矩阵及6条原生路线实际执行全部成功，但报告新增 `playbackHashes`，历史矩阵报告缺少这一字段，协调器标为DIFFERENCE。逐字段确认仅该新增字段不同；本轮新增明确校验长度=演出帧数、每项为64位十六进制SHA256、不同哈希数与画面数量一致，然后比较全部旧字段。原历史JSON及期望存档哈希不改；不允许忽略其他差异。初次运行在自然首战通过后中断，未作为最终验收；重新从空目录运行选定合同。首次报告摘要保存在 `docs/release-evidence/301/first-attempt.json`。
- 新增6项工具单测（协调器40项、只读审阅7项；此前35/6）。核心1299条离线断言及原函数台账13项仍保持。清点报告只标INFO，不把静态扫描/隔离停止冒充运行时通过。

## 3. 正式协调器实际运行
选定原14项快速验收及13项新增专项，全部记录27项，结果：**BLOCKED 4 / INFO 1 / PASS 22**；新专项：**INFO 1 / PASS 12**。未执行604项全量。

| 新增合同 | 当前结果 |
|---|---|
| `restore-normal-301` | PASS |
| `restore-skip-301` | PASS |
| `restore-matrix-301` | PASS |
| `restore-native-301` | PASS |
| `restore-mixed-301` | PASS |
| `restore-finale-301` | PASS |
| `restore-natural-opening-301` | PASS |
| `engine-integrity-301` | INFO |
| `browser-restore-normal-301` | PASS |
| `browser-restore-skip-301` | PASS |
| `browser-restore-native-checkpoints-301` | PASS |
| `browser-restore-mixed-301` | PASS |
| `browser-restore-mixed-finale-301` | PASS |

环境/输入阻塞：
- `typecheck`：缺少本地 vite/client 类型定义。
- `vitest`：缺少本地 Vitest。
- `vite-build`：缺少本地 Vite；缺少本地 vite/client 类型定义；前置：typecheck:BLOCKED。
- `checkpoint-189`：缺少或SHA256不符：OpenTunTown-Batch189-natural-checkpoint.json。

其他非通过状态：
无。

实际选定运行的只读审阅：身份错误0项，浏览器证据错误0项，新增专项证据错误0项。`restoreSpecialty.verified=true` 只指新13项合同；`strictFullAcceptance=false`，393自然链未全量运行。源码指纹 `626e2224ed639576b01e79ee1533d5e57f8705ae7d550657156092609fe4c5b7`。

## 4. 复现
先安装锁定工具链（本环境缺Vite/Vitest），使用自己的原版CHS资源。下面命令自动包含依赖，不需历史存档；选择的新专项与快速验收中无需历史检查点的依赖可以独立执行。不要把本次报告目录用于其他源码版本的 --resume。

```sh
npm ci
python tools/test-local-validation.py
python tools/test-release-check.py
python tools/release-check.py preflight --game-dir <TunTown目录>
python tools/validate-local.py --game-dir <TunTown目录> --game-zip <CHS.zip> --out validation-runs/restore-301 --only restore-matrix-301 --only restore-natural-opening-301 --only engine-integrity-301 --only browser-restore-normal-301 --only browser-restore-skip-301 --only browser-restore-native-checkpoints-301 --only browser-restore-mixed-301 --only browser-restore-mixed-finale-301
python tools/release-check.py review validation-runs/restore-301
```
如需完全重现本轮27项，在上面的 `--only` 参数基础上加上原快速项中未自动包含的 `coordinator-tests`, `typecheck`, `vitest`, `core-tests`, `architecture`, `vite-build`, `registry-tests`, `orc-catalog`, `map-load`, `checkpoint-189`，或从manifest选择 `quick=true` 或 `contractRevision=301` 的所有ID。完整发行验收仍使用 `--profile full --generated-seeds`，不可用本轮诊断数据替代自然链。

当前运行的元数据、原始报告JSON及只读审阅保存在 `docs/release-evidence/301/`。仅归档报告和哈希，不归档原游戏资源、诊断fixture、检查点、私有日志或完整本地运行目录；所以发行包内的报告是证据摘要，不是可直接 --resume 的目录。将本轮事后证据放在 `docs/release-evidence`，不改变协调器实际运行时的 `docs/validation` 固定基线及源指纹。

## 5. 遗留问题
仍缺正式锁定 Vite/Vitest/Pixi 依赖环境和189历史检查点，正常速度对白、完整DOS硬件时序、自然原生返位声音、正常难度完整通关、全量IDA调用闭包及移动真机、双盘CD BIN验收未闭合。诊断战斗包括受控强化队伍和隔离种子，不冒充自然通关。下一批优先重建正式恢复策略下的自然剧情基线，不改写旧期望值来消除差异。
