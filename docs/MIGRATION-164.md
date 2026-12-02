# Batch 164 — 独立主角与随行隐藏规则、特殊GF探索输入

## 基线与范围
本轮从Batch163源码恢复，先前自然checkpoint本地临时文件已不在新环境。
自然主线最后实证仍为Batch163东部公路306/frame6638(146,20)，双Lv8。
本轮所有后段剧情为原始诊断房间起步及其实际存档续跑，不注入剧情旗标、
队伍属性、道具或战果，绝不称为自然主线连续推进。

## 根因1：0x8000地图只隐藏随行
原1480C..14853无条件设置独立主角位置A8C1、方向A801/A841、
AB81=23和AB41=0；148B6..14971测试AC29 bit15后将有数目限制的
跟随槽CEF9列置3或17。独立绘制129BA..12A85使用位置范围，
不依据该地图bit隐藏主角。15397另有真实出口演出跳过分支，保留。
旧核心却在transitionRoom和activateParty把bit15写入chnaLeadHidden，
导致主角不可见、输入拒绝、checkpoint不可用。
现明确hiddenFollowers，独立主角保持可见并发出原帧事件，
跟随仍按原type3/17装入，已有临时主角及脚本owner保护不变。
scene-load事件增加hiddenFollowers，不改变存档格式。
替换旧错误回归，覆盖普通门户、独立帧事件、移动、双伙伴隐藏与未prepare。

## 根因2：特殊GF并不自动回到普通走路
真实博物馆329接受原313任务后，AB81/GF1044仍有效，
旧playerStep的>23无条件拒绝导致无法离开。原22740..22771
在AB81>23时保留GF；226F0..22728无位移时清AB41而保留特殊GF。
27F48..27FA0根据方向更换PC。当前接受/受阻/idle保持该GF，
继续走现有帧、足迹、位移与owner校验；没有按GF号或剧情ID放白名单，
也不通过强置23绕开真实外观。新增1项合成核心测试。
该迁移不表示全部原始键位采样和帧频节拍已精确复现。

## 实证
- 621不同MAPA地图头/1495入口：同一基础审计的field/paused/stopped/
  not-applicable由322/1/3/295变为616/1/4/0。
  仅一次idle与向右输入及有界脚本推进，不等同所有地点可达或全剧情。
- 306独立诊断走入312再入320/frame153，普通存档成功。
  原连续住宅route未完成：actor534当时不在可交互槽。
- 独立320、309、314、361、310共8次原脚本/43段对话，
  5组全部field及checkpoint字节往返。没有复用旧V4通关脚本。
- 329独立博物馆：原463/464/313正常交互并接受寻找小鸡任务，
  713置位，记录125。旧特殊GF输入阻塞后，以真实frame4存档
  在修复后续跑329→331→328/frame28，再至306/frame69，
  正常点击原438触发314，旗标703、道具120×1、记录126。
  实际返回329/frame132，交付阶段CHNA2/36754(8F92)的2B
  报缺少先前音频配置，未提交奖励。保留实际阻塞，不能伪造道具123。
- 4个基础审计停止：7帧索引；203逆序矩形8；702及738缺队伍上下文
  导致slot190 raw search。下一批优先研究这些通用边界与2B音频恢复。

## 验收
970/970离线核心测试；1204架构依赖0违规；47/47原固定战斗；
11组checkpoint/23项拒绝；185分派/401登记入口/225依赖/1313 IDA
函数台账审计；核心TS与独立HTML构建通过。185P/0D状态不变。
标准typecheck仍缺vite/client，标准Vitest不可执行；
未复跑完整浏览器、自然开场或DOS差分。商业资源、原存档及全量IDA
不进入源包。

## 复现
```sh
npm run build:core
npm run test:core
node tools/audit-formal-world.mjs "$T" "$R/formal.json"
node tools/verify-east-content-164.mjs "$T" diagnostic:320 "$R/room320.json" --stage=room-direct
node tools/verify-east-content-164.mjs "$T" diagnostic:309 "$R/room309.json" --stage=room-direct
node tools/verify-east-content-164.mjs "$T" diagnostic:314 "$R/room314.json" --stage=room-direct
node tools/verify-east-content-164.mjs "$T" diagnostic:361 "$R/room361.json" --stage=room-direct
node tools/verify-east-content-164.mjs "$T" diagnostic:310 "$R/room310.json" --stage=room-direct
node tools/verify-east-content-164.mjs "$T" diagnostic:329 "$R/museum.json" --stage=museum-direct
node tools/verify-east-content-164.mjs "$T" "$R/museum.json.quest-accepted.checkpoint" "$R/capture.json" --stage=capture
node tools/verify-east-content-164.mjs "$T" "$R/capture.json.captured.checkpoint" "$R/reward.json" --stage=reward
node tools/replay-natural-through-163.mjs "$T" "$R/natural"
```
最后一项为现有逐段自然驱动器的组合，仅做语法检查，尚未从头执行最终核心。
如已保存真实Batch163 checkpoint，可跳过重建。所有本地checkpoint
由自备原资源实际生成，禁止分发。详见`docs/validation/interior-164.json`。
