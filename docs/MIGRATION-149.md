# Batch 149：原定时战斗的独立 live type、混合 actor 与内层帧

基线：用户提供的 Batch148 源码。继续通用引擎迁移，未增加场景/角色/剧情白名单。
本轮闭合唯一实际70的**有界诊断回调执行**，并非自然运行正计数70。

## 原版证据

- 1F75D MOVZX EAX,AX，1F81C写完整CEF9 dword，1F822跳1CBC9（清占地、GF、重新占地）。字段选择器8008的高位在live分支被掩去，不代表将数值截断成byte。15212/15218的打包边界才写AL；原14FC1的解包为byte扩展。1CD4C按完整dword比较3/8/9/13/14等类型；12A86/2FC56/31C75也使用完整dword，不得把0305当05或0103当03。
- 34998顺次调用2FC56及2FBC1。2FC56扫描bit31、非type3、非8B2A物理槽，然后31E71（D539的AH/AL门控）或phase18。2FBC1调用2FC27/2FC46，包含11B0D、2FBCC、11E84、34A99、34EC9、350B4和呈现/音频等。此帧不是31C75主扫描、计量tick或30285倒计时。
- 20C7F/20CF2、1F833、1DCF6、1D10F：清目标/PC、首空40槽、写目标及PC+4，移动组按实际方向字节与独立屏幕基准更新，PC减2；53到达时1F774、清GF PC、再1C756；直接到达不消费FF。1DBD9在battle mode bit0时令占地宽高输入为0，路径移动仍需解码网格边界。目标/位移/缓冲不能用普通探索owner猜测。依据实际LE字节及已有本地IDA元数据。

## 实现

- OriginalLiveType 分离CHNA word、CEF9 dword、显式packed byte及原占地分类。BattleMapDraft.liveTypes保存暂态非战斗类型写入，不污染packed field08/field checkpoint；有界GF刷新失败不提交。地图路径硬类型读取完整值；独立视觉投影按完整值判断。仍不声称完整1CBC9原占地列已迁移，原硬/软限制投影保持有界。
- OriginalInterludeFrame：在明确物理ID表、8B2A、idle/frozen GF状态、无活动效果、同一战斗camera/路径池的诊断前提下，先真实2FC56 GF sweep再已有2FBCC MAPW sweep，返回同一暂存combat+map、脚本flag/var/RNG、视觉快照；不伪造数值动作/HP/计量或主扫描。
- stageOriginalInterludeCommand 以同一物理ID表首匹配选择地图或敌方owner，禁止混合all-match、未绑定附加槽及独立lead。战斗1C/56、15类型使用原combat GF/typeEdit；52/53使用新interludePath共享40槽、相对PC和BF59/C279。只允许冻结普通敌方、新绝对路径、已证实无tile displacement；旧F479别名重搜、相对目标、满池后的无效零目标53等保持明确阻塞。已有地图服务仅覆盖非自治、非撤离、非战斗普通槽。
- 诊断5C要求实际地图/战斗camera一致。本轮发现若误用场景探索viewportX，原53的offscreen循环次数会变化；修正为战斗入口投影camera，不能登记早期44帧试验为正式结果。

## 实际原资源

CHNA1/40000请求(600,1013,ORC9,40278)，scene274；真实回调CHNAA/4162..4468。
用ORC9普通零计数诊断构造得到的实际初始roster/GF（不运行599次战斗主扫描），显式seed继承EBX flags=0、8B2A slot2及保存寄存器；599次独立外层边界后进入回调，冻结行包括已绑定combat及20个隐藏效果槽。真实脚本两次执行到正常@@，分别背包无125和合成125×2。每组123次actor命令、68次5C、4个dialogue；552槽45与546槽28最终坐标22200、类型3；两路径保留终点FF与busy槽0/1，未伪造释放；原33分支分别不扣除及扣除1件；恢复计数0、保留引用1013、恢复52317/57684、清活动bit26。只记录首帧/最终RGBA hash用于Web诊断，不是DOS像素裁判。原安装、初始世界、数值battle ticks/actions均未被改写。原scene274该seed没有自治MAPW dispatch，另合成测试实际验证5C中MAPW flag写回。见 docs/validation/interlude-149.json。

## 验收与限制

- 937/937离线核心测试（+7），1174静态依赖零违规，core TS及独立HTML编译通过。
- 最新代码47/47真实固定battle提交（134 phase1、18 phase11、5 phase15），145真实11地图/23拒绝/portal，146媒体与零计数两组对照均通过。
- 184P/1D不变：实际正计数70正式构造仍显式阻止。599th真实战斗的outer cadence、EBX/8B2A来源、冻结在调度与数值owner中的提交、嵌套dialogue呈现/输入、活动effect/impact、当前战斗结果顺序、敌方隐藏后结算与共享path restore仍未闭合。不要把本轮诊断@@当成通关或正式70支持。
- 标准typecheck/build缺vite/client，Vitest执行权限拒绝；离线适配器不是完整标准测试。本轮未重跑自然通关/浏览器交互及DOS/CD差分。
- 148的历史预期阻塞探针是针对Batch148的裁判；新版本使用149完整回调探针。历史报告保留，不覆盖原历史结果。
- 正式播放器版本标记调整至149；核心正计数guard仍保留。发布不含原素材/原存档/全量IDA/原字节清单/node_modules。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-interlude-149.mjs "$T" "$R/interlude149.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed149.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint149.json"
node tools/verify-media-interlude-146.mjs "$T" "$R/media149.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player149.html"
```

下一批应接通真实外层30285调度边界及继承寄存器，并将诊断owner接入正在进行的BattleRuntime/ChnaWorldSession；以原599次实际外层边界和回调返回/战斗结算为新验收门槛，而不是更多模拟倒计时。

### 最终原版审计复核

使用原版 EXE 与本地 IDA 元数据重新运行审计：185 个分派入口、401 个登记原生入口、225 条登记边；IDA 实际函数 1313 个，394 个唯一归属、7 个未解决归属，2725 条唯一已解析调用边、34 个未解析调用。完整 IDA 数据不随发布包分发。
