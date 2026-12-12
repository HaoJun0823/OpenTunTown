# OpenTunTown Batch300 — 阶段性引擎完整性审计

## 1. 发行范围与设计决定
以正式交付的 Batch299 为基线。本轮是**审计、台账与验证工具更新**，不改 src/ 生产代码、tests/ 核心规则、原游戏数据、存档格式1或依赖锁，不为文档审计重发不同的运行时。manifest.baselineBatch=300，playerBuild=299。随包提供的播放器仍是 Build299，重新编译两次及快速验收中的第三次构建均与已交付299逐字节一致。591项现有定义、9份历史种子、201个历史排除工具全部保留，不更改历史预期哈希。新审计工具独立运行，尚未自动纳入591项清单。

## 2. 原函数与指令台账
原 `TunTown.EXE` SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。重新读取本地原始EXE三张分派表、核对TypeScript分派常量与185行精确映射（119 CHNA、33 live MAPW、33 packed MAPW），共有176个不同处理器入口。401个登记原地址包含225个额外文档入口及176个分派标签，**不是401个已移植函数**。历史IDA元数据394个入口具备唯一归属，去重后323个函数起始地址，7个入口尚无归属。历史本地IDA曾导出1313个函数（更早报告1312），本轮仅有原数据库文件、无可用完整IDA元数据导出和运行环境。当前401条函数闭包均未认证，28条尚无实现引用；225条文档关系记录对应203组不同地址关系，不是完整调用图。

核对原台账找到两处可复现的不一致：旧汇总CHNA为118 partial+1 decoded，而119行明细均为partial；CHNA15的Batch177证据列表中直接混入一段说明文字，不是实际文件。先以新增严格审计器对旧台账运行并拒绝；仅修正汇总后，再拒绝该说明文字。新版从行数据修正汇总，保留说明为scope并链接真实MIGRATION-177.md。将CHNA25/46/47/48的已有真实恢复专项报告加入证据列表（以原测试范围为限）。不升级任何语义成熟度。185项均为P，完整原版合同审核全部pending，native_diff全部not_available。78行有显式known_gaps，60行具备verification链接；没有链接的行不等于没有测试，带链接也不等于通过完整语义。补充记录已在文档验证但尚未进入紧凑函数台账的2FCB3、341C5、34734三个地址；其中可能存在函数内部入口，须通过真实IDA导出归属，不擅自创建函数起始地址。

新增 `validate_ledger_metadata` 在既有原版台账审计中自动检查统计、历史归属汇总、跨表归属与证据路径。新增6项Python测试（总13项）：入口/归属/关系去重、过期汇总拒绝、错误归属拒绝、历史统计不一致拒绝、文字冒充文件拒绝及无效证据路径拒绝。正式审计实际通过：492条opcode实现引用、778条registry实现引用，1192次证据路径引用（87个不同路径），仍不宣称全部测试证据内容已经完成认证。

## 3. 本轮实际原资源扫描
新 `tools/audit-engine-integrity-300.py` 运行既有CHNA及MAPW扫描，记录严格区分的静态范围、隔离探针和发行依赖库存。原CHNA15个资源文件（编号1、2、4–16）共25500目录槽、1469不同脚本目录根全部静态扫描完成，58006不同指令地址，967个MAPA引用上下文全部可扫描。116种扫描值含0x4040（@@结束标记），真实表内opcode观察到115种，09/3F/40/64未观察到，不能由静态缺席判定不支持。独立无现场上下文固定种子探针1469次：355 end、85 battle、1029 stopped，其中859次明确要求现场上下文；实际trace观察46种表内opcode，另有终止标记。停止原因分组只是测试分诊，不是缺陷数量或自然可达性证明。

MAPW/MAPWA 两bank共726项，724完整静态扫描；MAPW200无效跳转、MAPW401在30962处未知opcode440，均未被当前普通地图头记录直接引用。实际621个地图头使用383种行为程序，全部可静态扫描，表内静态观察28种opcode。不能因此删除未引用的原程序、将错误当作原始数据确定损坏，或宣称全部地图行为可自然执行。

## 4. 正式验收计划与实际快速运行
现行清单591项、36个browser规则、14个quick、201个历史排除工具。generated_seed_plan可生成完整591项有序依赖计划；严格从自然冷启动到结局及历史缺段衔接的依赖闭包393项：382个普通自然阶段、1个缺段衔接合同、9个历史种子校验门、1个核心构建；改写后无外部seed引用。不是393个都完成了。本轮没有重写历史哈希，也没有执行该完整链，后续须明确旧默认恢复与295+正式选择候选的版本基线差异。现有清单并未自动包含274–299所有新增战后专项，这是下一阶段补齐的发行门槛之一。

实际执行 `validate-local.py --profile quick` 全14项，10 PASS、4 BLOCKED（退出2）。通过：coordinator-tests、core-build、core-tests、architecture、player-build、registry-tests、native-registry、install-zip、orc-catalog、map-load。阻塞：typecheck（vite/client缺失）、vitest（未安装）、vite-build（依赖阻塞）、checkpoint-189（无精确SHA历史存档）。未执行其余577项；10 PASS不是全量认证。核心1299/1299，架构1361导入零违规；协调器35项、发行审阅6项、台账13项Python测试通过。ORC目录173项、支持的有界遭遇172项、150个动作定义、748个绑定；地图621头，invalid=0、emptyRows=1。原资源ZIP检查通过。

初次组合审计与快速验收的核心编译交叉运行时，第二个MAPW扫描进程退出1；该次stderr被原包装器捕获未展示，因此具体失败原因不能确证。改进包装器报告子进程stderr，核心编译完成后串行重跑成功（未修改扫描器或游戏逻辑）。快速验收的source指纹为开始时的工具快照；随后包装器诊断和报告文档发生更新，故本次存档摘要不作为最终发布物的strict release-review凭证。正式toolchain预检仍失败：锁定pixi.js 8.23.0、TS5.9.3、Vite7.3.8、Vitest3.2.7，其中实际本地TS5.8.3，其余未安装。标准typecheck/build退出2，npm test退出127。没有更改依赖锁或虚报正式工具链通过。

## 5. 本轮实际自然开局回归
使用正式恢复确认入口，真实原标题至ORC1首战胜利再次完整重跑：10行动、828战斗帧、259回调、20次地图更新，220槽访问、46指令、51位移，金钱520、RNG164、场景202/reference242正常结束；自动选择返位候选，回载成功。报告 SHA-256 `18f5635a4497cb7ba6ecd6fffafbb3b17e1303d8f30ca5dc61ee8a2a5c424a17`、存档 SHA-256 `355f7ceefb0352704ec0a9230a1faa4b77e56e05925896d00c21f768b2dc1805`，与297历史自然报告及存档一致。不是591项历史natural-opening默认命令的重新认证（本轮明确使用--post-restore-289），也不是全战役冷启动。297的55条跨场景路线、298混合原生返位/终章诊断、299浏览器跳过专项继续作为有批次/范围/哈希的历史证据，本轮没有重跑这些浏览器和全矩阵路线。

## 6. 后续工作清单（按依赖）
- P0：恢复锁定工具链；从已验证的自然首战起，建立新正式恢复策略的可重复自然存档基线，分段执行393项冷启动依赖，任何历史哈希差异先分诊，不静默放宽合同。
- P0：将274–299真实专项工具、实际生成依赖与失败回退/音频/视觉分支纳入可重复发行计划；原591清单历史预期保留。
- P1：取得并核验原版IDA完整元数据，解决7个未知归属与上述至少3个遗漏的文档入口；按共享服务调用闭包补全，而非从1313减出错误的待迁移数量。
- P1：正常速度对白、完整并发战斗和MAPW共享调度、原版时钟与声卡/CD服务。DOS原状态/画面差分、双盘CD BIN、移动真机和正常难度终局均未完成。
- P2：全量实际浏览器回归和严格发行验收。任何历史强化诊断胜利、只读资源静态扫描、离线断言或与旧Web一致的哈希都不能替代原版行为等价。

## 7. 复现
```sh
npm ci
npm run typecheck
npm test
npm run build:core
npm run test:core
npm run audit:architecture
python tools/test-native-registry.py
python tools/audit-native-registry.py <TunTown.EXE>
python tools/audit-engine-integrity-300.py <TunTown目录> integrity300.json
python tools/validate-local.py --game-dir <TunTown目录> --game-zip <CHS.zip> --profile quick --out <新报告目录>
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural300.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
npm run build:player -- OpenTunTown-Batch300-player.html
```
独立播放器SHA-256 `ceda912c3238615b9dcd321b4216747d48fa7aea9d3b8777d970a796392a107e`，实际build仍299。`docs/validation/engine-integrity-*-300.json` 保留本轮原资源审计摘要、快速验收、自然首战及验证回归摘要。完整原资源扫描中间文件、原始游戏、IDA文件、生成存档、依赖目录及本地运行反馈ZIP不随源码发行。
