# Batch 169 — 单草稿地图扫描与自然主线重放

## 执行器优化
MapwWorldRuntime 的 tickDraft 复用原逐槽处理器，frameSweep 在一次扫描内持有一个隔离 Draft；fieldFrame / chnaFrame 改用此私有入口。公开 tick / sweep 仍保留独立槽状态及逐槽快照。每槽原 writeEntitySection 验证仍执行；首个 CHNA 请求立即挂起，后续槽失败则整轮回滚，不提交前序事件或状态。保持 packed 扫描、时间、camera 和续扫次序，不修改战斗地图扫描。
新增三个核心测试：事件及逐槽快照等价、后槽失败回滚、CHNA 挂起恢复。原资源11地图及2真实存档分别进行 field/CHNA 26帧对照，共676帧，4906事件、144次packed扫描，逐项一致。参考逐槽执行36798ms，优化2716ms，约13.55倍；不含渲染、战斗和文件加载，不是整机帧率结论。

## 自然路线
17阶段重放实际新游戏至Batch163的306/frame6638。前段加载168编译产物，后段重新加载169编译产物；最终复现原记录。实际步行从306经308到307，稳定frame6656，乐乐65/65HP、大米55/55HP、均8级，581金、61CP、47绷带，耗时3h07。继续普通行走触发原CHNA2/320进入ORC5，frame6683。实际AI第四轮选E1 stock127（2份，计划消耗1），action50/phase15/basePower0 在现有 numeric shape 防护中停止，没有提交战斗结算。最后稳定存档为307/frame6656。两次重复测试相同阻塞。

## 已定位下一步原生依据（未迁移）
原道具127对应 action50，CHNA10/4522 的零基础威力脚本；应支持真实无伤害脚本动作、锁/RNG/库存/返回，而非凭空构造伤害。ORC5 敌人560原始HP36896，不是误读：2F6A2..2F6B6 按原字零扩展。3312C..33179 在phase11 transient初始化时识别impact GF1455和实际target560，清阻力bit31、清164F9库存dword，写HP/maxHP=5；第二原生条件GF1359/target364同样写HP/maxHP=5。原item124对应action48/phase11/impact1455。需要验证旧显示HP、命中处理及真实stock同步；本批仅确定证据，不按剧情伪造胜利。下一批目标迁移这些共用阶段及自然任务路线。

## 验收与限制
985核心测试、47固定战斗、11地图checkpoint、23非法checkpoint拒绝、1205架构依赖零违规。185分派/401登记入口/225依赖/1313 IDA元数据审计不等于完整语义。独立播放器构建通过。标准typecheck缺vite/client、Vitest权限拒绝；未重跑浏览器端到端及DOS差分。自然通关未完成，168结局诊断不能作为自然通关。无原商业数据、原存档或IDA导出随包发布。

## 复现
```sh
npm run build:core
npm run test:core
node tools/replay-natural-through-163.mjs "$T" "$R/natural"
node tools/verify-frame-sweep-169.mjs "$T" "$R/differential.json" "$R/natural/base.json.checkpoint" "$R/natural/items.json.checkpoint"
node tools/verify-natural-grass-169.mjs "$T" "$R/natural/west.json.scene306.checkpoint" "$R/grass.json"
node tools/verify-natural-grass-169.mjs "$T" "$R/grass.json.grass-road.checkpoint" "$R/dogs.json" --stage=dogs
```
狗战当前预期返回非零并生成明确阻塞报告。具体测量见 `docs/validation/natural-replay-169.json`。
