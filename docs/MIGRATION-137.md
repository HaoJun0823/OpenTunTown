# Batch 137：原动作可挂起续接执行

基线 `344b9eb`（Batch136）。把原动作事务从同步
整段运行/事后动画重放改为可逐次推进的执行栈。
保留唯一数值owner，尚不引入第二个并发战斗模拟器。

## 原证据与执行契约

- 30149/3014E 原外层先调31C75再调2FBC1；
  3492A、34984、3499E、349B6等内部动作
  路径也调用2FBC1。现有shared frame owner
  按该回调边界保留GF、MAPW、HP display和音效。
- Phase1 31EC3/31FBD/326E9：原接近、
  FA命中、回归及清理路径完全复用。每次完成
  frame(q)后挂起，继续原局部游标/动作状态，
  不重新选择目标或重新读取随机流。
- Phase11 330D1..33252：匿名临时槽、GF PC、
  AH/AL门控、FA与锁引用沿原事务续接；
  最后release不虚构一次global frame。
- Phase15 335B6：保留同一BattleActionScriptSession
  及ScriptVM栈，区分frame-required、非绘制
  hit/cleanup与timer barrier。callback计数和
  frameUpdates分离；原timer值保留，尚非DOS节拍。
- iterateOriginalStock是唯一动作执行体；
  executeOriginalStock及原同步BattleRuntime入口
  仅drain同一generator。数值owner内yield*，
  所有正式HP、MP、物品、敌方stock、RNG、
  effect pool与MAPW commit仍在末端。
- ChnaBattleSession.beginNativeAction/stepNativeAction：
  一次一个持有的续接，未终止时拒绝额外动作、
  idle advance、complete及result。每步只转交
  本次新增的visual snapshots；保留总4097上限，
  不以清空队列规避预算。cancel显式关闭generator，
  不提交暂存状态。此前已显示/播放的输出无法撤销。
  敌方失败沿既有blocked decision合同。
- OriginalGameSession音频桥：先消费已提交idle
  前缀，再按每步新增快照转交原GF声音；末端核对
  已提交声音日志等于已发出前缀并确认cursor，
  无第二次WAV播放。同步诊断入口保留旧API。
- 标准播放器使用beginAction、stepAction，60ms
  预览时钟内最多处理64次非绘制续接，一次global
  frame或timer后停止；暂停/后台页面不推进续接，
  完成后才开放下一次选择。并未把DOS硬件时钟
  近似冒充真实原机节拍。

## 验收

853/853核心（+2），1114依赖无违规。
实际ORC108六组原普通攻击/技能（phase1、
phase11、phase15、数字及血条）分别同步和
逐步运行，140次续接、134次global、140张
快照、12声音、10次命中完全一致。逐步期间
numeric snapshot、GF bank、MAPW journal、
path pool、地图overlay和globals保持提交前状态。
另实际ORC108连续20行动（8敌方AI，693续接）
逐动作比对全部通过，未声称完成该诊断战斗。
取消测试在真正暂存命中出现后放弃，再执行
与独立同步结果一致。非法目标拒绝、第二次
MAPW callback显式故障注入均未提交已暂存
数值、路径、GF或地图状态；owner释放。合成
单测确认首次next前未调用任何callback，放弃
后不会自动执行剩余帧。

47/47固定原战斗（134 phase1、18 phase11、
5 phase15）；27状态诊断22完成、5原选择器不
分配、24周期命中。自然开场、招募、首战从
真实游戏入口按既有输入链运行，首战全部10
行动经OriginalGameSession逐步API，259续接、
269视觉快照、20声音请求逐项与正式日志相等，
没有重复音频。RNG164、奖励20金钱/4XP/3创意、
战后520金钱、187脚本/1532场景帧不变。
两处历史RGBA差异保留，不改历史裁判。

最终独立HTML正常导入/标题、开场、原确认面板、
29音效、地图操作、暂停、设置、诊断分离、
报告、返回标题及移动视口浏览器验收通过，
零page error及HTTP请求。没有完成浏览器内
首战全链；自然战斗逐步API和声音桥在core验证。
固定/自然/状态探针早于最后cancel generator-close
及host非绘制续接批处理整理启动；整理后核心、
实际续接/取消/故障和最终HTML浏览器重新通过。

## 边界与下一步

目前只移除一次性计算再回放这一层阻碍，未完成
31C75完整多角色并发调度，未允许其他ready actor
进入未完成动作事务，尚未将所有HP/MP等列转为
逐帧正式共享提交。idle和动作的原状态池时序、
完整菜单、特殊phase、存读档及DOS时钟继续待闭合。
已知311原入口、126直调关系不变，分派成熟度不提升。
无全IDA导出或DOS逐帧裁判。Vite缺vite/client，
Vitest权限拒绝；离线core及独立HTML构建通过。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-resumable-battle-137.mjs "$T" "$R/stream137.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed137.json" --continuous
node tools/verify-impact-pool-133.mjs "$T" "$R/status137.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural137.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player137.html"
python tools/verify-player-visual-137.py "$R/player137.html" "$CHS" "$R/browser137.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/resumable-137.json`。
发布只含自研代码与最小验证数据，无原商业素材。
