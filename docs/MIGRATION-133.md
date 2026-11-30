# Batch 133：原命中特效 type20 / phase18 生命周期

基线 `17afd9a`。开场红发伙伴表情问题
`OPENING-EXPRESSION-001` 与 Web/DOS 节拍差异
`AUDIO-CLOCK-001` 保持待处理。本轮不改写剧情或音频方案。

## 原始函数语义

- `31133` 从原ORC field0e 写14F19高字。`32037`
  暴击覆盖为GF441h；`32064` 零准备威力直接返回。
  正常非零伤害、恢复、闪避恢复分支及状态回调进入
  `3226D`。独立的32058暴击采样调用未闭合。
- `3226D` 高字为零返回；非零经33296取得首个
  type3附加槽，CEF9写20、F159写GF、EE39写0、
  D539写0x120000，复制目标B5F9/BC39/BF59/C279，
  直接调用1C756做初始绘制，不经过31E71门控。
- `33861` 先清FDD9 bit30，调用31E71，再检查
  本次cycle位；设置时CEF9写3、整个D539清零。
  初始一帧动画不能提前释放；下一次真正绘制才释放。
  type20内FA不调用数值命中。GF F6/F5/F9等副作用
  进入有序presentation记录。
- `2FC56` 对phase18调用33861，其余槽走31E71。
  连续战斗按真实附加槽索引交错推进type7与type20，
  主扫描也按相同索引处理周期伤害与新分配。
- `35CBE` 在数值状态选择器内先分配type7、复制
  14F19高字；每个目标之后才调用3226D。不能先把
  整组状态或命中特效批量分配。持续伤害由3397E
  调32064时使用复制的GF选择器。
- type7、type12、type20严格共享原20槽池。
  回收后按首个空槽复用；池满的原覆盖行为尚未迁移，
  明确中止事务。没有虚构实体ID或第二次HP结算。

实际实现仍为有界投影：首次GF必须明确提供WSK与
完整几何，且原效果帧不含非零tile displacement，
未完整重建跨type复用时的全部残留寄存器。原数据
驱动39种GF选择器通过该条件。完整原战斗光栅合成、
连续并发调度及DOS节拍差分仍未完成。

## 验收

- 829/829核心，1077依赖边无违规。
- 原ORC phase1/11/15共有38个非零命中特效选择器，
  加暴击GF441共39种；四方向156/156完整释放，
  4164帧、4540次phase18更新、532次门控等待；
  941个不同WSK帧、170次WAV请求、34种有效采样。
- 27组实际状态技能/周期效果诊断（22完成、5合法
  未分配），101次命中特效分配、96释放、5仍活动
  （诊断在状态验收条件结束时停止），1836次绘制，
  46次槽复用，24次周期命中对应GF，25次同目标
  状态先于命中特效的检查；共享池最大占用5。
- 10场死亡/复活诊断战斗163动作、163次特效分配
  与释放、1845次GF绘制，结束无活跃命中特效；
  六种复活道具仍通过。
- 47组固定战斗均提交；普通与装备各3胜；48组
  迟滞/撤退及3组完整撤退胜利通过。
- 自然首战10动作、RNG164、战后520金钱，
  保持12/19HP，战后187脚本/1532帧。577次idle、
  259次action回调，动作GF绘制从728增至828。
  MAPW重放和恢复通过；两处历史像素差异仍存在。

最终独立效果、共享池、复活和核心测试包含最后的
presentation顺序修正；其他回归在该纯顺序修正前
运行。标准Vite缺vite/client、Vitest权限限制依旧，
离线核心回退及独立HTML构建可用。未重跑浏览器
全链/音频试听，不声称DOS原像素一致。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-impact-133.mjs "$T" "$R/impact133.json"
node tools/verify-impact-pool-133.mjs "$T" "$R/pool133.json"
node tools/verify-impact-battles-133.mjs "$T" "$R/battles133.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed133.json" --continuous
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural133.json" --continuous
npm run build:player -- "$R/player133.html"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证数据见 `docs/validation/impact-133.json`。
未提升完整函数闭包等级。
