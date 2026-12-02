# Batch 150 — 定时战斗的已提交外层边界与数值恢复

基线 Batch149。原版资料不变；新增通用 owner，不增加剧情/角色 ID 白名单。

## 原版证据及新闭合

- 原 EXE @30153 置 EAX=38h，@1F3CC 的 MOVZX/SHR/SHL 得 EBX=(56>>5)*4=4、EDX=80000000h>>(56&31)=80h。@3015D 测 flag56；已置位则直接 3018D；非模态分支直达30285，无再写EBX。因此该路径302B6读取 FDD9 **物理槽1** 的bit19，并非当前扫描 EBP 或8B2A。首次教程分支30169置旗、3017E调用CHNA 0205h；模态分支另有寄存器变动，不能把槽1结论推广到它们。
- OriginalBattleOuterTail 精确区分已置旗常规尾部、未置旗教程、模态，拒绝不全物理银行。教程/模态并未完成执行迁移。
- BattleRuntime 的 post-commit scan hook 在实际 roster/RNG/elapsed 提交后运行，而不是 action-global 5C 或读画面时运行；可停止同次 advance 的剩余扫描。保留普通路径旧行为。
- OriginalTimedBattleOwner 以**显式开发诊断参数**持有正计数和初始8B2A、mode/52317/57684。ChnaWorldSession.beginBattle 的可选参数仅为测试入口；正式播放器不传入。原 BattleRequest 始终保留600/reference1013，测试可单独缩短计数。启用连续GF才允许推进。
- 进入回调后，隔离 actor/GF/map/path/脚本状态；暂停主扫描、动作选择、战果与原脚本恢复。内帧及对话单独推进；纯画面读取不推进。到@@先预验收，再 commitNativeInterlude 同步隐藏敌方type/位置、背包、RNG并重新评价选择；恢复寄存器和freeze、发布map/音频/脚本。隐藏不是撤退或击杀，不改HP/gauge/reward等。已隐藏actor不再参加后续主扫描；普通战果继续原47/25。
- 仅准许原已闭合的idle/frozen、无活动效果/附带相位、非自治普通编辑范围；最终map liveTypes必须回到现有packed类型。回调后续字段由原有restore规则接管。拒绝未拥有的状态及部分freeze延期（保留诊断前缀，不宣称正常重试）。serial action/phase 使显式8B2A种子失效，届时到期停止，绝不猜最后派发槽。

## 原资源见证

CHNA1/40000 (600,1013,ORC9,40278), scene274。显式flag56=1、初始8B2A=slot2、mode=1/currentOffset=20/secondary=22h；使用实际原始角色、GF、地图、ORC和脚本。没有回放假造599次outer扫描。

- 两组缩短诊断counter4：3次已提交主扫描触发；冻结时原numeric/GF/path快照不动；共123 actor commands、68 inner5C、4段dialogue、正常@@；数值E5(546)仍HP60，type3、位置22200，无撤退标记；带125×2时扣1，无125时不扣。恢复寄存器与计数0。重新运行战斗，实际各执行2次原动作，32主扫描，败北；原返回脚本40278..40354经47/25到@@并提交世界，原败北分支新增1件125/flag1597。三组原始输入世界不被污染。诊断首帧RGBA hash只供回归，不是DOS裁判。
- 完整600计数的同原始单人种子在32 host scans后自然败北，计数568，未触发回调。不能当作599次自然外层成功，也不能假定实际游戏到scene274时仅一人。
- 计数16用原敌方动作的resumable API：首13 scans后执行78 continuation boundaries，期间计数不变；第15次scan到期，明确拒绝失效8B2A，未运行回调、未隐藏敌方或扣道具。
- 未置flag56真实请求第一次scan即停在未迁移教程分支，计数未被消耗。
- 详情见 docs/validation/timed-battle-150.json。旧149独立诊断报告仍通过。

## 验收与限制

941/941离线核心测试（新增4个测试，扩充已有previewFinish断言）；1187静态依赖零违规；核心编译通过。47/47实际固定战斗及提交（134 phase1/18 phase11/5 phase15）；11地图/23存档拒绝与portal；146媒体、149原回调均重跑通过。
正式70 guard仍保留，184P/1D不变。当前timer只覆盖现有serial host的idle main scans，非完整原3012C时序。实际正计数600到第599个外层、30460/352F7与31C75并发派发、8B2A生命周期、首次教程0205、模态及freeze延期真实重试、活动effect/impact/其他相位、内帧完整HUD/音频/行栅及胜利续演都需继续。缩短计数只属于显式开发诊断，绝不出现在正常玩家入口。仍未完整Vite/Vitest、浏览器、自然全程及DOS差分。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-timed-battle-150.mjs "$T" "$R/timed-battle-150.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed150.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint150.json"
node tools/verify-media-interlude-146.mjs "$T" "$R/media150.json"
node tools/verify-interlude-149.mjs "$T" "$R/interlude149.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player150.html"
```

下一步以实际8B2A和phase扫描接续为主，不再只缩短诊断timer；同时补齐第一遍flag56教程和模态owner，实际自然场景和战斗结果再验收。

最终原版审计通过：185分派、401已登记原生入口、225登记依赖，IDA 1313函数，394唯一归属/7未解决；标准typecheck/build缺vite/client，vitest执行权限拒绝；独立HTML编译通过。全量IDA文件及原资源不随发布包分发。
