# Batch 117：原战斗 phase15 CHNA 动作解释器

基于 `bea8963`。沿战斗动作调用闭包迁移，不扩展剧情白名单。
本轮新增独立、可续接的动作执行 owner，**未替换正式播放器
的现有普通数值战斗**。

## 原始证据和资源入口

ORC 动作记录共150条，其中 phase15 为72条（phase0:1、1:5、
11:72、15:72）。@31133 将动作首word置于高word寄存器，读取
field06 至 11099；phase15 @335B6 保存当前脚本寄存器及 actor
screen X/Y，通过 @335E6 CALL 1EF71 使用 field06 低16位调用
原 CHNA reference。复用 resolveScriptId，而不是为动作ID建表。
原函数返回还有屏幕寄存器恢复、33B3F、31E85/30D6F等调用；
本轮仅迁移脚本体及有证据的部分循环，不宣称 phase15外层完整闭包。

原目录静态遍历发现341个相关地址：5A 49、5B 69、5C 142、
5D 49、62 29、63 1、6D 1、70 1。前340为本轮执行探针对象。
70仍为D；原额外入口寄存器和特殊战斗结果owner未迁移。

## 共享状态与动作语义

`AnimationCatalog.battleStep` 复用现有 GF 字节解释器，新增
combat 模式，与普通探索的 FC/FB 跳过路径隔离。

- @31E42：D539 的 AL 为重载延迟、AH 为剩余延迟，高word为
  battle phase。AH 非零先减1并暂停，AH零则复制AL至AH并执行。
- @1CBD9：GF remap按高word variant，2/7依原HP与maxHP/4选择；
  descriptor FC更新低byte但保留AH，FB更新移动低word。
  @1C847/1C88C 的 stream FC只有AL改变才清AH，FB写移动低word。
  保留原relative GF PC，FA置flag29，下一word FFFF为cycle-end。
  方向变化按原PC reset规则；1CA79所见旧tile delta替换为新delta。
  原F6/F5/F4、F3/F2联动及pending-GF切换仍明确拒绝。
- 31F6C使用100F9低word次数调用1D9C8的相对地图移动，
  保存并恢复原relative GF PC，再绘制；combat模式零占地
  绕过原地图碰撞，但仍要求有效解码网格。未猜测DOS内存越界。

`OriginalBattleAction.ts` 维护明确 currentSlot/targetSlot、
position/target/home、方向、GF variant/cursor、phaseWord、
movementWord、flags、HP与原动作寄存器。输入按值复制，失败
不提交原状态；不设置虚构的数值命中结果。

| Opcode | 原入口 | 新执行子集 |
|---|---|---|
| 5A | 348FC | 338B1以已有target和当前方向解释signed word，31EC3 delay gate / approach，抵达切换phase2与GF variant/type20；需2FC56/2FBC1。 |
| 5B | 34949 | 31F8F目标方位、31E71步进、FA标记触发hit-required；真实命中owner必须消费标记；cycle-end后31FE2设置phase3/variant4/home/type0。 |
| 5C | 34998 | 请求2FC56及2FBC1，不能用无操作等待视为完成。 |
| 5D | 349A5 | 326E9回位步进，普通无目标锁/特殊标记的33B3F清理；其余cleanup-required，需真实owner。 |
| 62 | 349D3 | 32729原阵营方向，338AB从当前位置产生signed target，variant1，31F61步进直至相等，恢复阵营方向。 |
| 63 | 34A30 | 原选定目标位置；mode1使用header[5]、mode2使用header[4]，338B1偏移并1F774放置/GF draw，重新保存目标位置。 |
| 6D | 34A88 | 当前slot的FDD9置bit29，等待真实数值消费者。 |

`BattleActionScriptSession` 在同一个 ScriptVM 中安装
battleAction/resumeBattleAction，使用原CHNA PC，不复制脚本语言。
1C/56复用新GF service，15只接受有绑定的live type列；
未迁移的动作内world opcode停止。VM新增battle-action暂停事件，
与普通wait/battle/@@区分；回调没有默认实现。缺frame/hit/cleanup
owner时保持同一pending和已执行草稿；回调不得改变槽身份，
有loop和presentation预算。测试中的显式frame/marker回调仅为
单元测试夹具，不是DOS全局帧或真实HP结果。

正式 ChnaBattleSession/BattleRuntime 仍使用原已支持数值路径。
当前命中计算已在选择动作时发生，不能直接在5B再结算一次。
下一步应把实际命中、其他actor phase dispatch及帧更新
接到此owner，然后移动数值提交边界，而不是重复扣血。

## 验收

- 745/745核心测试（+9），新增原delay、GF前缀/stream控制字、
  phase15资源引用、5A/5D/62相对移动、63/6D、FA暂停、缺owner、
  回调身份拒绝及特殊cleanup边界。977条依赖零违规。
- 从真实CHNA重新读取340个动作见证操作数，在同一个原解码
  scene5网格（160×38）和显式诊断actor/锚点中执行第一步：
  338次合法frame-required、2次advanced、0次blocked。
  不是340条完整动作、更不是340次战斗胜利。
- 全部72条真实ORC phase15记录解析并启动原脚本。使用原GF/WSK
  与显式诊断种子；68暂停于真实依赖frame-required，4明确停止：
  action35在1A；63/64/128在GF F6。不伪造后续完成或自然可达性。
  真实GF1235由隔离frame续接夹具推进33次frame请求/18个GF帧，
  直到实际FA hit-required；未确认命中结果、未确认完整动作。
- 固定415组两种历史/原寄存器种子策略仍344提交48battle21停止
  2预算；621正式地图头322普通295不适用3停止1合法战斗。
  47组固定普通战斗实际结算提交及附加direct/growth/mixed
  全通过；packed114 callback/37085 instructions仍通过。
- 185原分派表与源锚点验收。CHNA 113 P/6 D包含106既有
  正式route和7本轮scoped action route，不能把113称为正式
  玩家可用或完整语义。MAPW两表各33 P。214已知入口地址、34
  直接关系，不等于214独立IDA函数；原全量函数表仍缺失。
- 标准typecheck/build缺vite/client，Vitest permission denied。
  回退core编译/测试、独立HTML构建及架构检查成功。
  未运行IDA/DOSBox，未重复全自然首战链。

## 复现

```sh
npm run build:core
node tools/audit-chna-extension-witnesses.mjs "$T" "$R/battle-witnesses-117.json" --battle
node tools/verify-battle-actions-117.mjs "$CHS" "$R/battle-actions-117.json" "$R/battle-witnesses-117.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-117.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-117.json" --native-scratch --native-input
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-117.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-117.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-117.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player117.html"
python tools/verify-engine-browser-110.py "$R/player117.html" /path/to/CHS.zip
```

## 下一步

优先迁移2FC56/2FBC1和332B8共享实际消费者，F6及1A原语义，
再将phase15原调用/返回契约接入正式战斗。剩余D的70特殊战斗
需独立保留入口寄存器和结果处理；09/6F/71/72/74可在别的
函数簇并行迁移。禁止将暂停事件自动当成完成来刷通过率。

最终 HTML Chromium 110 组合通过，pageerrors/network 均空；新动作 owner 尚未接入播放器，因此该浏览器回归不等于其可视化战斗验证。
