# Batch 143：原消耗品前进/执行/返回与目标高亮

基线 `8666e9f`（Batch142）。沿原32E7A、
33896/338CE/33941、33B3F及32ABD/350B4
共享函数迁移，复用既有GF/movement、FA命中、
库存、锁、MAPW/音频与可挂起动作owner。
不按剧情/角色/物品ID定义运行路径。

## 原始证据与实现

- 32E7A test 17179 bit26：marked consumable；
  32E93对party byte offset<14h清93AA，
  敌方保留；32EDC清13939，保存113B9=BC39，
  32EF8/32F02设原action phase和variant4，
  32EA2切phase19。现有142准备服务已由
  MAPZ bit4000决定debitItem。连续native
  party分支只有实际消耗品进入carry，学习及
  保留道具不进入。库存仍在host事务完成时
  提交；原32846先扣、phase5等待/目标重验
  及13939全时钟尚未闭合。
- 33896调用338AB(EDX=14h)：从BC39原
  byte offset计算FAB9，direction4减20，
  否则加20，即沿列向前五格；31EB2设20。
  338CE比较当前与FAB9，不等时调用31F61，
  该共享移动内部按100F9.low16调用1D9C8，
  保留相对GF PC后再1C756。新owner直接
  复用已迁移的movement和draw，不另造轨迹。
  原19/20/21本身不经31E42 AH gate；
  合法map坐标约束下保留原语义，拒绝跨行
  raw指针越界。到达后338E6 variant2直接
  draw、33931设原body phase，33936 OR
  17179 bit27。party跳过338F5以后敌方
  专用12帧35795物品名面板，本轮不迁移
  敌方携带动作。
- OriginalPartyCarry记录真实slot、113B9
  origin、FAB9 approach、bodyPhase和
  phase19/20/21逐次位置/绘制变化。
  同一137 generator先yield前进每步，
  phase11或15执行真实GF/CHNA，最后
  yield返回；action execution.phase仍
  为真实body 11/15，carry另记外层。
  前进/返回每次复用existing other-actor
  frame owner、MAPW sweep、HP display及
  audio capture。此为单事务有界调度，不
  冒充原31C75/2FBC1逐slot交错主扫描。
  phase11原33111设置caster variant0，
  本轮在carried route接通。phase15保存
  screen base移至实际到达后、真实script
  之前（335B6）。合并前进/原action/返回
  声音与画面journal；callback全程连续编号。
- 33B3F test 17179 bit27成立先31EB2
  phase21并RET，不执行33B5A以后的锁
  释放。明确绑定partyCarry的body状态
  允许此转移，其他未知special bit27继续
  显式停止。33941每步写FAB9=113B9，
  不等即31F61；3395F到原位才AND
  17179 F3FFFFFE、type0、32729恢复
  原formation facing、33B3F清理。
  原目标锁或area全局锁直到原位才释放；
  0/17真实type写入同步liveSlots和已有
  numeric commit，保持既有home约束。
  无额外FA/RNG/道具扣除。取消、异常
  仍撤销全部暂存numeric/GF/MAPW/path。
- 32ABD写8B10 anchor，8B14自增达到15
  清0，32AF6/32B19按实际物理槽选
  ABCD/FALL。32B3A排除exit bit21、
  type3及未置revival bit20的defeat bit2，
  设FDD9 bit25，8B14>=10时OR B2D9
  bit16。此marker pass不同于资格/实际
  FA扇出。新OriginalTargetPreview在
  已支持target intent上投影同一slot组，
  counter按有效选择tick递增，bit16仅写
  view copy，复用原12D1D table5模式；
  不污染正式FDD9/B2D9和其他GF flags。
- 350B4..35255消费mark并绘制四角。
  从真实WSK目录取height-7、width-12，
  屏幕基址+GF offset；仅packed 800/1000h
  减128后作unsigned屏幕clamp，普通负坐标
  不等同target hit-test的28363钳位。
  MENU.WSK顺序142/144/143/145+91AF，
  35268 XOR4切另一bank。实际142..149
  都是12x7 MT图元。玩家hover和60ms
  preview tick驱动，重复render纯读；
  pointer离开、取消、换人、自身动作完成
  不保留错误目标。targetAt直接读同一
  native actor几何以避免递归读取overlay。
  原raw input/mark消费寄存器、3527F
  单目标名字框、顶部portrait pass和精确
  DOS画面时序尚未迁移。

## 验收

895/895核心（+7），1143架构依赖无违规。
合成双方向、跨行拒绝、未拥有特殊返回、
锁延后释放、AH门控区别、marker group、
packed clamp和mod15/XOR4通过。

实际原ORC1/2双人队伍的P0大米与P2乐乐、
左右方向；ORC108原phase11/15消费品及
两种保留道具，共9组，7实际carry全回到
原BC39及BF59/C279，phase0、bit26/27清除、
方向恢复，库存只扣一次；每组在真正FA
已经暂存后、phase21返回阶段取消再重执行，
正式numeric/GF/MAPW/path始终不变。
56个carry callback、56个独立实际
画面（按组去重），全action 304续接/
304视图，音频增量拼接与完整journal相等。
另331/15两组同步drain vs逐步接口，
动作、所有视图、最终数值/GF/MAPW/path
完全相等。305/124原bit4000保留不走19/21。

批量扫描实际MAPZ category0、非bit4000、
已有正power phase11/15 hit predicate。
43个定义共享23个实际ORC action，每个action
取一个代表，实际ORC108资源独立库存诊断；
23/23完成、184 carry callback、无未分配/
停止。不是43个独立执行，也不是所有动作已
迁移；不按ID扩大运行准入。原高MP/HP、
学习/库存种子为显式诊断配置。

真实E0/FALL/ABCD三种选中画面，
90张连续preview快照、600次原角图元
绘制、30次counter>=10实际remap。
每组两个完整mod15周期、两个glyph bank，
render hash重复一致、无菜单/RNG/HP/MP/
GF/MAPW/path变更。退出hover恢复原画面。

47/47固定原战斗（134 phase1/18 phase11/
5 phase15），137六个同步/续接动作及
20动作693续接，141列表68画面，142全部
23次实际stock准备/消耗/恢复，6个复活
道具新carry菜单路径至胜利，均回归通过。
前三项真实库存/菜单/复活探针早于最终
只读preview接入；最终核心、固定/续接、
carry/preview、catalog、HTML及浏览器、
自然链均采用最终runtime源。

真实ZIP浏览器原标题/开场/音乐/地图/
设置/报告/返回标题及移动布局通过，
零page error/HTTP请求。未完成完整浏览器
内战斗菜单全链，实际战斗绘制和操作语义
在core资源测试。自然开场、伙伴招募、首战
及战后剧情保持10行动、259续接/
269快照/20声音请求、RNG164、奖励
20金钱/4XP/3创意、战后520金钱、
187脚本/1532场景帧。历史两处RGBA差异
不替换历史裁判。标准Vite缺vite/client、
Vitest执行权限拒绝；离线core、standalone
HTML、静态架构审计通过。全量IDA与DOS
差分不可用，原依据为本地LE字节反汇编。

## 尚未闭合

已登记372原入口/处理点、
188核验调用关系，不等同完整原函数；
185分派成熟度不提高。下一包优先敌方
phase19/20/21及35795原物品名面板，
完整phase5等待/重验/早扣、原菜单/头像/
3527F名字及输入消费、非携带phase11
caster顺序和共享主调度器仍待闭合。
原机时钟/并发、存档、开场表情问题保持记录。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-carry-preview-143.mjs "$T" "$R/carry143.json"
node tools/verify-carry-catalog-143.mjs "$T" "$R/catalog143.json"
node tools/verify-stock-preparation-142.mjs "$T" "$R/prep143.json"
node tools/verify-stock-menu-141.mjs "$T" "$R/menu143.json"
node tools/verify-hp-revival-131.mjs "$T" "$R/revival143.json" --menu-141
node tools/verify-native-battle-123.mjs "$T" "$R/fixed143.json" --continuous
node tools/verify-resumable-battle-137.mjs "$T" "$R/stream143.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural143.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player143.html"
python tools/verify-player-visual-143.py "$R/player143.html" "$CHS" "$R/browser143.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/carry-preview-143.json`。
发布仅自研代码/最小语义证据，不含原商业素材、
截图、完整逆向清单或IDA数据库。
