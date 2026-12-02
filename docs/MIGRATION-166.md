# Batch 166 — 战果直接绘制与电影FA头像、结局演出验收

## 基线与范围
从Batch165完整源码及用户原CHS恢复。旧临时checkpoint不在新环境，
本轮未续自然主线，最后自然实证仍163/306/frame6638。
以真实原请求胜利分支及结局演出后缀为目标，不追逐基础地图百分比，
不写剧情ID特例到核心、不修改原商业数据、不使用冻结V4执行器。

## 胜利分支诊断与结果绘制
47历史固定请求(45不同ORC)，用正式OriginalGameSession测试入口，
保留原敌人、动作、脚本、RNG、初始队伍除lead HP/maxHP4000与
baseAttack1000/calculatedAttack1001外的状态。测试层显式增强，
不代表自然可达或平衡验收。完整原battle owner、首次教程、实际
攻击与敌方动作、结算和后缀。46组在165基线成功；ORC22实际
胜利(1动作/78主扫描)后CHNA5/34648的0F缺result view。
原1F4E0是draw/present，不需要前置52/53路径。复用162结果owner
(原2FA8B..2FAA8清saved GF和lock)；本次允许完成的native bank
即使无显式choreography也进入结果视图。`prepareResultDraw`
在VM yield之前建立view；`drawResultFrame`按原有row phase绘制，
不推进战斗扫描、RNG、动作或地图idle。保持其他未知结果操作拒绝。
实际ORC22复跑在0F可见等待中绘制320×200 RGBA(256000字节)，
3个actor的结果bank；78扫描保持不变，46/48和原7001后缀正常提交。
汇总46基线成功+最终22修复成功=47/47请求，45不同ORC，
802实际动作/41526主扫描。未重跑最终核心全部46胜利样本。

## 原版结局演出
原CHNA14 root64静态图663节点，含15章ORC62/63及后续电影。
测试直接进入原15章50989(58保存palette起点)，使用独立原map734
几何和初始化寄存器。不伪造最终战果或声称到达最终战。
旧核心在原50号电影595+5后54025的4F停止，
已执行1151电影帧/42对话/24等待。该4F具有FA四字：
WSK1/frame50、signed x=-11、y=1，实际26×27 MT。
原20BCD先保存电影缓冲；1F16F..1F18B识别FA并加一字宽。
1F18E..1F1EC根据anchor、宽高和上方分支计算box；
2E061..2E139查原WSK，2818A偏移，frame bit15正常/镜像分支。
`projectMoviePortrait`迁移该参数计算与边界验证；正式电影owner
只有在实际movieImage和原frame验证服务存在时接收FA。
`renderOriginalGameFrame`对原movie.indices副本用现有normal
sprite raster和当前map lookup绘制，原delta buffer不修改；
HTML对话文本继续现有有界投影并加入FA字宽偏移。
实际原头像左侧裁剪，229个RGB像素改变，源indices逐字节不变。
新增3项合成测试：原FA布局、镜像/上方分支、非法四字拒绝。
保留电影对话窗口纹理、文本像素定位、硬件资源驻留等精确差分限制。

最终真实演出105电影范围、7档(V49..V55按原顺序)、3535帧
(含原重读/重叠片段)，46对话、469等待、12张原72静态画面
SHA256见报告。全4050事件正常执行，最后记录
CHNA15/55176 opcode6E非返回main-loop，世界field、
checkpointAvailable=true。采用手动有界事件确认，不等于
原DOS耗时/按键节拍。原最终BOSS及完整自然通关仍未验收。

## 回归及限制
975/975离线核心(新增3)，1205架构依赖0违规，47固定战斗原
回归(134 phase1/18 phase11/5 phase15)、11地图checkpoint/
23拒绝、185分派/401登记入口/225依赖/1313 IDA审计通过。
完整固定/存档与结局演出在最终仅pre-yield结果视图细化前通过；
细化后实际22绘制复验、核心测试及独立HTML最终构建通过。
未升185P/0D。标准typecheck缺vite/client，Vitest权限拒绝；
未重跑浏览器端到端/DOS差分。scene7 WSK10 frame6不合法、
702/738 slot190上下文仍保护，不捏造资源或演员。
本批原商业资源、真实存档及全量IDA不发行。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-victory-paths-166.mjs "$T" "$R/victory166.json" 115,117,119,141,144,147,80,85,88,90
node tools/verify-victory-paths-166.mjs "$T" "$R/victory-rest.json" 19,20,22,30,31,32,33,34,35,36,37,39,40,41,81,82,83,84,86,87,89,108,109,110,111,112,113,114,116,118,120,142,143,145,146
node tools/verify-ending-presentation-166.mjs "$T" "$R/ending166.json" 734 50989
node tools/verify-native-battle-123.mjs "$T" "$R/fixed.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/save.json"
npm run build:player -- "$R/player166.html"
```
报告 `docs/validation/victory-ending-166.json`。
下一阶段验证62/63真实战斗前后流程、实际后期队伍上下文与
自然主线重建，优先最终通关Alpha，而非精确硬件模拟。
