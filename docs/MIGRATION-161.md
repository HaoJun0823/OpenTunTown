# Batch 161 — 自然实验室改装、原终止门户语义及强化雨伞再战

基线 Batch160。实际radio自然checkpoint frame2982/222(153,22)，继续普通玩家输入；不使用旧V4、诊断队伍或人工旗标/物品/战果。

## 根因：重叠区域中的终止门户

原222东出口，主角从(307,23)右移，实际bit28 cell29868=(310,23)，源MAPA匹配表按顺序为index0原261、index1 portal223、index2原216。旧fieldRegionHits一概要求portal为最后一条匹配记录，错误停止（frame3137）。原EXE @1528C..15353脚本/镜头路径回152DB增加ESI；@15355..1548C门户独立调用载入，1548C RET，非回152DB。因此后续源行不可达。修复只校验/执行首portal及之前的匹配行，保留所有可达未知actor/direct-offset和transition owner保护；不执行旧地图尾行，不合成新事件。

合成测试：终止portal后有普通脚本；先实际CHNA正常@@、再portal，后续未知actor不执行。此前两脚本顺序事务测试继续通过。修改前实际阻塞及修改后同一自然radio checkpoint重跑证实261→223，frame3138可存档。没有剧情或地图ID特例。

## 自然流程

- radio frame2982→223→201→476→478→480→484→493：实际七次入口切换，原门119手动交互，frame3769实验室。街道途中实际ORC13再遇，37动作/1819扫描双幸存胜利，19元/3CP，消耗1绷带。
- 原199第一次4对白，原28消耗92、原61移除151，514/任务67写入。第二次提前询问3对白，516未设。稳定frame3771，真实普通idle 993已提交场帧到1:00；未写时钟、未绕过packed sweep、未把游戏时间等同真实DOS秒数。
- 第三次199实际9对白，原516、记录68、奖励155；正常PDA装备主角槽0，背包扣除155，属性14/11/25，frame4765、money397/CP18/32绷带。自然checkpoint往返及原远程演员状态通过。
- 实际493→495→485→481→479→477→202六次入口切换（含原110脚本载入）；frame5158/202(230,26)，装备保持。
- 合法PDA再补20绷带，西行实际ORC12、14、主线247的ORC2再战均胜。依次15/15/23动作、723/709/1410主扫描，双幸存；原247返回完整18对白/39wait及战果提交，原517置位，frame5345/202(56,24)。原476/header264792 slot8 ID10 type16/ref196，真实后续训练入口已激活。双Lv5，money454，CP31，50绷带，主角强化伞仍装备，攻/防/速16/12/25。再次加载checkpoint逐字节往返且核验真实后续入口。
- 本轮四次实际胜利，新增2363普通地图帧；无手工修改角色、位置、旗标、装备、计时或战斗结果。各场动作由测试策略发正常攻击/治疗/敌AI意图。脚本行计数含重复原区域条件返回。已走通改装与再战，不声称到达训练或完整通关。

## 回归与发行

修复后核心TS编译、962/962核心、1204架构依赖零违规、47/47固定原战斗提交（134 phase1/18 phase11/5 phase15）、145 checkpoint 11地图/23拒绝/portal、原EXE/IDA台账审计、独立HTML构建均通过。标准typecheck缺vite/client、Vitest permission denied；未重跑标准Vite build、浏览器完整交互或DOS差分。原新游戏至radio前缀采用160实际存档，非本批从头重跑。发行无商业资源、全量IDA或本地checkpoint。仍185P/0D，仅部分语义覆盖。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-natural-lab-161.mjs "$T" "$R/radio160.json.radio.checkpoint" "$R/lab161.json"
node tools/verify-natural-lab-161.mjs "$T" "$R/lab161.json.equipped.checkpoint" "$R/return161.json" --stage=return
node tools/verify-natural-lab-161.mjs "$T" "$R/return161.json.scene202.checkpoint" "$R/rematch161.json" --stage=rematch
node tools/verify-native-battle-123.mjs "$T" "$R/fixed161.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/save161.json"
npm run build:player -- "$R/player161.html"
```

最后新增的远程训练入口断言通过实际checkpoint独立验收；最终verifier语法校验通过，未重跑仅新增该断言后的整链。下一批从真实rematch-victory checkpoint继续阿吉196及训练55，避免再重跑开场。
