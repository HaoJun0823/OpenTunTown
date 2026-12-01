# Batch 142：原技能/道具准备、消耗分离及目标组选择

基线 `313b6e8`（Batch141）。纠正共享stock owner把
MAPZ分类字等同于学习/携带来源、固定群体治疗/伤害侧
及末尾重复覆盖技能MP的问题。依据原LE字节，通用
flag/slot规则，不按物品或角色ID增设准入。

## 原始证据与实现

- 333D4和334D6分别将原学习行/库存行传给31370；
  31386在0终止，31B91以6为free sentinel，
  4833 bit80/40只决定显示分类。原先
  prepareSharedStock的fields[3]必须等于64/128，
  将原40A0/4060等合法分类附加位排除，也无法
  在实际来源行里使用另一分类的有效条目。
  native分支使用originalStockSourceIds和原分类
  helper；终止0之后不能凭includes使用旧尾部。
  compatibility numeric API保持历史严格域。
- 319DD/319EE解实际MAPZ及ORC，319F3..31A18
  比较15239低16位与12CB9 MP、确认bit31；
  该共同条件用于两个来源行。3356A随后对
  道具15239 AND FFFF0000，33574 test
  4833 bit4000，只有未置位才将93AA写成
  物品ID并设置17179 bit26。
  OriginalStockPreparation从同一原定义生成
  独立action copy、requiredMp/debitMp/debitItem，
  不改catalog。学习扣low word，携带先验
  low word再清零；bit4000携带不扣库存，
  其他已支持消耗品由现有exchangeInventory
  一次扣除。实际305=40A0、124=4060均
  按通用规则通过，不含ID白名单。
- 32811..32851选中后进入phase5、32B9F、
  有标记调用2006A扣库存。32E7A按标记
  进入phase19，32EB1..32ED6无标记时检查
  并先扣MP，再32EF8切action phase。
  现有host仍在完整动作事务成功时统一
  提交库存，未假装重现原选择时提前扣除、
  等待期间失败/重选和19/20携带动画。
  学习MP预扣只写stagedSource/stagedRoster，
  FA实际numeric profile已是扣后MP；
  完成时不再用旧MP-cost覆盖当前值，保留
  后续self MP恢复。取消暂存帧无正式写入。
  partyItemUse.after及sharedSkillUse.mpAfter
  记录真实提交结果。旧数值兼容入口不变。
- 32BEF直接选择门槛不检查恢复/伤害side。
  32ABD检查action bit28，依据选中物理
  offset选择41424344(ABCD)/46414C4C(FALL)，
  32B3A另作group mark。332B8实际FA扇出
  又排除type3/bit2/bit19/bit21，保持原
  party slot顺序或enemy encounter binding
  顺序。native直接stock允许两侧合格行；
  area同时发现两个组，要求至少一个合格
  选择anchor及实际可回调行，保留现有
  action shape、active/exit和MP列绑定守卫。
  phase11与phase15共同使用实际选中组，
  不以healing推断；画布的实际actor矩形
  与列表目标按钮进入同一stockIntent。
  不声称实现原8B10/8B14高亮、原完整
  32B3A标志写入、area revive或未绑定
  enemy MP列。普通攻击/敌方AI原策略不改。
- 标准播放器的原版道具列表显示“不消耗”
  或“需MP”条件，继续复用正式action owner。
  没有引入新的数值消耗或命中算法。

## 实际资源验证

888/888核心（+6），1139静态依赖零违规。
17组原ORC108实际菜单及动作，595续接，
逐组在第一个暂存帧取消、核对正式numeric/
GF/MAPW/path不变、重新执行并核对最终库存/
MP/hitTargets。12组实际group selection通过
真实GF矩形及列表意图一致检查。phase11和
phase15均有ABCD/FALL执行证据；原15、
201 phase15两组方向均完成，非所有CHNA
动作均支持的证明。

真实305音乐盒、124消毒水炸弹各以库存1连续
使用两次，仍为1；124作为学习行也可执行。
真实134/135携带模式先验10/20MP门槛后扣
道具1不扣MP；134学习扣10，15学习扣13，
15携带不扣MP、扣库存1。四个低MP拒绝测试
覆盖两种来源；实际21自我MP恢复在两种来源
均从0恢复37，旧学习结束MP覆盖问题已去除。
以上是诊断学习/库存种子，包含人工置入来源
行的真实定义，不等同于自然获得路线。
总计23次专项实际stock动作/743续接，
4次门槛拒绝，未以数值模拟代替原演出。

47/47固定原战斗（134 phase1/18 phase11/
5 phase15）；137实际续接6组、20行动693
续接对照及取消/故障回滚；141原列表68
画面、缓存/低MP/真大米10MP消耗；六种
实际复活道具经过新菜单执行、6/6最终
胜利及连续战斗诊断均回归通过。浏览器
实际CHS导入、标题、开场、音频、地图、
设置及返回标题、移动布局均通过，零page
errors/HTTP请求。完整浏览器战斗菜单全链
未验收；核心真实资源目标/菜单执行已测。
标准Vite缺vite/client、Vitest权限拒绝；
离线core、standalone HTML及架构审计通过。
IDA/full DOS差分不可用，核验基于用户原EXE
本地LE页反汇编字节。

自然开场、招募、首战胜利及战后剧情通过。
默认等待/普通攻击，10动作、259续接、
269快照、20声音请求；RNG164、
奖励20金钱/4XP/3创意、战后520金钱、
187脚本/1532场景帧均保持。历史两处RGBA
差异保留，未改原裁判；自然链不代表完整
特殊道具自然获得或新增浏览器战斗全链。

## 尚未闭合

原phase4/5/13/14/19/20完整modal与消耗
标志、选中时提前扣物品/延迟等待MP重验、
原完整鼠标与头像/高亮、GF-only资格、
未迁移特殊动作、原节拍及多角色并发phase
仍为待办。已登记360原入口/处理点、
165核验关系，不是已完成函数数，
原185分派成熟度不提升。红发伙伴表情问题
继续记录待实际试玩确认。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-stock-preparation-142.mjs "$T" "$R/preparation142.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed142.json" --continuous
node tools/verify-resumable-battle-137.mjs "$T" "$R/stream142.json"
node tools/verify-stock-menu-141.mjs "$T" "$R/menu142.json"
node tools/verify-hp-revival-131.mjs "$T" "$R/revival142.json" --menu-141
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural142.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player142.html"
python tools/verify-player-visual-142.py "$R/player142.html" "$CHS" "$R/browser142.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/stock-preparation-142.json`。
发布仅自研源码及最小语义证据，不含原商业素材、
截图、逆向清单及IDA数据库。
