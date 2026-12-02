# Batch 158 — 通关 Alpha 媒体闭包与原固定阻塞收敛

基线 Batch157。优先排查实际原资源的共享服务缺口，不按剧情ID修改引擎。
本轮只改变一个公共分派耦合；全电影与既有缺上下文样本的验证用于缩小剩余范围，不把覆盖测试本身当作新语义。

## 自动音效与电影所有权分离

原20A19读取sample/参数、从六路中检查空闲通道并分派；2103C按sample ID检查六个通道，释放首个匹配项，没有调用电影20F8F的前置条件。旧ChnaWorldSession要求seed.loadMovie存在才把49/5F交给共享世界，即使WAV和presentation owner完全有效，仍可能落入旧预览分支并报告“Original base controls require explicit scope”。
将49/5F纳入CHNA_SHARED_OPS的正常分派，继续要求MapwWorldRuntime实际WAV数据及参数验证。未改变六路WebAudio策略、物理通道寄存器、DOS时序或战斗中未拥有的音效副作用。新增合成事务测试覆盖无movie服务的播放、释放、无效资源拒绝与未提交状态。

旧固定种子的四个实际引用(135/647、1038/1504三处)在原128事件预算、无movie服务下重新执行，全部正常@@，18个真实49播放请求。不是测试通过加载movie来绕过阻塞。

## 媒体覆盖与可复现测试

新增verify-movie-catalog-158.mjs，实际所有55个原电影归档、18604帧顺序解码，首帧均完整，零失败；不含缺失CD上的外部音轨，不宣称全部播放时序或任意脚本跳帧组合已验证。
扩展verify-chna-world-97.mjs的可选--full-services及--cases=scene/slot/reference,...。默认原固定种子、128事件预算及样本列表不变。全服务模式连接正式资源读取、屏幕文字、indexed field捕获、显式no-drive媒体状态，并按事件类型分别确认movie/map-image/world frame/wait；仅全服务模式使用3000事件及20000指令测试预算。诊断种子不冒充自然到达。
重跑157的23组非正常边界，7正常@@，14原slot190零足迹raw search origin越解码网格停止，2达到预算。
其中4组由真正代码修复；3组原有正式服务在旧测试中缺失。原988/989的1403各完整解释150帧V0039原请求及后续调色、音效、TS，正常进入990并提交；原7/ref1使用实际resource-only mode0/no-drive正常结束。23组不是全415重跑；不得将7通过加到历史分母冒充同一测试口径的新总通过率。
剩下14组都从显式空随从及原scratch种子开始，不可假定真实玩法也缺演员。必须先按原选择器、入队/地图加载前置条件核对真实上下文；保留raw map越界保护。2组首选菜单/预算停顿需核对有效退出路径，不能擅自跳指令。

## 验收及边界

958/958核心(+1)，1204依赖零违规；47/47固定原战斗提交（134 phase1/18 phase11/5 phase15）；145存档11地图/23拒绝/portal回归；原EXE/IDA台账185分派、401登记入口、225依赖、1313函数、394唯一归属/7未解决。独立HTML构建通过，标准typecheck/build缺vite/client，Vitest执行权限拒绝。本轮未重跑浏览器、全开场和自然后续主线；自然进度仍为156的原247/ORC2胜利。无DOS差分。185P/0D不是语义完成率。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-movie-catalog-158.mjs "$T" "$R/movie158.json"
node tools/verify-chna-world-97.mjs "$T" "$R/media158.json" --native-scratch --native-input --full-services --cases=7/5/1,122/62/124,122/63/124,122/65/127,122/66/127,135/9/647,353/7/315,523/10/430,523/11/432,680/9/1228,702/9/1230,702/10/1230,704/7/1233,734/10/1231,734/11/1231,988/5/1403,988/6/1404,989/6/1403,1038/10/1504,1038/11/1504,1038/12/1504,1040/7/1540,1280/6/1407
node tools/verify-chna-world-97.mjs "$T" "$R/audio158.json" --native-scratch --native-input --cases=135/9/647,1038/10/1504,1038/11/1504,1038/12/1504
node tools/verify-native-battle-123.mjs "$T" "$R/fixed158.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint158.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player158.html"
```

下一阶段优先真实合法角色上下文的批量剧情探针、后期特殊战斗与必需玩家服务，阶段性自然集成。拒绝为不存在的演员发明路径或为了数字放宽保护。
