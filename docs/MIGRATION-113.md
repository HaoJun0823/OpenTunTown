# Batch 113：函数级语义迁移审计基线

基于 engine `7e82a47`，保持 legacy/batch84 冻结。按用户确认改用
原函数调用闭包及共享状态迁移，停止以剧情推进为开发指标。
本轮仅治理、证据、审计工具与测试；未改变 `src/core` 或正式入口，
不重新构建/发布无变化的 HTML，不宣称新增剧情。

## Batch 113 函数级迁移正式启用
ADR-009 与 AGENTS 已采用函数簇/根因驱动；三本台账位于 docs/engine。
实际原EXE核验185/185分派表项、176不同handler入口；191+1=192已知
原地址记录、12有证据的调用/服务关系，均不是IDA函数数。
CHNA 98存在有界执行路径、21仅解码；live/packed各33入口，battle
live当前22有界放行/11拒绝（不代表原适用性或完整率）。全部执行入口
保守P，未认证原完整闭包I/V。全量1312函数需IDA本地导出；CHS确有
.i64但本环境无IDA。已提供元数据导出脚本（语法检查）与导入工具
（5项合成测试通过）。原实体查找miss回退slot190、诊断helper
21647与1F833描述符/池状态为首簇取证重点。
最新415固定组344提交48战斗22停止1上限；47原战斗结算全通过；
621原头正式独立出生探针322正常295非适用(隐藏lead)1合法battle
暂停3停止；lookup miss跨组15次，不能等同15个引擎缺陷。
完整维护版112自然首战/续行断言本轮重跑exit0；无新剧情。
704核心测试、946依赖零违规、5导入合成测试；标准工具链仍受阻。
详见 MIGRATION-113.md 与 engine/ENTITY_LIFECYCLE.md。

## 台账与结论

- `docs/engine/MIGRATION_PLAN.md`：采用用户确认的调整路线。
- `opcode-matrix.json`：185项逐条校对原表/当前TS分派；21个未找到
  正式执行路径：09/22/5A/5B/5C/5D/62/63/64/65/67/68/69/6D/
  6E/6F/70/71/72/73/74（十六进制CHNA）。
  P只表示有执行路径且未认证完整闭包，不必然表示每条均有已知bug。
- `function-registry.json`：192个原已知入口地址，12条有证据关系。
  入口可为函数内部标签或别名，不能当作192个IDA函数。全量函数列表
  未取得，不伪造1312行。原EXE指纹已核对；本地.i64存在，IDA环境无。
- `resource-coverage.json`：分层真实审计，原固定组的种子和范围
  保留。415组较97的23停止变为22（scene274/ref132由停止变battle），
  不声称其它语义缺口消除。全量正式probe选每头首个entry，共621头/
  1495目录入口，筛除295个hidden lead，实际651次输入、630帧、
  17脚本提交，1 battle合法暂停，3停止（frame范围1、查找2）。
  未覆盖所有alias/输入/任务可达状态；不计算总体完成率。
- `ENTITY_LIFECYCLE.md`：第一簇原函数证据与读写状态契约。
  两个原选择器真实miss回退EBX=0x2F8（slot190）并调用21647；
  21647为有条件诊断路径，不是RET/no-op，不可直接硬补演员。
  1F833清目标/行为计数并清pool busy，不在本入口内写回描述符；
  后继及共享状态待完整核对。后续集中研究整个原调用闭包。

## 实际验证

- 最新原CHNA静态1469/1469，58,006地址、116 observed opcode；
  963可扫描真实引用全完整，1反向矩形上下文未扫描。固定无live
  seed355结束/85battle/1029停止（不是引擎bug数量）。
- MAPW/MAPWA 724/726静态完整、383/383地图引用；7356控制探针、
  11535 service-required验证。Packed固定114 callback、37085条指令。
- 固定47 battle请求全部败北结算并提交；另3 direct、2 growth、
  2 mixed 独立探针通过。未验证全部原172场战斗的完整语义。
- **原完整维护脚本 `verify-original-game-112.mjs` 本轮整套实跑
  exit0**，原最后187次提交、1532普通帧、金钱520、首战胜利2；
  消除了112维护脚本仅语法检查的历史限制。
- `npm run build:core`、`npm run test:core` 704/704、
  `npm run audit:architecture` 946条依赖零违规。
- `test-native-registry.py` 5个合成导入测试通过，实际原EXE台账
  校验185项及源锚点通过；IDAPython脚本只语法检查，未在IDA中运行。
- 标准 `typecheck/build` 缺 vite/client、`npm test` vitest 权限
  失败；未新增运行时代码、未重跑Chromium，原112浏览器覆盖不变。
  DOS差分、完整音频/存档与全量IDA未解决。

## 重现（本地输出，不提交原数据）

设 T 为原 TunTown 目录、CHS 为其父目录、R 为新的本地报告目录：

```sh
npm run build:core
mkdir -p "$R"
node tools/audit-chna.mjs "$T" "$R/chna-static-113.json"
node tools/audit-mapw.mjs "$T" "$R/mapw-static-113.json"
node tools/verify-mapw-vm.mjs "$T" "$R/mapw-control-113.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-113.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-113.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-113.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-113.json"
# 仅阶段性集成，不作每个函数改动的日常探针：
node tools/verify-original-game-112.mjs "$CHS" "$R/natural-112-rerun.json"
python tools/summarize-semantic-coverage.py "$R" "$R/resource-coverage.json"
python tools/audit-native-registry.py "$T/TunTown.EXE"
python tools/test-native-registry.py
npm run test:core
npm run audit:architecture
```

本地IDA打开用户已有 TunTown.EXE.i64 后 File > Script file 运行
`tools/export-ida-function-registry.py`，默认写
`.analysis/tuntown-functions.json`；若旧输入路径无效，设置
`OPENTUNTOWN_NATIVE_EXE` 指向原EXE。脚本核对IDB输入MD5，
仅导出元数据，不导出原伪代码/汇编/素材。导入：

```sh
python tools/audit-native-registry.py "$T/TunTown.EXE" \
  --ida-export .analysis/tuntown-functions.json \
  --output .analysis/native-audit.json
```

导入只建立真实函数范围、入口所属函数、调用边及未解决项，
初始全部函数未审核；不自动认证分类。IDA实际运行仍待验证。
下一阶段按 ENTITY_LIFECYCLE 的状态矩阵实现原选择器、slot190、
占地和路径池生命周期的完整函数簇，不继续首战后剧情。
