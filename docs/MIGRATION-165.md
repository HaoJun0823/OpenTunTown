# Batch 165 — 地图音乐双bank、空区域与真实任务交付

## 基线与范围
使用Batch164源码和真实诊断任务存档（不是重新构造旗标、位置或库存）。
自然主线实证仍为Batch163/306/frame6638；本地自然存档未保留。
不使用legacy专用剧情执行器，不提高185P/0D语义覆盖状态。

## 原因1：地图加载必须更新两个音频bank
原14EFA内14F71..14FA2将地图五ID/五参数装入65E9/65FD，
14FA4..14FB6把十dword复制到6639恢复bank。
TS原14F52..14F6C跳过这两次写入。0x2A原20166..20178
先保存当前bank，再从20179写新配置；0x64只走20179。
0x2B原201B4..201D6把6639复制回65E9，随后请求2CB32。
所以原2B不要求在同一个剧情先执行2A。
修复正式activate seedRoom、field portal、CHNA共享transition与ScriptVM
的相同提交语义，普通换图初始化当前及saved两个数组，TS保留两者。
保留2A/64/2B现有正确分支。旧checkpoint不会猜测缺失saved，
通过真实普通换图建立原银行。本批不迁移CD mode2映射、
原声音硬件或完整DOS时序；历史compat预览的过渡规则不改。
新增普通27→64→2B测试、TS双bank及世界/脚本一致性断言。

## 原因2：逆序区域不是非法运行状态
原1525C的两组行列除法后，152A1/152AD/152C9/152D5按
原含端点边界逐项比较，失败由152DB扫描下行，直到152E3。
不存在自动交换坐标或抛错。Scene203/header60842第8行
raw3980..3004，word080000D0，转换矩形(31,24)..(27,18)，
不能满足两个坐标范围。保持原行号与界限，不把它交换成
错误可触发区域。仍拒绝原越界offset/非法动作布局。
全621不同MAPA header静态扫描，恰有1空矩形，0解析失败。
8原房间当前/恢复bank和checkpoint往返实际通过。
新增双轴逆序及后续正常行测试。
621原地图头同输入策略616 field/1 pause/4 stop→617/1/3。
203两次ref205正常提交；7原帧索引、702及738 raw slot190保护仍保留。
此审计只检查基础输入，不代表全部地图或游戏通关率。

## 实际资源任务链
- 从164原`reward.json.scene305.checkpoint` frame110，保持真实
  已捕获小鸡库存120×1。实际原门户进入329/frame132，
  入口两bank相同，实际鼠标选择黛咪原slot10/ref313。
  三段原对话、2C/2E/2D音效请求及2B恢复完成，正常@@。
  frame133，120被原脚本消耗，123×1取得，记录126删除，
  原音频配置不变，稳定checkpoint字节往返。
- 从该真实诊断存档走329→331→328→307→340→353。
  原居民93已由MAPW550移出353；未强制复位NPC。
  实际检查持久世界记录：353 slot7 type3，340共享header
  127110 slot10 type0/ref315。继续正常门户353→354，
  实际原鼠标选中slot10。原选项索引[0,0,1,2,0,3,7,0]，
  18段对话、8次选择，原VM得[4,8,1,3,0]并写901/299。
  原奖励122×1，保留123×1，最终frame241/scene354，
  原生时间与全部库存/属性真实继承。双材料已取得但本诊断
  仍为Lv1且PDA未解锁，未伪造等级或声称合成124完成。
- 本批真实诊断续跑新增131普通帧，包含真实居民迁移、
  多次门户及两个完整任务后缀。此前缺自然存档问题没有
  用这些诊断成绩冒充解决。下一批可从实际诊断状态继续
  研究后续公共缺口或重建163自然路线。

## 验收
972/972离线核心，1204架构依赖0违规，47/47原固定战斗
提交（134 phase1/18 phase11/5 phase15），11原地图checkpoint
及23拒绝，185分派/401入口/225依赖/1313 IDA审计，核心TS与
独立HTML构建通过。标准typecheck缺vite/client，Vitest权限拒绝。
更新实际源码行锚点与发行界面/问题报告build标签165。
未完整重跑自然开场和DOS差分。所有本地存档/原资源不进入发行包。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/audit-map-load-165.mjs "$T" "$R/map-load.json"
node tools/audit-formal-world.mjs "$T" "$R/formal.json"
node tools/verify-east-content-165.mjs "$T" "$R/reward164.json.scene305.checkpoint" "$R/reward.json" --stage=reward
node tools/verify-east-content-165.mjs "$T" "$R/reward.json.rewarded.checkpoint" "$R/guess.json" --stage=guess
node tools/verify-native-battle-123.mjs "$T" "$R/fixed.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/save.json"
npm run build:player -- "$R/player165.html"
```
若沿用本轮诊断在353的实际存档，也可从该checkpoint继续--stage=guess。
相关证据见`docs/validation/map-audio-165.json`。

实际 Chromium 独立播放器导入自备CHS与frame132真实诊断checkpoint，
点击原角色、完成三段对话，手动提交后续普通field帧并下载存档。
123奖励、126删除、双音频bank一致；0页面JS异常、0 HTTP(S)请求。
初次手动帧测试在交互后的未提交sweep直接等保存按钮，因而未通过；
修正测试driver后实际复跑通过。未重跑整个浏览器主线。
```sh
python tools/verify-player-museum-165.py "$R/player165.html" "$CHS" "$R/reward.json.scene329.checkpoint" "$R/browser.json"
```
