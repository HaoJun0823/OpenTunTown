# Batch 132：受击动画恢复与真实返回函数边界

基线 `161e132`（Batch131）。用户试玩报告开场红发伙伴
部分表情缺失。记录为 `OPENING-EXPRESSION-001`（见
`docs/engine/KNOWN_ISSUES.md`），待原版同资源逐帧定位；
不猜测角色/资源编号、不补造表情。音乐保持130方案。

## 原始证据、读写集与修正

- **30D6F..30D88**：比较10A59，零值跳到RET，非零
  时只复制F159到10A59。30D88为C3，30D89是独立入口。
  本地实际直调30D6F的调用点有10处；30D89只有
  30C68（30BFB五队伍槽扫描）这一处本地rel32调用。
  30D89检查10419、flags bit27/26（不是HP bit3/2），
  然后清bit17/18、gauge右移1、mod63。30DD9分支
  设置bit21/原位置/variant4、调用30D6F再装路径，
  不是递归随机返回。126/127的合并解释及其敌人
  随机退行奖励测试属于旧错误，现已撤销。保留独立
  30D89纯规划器，实际五队伍槽调用/路径尚未接入。
  33660迟滞结束和354C6直接撤退均不再额外抽随机数；
  35468仍使用实际敌方锚点路径、原奖励判断。
- **321FD..3222D**：非自身目标、10A59为零才保存
  F159，置flags bit27，31E85设GF variant5/reset PC/AH。
  重复受击不重复覆盖暂存字。正常伤害、周期伤害及
  9A1A bit0状态回调使用同一规则；selector4的
  35A75写bit1，仅命中特效、不进入variant5。
- **1C9AC..1C9ED**：FFFF首先重置PC，非零10A59
  恢复F159、清bit27和暂存字，跳回1C77F，在同一次
  draw按真实GF ID/variant/direction重新解析。2/7
  保持1CBD9的低HP选择，不把旧variant5流循环一圈
  冒充恢复。实际恢复事件记录前后GF字。
- **322F3..32374**：致死HP/flags数值核保留，空闲或
  phase16目标走33B3F清理，取消真实延迟寄存器，写
  variant6，调用正确30D6F；随后321EA的非零伤害路径
  可以暂存variant6并播放variant5。若已有暂存字，
  30D6F改为新死亡字，避免回到死亡前的旧动作。
  322FF的VGA全屏填充记录为实际request，仍非渲染。
  活动动作被击杀的并发取消、特殊phase21、选中队伍
  槽32B9F收尾仍未闭合，未知主动动作取消显式拒绝。
- **32152**：原复活数值清bit2后，31E85写variant2、
  reset PC/AH。无额外HP写或随机抽取。
- 连续宿主选择在bit27时暂不开始新动作；这是有界
  串行动作桥接，不宣称等同原并发phase5排队。
  共享phase22周期伤害亦调用同一受击姿态服务。
  保留旧数值兼容路径。3226D/phase18实际命中特效
  分配和动画渲染仍待迁移。

## 验收

823/823核心（+6），1066静态依赖零违规。
47原始固定CHNA战斗全部完成败北提交，134物理、
18 phase11、5 phase15动作；3普通及3装备实际胜利。
10场弱HP/复活诊断战斗（9胜1负）163动作，
4878次HP显示更新，143次受击暂存、143次恢复、
30次死亡状态转换、6次复活状态转换；六种原复活
道具全部胜利提交。此为明确种子的真实资源验证。
48组迟滞/撤退回归最终28迟滞/20直接撤退，
全部结束；3组完整撤退胜利结算通过。旧的126/127
预期标签仅作历史对照，不再作为真实行为裁判。
27组状态技能测试22完成、5原选择器未分配，
25效果槽完成、24周期命中，仍通过既有计时断言。

自然开场到首战：保持10动作、RNG164、奖励20金钱、
战后520、HP12/19；577 idle、259 action回调，
持续GF绘制469/728、20个音频request。MAPW独立
重放和恢复通过，继续到1532帧/187个完成脚本。
两处历史战后像素hash仍不匹配，不声称DOS等价；
开场的Web历史哈希一致也不排除红发伙伴表情缺失。

标准Vite缺vite/client，Vitest执行权限受限；
核心离线适配器、独立HTML构建通过。未重跑浏览器
全链与音频试听；缺完整IDA导出和DOS逐帧对照。
发布仅自研代码及最小语义证据。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-hit-reaction-132.mjs "$T" "$R/reaction132.json"
node tools/verify-phase10-132.mjs "$T" "$R/path132.json"
node tools/verify-withdrawal-continuous-127.mjs "$T" "$R/withdrawal132.json"
node tools/verify-effect-clock-128.mjs "$T" "$R/effect132.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed132.json" --continuous
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural132.json" --continuous
npm run build:player -- "$R/player132.html"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证数据见 `docs/validation/hit-reaction-132.json`。
未提升任何完整函数闭包等级。
