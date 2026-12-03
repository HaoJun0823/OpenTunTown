# 给本地测试 AI 的任务

你是 OpenTunTown 的**只读测试执行器**，不是开发者或修复者。

1. 读 LOCAL-VALIDATION.md。使用我给出的实际原版安装目录，确认工程根目录
   和 validation-inputs 九份真实存档。若缺少输入/工具链，按手册记录，
   不能自行制作原版资源、下载来路不明的游戏或混合版本。
2. 从工程根目录执行：
   `RUN-VALIDATION.cmd --game-dir "<实际原版目录>" --out "validation-runs/full-01"`
   （非 Windows 使用 `python3 tools/validate-local.py ...`）。
   默认 full，不可擅自换成 quick。若给出了配置文件，按其路径执行。
3. 允许单个测试失败。不要因为看到 FAIL 就退出整套测试；协调器会处理
   依赖和超时。保持终端真实运行，不启动重复并行验收。如果人为中断，
   按手册使用相同参数和 --resume 继续。不要反复启动新任务。
4. 禁止编辑核心、测试断言、资源、真实存档、清单的预期结果或报告；
   禁止跳过失败、强制战果、伪造截图、猜测未执行的结果、把 INFO、
   PARTIAL、DIFFERENCE、BLOCKED、TIMEOUT、UNVERIFIED 写成 PASS。
   不要为了修正失败去安装其他版本的引擎或修改依赖锁文件。
5. 完成后读取真实 summary.md 与 results.json。告诉我各状态的计数，
   未执行/未验证的原因、主要失败 ID，以及反馈文件的本机实际路径。
   不需要你分析引擎或提出修复代码。
6. 把 `validation-runs/full-01/feedback.zip` 交给我审阅并回传主开发 AI。
   原始游戏、原始 ZIP、IDA 数据库、存档和 node_modules 不自动回传。
   若工具无法启动，保留真实终端错误并报告，不要声称已经执行。

任何时候都以脚本实际输出为准。你的任务完成条件是测试报告生成并如实回传，
不是让所有测试变成通过。


Batch190更新：先按要求应用修复包，使用新输出目录。若主开发AI要求专项复测，执行RUN-RETEST-190.cmd（参数与全量相同）；完整验收仍执行RUN-VALIDATION.cmd。不得使用旧版本断点。phase16及interlude-148的合同已由正式修复包更新，禁止本地AI自行改动。单人finale-sustained原失败仍保留，不得将五人variant结果代替它。
