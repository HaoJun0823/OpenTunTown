# Batch 118：原战斗动作回调与共用命中内核

基于 `a22b2a2`。本轮不再只验证 phase15 的首步暂停，
而是接入有原依据的其他actor GF sweep、数值命中与锁清理。
不以角色ID/动作ID/场景ID控制运行准入。

## 共享实现和原证据

- `StockHitSequence.ts`：同一份已验证的 `resolveStockHit`，
  顺序处理目标、源/目标更新、每个随机draw及实际cursor，
  每次按更新后的目标bank计算阵型；不修改原入参、不给
  物品/MP扣费、不结算第二次。正式 `BattleRuntime.useSharedStock`
  已复用该内核，保留原选定目标、物品/MP及状态pool拥有者。
  本轮没有将全部旧敌方数值路径宣称已改为原动作时序。
- `OriginalBattleActionRuntime.sweepOtherActors` 对应2FC56：
  按live slot顺序，FDD9 bit31、type!=3、排除8B2A dispatch
  slot；普通走31E71的D539 delay与GF draw；phase18走33861，
  清cycle bit，步进，结束时type3/phaseWord0。没有错误推进
  gauge、递归调用当前phase15或调用31C75完整阶段分派。
  `OriginalBattleActionOwner.frame` 执行该sweep、记录实际
  GF/sound与frameUpdates。该隔离owner没有完整2FBC1
  （2FC27/2FC46 的MAPW、全局时钟、输入、UI、音频、
  framebuffer等）。回调不是空操作，但不认证原整帧差分。
- 332B8：ABCD按0..4队伍槽，FALL按8ABC显式敌方顺序，
  排除 bit2/bit3、type3、bit21。直接目标单独回调。
  3200D先消费FA bit29，power0无数值结果；无有效area
  目标时明确拒绝，不能虚构消费。新owner以实际ORC stock
  power、原RNG、明确数值profile执行共用内核；同步数值
  HP/flag而保留动画flag，重复消费拒绝。保留pending HP
  与shownHP区别，不擅自执行全局HP settle。现有未迁移
  numeric flag组合、需phase23分配的状态效果和特殊power
  准备停止。未扩大原数值白名单来刷通过率。
- 33B3F：普通phase归零/flags mask D168001F/actionBits
  清bit25；NOAT/FFFF/bit28分支跳过锁释放；有80000h
  的全体目标释放活跃且非80000h槽的bit26，单体按10419
  显式targetLocks计数减至零。特殊bit27->phase21保留
  blocker。正式原335B6外层返回包含额外screen restore/
  33B3F/31E85/30D6F，尚未整体迁移。
- @1C916 F6为三byte限制+三byte零扩展因子；共享tint
  六个原寄存器按最后实际绘制顺序更新。@1C945 F5的
  临时0x20000绘制标记按单次GF调用消费。F3/F2尾随
  全geometry record：零参数清BF59/C279，非零复制
  当前actor的原目标screen base，raw target>0x320跳过。
  不把这两个screen寄存器写成BC39地图位置。移动增加
  原8px，63显式放置有AC79/AC7D seed才重建screen base。
  仍未实现F4、全部GF effect/WSK renderer/真实DAC。
- 动作VM允许共享纯变量/flag/条件跳转；2..6重用
  `applyChnaPalette`，49/5F要求真实WAV资源信息，输出
  原sample请求/释放（不假称播放）。其他actor必须有
  原槽绑定；不自动伪造角色。

## 真实资源验收

`verify-battle-actions-118.mjs` 对实际150条ORC动作目录中的
全部72条phase15，读取原CHNA/GF/WSK，使用scene5真实解码
160×38网格。明确诊断两槽bank、阵营锚点、原SM lead/ORC
sample数值种子、真实RNG及真实palette/WAV。动作源和目标
绑定为独立测试上下文，不是逐动作自然游戏所有权。初始
画面/方向/锁/数值范围有明确seed；无原机差分。

| 结果 | Batch 118 |
|---|---:|
| 实际phase15脚本体到@@ | 63/72 |
| 数值效果/phase23 blocker | 8 |
| 缺绑定的live type edit | 1 |
| 真实回调续接 | 2711 |
| GF绘制帧（包含其他actor） | 3610 |
| 实际数值命中 | 58 |

63个脚本体结束中58个产生至少一个数值命中（合计58）。
其余包括零power等无数值命中路径。不是63场战斗胜利，
不将到@@等同于原335B6外层返回或原机完整视觉演出。
8例动作ID 14/35/49/69/82/100/126/145 的效果flag或
phase23待迁移；119在诊断bank缺另一真实actor的live
type edit。ID只出现在报告，不进入runtime白名单。

754/754核心测试（+9），包括真实FA触发数值/RNG、
重复消费拒绝、area顺序/四种排除、phase18隐藏、delay
与排除当前槽、锁清理、F6/F5、F3/F2及palette/WAV。
990依赖零违规。固定415组两种策略仍344提交48battle
21停止2预算；621地图头322普通295不适用3停止1合法
战斗；47组固定普通数值战斗结算全通过，packed 114
callback/37085 instructions通过。现有player Chromium110
原启动与field回归通过，pageerrors/network为空；该
浏览器测试不覆盖新phase15动作owner。

185原分派项校验，CHNA台账仍113 P（106既有formal、7
scoped）、6 D；MAPW各33 P。221已知原入口/39有证据
关系，不等于221独立IDA函数。标准Vite typecheck/build
缺vite/client、Vitest permission denied；fallback core/
独立HTML成功。无IDA/DOSBox、未重复自然完整首战链。

## 复现

```sh
npm run build:core
node tools/verify-battle-actions-118.mjs "$CHS" "$R/battle-actions-final-118.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-118.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-118.json" --native-scratch --native-input
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-118.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-118.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-118.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player118.html"
python tools/verify-engine-browser-110.py "$R/player118.html" /path/to/CHS.zip
```

## 下一步

正式数值路径在选择动作时已有HP结果，新phase15 owner在
实际FA时才计算。不能两者叠加。应迁移真正的战斗live槽、
原动作选择/目标锁与phase15外层入口/返回，将正式actor
状态与动作owner合并，移动而非复制命中提交边界，接上
真实2FBC1全局服务。剩余8个effect blocker按原flag读写
闭包与已有phase23 pool推进；不要追逐特定动作脚本。
