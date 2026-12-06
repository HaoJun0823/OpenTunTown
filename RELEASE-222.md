# OpenTunTown Batch 222 · 发布候选版一次性验收

**当前状态：可供最终本机回归的发布候选版（RC），不是已证明与 DOS 完全等价的正式完成版。**

当前唯一清单：`tools/local-validation/manifest.json`，524 项。生产源码与 Batch 221 相同，独立播放器 SHA-256 不变。
本轮使用 Batch 221 基线（同一生产源码、同一正式测试合同）实际运行15项协调器冒烟：12 PASS，3工具链 BLOCKED；
其中4项正式 Chromium 浏览器测试通过。另用真实任务167结局存档执行浏览器导入、渲染、重新保存及移动布局测试，通过。
第五项浏览器测试仍需本机全量运行。当前环境缺锁定版 TypeScript、Vite、Vitest 和 Pixi.js，不能宣称标准构建已通过。

## 一、准备一次

1. 解压 Batch222 完整工程到新目录，或将222增量包覆盖到**确切的 Batch221** 工程；先备份本地修改。
2. 使用原有 CHS/TunTown 安装目录及原版 SAVE/SM0.SAV，不混合版本。
3. 使用 Python 3.10+、Node.js 22.12+（推荐22 LTS），工程根目录执行：

```bat
npm ci
py -3 -m pip install playwright
```

已有正确锁定依赖及 Playwright 无需重复安装。若没有系统 Chrome/Edge/Chromium，可在联网准备阶段执行 `py -3 -m playwright install chromium`。
完全离线时，须事先准备好本平台 npm 缓存与 Python wheels。不要修改 lockfile，不要用全局旧版 TypeScript 假冒标准构建。

## 二、启动前检查

Windows CMD（以下路径仅为示例，替换为实际路径）：

```bat
py -3 tools\release-check.py preflight --game-dir "D:\Games\TunTown"
```

如需指定已安装浏览器，可追加 `--chromium "<浏览器实际exe路径>"`。
该检查只核对原版 EXE 身份、原始诊断种子、Node/Python、锁定的直接依赖版本和浏览器环境；不替代实际构建或浏览器测试。
`ready=false` 时先解决列明的依赖，再启动完整运行。可选 IDA 导出并非预检门槛。
本版默认推荐 **生成种子模式**，无需另解压私有历史种子。私有包仅作为既有真实存档备份/默认历史模式输入。

## 三、唯一一次完整发布回归

```bat
RUN-VALIDATION.cmd --profile full --generated-seeds --game-dir "D:\Games\TunTown" --out "validation-runs\release-222"
```

Linux/macOS 可将 `RUN-VALIDATION.cmd` 换成 `python3 tools/validate-local.py` 并使用本机路径。
这是全部524项，不是 quick 或单个终局战斗。从新游戏重新生成九个历史种子，原 SHA-256 不匹配时不能代用外部存档。
包含382个自然阶段、9个历史存档核对、早期衔接存档合同、核心编译，以及独立的地图/动作/正式构建/浏览器等验收。
所有独立项按原合同执行；某项失败不会自动终止其余独立项。
若必须中断，**完全相同参数、源码、输入与输出目录**，仅追加 `--resume`。不要同时启动另一轮，不要改动报告或测试。

如有本地原始 IDA JSON 导出，可在第一次执行时追加 `--ida-export "<实际路径>"`；
若无，保留该项 BLOCKED，不伪造。

## 四、读取实际结果并回传

运行结束后，从同一工程根目录：

```bat
py -3 tools\release-check.py review "validation-runs\release-222" --out "validation-runs\release-222\release-review.json"
```

审阅器为只读验证：核对本轮清单/源码/锁文件/原版EXE指纹，核验全部393个自然链前置合同的实际报告、声明产物SHA-256及输入文件连接，
再核对终局记录167、0x6E真实提交和最终存档固定SHA-256。只有实际生成种子模式的完整链通过，才报告 `generatedNaturalChain.verified=true`。
浏览器套件和正式工具链各自独立汇总。原协调器状态不被改写。审阅器退出码2意味着仍有未完成/范围受限项，不等同程序损坏。
保留 PARTIAL（历史隔离上下文）、INFO（覆盖清点）、UNVERIFIED（DOS/显示对照等）和真实失败。
严格全量验收不因补充上下文覆盖而自动变为通过。

**回传 `validation-runs/release-222/feedback.zip`。可另外回传 `release-review.json`。**
默认反馈不包含原版文件、资源ZIP、私有存档或整个浏览器素材目录；仍应审阅报告中可能存在的诊断路径/文字。
不要再次把完整原版游戏打包回传。只有确实需要的单项日志/报告才补传。

## 五、目前仍需区分的范围

- 功能性自然通关：Batch217已真实完成，且用户本机复现。Batch218/219重新生成前期并精确连接历史种子。
- 冷启动连续证明：本轮未执行整条393合同链，必须以本次本机运行实际结果为准。
- 524项全量：本轮仅执行部分正式协调器和浏览器回归。
- 历史隔离PARTIAL：原结果保留；Batch220/221另外提供415固定引用、302区域引用、70个MAPZ引用phase11动作、160个敌方战斗阶段样本的有界上下文证据。这些不是全分支证明。
- DOS同步差分和对话765真实显示对照：仍未验收，不因浏览器像素哈希或自然通关而取消。
- 发行只含自研源码与独立HTML，不包含原版商业资源；私有存档包分开发放。

旧版手册中的批号、清单数量及默认历史模式仅用于历史追溯；本次执行以上说明。
