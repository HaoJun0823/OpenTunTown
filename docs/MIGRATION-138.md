# Batch 138：原主扫描、休息与防御寄存器

基线 `0d8afaa`（Batch137）。本轮接通31C75
主扫描中普通actor的post-dispatch分支以及
337BA..33804原phase17确认分支。上轮未发布的
实现基于已验证137重新整理并重新运行验收。
不新增按剧情ID或角色ID的特判，不另设HP、GF
或随机数owner。

## 原始证据与迁移

- 31C75的8FF7 byte先递增；完整扫描结束时
  31E2A在>=50时清零。本轮从原EXE初始化值0
  起步，保留于nativeFrames。独立2FC56扫GF
  与技能内部2FBC1不推进这个计数。跨战斗原全局
  字节生命周期及提前中止扫描尚未闭合。
- 31CE2先检查实际phase高字、type3、bit21、
  bit22和bit2，然后才处理HP和gauge，避免
  单纯alive()谓词冒充原分派。阶段10/16先调用
  已有处理器；同一slot的post hook读取实际返回
  phase，然后才推进下一slot，原type7池仍在
  普通演员后按池槽顺序消费。
- 31D32..31D76：FDD9 bit17时在clock>=50
  更新11D19当前HP，增量为(14F19.low16>>2)+1，
  上限12999。只改current HP，12F27仍独占
  pending HP/previous HP显示寄存器，不做额外
  shownHP结算。31D7C..31DFD在回合槽到cap
  时清bit17/18、写variant2并经30D6F更新非零
  savedAnimation。普通gauge增长仍使用已验证
  advanceGauge；terminal drain保留原有host限制。
- 337BA/337BF依次调用32B9F、33B3F；337D8
  写variant8，337DD调用30D6F；337EF置bit18，
  337FA置bit17。公开host防御/休息确认通过
  chooseStance进入同一GF/numeric owner。
  32B9F的gauge归零及round-robin cursor更新
  接通现有party选人；原8B15选择锁存器及原UI
  未完全迁移。预检实际GF variant8后才提交，
  不假装产生命中、不消耗物品/MP/RNG、不计
  物理攻击critical累积；host仍以complete结束
  此选择。未实现原phase17交互循环。
- 32533..3257B位于formation修正后、random
  bonus前。防御bit18减去amount>>>2，负号位
  检查保留；休息bit17清两个stance位并增加
  amount>>>1。MP路径从324CA跳过此段；物理
  miss同样不消费休息标志。致死路径清stance
  位对应33B3F mask。共享numeric mask将两个
  stance位贯穿GF、FA命中、周期伤害和主扫描
  提交，避免只改UI或二次计算。
- 主扫描仍由完整隔离draft验证后一次提交。
  阶段1/11/15续接期间2FC56只扫其他GF与
  phase18，不错误推进mainClock、gauge、
  phase5 timer或休息回血。31C75的其他非零
  phase分派及多个已选动作交错执行仍待迁移。
  当前actor的动作事务仍是串行、末端提交。
- 播放器正常及诊断战斗入口增加防御/休息按钮
  （仅native clock启用），状态提示来自实际
  flags，使用原版variant8。保持标准游戏入口、
  GitHub链接、音乐、文本大小与既有FE开场修复。

## 已完成验收

861/861离线核心测试（新增8项）。
1124静态依赖，无违规。新增单测覆盖时钟、
phase17确认、cap归位、禁入阶段、精确32位
伤害、致死及MP/miss旁路。
47/47固定原战斗提交：134 phase1、18 phase11、
5 phase15。6组实际续接动作全部相同，
20行动/693续接同步与逐步对照一致；取消与故障
不提交的回归仍通过。
27状态诊断中22完成、5原选择器不分配；
24周期命中，101分配/96释放（5仍活动的诊断
停止边界）。

新工具verify-stance-138实际ORC108、4个原随机
游标、数字/血条两显示模式、两种stance，共16组。
显式调整诊断队伍HP/防御/速度，不声称自然通关。
1066次main-scan，16次敌方行动，
502次包含目标的演出快照，动作期间
mainClock冻结；16次原受击修正均独立
按formation/随机bonus验证金额，12次回血
发生在第50次扫描，10次gauge到999
清除stance，6次休息受击后清除。
每次选择本身不推进MAPW、随机数、主扫描或计数器。
所有案例达到实际清除边界，非完整战斗胜负测试。

最终独立HTML浏览器通过原ZIP导入、标题、新游戏、
开场/确认面板、声音、设置、地图、暂停、诊断分离、
报告、返回标题和移动布局，零页面错误/HTTP请求。
没有执行完整浏览器战斗链；新增stance经core验证。
标准Vite缺vite/client，Vitest执行权限拒绝；离线
核心、独立HTML和架构审计通过。无DOS实际逐帧
对照或全量IDA导出。保留311之后的原入口账本
（本轮316入口、132已核验关系），
所有登记仍不等同已完整实现的函数。

自然完整开场、招募、首战及战后续演回归通过。
实际10行动经137逐步API执行，259续接、
269张视觉快照、20声音请求；
RNG164，奖励20金钱/4XP/3创意，战后520金钱、
187脚本/1532场景帧。历史战后RGBA差异保持记录，
未改历史裁判。该自然链仍使用原普通攻击策略，
防御/休息专项由上述16实际资源诊断验收。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-stance-138.mjs "$T" "$R/stance138.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed138.json" --continuous
node tools/verify-resumable-battle-137.mjs "$T" "$R/stream138.json"
node tools/verify-impact-pool-133.mjs "$T" "$R/status138.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural138.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player138.html"
python tools/verify-player-visual-138.py "$R/player138.html" "$CHS" "$R/browser138.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

证据 `docs/validation/stance-138.json`。发布只含自研代码
和最小验证数据；不包含原商业素材、截图或逆向清单。
