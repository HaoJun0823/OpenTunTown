# Batch 159 — 角色上下文分诊、原菜单退出、实际战斗接续

基线 Batch158。目标是判断剩余固定样本是否真正缺引擎语义。本轮没有修改 src/core 或播放器；不能将更合适的诊断种子冒充引擎修复或自然主线。

## 原证据与根因

上一轮14个样本的首次停止点均为原52/20C7F；读原CHNA数据（MZ头后偏移）得首次选择器435、566、26、551。原始样本的空随从种子无对应地图实体，1FEC2返回slot190；其初始raw position=0，仍不能安全搜索。逐步补入有原招募记录的角色后，后续选择器为562、563、553、483等。原SM招募行、实际MAPA记录、CHNA 43操作数均存在。用既有 rt.activateParty、rt.chnaCommand 和原始43参数产生数值/装备/GF/行为/持久load words，再用正常 room activation 装入目标图。部分原角色记录与43见证取自不同房间，属于显式组合诊断，不是自然剧情到达；未增强角色属性、直接设定剧情结果、创造演员或修改raw slot190保护。

`verify-chna-world-97.mjs` 新增仅可在指定 `--cases` 时使用的 `--party-witness=scene/slot/chapter/offset,...`（最多4人）、`--last-choice`、`--settle-battles`（还须 full-services）。默认415固定种子及第一项选择不变。报告记录选项原目标、实际选择、事件种类、原43见证及战果；普通战斗续演有界、未完成不得冒充合法暂停。正计数定时战斗不在此续演工具范围。生产路径不含任何剧情/角色白名单。

## 独立原资源实际验收

14个旧寻路停止：10组实际@@且提交，4组合法battle（122/127→ORC7两处，734/1231→ORC53两处）。全部越过旧停止；不是所有初始空队伍样本都可执行。14条具体记录见 shared-context-159.json。
353/315与1040/1540：固定总选第一项达到3000事件预算；选择实际原初始菜单最后一项，两组均3次对话/1次选择，正常@@且提交。探索嵌套菜单的自动重复退出策略仅1040成功、353仍循环，因此未将该启发式纳入正式工具。没有修改玩家菜单或跳过脚本。
另从上述4个合法暂停中各取一处接通真实战斗：
- 122/65/127：原ORC7，原初始角色数值，原剧情自行招募后拥有4个随从；44动作/2273主扫描，胜利(outcome2)，原返回脚本@@并提交。
- 734/10/1231：原ORC53，4随从原数值，24动作/664主扫描，败北(outcome1)，原返回脚本@@并提交。
均按原随机/行动选择/原战斗恢复/数值结算执行，不直接设置outcome；普通攻击优先最低HP合法敌人，仅诊断策略，不代表自然主线或DOS精确并发。ORC53胜利、两战的另两个触发槽完整结算尚未验证。

原23组在158测试中7正常；本轮余16组在不同显式上下文中12正常/4暂停；另2个战斗续演见证通过。不同测试种子、选择策略及预算，不合并为新的415总通过率。
剩余formal独立地图7 probe复现：slot7/id10/GF9 dir0，经FD选择WSK10并请求frame6，实际WSK10仅1帧。未经证明真实剧情会在该初始组合执行普通field；保留帧范围校验。formal 702/738 也尚未用真实自然状态重验。

## 回归

核心TS编译成功，958/958离线核心；1204架构依赖零违规（本地全局TS5.8.3/实际版本以tsc -v为准，未发布依赖）；47/47固定原战斗战果提交（134 phase1/18 phase11/5 phase15）；145 checkpoint 11地图、23拒绝及portal通过。标准typecheck缺vite/client、Vitest permission denied；本轮未重跑标准build、浏览器、DOS差分或完整自然主线。自然基线仍156的2068帧/flag506；本地真实存档未保留。因无生产代码变更，不重复发布独立HTML。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
# T为用户自备TunTown目录，R为本地报告目录
mkdir -p "$R"
```

以下命令使用统一原资源服务和显式原EXE scratch/input，保留原旧测试默认策略。

```sh
node tools/verify-chna-world-97.mjs "$T" "$R/early122.json" --native-scratch --native-input --full-services --cases=122/62/124,122/63/124,122/65/127,122/66/127 --party-witness=200/26/5/28802,498/52/1/31570,344/11/7/22354
node tools/verify-chna-world-97.mjs "$T" "$R/early523.json" --native-scratch --native-input --full-services --cases=523/10/430,523/11/432 --party-witness=200/26/5/28802,498/52/1/31570,155/15/7/46066
node tools/verify-chna-world-97.mjs "$T" "$R/late680.json" --native-scratch --native-input --full-services --cases=680/9/1228 --party-witness=201/35/12/43067,201/31/7/35918,56/62/12/27446
node tools/verify-chna-world-97.mjs "$T" "$R/late702.json" --native-scratch --native-input --full-services --cases=702/9/1230,702/10/1230 --party-witness=201/35/12/43067
node tools/verify-chna-world-97.mjs "$T" "$R/late704.json" --native-scratch --native-input --full-services --cases=704/7/1233 --party-witness=201/31/7/35918,552/10/7/54881
node tools/verify-chna-world-97.mjs "$T" "$R/late734.json" --native-scratch --native-input --full-services --cases=734/10/1231,734/11/1231 --party-witness=201/35/12/43067,552/10/7/54881,201/31/7/35918,56/62/12/27446
node tools/verify-chna-world-97.mjs "$T" "$R/late9881280.json" --native-scratch --native-input --full-services --cases=988/6/1404,1280/6/1407 --party-witness=201/31/7/35918,552/10/7/54881,56/62/12/27446
node tools/verify-chna-world-97.mjs "$T" "$R/menu-first.json" --native-scratch --native-input --full-services --cases=353/7/315,1040/7/1540
node tools/verify-chna-world-97.mjs "$T" "$R/menu-last.json" --native-scratch --native-input --full-services --cases=353/7/315,1040/7/1540 --last-choice
node tools/verify-chna-world-97.mjs "$T" "$R/orc7.json" --native-scratch --native-input --full-services --cases=122/65/127 --party-witness=200/26/5/28802,498/52/1/31570,344/11/7/22354 --settle-battles
node tools/verify-chna-world-97.mjs "$T" "$R/orc53.json" --native-scratch --native-input --full-services --cases=734/10/1231 --party-witness=201/35/12/43067,552/10/7/54881,201/31/7/35918,56/62/12/27446 --settle-battles
node tools/verify-native-battle-123.mjs "$T" "$R/fixed159.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/save159.json"
```

下一阶段：集中实际玩家通关所需服务、正式自然后续流程与战斗语义（优先真实阻塞，不继续将空队伍探针作为代码缺陷）。先恢复或重建Batch156自然存档，继续原248/250等；保留CD/DOS细节本机最终验收。
