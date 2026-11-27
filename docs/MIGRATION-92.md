# Batch 92：原战斗入场地图演员撤离及胜利返回

## 范围

engine 从91继续，legacy/batch84冻结。本轮迁移原
2FD50/2FF41/2F79B/2F874及2FCB3/2FE44的
有界数值几何，不把投影称为完整原DOS入场动画。
没有改原资源、战斗结果或剧情。

## 原证据与实现

- @2F2D6..2F356原EXE在保存前显式将八个原ID
  标成type3（143h、144h、14Dh、14Eh、139h、
  13Ah、13Bh、13Ch）。新模块在撤离筛选中
  复用该原生隐藏条件，不宣称完成该段完整存档。
- @2FD50遍历slot5以后，排除flags&1、type
  3/8/13/14及behavior0。区别于2FBCC的flags&2。
  2FDAF..2FDE9按unsigned比较屏幕坐标加
  pixel offsets，X在[-100,319]、Y在[-100,199]
  才登记，原58A54 sentinel列表按首次发现槽序，
  原589F0记录登记时的raw position。列表25 dword
  到58AB8计数前，安全留一项FFFF sentinel，
  最多24登记；超限明确拒绝。mask2-only overlap
  可能登记但又跳过路径推进，当前拒绝该未知组合。
- @2FF41在新增登记时扫描已登记列表，无活动
  path且目标不同则调用33D0B；2FF82用不含
  pixel offset的base screenX，unsigned<160或
  >60000选ORC header[2]，否则header[3]。
  已登记且path活动者不能重分配。原战斗绑定
  behavior被清0，不作为非战斗撤离演员。
- BattleEntryGeometry.ts按原slot、原ORC绑定序及
  原队伍交换后的sourceSlots [0,1,4,2,3]装配
  数值入场路径；队员/敌方路径先分配，原ORC
  optional initialOffset保留。复用OriginalMarkedPath
  及1D10F配对步进，battle footprint0，40个
  path slot，FF结束单独释放。搜索失败或满池保留
  target；2F874最终写回不冒充移动成功。
- @2F79B先推进已有路径，2FF41扫描/登记后
  2FBC1；原camera目标来自header[7]/[8]。
  数值投影使用明确camera seed，每轮推进一格，
  按已知pool empty结束而非强制移动到camera
  target。不冻结为初始单次可见列表。不执行
  原1200 elapsed计时（无实测），2048 sweep
  安全上限，不伪造timeout。这里固定已知入场
  packed pixel geometry；未执行实际GF位移、
  2FC27/2FBCC入场额外自治轮或完整原占用、
  动画时序。仅模拟入场路径池内的竞争，不是
  跨入场/战斗/退场全过程原池竞争。无候选
  时不额外重建入场几何。
- ChnaBattleSession在beginBattle计算拥有的
  独立entryGeometry；battle-entry-geometry事件
  及getter提供实际隔离数值位置。保持原探索
  source、原party/AI数值及已有idle schedule。
  原2F8B0/2FEF7完整GF尚未迁移。原已登记且
  mask1/2均未设置的非战斗行为演员，在结果
  CHNA1C/56可按已知撤离位置解码显式GF。
  初次GF必须自行建立WSK/geometry（不猜测
  入场动画遗留的pose），原tile shift/音频/
  combat副作用仍拒绝。未知自主演员显式
  GF仍保留原有阻塞。显式帧经身份、起点、
  当前battle position和restore plan校验，
  mask2未标记，恢复时丢弃临时状态。
- @34183在34587前调用2FCB3：先清路径池，
  按登记顺序对589F0原位置分配路径；
  2FE44推进并完成最终目标写回。48胜利
  路径先计算原数值返回，再原子恢复并先发布
  battle-map-return再restored；25败北仅原
  地图恢复。未执行返回循环中的额外2FBCC/
  原elapsed>1200及完整GF。原SM/MA和66列
  恢复仍为已有有界实现。

## 真实资源与验收

固定47原CHNA战斗请求中14有结构候选，11实际
发生撤离，5个不同场景（56/78/122/157/274）。
1472投影入场轮、17次登记、13次非首轮登记，
1414 cardinal steps，0搜索失败/满池/最终写入
fallback，最多10个同时活动path。每个原撤离
槽的最终探索锚点等于登记原位置。原47战斗
均败北且@@提交，159行动；固定及direct/
growth/mixed所有旧报告字段与91一致，仅新
entryGeometry/mapReturn诊断。注意17为请求
中的登记次数而非17个不同ID。

另以原lead1等级30成长行（HP144、MP80、
base68/49/27）及原技能/装备计算构造隔离
强队种子（非自然战役），在原CHNA引用924/
922进入ORC40/37，实际战斗29/25行动获胜，
均原@@完成。scene157 slot29 ID6001：
46408->46080 82步，胜利2FCB3返回46408
82步、83轮；scene274 slot56 ID6008：
14836->20768 90步，返回14836 90步、90轮。
两组都检查最终原packed record/位置与战前
一致，原source未改。原动画实际路径/帧数
没有DOS差分，不能将这些数值步进视为原录屏。

新增7项核心测试：原候选与隐藏条件；unsigned
范围/目标边界；动态登记及共享path pool；
pool-empty不延长到相机目标；40槽满载最终
write；失败搜索、越界、mask2-only及sentinel
容量拒绝；共享1C/56实际撤离坐标、胜败恢复
区别、返回事件顺序及源不变。
合成边界测试初用x0负向路径，原marked path
限制从x1向x0时不走通，实际触发finalWrite；
正式位移测试改用x1合法目标，另保留独立
finalWrite测试，不把失败路径算成移动。
622/622 Node核心适配器；strict TS和核心编译
通过；883架构依赖零违反。415原引用仍344
提交、47战斗暂停、23停止、1事件上限；
91双场景MAPW/90静态演员/89持续状态/86时钟
队伍报告逐JSON一致。本轮标准Vitest/Vite
未重跑（91已确认Rollup原生依赖及入口权限
问题）；legacy旧HTML/4924不重跑。无自然
战役新存档，发布不含原资源或逆向清单。

下一步：原零HP活动队员再入战、复活及其
原持久状态位；统一保留MAPW演员与显式GF；
完整原2FC27入退场/状态并发、玩家主循环、
新游戏入口、通用世界快照。47/47是固定组
验收，不是整个游戏完成率。
