# Batch 163 — 区域空匹配与战斗全局寄存器共享

基线 Batch162 原自然存档 frame6419/scene300(196,19)，不使用旧V4、诊断队伍、人工旗标、传送或指定战果。

## 区域空匹配根因

旧保护错误将bit28事件格当作必有MAPA匹配行。原EXE @1525C..152E3：
四条坐标越界分支（152A1/152AD/152C9/152D5）均跳152DB，
增加12字节行指针；152DE检测F000，152E3直接RET。即使从未匹配
也正常返回。原1CE19的实体标记可产生额外bit28。实际scene300旧
cell16168=(38,20)，raw word755无bit28；占位后的地图有bit28但
无匹配矩形。检查六张现用地图，300有6格、222及202各1格均为
动态标记而非raw格。其余306/201/476为0。保留第一命中格扫描、
合法门户终止和已匹配未知动作保护，仅无匹配时不安装区域cursor；
本来的移动、GF、普通帧继续执行。不合成脚本或第二次移动。
原错误测试改为正常移动及单次时钟；新增真正匹配的未知actor行
拒绝测试。原自然路线独立复跑至frame6601(38,20)，同一16168
已通过，稳定checkpoint往返；该探索fork不计入正式三战路线。

## 战斗动作共享寄存器根因

原34998调用2FC56与2FBC1；后者2FC27先11B0D、2FBCC，再绘制，
2FC46呈现/计时。2FBCC按物理槽检测bit1（mask2）及行为/延迟，
2FC1A调用1CFB5，MAPW与CHNA读取同一个全局bank。旧动作mapFrame
一旦MAPW改变flags/variables就保护停止；且script结束可能把旧副本
写回。实际ORC15的原CHNA9/905已正常发出战斗请求，首次技能8成功，
后续普通物理动作在共享MAPW flag写入时停止，未提交战果。

- `Phase15Stock`在既有真实global-frame边界传递当前script全局
  flags/variables；ChnaBattleSession先seed同一隔离mapDraft，再
  执行原2FBCC有界sweep，返回实际寄存器及已有RNG游标。
- `BattleActionScriptSession`验证全局列再提交动作continuation；
  `ScriptVM`新增registers/next结果，可跨同一5A/5B/5D的连续请求，
  下一条CHNA立即读取实际MAPW写入。保留timed interlude原有严格
  shared RNG对象契约；普通动作RNG仍只由原numeric owner维护。
- physical/phase11无CHNA body的分支保留逐帧liveScript；携带道具
  回程同样保留脚本结束后的真实全局写入。禁止额外扫描、重复随机、
  直接写战果或跨事务泄漏；原未拥有的持久状态和嵌套MAPW仍拒绝。
- 合成新增4项：CHNA写→MAPW回调→CHNA再写的顺序；单条悬挂指令
  多帧可见；非法flag原子拒绝；physical无脚本body的共享写入提交。
  本批共新增5项核心测试（含区域）。

## 实际自然流程
- 同一frame6419从实际敌人位置正常走格，原MAPW17/9/10及445
  自主运行、真实碰撞/近身请求，非直接调用战斗。
- ORC15：17动作/882主扫描，+13元/+4CP，技能8 MP15→5/伤害11。
  实际action sweep tick937 opcode14加入704；完整原战后提交。
  checkpoint frame6450(178,19)。
- ORC16：9动作/457主扫描，+10元/+3CP；实际action sweep tick73
  和565 opcode14清704。原906碰撞，完整提交，frame6536(94,21)。
- ORC17：17动作/872主扫描，+15元/+4CP；实际action sweep tick327、
  819清704，1295加704。原908切换445，真实接触，所有三战双幸存。
  实际跨过未匹配cell16968，frame6592；最终300全部type22清除，
  frame6599(36,21)。无绷带消耗；双Lv8，581元/61CP。
- 继续普通西行，实际原304/道路事件和原门户进入306/header117892，
  frame6638(146,20)，原701置位，强化伞155仍装备；大米55HP/17MP，
  乐乐65HP/27MP，47绷带，记录63。真实checkpoint字节级往返。
  本批正式路线累计+219普通地图帧；三战共43动作、2211主扫描。
  306后续探索未开始验收。

## 验收与限制
核心TS build、969/969离线核心测试、1204架构依赖零违规、
47/47固定原战斗提交（134 phase1/18 phase11/5 phase15）、
11地图checkpoint/23拒绝、185 dispatch/401登记入口/225依赖/
1313 IDA函数审计、独立HTML构建通过。未提高185P/0D审计状态。
更新移动的原台账源码锚点。标准typecheck缺vite/client，Vitest
不可执行；未重跑标准Vite build、完整浏览器交互和DOS差分。
本轮使用现有serial action owner，不声称完整并发已实现。前缀
来自162实际自然存档，不是从boot重跑最终核心。实际checkpoint、
商业资源、全量IDA均不附发行。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/audit-region-marks-163.mjs "$T" "$R/field162.json.scene300.checkpoint"
node tools/verify-natural-field-163.mjs "$T" "$R/field162.json.scene300.checkpoint" "$R/orphan.json" --stage=orphan
node tools/verify-natural-field-163.mjs "$T" "$R/field162.json.scene300.checkpoint" "$R/cats.json" --stage=cats
node tools/verify-natural-field-163.mjs "$T" "$R/cats.json.cats-complete.checkpoint" "$R/west.json" --stage=west
node tools/verify-native-battle-123.mjs "$T" "$R/fixed.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/save.json"
npm run build:player -- "$R/player163.html"
```
本批最后只清理测试driver未使用分支及说明，语法检查通过，
未重复重跑清理后的自然链。下一批从实际 `west.json.scene306.checkpoint`
继续。详细报告 `docs/validation/natural-field-163.json`。
