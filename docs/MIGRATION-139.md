# Batch 139：我方/敌方独立选择锁存及持续选择时钟

基线 `2261e72`（Batch138）。在既有单动作续接
和post-dispatch主扫描上迁移原选择锁存器，解决
原先仅由readyActors每次重新查找、只能先完成
我方操作再允许敌方行动的问题。不并行启动
两份会覆盖数值和MAPW状态的动作事务。

## 原始证据与实现

- 3013F/30144/30149/3014E依次调用30460、
  352F7、31C75、2FBC1。原我方选择和敌方
  AI选择在同一外循环中为独立阶段，非绝对
  玩家优先。新host active-selection模式允许
  我方菜单等待期间执行敌方续接与主扫描。
  仍在完整动作/主扫描提交边界调度，尚不是
  原逐slot outer-loop交错执行。
- 304CF..3053B：8B15为FF时从8B19起始，
  最多扫描五个四字节槽，排除type3、
  FDD9 bit2/bit21，132F9>=999时记录
  8B15。选择本身不检查phase；30583才
  检查D539高字。原五个空槽已初始化type3，
  host稀疏roster增加bound守卫。8B19是
  byte offset而非角色ID或ORC序号。
- 352F7..35373：8B1E为FF时顺序扫描
  8ABC中的原敌方物理槽列表，按同样
  type/flags/gauge条件锁存；随后才检查phase。
  保持原encounter binding顺序，不把MAPA
  槽排序当成ORC优先级。现有敌方AI、目标
  RNG和stock规则原样复用。
- 从原EXE初始化FF/0/FF开始，
  OriginalTurnSelection保存party/cursor/enemy
  三寄存器，全部以原byte offset表示。只在
  native模式的已提交调度边界更新，snapshot/
  readyActors为只读；合法锁存不会因为另一个
  角色就绪或当前gauge下降而被静默替换。
  host执行gate保留gauge>=999和原已有flag27
  限制，并读取实际GF phase高字为0。
- 32B9F..32BEE：消费我方选择后8B19
  为(8B15+4)%20，8B15清FF。敌方355F2/
  35749及迟滞路径清8B1E。本轮在相应完整
  事务提交后释放该side锁存，gauge、道具、
  MP仍只由原已有action owner写入。
  32359..3236F选中我方致死时调用32B9F；
  对应提交后释放并推进cursor。敌方失效槽
  作为host安全守卫丢弃，不声称已完整模拟
  所有原死亡/menu分支。
- 30A4C..30A82正向换人：循环选择下一
  满gauge我方槽，不改8B19或消耗行动。
  host实现仅允许已绑定且可执行槽，保留
  原当前选择至确认。不复制原可能未闭合
  的反向无限循环及完整原UI事件状态机。
  canCyclePartySelection和cycle共用只读
  选择投影，UI不再自行猜测按钮可用性。
- beginNativeAction仍持有单个隔离draft，
  敌方可显式传whilePartySelecting意图。
  暂存期间其他动作、idle scan、complete
  仍拒绝。advanceWhileSelecting允许选人
  时推进原main scan，但遇到可执行敌方
  选择即返回，不漏掉AI行动；内部global
  frame不假冒main scan。
- 玩家入口新增“战斗：等待/持续”时钟选项，
  默认等待，持续为实验模式，当前没有敌方
  动作时每个host tick推进1次main scan。
  若敌方已准备则进入真实137续接体；不在
  已开始动作中调用另一个动作owner。选择
  角色和攻击按钮随真实roster更新。问题报告
  增加selection三寄存器及模式。原入口、
  音乐、文字大小、138防御休息保持。

## 验收

868/868离线核心（新增7），1125依赖零违规。
合成用例覆盖独立锁存、原byte offset、ORC绑定
顺序、gauge下降不重新选择、无效行、回绕、
选中致死以及无副作用正向换人。

实际原SM0双人队伍、scene202的原encounter1/2、
四个随机游标，共8组高HP/高速度诊断，不声称
自然等级数据。真实主扫描1362次，
其中我方已选中期间1334次；
16次两侧同时就绪、16次保留我方选择的实际
敌方行动、478次敌方续接，
24次无时间/RNG/HP/MP消耗的换人。
每组最后由切换后的真实选中角色发动攻击，
实际action.source及gauge消耗正确。另8组
原队伍低HP诊断，6次实际选中致死释放并推进
cursor，2组在有界预算内未触发，非失败或
全部命中证明。

47/47固定原战斗，134 phase1/18 phase11/
5 phase15；实际137续接对照6组、20行动
693续接，取消及故障仍不提交。138防御/休息
16组、1066扫描、12回血、16受击修正、10次
满槽恢复全部回归通过。27状态诊断22完成、
5原选择器未分配、24周期命中。
固定/续接/stance/status探针早于最后只读
can-cycle谓词整理；最终核心、双人选择与
致死探针、独立HTML及浏览器使用最终源码。

真实ZIP独立HTML浏览器验收：标题、开场、
原确认面板、29原声音请求、地图、暂停、
数字/血条设置、等待/持续设置切换及恢复、
报告、返回标题和移动布局通过，零page error/
HTTP请求。未完成浏览器内真实战斗全链；
active-selection专项在core真实资源测试。
无DOS设备/逐帧对照，标准Vite缺vite/client、
Vitest执行权限拒绝；离线core/HTML通过。

自然开场、招募、首战胜利及战后剧情回归通过。
默认等待模式下实际10行动、259续接、
269快照、20声音请求；RNG164、
奖励20金钱/4XP/3创意、战后520金钱、
187已提交脚本/1532普通帧均保持。历史两个
战后RGBA差异继续记录，不以当前结果替换
历史裁判。自然链未开启实验持续模式。

## 尚未闭合

已登记322原入口及135核验调用关系，未提高
原185分派成熟度。两侧选择可同时存在，但
动作执行仍为单事务串行。原raw 9197/919B等
菜单缓存、7684菜单刷新word、8B26/8B27输入、
反向换人、完整30A/30460菜单事件和真正的
多phase交错共享提交未闭合；原cross-battle
时钟及DOS节拍、存读档继续保留缺口。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-turn-selection-139.mjs "$T" "$R/selection139.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed139.json" --continuous
node tools/verify-resumable-battle-137.mjs "$T" "$R/stream139.json"
node tools/verify-stance-138.mjs "$T" "$R/stance139.json"
node tools/verify-impact-pool-133.mjs "$T" "$R/status139.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural139.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player139.html"
python tools/verify-player-visual-139.py "$R/player139.html" "$CHS" "$R/browser139.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/turn-selection-139.json`。
发布仅自研代码及最小验证数据，不含原商业素材、
截图、音频或IDA数据库。
