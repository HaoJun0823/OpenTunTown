# Batch 154 — 自然首胜至返基地及原GF零足迹

基线 Batch153，原始商业资源不变。当前目标是普通玩家自然主线；不再为同一0x70诊断反复构造增强队伍。

## 两处通用根因

1. 原27E07..27E71每行读取DH个连续dword、行首加原stride，21E0A..21E24同样按DL行寻找首个bit28；没有现代矩形x上界拒绝。`originalFieldRowStarts`统一原field碰撞/region/lead pose的可读范围：anchor仍必须在map内，每个读取dword必须在真实分配内，允许足迹尾部跨行，保留原阻挡位与顺序；region返回实际内存cell归一后的坐标，而非超过宽度的伪坐标。历史campaign的严格helper、标记寻路与普通actor占用未擅自放宽。此次自然东出口按正常三格足迹已在x231触发，不能将其说成实测必须跨行；新增边缘合成测试覆盖实际跨行读及越界。
2. 原28129..2812E将GF packed footprint直接写AB01；27DEF检测整个EDX=0则跳过碰撞循环；3004F/30054临时slot4复制该值，后续GF405及3A恢复普通姿态。自然返基地原197在完整电影和27 TS之后、CHNA1 offset15467/0x3C6B的1C原GF1132遇旧`CHNA zero party footprint not migrated`。实际脚本可拥有零宽零高的独立主角姿态。允许这个双零状态保留原footprint，不补造1x1，不改位置/随机流；仅限pendingScript且仍拒绝mixed-zero及linked geometry。原38临时演员、3A恢复继续真实执行，普通field输入/稳定存档现有保护保留。合成测试覆盖原零pose→临时slot4→普通pose及暂停field输入。

## 自然资源验证

原始启动到首胜及继续field，沿用原`verify-original-native-battle-123.mjs`断言，Batch153未修改版本实际重跑：10动作、money520、RNG164、187提交脚本/1532frame，四个checkpoint原回归通过，两处历史RGBA差异如实保留。新增仅在全部断言通过后导出本地checkpoint的选项；不随源码分发存档。

在更新后的引擎通过`verify-natural-base-154.mjs`恢复该真实checkpoint，从202(184,25)实际按方向移动，BFS只决定测试输入。经202东出口到201(1,26)，继续到原197触发范围（anchor59,26）。完整471电影帧、33 dialogue、95 wait（含实际地图演出）；原TS511及所有原路径、角色编辑、旗标、记录指令到正常@@。零足迹在10个暂停事件中真实出现，之后恢复。终点511(11,22)，原flag504等已由脚本设置、525清除，任务62→63。新增124输入操作、104已完成field frame、21提交脚本；累计1636frame，追加一次普通idle扫完来源后1637frame可存档，精确JSON往返通过。没有手工改flag、角色数据、入口或战果。money520、库存、等级/经验/装备保留；原世界恢复时钟令两个受伤队员各恢复1HP，非电影人为回血；RNG164不变。`docs/validation/natural-base-154.json`保存最小语义见证，完整checkpoint及日志只留本地。

## 其他验证及边界

954/954离线核心（+3），1198静态依赖零违规；47/47原固定连续动作战斗提交（134 phase1/18 phase11/5 phase15）；145存档11地图/23拒绝/portal回归通过。原始自然前缀为修改前基线，本轮后段及存档是修改后引擎；不冒充修改后全链重跑。标准typecheck/build缺vite/client，Vitest权限拒绝。独立HTML构建成功。无本轮浏览器或DOS精确差分；185P/0D不是严格完成率。正70已有有界串行host，原完整并发/modal/延期等仍待核验。下一步自然基地探索、PDA物品/装备开发及原第二战，避免使用冻结兼容层冒充正式引擎。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural154.json" --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
node tools/verify-natural-base-154.mjs "$T" "$R/natural154.json.checkpoint" "$R/base154.json" --export-local-checkpoint
node tools/verify-native-battle-123.mjs "$T" "$R/fixed154.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint154.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player154.html"
```

最终原EXE/IDA台账审计通过：185分派、401登记入口、225依赖、1313函数、394唯一归属/7未解决。
