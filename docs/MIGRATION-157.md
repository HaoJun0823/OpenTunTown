# Batch 157 — 通关Alpha收敛盘点与普通PDA组合

基线Batch156。目标由逐轮自然走剧情调整为公共函数簇优先、原资源批量验收、阶段自然通关。保留原数据作为内容权威，不再重复重写已接通指令，不将诊断种子停止误判为真实剧情阻塞。

## 当前可量化的完成度

本轮对Batch156核心使用原固定种子重跑415组shared-world（native scratch/input）、621 header formal-world及资源结构审计。shared正常@@344、战斗合法暂停48、明确停止21、事件预算到期2。392/415是到达合法边界的测试比例，不是剧情完成度。formal普通地图输入适用326组：322 field、1 battle pause、3停止；295不适用。621地图头/1495 entry alias，620区域头解码，1322 portal region均有合法目标。隔离VM1469目录输入使用不具备真实世界服务的空种子，353 end/85 battle/1031 stop；不能与共享运行时结果混用。原185分派全部P、0D，401已登记入口、225证据关系、1313 IDA函数仍不等于认证完整函数闭包。

23个shared非正常边界按现象分组：
- 14原slot190 raw search origin超解码网格；formal另2个同类。优先区分未入队/错误上下文与真实scratch所有权。
- 4原基地控制需要明确scope，需检查原上下文而非放开保护。
- 2旧探针0x57缺movie owner、1旧探针0x76缺media seed；正常game已有有界媒体owner，不能把这3组称为3个未实现opcode。
- 2事件预算到期。另formal scene7有frame index问题。
这些是分诊结果，不宣称23处均为独立真实bug，或修完即可通关。

## 通用组合

原25131..25141检测flag50；2516A..2519A首次置flag49、调用ref0201。组合早于开发52可用。通过已有presentation-only owner执行真实CHNA5的6C/14/41/@@，正常@@才发布49，冻结field输入、RNG和帧时钟。开发/装备的原52有界入口不变。PdaCombinationCatalog按原MAPZ DOMO+10h表解释，原25853..258AE测试两种输入顺序并保留首个命中；原2531A检查主角等级、25463..2549D消耗两个材料并插入结果，不消耗创意点/金额。现在正式`OriginalGameSession`统一菜单所有权和背包事务，无剧情ID/配方白名单。

现代UI直接列出背包现有材料能够匹配的配方；等级不够按钮禁用。此为现代操作选择，不等价原DOS逐材料选择与确认动画、失败文本/特殊材料处理（250A7前置菜单寄存器和95等分支仍待核对）。原输出cap99语义保留。无额外组合存档字段，背包与教程旗标正常持久化。退出菜单后恢复地图。

实际原1072行、520不同无序配对、37冲突后续行，519 selectable配对两种输入顺序和合法等级/缺材料全通过；1个不可选保留。诊断room511由原资源初始化，显式本地fixture flag50、测试材料，不冒充自然剧情。本次真实原教学115 glyph、600/55555等待，实际两次合成150，材料正确扣除；等级不足、未知组合、菜单外操作拒绝；创意点、钱、RNG、世界时钟不变；存档精确往返。合成单测覆盖同ID两单位、first match及cap99。

## 验收及剩余计划

957/957核心、1204静态依赖零违规、47/47固定原战斗结算（134 phase1/18 phase11/5 phase15）、145 checkpoint11地图/23拒绝/portal回归、独立HTML构建通过。标准typecheck/build缺vite/client，Vitest执行权限拒绝。自然剧情进展仍以Batch156实测2068frame/506为准；本轮未从头重跑或继续该存档（未保留可复用本地自然checkpoint）。不将诊断fixture替代自然主线。无完整DOS差分。

通关Alpha以五个验收包组织剩余工作：世界/剧情组合，特殊战斗及可玩调度，玩家必需物品服务，后期主线及结局，真实连续通关及发行验收。严格DOS并发精度、原菜单布局、音色和逐像素表现留到通关后完善，除非缺失造成实际游戏阻塞。以公共根因合并开发和独立实际原资源复现减少重复开场，不承诺具体轮次、日期或从185P推算的百分比。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-chna-world-97.mjs "$T" "$R/shared157.json" --native-scratch --native-input
node tools/audit-formal-world.mjs "$T" "$R/formal157.json"
node tools/audit-engine-coverage.mjs "$T" "$R/coverage157.json"
node tools/verify-field-combination-157.mjs "$T" "$R/combo157.json" --export-local-fixture
node tools/verify-native-battle-123.mjs "$T" "$R/fixed157.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint157.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player157.html"
python tools/verify-player-field-combination-157.py "$R/player157.html" "$CHS" "$R/combo157.json.fixture" "$R/browser157.json"
```

实际Chromium使用本地诊断fixture，手动确认原两个等待边界、等级不足禁用、两次真实合成和存档下载均通过，0页面异常/外网请求；原EXE/IDA台账185分派、401登记入口、225依赖、1313函数、394唯一归属/7未解决。
