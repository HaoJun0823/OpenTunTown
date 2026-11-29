# Batch 124：原实体位置编辑、共享路径池与完成度盘点

基线 `8800f53`。本轮不是按搬运剧情补丁。原 live
position edit、CHNA15、MAPW live11 均复用同一
`scriptPlace` 服务；另据原函数台账、指令矩阵、资源
验收口径整理 `engine/COMPLETION_STATUS.md`。

## 原证据与实现

Batch123 自然回放在 scene202/ref239、CHNA5 offset
29194(0x720A) 的 15/FFFF 写位置遇到既有 allocated
path guard。重新读取原 TunTown.EXE LE 页：
- 1F5E3 live field dispatch（1F6FD 起的 live 匹配）
  field=FFFF 读取两个word合成dword，进入1F774。
- 1F774 写 BC39 map anchor，按 AC3A/AC71 与
  AC79/AC7D 计算 BF59/C279 screen base，调用
  1CBC9；后者依次调用1CD03/1C756/1CD4C。
  原路径描述符 F479、目标 FAB9、行为PC E4D9、
  path pool busy/cursor 并不在该函数簇写集合。
  不等价于1F833取消路径、1DCF6重新寻路或清除
  已到达的FF标记。
- `Draft.edit` live FFFF 删除旧错误guard，调用
  `scriptPlace(slot,position,'live-edit')`。复用原
  52/53/39/3B的位置服务，保留路径缓冲、共享游标
  与描述符（包括stale alias）、目标和PC，GF刷新。
  现有硬占地/碰撞仍从当前记录和footprint投影，
  不是完整DOS bitfield；BF59/C279独立screen列
  还未实现。本轮保留既有位置/footprint网格安全
  边界，不模拟越界native访问。remote packed field
  FFFF仍只修改packed anchor，不调用live服务。
  事件区分位置写入与步行/寻路，输入事务失败不提交。

## 验收

四个新增核心组合用例：
1. 已分配在途缓冲，消费一个相对步后直接位置写入；
   断言target/PC/raw bytes/cursor/busy均不变，
   下一个步按新位置而非旧绝对path diagnostic执行。
2. 已到达但尚未消费的FF，直接移开不提前释放；
   随后的原53消费FF并执行既有target到达服务。
3. 滞留descriptor alias被另一个actor重分配后，
   直接写入不抢占/释放；实际相对步共享原buffer。
4. Live MAPW11同服务，非法anchor事务原子拒绝。

781/781核心回归（+4），1021静态依赖零违规。
固定415两策略均344 end/48 battle/21 stopped/
2 event-limit；621正式诊断322 field/295不适用/
3停止/1暂停；packed114回调37085指令。
旧数值47固定战斗与新原动作47固定战斗均提交，
新模式131 phase1/16 phase11/5 phase15、0旧数值
（47均败北正常返回）；另真实3请求高等级诊断
31原物理动作、970回调、2550GF帧及3胜利。
未重跑121/122全部动作广扫，沿用明确标注版本的
历史见证，不伪称当前全部重测。

独立HTML构建及Chromium110启动/地图/指针/键盘/
接触组合回归通过，pageerrors/network为空；
没有浏览器实际战斗E2E。标准Vite缺vite/client，
Vitest权限拒绝；核心编译/测试为回退。完整IDA
元数据、DOSBox、CD音轨仍缺。

## 自然开场至首战

第一次完整执行 `verify-original-native-battle-123.mjs`：
已越过123的ref239位置写阻塞，原搬运实验室脚本
正常@@，自然回街、招募、到真实scene202/ref242
CHNA2 0x384A，进入ORC1。原动作模式10次攻击，
与112数值基线逐项一致（胜利2、奖励20/4XP/3创意、
两生存者各2XP，随机游标164，金钱520，HP12/19）。
战后3段对白、原@@提交，恢复field于frame1529、
offset24156。严格历史画面digest断言不同，不能算
完整自然回归通过：期望227089b8...，实际80a1b3a8...。
未将差异解释为DOS正确性或故意更新旧oracle；
新的验证器保留两个历史哈希断言，在记录后才报告
不匹配，让逻辑续行与画面差异独立验收。
第二次完整回放实际证据：10次phase1、265动作更新、
690GF帧，5个后续field输入均通过；最终scene202/
(184,25)、offset24156、direction4、1532普通帧、
187脚本提交、11:56、金钱520、RNG164，队员435
offset20400/MAPW381，465/466均type3，与112
逻辑断言一致。post-victory和continued-field的
历史RGBA hash均不同（实际80a1b3a8...和f8898419...），
验证器保留报告后严格exit1。不能宣称画面回归通过。

## 完成度

185表项仍179 P（96.76%具有执行路径）、6 D。
252已知原入口、63直接证据关系，均非完整IDA函数
分类，严格闭包I/V/R尚未认证。详见
`docs/engine/COMPLETION_STATUS.md`。项目已过基础
资源/解释器搭建期，但完整主线Alpha未达到，不给
未经证实的总完成百分比或剩余函数数。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-124.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-124.json" --native-scratch --native-input
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-124.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-124.json"
node tools/verify-native-battle-123.mjs "$T" "$R/native-fixed-124.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-124.json"
node tools/verify-physical-123.mjs "$T" "$R/physical-124.json"
node tools/verify-original-native-battle-123.mjs "$CHS" "$R/natural-evidence-124.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player124.html"
python tools/verify-engine-browser-110.py "$R/player124.html" /path/to/CHS.zip
```
