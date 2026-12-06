# Batch224 Beta 当前验收说明

当前清单528项。公开测试版的实际验收范围见 [RELEASE-224.md](RELEASE-224.md)。完整本机回归仍采用 `RUN-VALIDATION.cmd --profile full --generated-seeds --game-dir <原版目录> --out validation-runs/release-224`，请换成实际路径，不能沿用旧批次断点。先执行 `tools/release-check.py preflight`。新增缓存淘汰合同；旧版回归与PARTIAL/UNVERIFIED语义保持。反馈请保留实际报告，不修改期望值。

---

# Batch223 当前玩家体验修订

当前清单527项；见 [PLAYER-223.md](PLAYER-223.md)。新增材料占位、可选收益及触屏浏览器3项合同。旧222完整生成种子流程仍可使用，但选择新输出目录 release-223，不使用旧断点。用户已报告前版全量通过，本次先以实际修改专项为准，不要求为读取旧存档重新开始游戏。

---

# Batch 222 当前发布验收（优先于以下历史说明）

本次使用 [RELEASE-222.md](RELEASE-222.md) 的完整生成种子模式，524项。先预检，再运行一次 `--profile full --generated-seeds`，完成后审阅并回传 feedback.zip。旧版默认历史存档模式只在明确要求时使用。

---

# Batch 209 当前验收补充

唯一当前验收清单：`tools/local-validation/manifest.json`（436项）。
本轮新增21段实际自然路线，任务145推进至151，场景1272、
坐标(1,29)、第58162帧，ORC90战前补给完成。
已完成红珊瑚、汤米、金属板、乘船及金字塔升起剧情。
沿用Batch208验证器；21项实际产物合同通过，4项独立重跑报告
及存档字节一致。生产引擎未修改。ORC90战败及两次未结算探索
均排除在通过路线之外。自然结局尚未完成。

后续专项验证可解压私有历史存档包至工程目录，执行：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --only natural-209-21 --out "validation-runs\natural-209"
```

此命令含全部前置依赖；不是只重跑本轮21段。
可使用 `--generated-seeds` 重新生成历史种子。
详见 `docs/MIGRATION-209.md`。完整436项、正式Vite/Vitest、DOS差分尚未重跑。
以下为历史验收说明。

---

# Batch 208 当前验收补充

唯一当前验收清单：`tools/local-validation/manifest.json`（415项）。
本轮从任务137/138自然推进至任务145，场景738、坐标(10,20)、
第56217帧。新增26段实际自然路线，八场自然胜利，完成图书馆
魔法教学、教堂治疗术教学及企业救援。

新增 `c:角色ID` 的普通手动碰撞交互验证方式，生产引擎未修改。
26段实际产物合同通过，图书馆开门、补给、最后两段战斗另行
在最终验证器下独立重跑并复现字节。两项新学技能16/135已实际
写入存档，本轮未单独验证其完整战斗动作。

以后如需专项验收，将历史种子包解压至工程目录，再执行：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --only natural-208-26 --out "validation-runs\natural-208"
```

此命令包含全部前置依赖，不是仅重放本轮26段。
也可使用 `--generated-seeds` 重建历史种子。
详见 `docs/MIGRATION-208.md`。以下历史说明保留用于追溯。
自然结局、正式Vite/Vitest、DOS差分及完整415项验收仍未完成。

---

# Batch 207 当前验收补充

唯一当前验收清单：`tools/local-validation/manifest.json`（389项）。
本轮从场景979任务134/135实际推进至任务137/138、场景202、
坐标(230,26)、第48868帧。新增14段自然主线，六场实际战斗胜利。
修复原版CHNA活体字段26的无操作语义，未放宽其他字段或远端记录检查。

以后专项验收可将私有181～189历史种子解压至工程目录，再执行：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --only natural-207-14 --out "validation-runs\natural-207"
```

该命令包含所有前置依赖，不是只重放本轮14段；可选择
`--generated-seeds` 从新游戏重新生成历史种子。见
`docs/MIGRATION-207.md`。以下历史说明仅供追溯。
自然结局和完整389项验收尚未完成。

---

# Batch 206 当前验收补充

唯一当前验收清单：`tools/local-validation/manifest.json`（375项）。
本轮从任务130真实存档推进至蝦格鯉拉，任务134、135，场景979，
坐标(126,116)，第46016帧。22段自然路线、10场实际胜利。
新增验收工具的山路技能选择与非预期战败立即停止模式；生产引擎、
播放器均与205字节一致。

后续需要复测时，历史种子解压至工程目录，再执行：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --only natural-206-22 --out "validation-runs\natural-206"
```

该命令包含全部前置依赖，不是仅重放本轮22段。可显式选择
`--generated-seeds` 重新生成历史种子。验收工具胜利限定模式仅用于
预期胜利的路线，不可用于必须战败的原版剧情。
本轮产物合同验证、单项重放与完整验收运行有明确区别。
详见 `docs/MIGRATION-206.md`。以下旧批次说明保留历史追溯用途。

---

# Batch 205 当前验收补充

当前唯一验收清单为 `tools/local-validation/manifest.json`（353项）。
新增28段实际自然路线，从任务119推进至任务130、场景56、
坐标(149,15)、第39052帧。六场自然战斗胜利，原版玩具设计图已获得。
本轮生产引擎和播放器均与Batch204字节一致，仅新增自然路线验证器、
导航/战斗输入策略以及精确技能与道具使用证据合同。
28段实际产物均通过新增合同，供给和ORC120战斗另行重复运行并核对
存档字节；未重新执行完整353项协调器计划。

以后需要验收完整新路线时，可将历史种子包解压到工程目录并执行：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --only natural-205-28 --out "validation-runs\natural-205"
```

也可选择 `--generated-seeds` 重新生成历史种子。历史说明见下文。
本轮真实执行范围及失败记录见 `docs/MIGRATION-205.md`。
尚未抵达自然结局。

---

# Batch 204 当前验收补充

当前唯一清单为 `tools/local-validation/manifest.json`（325项）。
本轮新增8段任务118之后的自然路线，实际推进至任务119、场景477、
坐标(94,22)、第35287帧。最终补丁下新路线8段及编译、189种子校验
共10项均已通过。历史115段后期路线的完整重放在修改引擎之前完成；
不可把它当作最终补丁下全部历史路线的重跑结果。

若以后需要专项复测，将私有181～189存档包解压到工程目录，再运行：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --only natural-204-08 --out "validation-runs\natural-204"
```

也可以显式添加 `--generated-seeds`，通过完整前置自然路线重新生成种子。
两种模式不能混合断点。新剧情实际事件序列、输入及输出哈希均有明确合同。
自然通关至最终结局仍未完成；详见 `docs/MIGRATION-204.md`。
下文保留旧批次说明，仅用于历史追溯。

---

# Batch 203 当前验收补充

以 `tools/local-validation/manifest.json` 为唯一当前清单（317项）。
以下旧手册及历次修复说明保留历史背景；其中旧批号、246条等数字
不代表当前计划，旧覆盖包也不适用于当前源码。

当前有两种明确的验收模式：

- 默认历史存档模式：仍按原 `validation-inputs/` 九份存档逐个校验
  SHA-256。各后期批次独立验证，便于隔离故障。
- 新增 `--generated-seeds`：从新游戏实际重放早期、中期、后期阶段，
  由前一个批次真实生成下一批次的种子。每个历史边界必须复现
  固定的原 SHA-256，并通过原存档往返、完整性及确定性普通帧合同。
  不使用外部种子，不把 DIFFERENCE/PARTIAL 当作种子通过。

例如只验证完整已知自然链与当前浏览器保存（无需历史种子文件）：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --generated-seeds --only browser-late-save --out "validation-runs\generated-natural-203"
```

上述命令包含前置的自然开场、51段中期衔接、115段后期重放、
九个历史种子核对和浏览器测试。它不代表已经抵达自然结局；
`natural-ending` 仍需单独实现和验证。没有浏览器依赖时可选
`--only checkpoint-189`，其余前置链不变。全量验收也可显式使用
`--generated-seeds`，但耗时通常比读取已有存档的默认模式更长。

只复测当前动作62与库存动作专项：

```bat
py -3 tools\validate-local.py --game-dir "<实际原版目录>" --only enemy-current-62-phase11 --only enemy-current-62-phase15 --out "validation-runs\enemy62-203"
```

这两个专项需要原版 `SAVE/SM0.SAV`，使用连续战斗 owner 和
独立诊断队伍，不能作为自然剧情胜利证据。旧串行专项仍保留。

断点续跑必须使用相同 `--generated-seeds` 模式、源码、资源、依赖、
选择计划和输出目录；模式不同拒绝继续。不要让本地AI自行选择新旧模式，
也不要伪造缺失种子。本轮开发期间的实测范围见 `docs/MIGRATION-203.md`。

---

# OpenTunTown 本地离线验收手册
**工具版本：190-r1 · 工程基线：Batch 190（引擎与自然存档仍为189）**

## 0. 目的与边界

这是测试协调器，不是另一个游戏引擎，也不是自动修复器。让本地 AI
只负责执行、保留结果、回传证据。所有游戏状态由现有引擎、原版数据和
已核验的真实存档产生。不要修改任务标志、生命值、战果、资源或断言来
使测试通过。

本版默认 full 清单包含 **246 个条目**：242 个自动执行入口（实际执行
取决于输入、工具链及前置测试）和 4 个明确未自动验收的项目。一个入口
可能包含多项断言或多个案例。1010 项离线核心断言与正式 Vitest 的用例
有重叠，不应相加为新增测试数。原版 ORC 目录测试覆盖 172 个普通定义，
不是 172 场自然战斗已获胜。47 条固定请求涉及45个不同的战斗编号，
包括固定连续战斗和独立诊断胜利路径。415 条 CHNA 引用探针不是全分支
自然剧情。115 个后期自然重放段分别从真实历史存档起步，避免一处
失败遮蔽所有后期内容。

另有 201 个未调度的历史/替代工具，在 manifest.json 的 excluded 中
逐项说明。不会把它们冒称为通过。Batch164–181 完整自然链、未完成的
自然结局、DOS 同步差分以及对话765显示问题仍未封闭。当前的最终战斗
与结局专项属于明确的诊断测试，不代表已从新游戏自然通关。

## 1. 文件准备（一次）

1. 解压 `OpenTunTown-Batch190.zip` 到独立工程目录。
2. 解压 `OpenTunTown-ValidationSeeds-181-189.zip` 到同一工程目录。
   应得到 `validation-inputs/OpenTunTown-Batch189-natural-checkpoint.json`
   等九份真实存档。源代码压缩包不含这些存档或商业原版文件。
3. 选择自己已有、可读取的正版 CHS/TunTown 目录。目录应包含
   MAPA.EXE、MAPZ.EXE、ORC.EXE、MAPW.EXE、MAPWA.EXE、TunTown.EXE、
   CHAIN.DSK、CHNA1.EXE、MAP/SMMAP.LSK、WSK/WSK.LSK 及其他原始资源。
   某些旧诊断还读取原始 SAVE/SM0.SAV。不得用伪造文件填补缺失。
   不混用 CHS 和 CHT 文件。若只有原版资源 ZIP，先自行解压出上述目录；
   不要让工具修改、删除或覆盖原始安装。
4. 本机需要 Python 3.10+、Node.js 22 LTS（建议至少22.12）。
   正式构建和 Vitest 需要原工程 package-lock.json 对应依赖。
   浏览器专项还需 Python Playwright 和已安装的 Chromium/Chrome/Edge。

如果依赖已经安装，不需要联网。如果此前未安装，必须先完成一次准备。
有网络时在工程根目录执行：

```text
npm ci
py -3 -m pip install playwright
```

Linux/macOS 使用 `python3 -m pip install playwright`。若使用本机 Chrome
或 Edge，无需额外下载 Playwright 管理的浏览器；也可以在有网时执行
`python -m playwright install chromium` 预装浏览器。

完全离线且已缓存 npm 包时：

```text
npm ci --offline --no-audit --no-fund
py -3 -m pip install --no-index --find-links "D:\offline-wheels" playwright
```

`D:\offline-wheels` 是示例，需替换成实际准备好的轮子目录。没有对应
本地缓存、轮子或浏览器时，测试协调器会标记 BLOCKED，不会联网补包。
不要从不同操作系统直接复制带原生二进制的 node_modules。正式依赖缺失
时，如本机已有可用 TypeScript，仍可尝试离线核心测试；这不替代 Vitest。

## 2. 一条命令执行全部当前验收计划

在 Windows CMD 进入工程根目录：

```bat
RUN-VALIDATION.cmd --game-dir "D:\Games\TunTown" --out "validation-runs\full-01"
```

也可以直接运行 Python（不依赖 CMD 启动器）：

```bat
py -3 tools\validate-local.py --game-dir "D:\Games\TunTown" --out "validation-runs\full-01"
```

Linux/macOS：

```sh
python3 tools/validate-local.py --game-dir "/path/to/CHS/TunTown" --out validation-runs/full-01
```

所有路径均为示例。`--game-dir` 可以指向原安装根目录、其上一级
TunTown/CHS 或唯一完整的 CHS/TunTown 根；找不到或有歧义就阻塞资源
相关测试，不能自行拼接另一个版本。默认从 `validation-inputs/` 读取
九份存档，先验证 SHA-256。若存档目录在其他位置，增加
`--checkpoints-dir "D:\my-seeds"`。

原始 ZIP 可选：有本地原版 CHS ZIP 时，增加
`--game-zip "D:\Games\CHS.zip"`。否则工具只在本地验收输出目录
`local/` 中，从原版安装目录生成浏览器测试所需的资源 ZIP，
原文件保持只读。ZIP/目录字节校验失败会阻塞依赖该 ZIP 的浏览器用例。
生成的资源 ZIP 永远不进入反馈包。

可选参数：
- `--ida-export "D:\local\original-function-export.json"`：验证实际 IDA
  导出，不提供则该可选测试 BLOCKED；不创建虚假的 IDA 元数据。
- `--chromium "C:\Program Files\Google\Chrome\Application\chrome.exe"`：
  手动指定已安装浏览器。默认自动检查常见 Chrome/Edge/Chromium 和
  已安装的 Playwright Chromium。
- `--profile quick`：仅冒烟子集，不是全套。
- `--list`：列出实际用例 ID、分类和名称，不执行。
- `--only <ID>`：新建输出目录，仅执行指定用例及其依赖；
  可重复给出多个 ID。例：`--only fixed-native-47 --only formal-world`。
- `--timeout-scale 2`：增加单项上限；默认每项已有有限预算，
  大范围地图/战斗及自然主线可能较久。不要用极短外部超时杀死整套。
- `--include-failure-logs`：额外把失败日志的尾部（每项最多64KiB）
  纳入反馈 ZIP。先审阅这些日志，再决定是否发送。

长期使用可把 `validation.local.example.json` 复制为
`validation.local.json`，填写自己的路径。JSON 中 Windows 路径可以
使用 `D:/Games/TunTown`，避免反斜杠转义。之后只运行：

```bat
RUN-VALIDATION.cmd --out "validation-runs\full-01"
```

不要在原版资源目录中运行或输出报告。不要让不同验收进程同时操作同一
工程的 `.lsk-check` 编译缓存；本版按顺序执行，以控制内存和固定顺序。

## 3. 失败、超时与继续运行

独立用例失败不会中止全套测试；只阻塞明确依赖该结果的用例。
每项结束立即写入 results.json、issues.json 和 summary.md。
输出目录必须为空，或是同一轮的合法断点。

如果手动 Ctrl+C 中断，使用完全相同输入、配置、计划和输出路径：

```bat
RUN-VALIDATION.cmd --game-dir "D:\Games\TunTown" --out "validation-runs\full-01" --resume
```

`--resume` 复用已完成条目（包括失败/阻塞），继续尚未执行的条目，
不是把失败变成通过。它校验源码/输入/环境/计划指纹以及已有声明产物的
SHA-256。更换引擎源码、输入、依赖或运行计划，应新建输出目录；
若只是要复测失败用例，在新目录使用 `--only`。
生成的核心编译缓存不一致时会重建。原版目录与存档不被覆盖。

## 4. 结果含义（禁止混淆）

| 状态 | 解释 |
|---|---|
| PASS | 当前用例明确断言和验收合同通过；仅限该测试范围。 |
| INFO | 清点/有界见证完成，不等于每个分支有效。 |
| FAIL | 断言、验收合同、程序退出状态或关键预期不满足。 |
| DIFFERENCE | 自然阶段目标已完成，但与历史帧、属性、战斗或存档字节基线不同；必须分析。 |
| PARTIAL | 多案例探针有未完成、合法暂停、阻塞或未覆盖情形。 |
| BLOCKED | 缺少依赖、原资源、真实种子或前置用例结果；未证明功能无效。 |
| TIMEOUT | 单项达到有限执行上限；未证明引擎故障。 |
| UNVERIFIED | 当前没有自动验收条件，明确保留。 |
| PENDING | 尚未执行或中断后待继续。 |

退出码 0：选中的自动合同无未解决项（INFO 仅清点）；
1：存在 FAIL/TIMEOUT/DIFFERENCE；
2：只有未完整验收、阻塞或待验证等问题；
3：启动/配置/输入检查异常；
130：人工中断。默认 full 包含四项 UNVERIFIED，不能要求它无条件返回0。

## 5. 回传哪些文件

测试结束后的输出目录：

```text
validation-runs/full-01/
  feedback.zip     ← 优先回传这个
  summary.md       ← 人类可读表格
  results.json     ← 全部用例状态、命令、版本/指纹与紧凑证据
  issues.json      ← 非通过项
  logs/            ← 本地完整标准输出及错误
  reports/         ← 原始专项 JSON 及实际生成的存档
  local/           ← 本地构建、资源 ZIP 等，不发送
```

默认 feedback.zip 只收集三个摘要/结构化报告；包括失败片段和定位
信息，不收集图片、原版安装、资源 ZIP、存档、IDA 数据库、原始反编译
导出或 node_modules。工具会尝试替换常见绝对路径，但报告可能仍含
本地路径、原始对话或其他诊断信息，请审阅后回传。
如需要更详细定位，再提供指定用例的 `logs/<ID>.log` 和
`reports/<ID>.json`；不要整目录上传原版资源。

## 6. 189-r1 首版历史实测（非190结果）

- 编排工具自身的13项合同测试已实际通过，验证了缺失报告、部分成功、
  错误战果、合法暂停、超时、原子 JSON 写入与依赖闭包。
- Linux 实测：核心编译、1010项核心测试、1207项架构导入零违规、
  ORC目录、Batch188/189真实存档往返和自然189第1段通过；
  原版结局DOS对照明确标为未验证。上述实际冒烟共7项 PASS、
  2项环境 BLOCKED、1项 UNVERIFIED，并已验证相同输入的断点续跑。
- 单独实际运行：播放器构建、原台账导入器测试、最新真实存档的
  Chromium 浏览器读取/保存/画布/移动布局通过；浏览器观察到0页面
  错误和0外部请求。正式 Vite/Vitest 依赖在当前环境仍不齐。
- 实际发现现有原函数台账中 `CHNA:0x01 case 1:` 的源码行锚点过期，
  原 audit-native-registry.py 正确返回失败；不属于已证实的游戏逻辑
  缺陷。本工具不自动篡改台账。需另行修复并复测。
- 首版完整245条计划未在本环境逐项运行（随后用户的Windows本机已执行），Windows/macOS 实机未验证。
  所有历史路线在当前核心上的重放结果应以本次输出为准，而不是把以前
  的结果当成本次通过。旧版本差异会明确记录。
- Batch179 已纠正累计制造次数的99上限；旧 Batch155 的负向测试仍
  把100当非法值。为当前验收增加一个独立副本
  `verify-local-field-items.mjs`，仅把该负向向量改为 uint32 溢出。
  原历史脚本和核心源码不变。

工具目录：`tools/validate-local.py`（协调器）、
`tools/local-validation/manifest.json`（实际清单及历史排除说明）、
`tools/test-local-validation.py`（协调器合同测试）、
`tools/verify-local-checkpoint.mjs`（真实存档诊断）、
`tools/verify-local-browser.py`（当前玩家浏览器测试）。

本地 AI 的执行规则见 `LOCAL-AI-INSTRUCTIONS.md`。


## 7. Batch190 修复版专项重测

已有189-r1工程及完整依赖的用户，可以将 `OpenTunTown-Batch190-repair-overlay.zip`
解压覆盖到工程根目录（先备份本地自定义修改）。不需要重装原游戏、
重新解压九份测试存档或删除 node_modules。也可以使用完整190源码包。
新旧输出必须分别保存，不能沿用189-r1的 --resume。

推荐 Windows CMD：

```bat
RUN-RETEST-190.cmd --game-dir "D:\Games\TunTown" --out "validation-runs\repair-190"
```

这会选择正式类型检查/Vite构建/Vitest、1010核心测试、台账审核、
当前phase16、原定时回调前缀/完整回调、真实189存档与完整五人持续
终局等专项。原版路径按实际修改。可加 `--ida-export "<本地原IDA导出>"`
与 `--only ida-registry`。未提供原导出时不要伪造数据。
全量验收仍使用 RUN-VALIDATION.cmd，默认246条计划。

phase16 ID 保留，改为依赖实际48组 phase10 报告，新增迟滞及撤退
验收合同，不是重复计数48场。interlude-148 ID 保留，改为正向前缀
合同；interlude-149 仍完整执行。历史126/148脚本保留，不再调度。
新增 finale-sustained-party；原单人 finale-sustained 的结局未提交
仍为FAIL。不能因完整五人版本通过而改写其结果。其余slot190和
PARTIAL项继续调查。本轮正式类型检查待本机验证，离线核心1010/1010，
台账185入口/1267引用及7项工具单测通过，协调器15项单测通过，
实际9项重点编排结果8 PASS、1 INFO（可选IDA清点）。
真实五人持续终局两场实际胜利，3535个电影事件及存档往返通过。
全246项尚未重跑；未宣称自然通关或DOS差分通过。


## 8. Batch191 修复专项重测
在 Batch190 工程根目录覆盖191修复包，保留原资源、存档和 node_modules。运行：

```bat
RUN-RETEST-191.cmd --game-dir "D:\\Games\\TunTown" --out "validation-runs\\repair-191"
```

请使用实际资源路径和全新输出目录，不要复用旧轮的 --resume。该专项含正式构建、地图字节寻址、phase11、真实上下文及存档回归。原246项全部保留，新增9项，总255项。phase11仍可能标记PARTIAL（4条无MAPZ引用），formal-world已知旧空上下文停止仍保留。不得以退出码2或PARTIAL自动认定新缺陷；阅读具体报告。全量验证仍用 RUN-VALIDATION.cmd。


## 9. Batch192 中间修复版
原255项不删除或改为PASS；新增7项实际上下文专项，总262项。已在当前环境按实际报告验收新增专项。暂不要求用户本机重新全量运行；后续闭合剩余已知问题后再集中验收。原完整计划继续使用 RUN-VALIDATION.cmd。


Batch210：清单443项；7段实际自然路线、4场胜利；完成金字塔宝石、玩具师伏击及原版剧情瞬间传送，任务153/154、scene987/frame60283。仅验收驱动新增可配置战斗预算，生产引擎未修改。详见 `docs/MIGRATION-210.md`。自由选择PDA传送、自然结局仍未验收。


Batch211：清单451项；新增8段自然路线、ORC54/55真实胜利；修复mask2保留地图演员战后路径所有权和原版宽类型写入的恢复投影。任务157、scene307/frame62725。详见 `docs/MIGRATION-211.md`。自然结局、全量验收与DOS差分仍待验证。


Batch212：清单458项；新增7段真实路线/战斗恢复及PDA装备操作。ORC56胜利，ORC57两次合法败北，任务仍157。按原EXE 30417/30454补齐连续战斗全败数值HP清零；原安装目录结构修正后新旧播放器实际浏览器验收通过。当前scene364/frame68178全员满HP/MP，详见 `docs/MIGRATION-212.md`。ORC57胜利、自然结局、全量验收及DOS差分仍待完成。


Batch213：清单468项；新增10段真实补给/探索/装备阶段，修复原type1普通交互及商店选择提交，技能16/135真实执行。两种装备状态共六次ORC57战败（独立试验，不计入主线续接），任务157仍未完成。最新scene364/frame70485满HP/MP装备存档；详见 `docs/MIGRATION-213.md`。


Batch214：清单478项；新增10段真实材料拾取、PDA研发、战斗及续接阶段。修复匿名type7原料标记渲染与实际鼠标交互。7份原料、401CP研发99万能绷带与99宙斯之雷，ORC57以25动作/1305主扫描实际胜利，正式任务158。最新scene364/frame75515，补给99但HP未满。见 `docs/MIGRATION-214.md`。全量验收、历史画面哈希与DOS差分仍待验证。


Batch215：清单489项；11段真实自然续接，ORC168/172/59/166/60五场实际胜利；天狼星与走狗原版入队、皮果及教堂完整演出、火山预警提交任务162/163。修复CHNA49原无法识别音效请求误中止剧情，保持严格PCM解码；最新森林scene746/frame78227满状态乐乐、三种高级补给99。下一阻塞CHNAE/30572真实放置足迹越界，未绕过。详见 `docs/MIGRATION-215.md`。


Batch216：清单502项；13段真实续接，ORC61/124两场胜利；修复隐藏type3角色原版边界放置与type0剧情队友战斗接入，33次森林洞穴门户过渡，完成火山避难演出并提交任务164。最新鬼屋中庭scene481/frame79816。详见 `docs/MIGRATION-216.md`。全量验收及自然终局仍待完成。


Batch217：自然主线已实际通关。新增14段真实续接，ORC148/165/62/63四战胜利；元素吸收适应仅修改验收工具，生产源码不变。ORC62/63自然决战各26/27动作，原版结局3535电影事件并实际提交0x6E；独立重跑报告及存档字节一致。正式清单516项，累计382段自然路线/准备。通关存档scene893/frame84817，原版保留任务167。详见 `docs/MIGRATION-217.md`。后续为全量验收及遗留差分，不宣称全功能等价。


Batch218：针对本机516项验收的4项FAIL完成源码定位和修正；native-registry、path-pool、natural-opening实测PASS，TypeScript测试收窄已修复但正式依赖环境待复验。保留历史画面哈希并验证匿名材料标记精确像素差分。新游戏重新生成存档后natural-base、natural-items通过。516项清单不变，未全量重跑；生产源码和播放器字节不变。详见 `docs/MIGRATION-218.md`。


Batch219：从Batch218新生成的物品研发存档实际重跑剩余66项前期依赖（全PASS），此前68项自然路线阻塞均已有实际通过证据。重新生成Batch181种子与历史SHA256逐字节一致；generated-seed checkpoint-181、natural-182-01实测PASS，后者报告与存档均匹配用户本机哈希。生产源码及播放器不变。仍保留单次完整新游戏至终局回归、8项PARTIAL及正式工具链/DOS差分待验收，详见 `docs/MIGRATION-219.md`。


Batch220：621地图头现620正常场景、1合法战斗暂停；当前owner的415固定引用358提交/50战斗/7停止，实际上下文补充后415/415至少一组执行见证（363提交/52战斗暂停，INFO）。旧区域24停止重跑后14提交/6战斗/4停止。Phase11实际MAPZ引用70/70有动作证据，另2无引用，不计已执行；原ORC62当前owner与119双角色专项重跑通过。原PARTIAL范围保留，新增2项独立上下文合同至518。生产源码及播放器不变，详见 `docs/MIGRATION-220.md`。


Batch221：剩余4条区域引用均由实际原43招募上下文完成提交，302区域键全部有至少一个执行见证（296结束/6战斗暂停，INFO）。ORC7原低HP恢复实际55→44→33→22→10→39，库存134从1到0，动作57/FALL三目标，独立重跑字节一致。两组敌方历史全集报告与用户本机哈希完全一致；结合ORC7及ORC62当前owner专项，122/122 phase11、38/38 phase15样本均具备动作见证，保留原PARTIAL。新增6项合同至524；生产源码与通关存档不变。详见 `docs/MIGRATION-221.md`。
