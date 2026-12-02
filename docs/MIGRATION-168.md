# Batch 168 — 最终两战至结局的完整诊断执行链

## 范围
以167为基线，继续函数级共享语义迁移，未修改原商业数据或旧兼容剧情。
自然主线最后实际基线仍163/306/frame6638；本批结局是明确的原资源诊断入口。

## F6/F5地图GF特效
1C756每次draw清2352；1C916..1C93C写三字节上界与三个零扩展因子；
1C94B置bit17；1CA0F/1CAAF合并到B2D9。13561/13656转12C74，
12D8F..12DBA选择tint，12D29/12D3F处理原frame偏移。
`AnimationCatalog.step`新增显式field owner，仅非party且无battle owner接收F6/F5；
无owner、F4、未迁移linked控制仍拒绝。F6为全局chnaTint，F5为live actor
renderFlags，不塞入 packed u16 field02；每次正常draw更新/清除高位。
克隆、换图、native战斗入场/返回与现代checkpoint保留实际全局tint。
正式field compositor复用原tint raster（不是RGB透明混合），新F5路径消费
frame位的偏移。实际893/slot17/GF35139 F6 [71,55,63,128,128,128]，
诊断ORC camera重绘两组tint有1065 RGB像素差，保持资源和pose不变。
不宣称所有非F5地图绘制模式或DOS栅格时序完整。

## 原普通攻击的phase15入口
原ORC62 normalAction62 flags84080000, phase15, basePower0。
356AB -> 31133加载动作，356C5加源attack低字；356DA检查bit28
是否全体，bit19=序列化锁而非范围。ref1023实际CHNA10/4912：
1C/5C/5B/1C/@@。新增按动作形状准入的敌方normal phase15，
只在正式continuous owner使用；不放开无脚本的纯数值入口，不消耗stock，
不做party暴击抽样。FA回调复用prepared physical numeric kernel，
锁、RNG、脚本、GF及原返回共同归owner。
真实增强耐久单人诊断（HP12000/attack171）ORC62 2244扫描/32动作，
11次AI正常选中action62，准备power80，各11回调；实际打赢并保护
boss地图记录。随后真实63也获胜2057扫描/31动作。单人后缀仍在
50883因缺四名伙伴停止，保留scratch防护。

## 原位置写入顺序
1F774先写BC39 anchor，1F7B5调用1CBC9，1C756用当前GF更新几何。
原50561换GF35143、50571放置offset14684 (151,22)。旧15宽超出160，
实际新帧6宽合法。修正shared scriptPlace在重绘后验证最终footprint；
未重绘路径仍验证当前footprint；非法位置/几何仍原子回滚。
真实脚本自然从62推进63，不按剧情/actor ID写核心特例。

## 最终战及结局实际连通
测试层在原291场景（四个真实resident记录）执行原43操作：
CHNA6/26966 [26,390]；CHNA14/58728 [566,252]、58722 [600,253]、
58716 [543,249]，原招募/成长/技能/GF/跟随加载服务生成五人队伍。
诊断chnaTransition加载真实893，不声称自然抵达。主角HP12000、
attack4001，仅用于快速胜利，未增强敌人/强制结算。
两组正式OriginalGameSession完整执行成功：
- 15章50205起点：ORC62胜利76扫描/5动作，ORC63胜利80扫描/6动作；
  两次46/48恢复，5名生还，49对话/561等待/3535电影帧，105电影范围。
- 15章48291（原1599入口）：完整前奏及两战至结局，73对话/721等待，
  3535电影帧、105范围、12张原静态图、FA头像229像素差（原delta不变）。
两组最终55176/6E非返回主循环、field、完成提交、现代存档往返逐字节
一致（623196/624276字节）；不发布实际checkpoint。
后续应优先重建自然主线中后期、真实队伍前置条件及完整通关，不再
把最终两战与独立结局作为重复的主要开发目标。

## 验收
982/982离线核心（新增4：F6/F5解码、field owner、placement顺序、
scripted normal preparation/FA）；47/47固定战斗（134 phase1/
18 phase11/5 phase15）；11地图checkpoint与23拒绝；1205架构依赖零违规；
185分派/401入口/225依赖/1313 IDA元数据审计通过。
独立HTML构建成功；未提升185P/0D为完整语义。
标准typecheck缺vite/client，标准Vitest权限拒绝；未重跑浏览器端到端
及DOS差分。自然全程通关仍未验收。
报告 `docs/validation/finale-integration-168.json`。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-final-battles-168.mjs "$T" "$R/finale-prefix.json" 50205 --party
node tools/verify-final-battles-168.mjs "$T" "$R/finale-root.json" 48291 --party
node tools/verify-final-battles-168.mjs "$T" "$R/sustained.json" 50205 --sustained
node tools/verify-native-battle-123.mjs "$T" "$R/fixed.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/save.json"
npm run build:player -- "$R/player168.html"
```
sustained仅验收两战及真实action62，不将预期缺队伍的后缀停止当作通关。
party两入口最终实际测量值均符合driver新增验收断言。
