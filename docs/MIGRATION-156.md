# Batch 156 — 自然247与正式第二战的角色生命周期

基线 Batch155。沿自然战斗14胜利存档继续，以原PDA免费补充、正常地图方向输入、实际原AI和原动作回调进行战斗；无改造队伍属性、敌人、旗标、脚本游标或指定战果。不使用冻结V4剧情层。

## 共享根因：演出类型不是参战身份

真实ORC13战后回到街道202，普通移动至247；完整13对白/92 wait，原52/53和38/39/3A等路径接续，到CHNA2+4C61的1F[2,4F91]请求。原party count1、slot0 ID435、type2/animation408，队伍仍保留真实活跃身份；主角独立pose、临时slot4已经正常释放。旧`Ordinary battle roster/live-slot mismatch`把真实演出type2错误当成不合法的非17队员。

原2FFC3..300E7把独立主角复制进slot4并置CEF9=0；2F4E2..2F4FB执行两次300E8交换。2F5AC只判断type3跳过，其他绑定参战槽调用21A7D设战斗GF、置FDD9 bit31并初始化。原348DF..348EF在恢复时将活跃随行数量对应的槽设17。修复普通入口保留真实已绑定type2/17（不是一概改0/17），原物理slot/身份/数值/几何/GF保持，其他未拥有类型/隐藏槽仍拒绝。

实际进入ORC2后，早期原动作回调再现`Original phase15 persistent live type edit not migrated`。已有原动作owner支持3395F..3397D清位并在33969明确写type0、32729回朝向、33B3F清理；原CHNA 15也可显式写0。原事务只承认0/17变化，错误拒绝已合法进入的type2→0。现准入仅已绑定party的2→0；不对enemy/非combat开放新type2，不接纳未拥有type7等永久编辑。通过native row变化与numeric commit统一发布，不伪造动作结果。既有合成测试新增实际type2 entry连续GF及拒绝hidden，扩展type commit断言2→0及拒绝0/17→2的无所有权创建。

## 真实自然流程

- 从Batch155 frame1939（街道202/173,24）实际原PDA补20绷带，西行到原903邻近事件，ORC13。未增强队伍。70动作/3457主扫描，治疗6、消耗6，剩18；双幸存胜利，金钱19/总经验16/每幸存8/创意点3，原胜利脚本提交，frame2031 202(94,24)。
- 同一合法自然存档，再免费补20绷带至38，继续至region247。完整原演出、原动作请求。第一轮复现上述入口/动作返回两个阻塞；最终更新后实际54动作/3471主扫描、6治疗含敌方治疗、玩家消耗5绷带，剩33；双幸存胜利，金钱20/总经验16/每幸存8/创意点6，原4C67之后胜利剧情执行至正常@@。原506写入，507未伪设。返回202(56,24)，frame2068；任务63，研究bank/原库存成长继续继承。
- 完整自然前缀采用上一批实际导出的本地checkpoint；并非本轮从头重跑。记录均为host scans，不声称DOS并发帧数。测试选合法方向及行动目标，未通过游戏兼容层自动指定剧情。原存档和商业文件仅留本地。

## 回归

956/956离线核心（+1，并扩展既有type commit），1203静态依赖零违规；标准typecheck/build缺vite/client，Vitest权限拒绝。185P/0D仍为部分语义台账，不是完整率。本轮不重做浏览器全主线/DOS差分；独立HTML包含新战斗owner。后续继续无线电、任务65、招募训练和其余系统。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
# SUPPLY为Batch155自然战斗14验证器生成的真实本地checkpoint
node tools/verify-natural-plot247-156.mjs "$T" "$SUPPLY" "$R/street156.json" --export-local-checkpoint
node tools/verify-natural-plot247-156.mjs "$T" "$R/street156.json.checkpoint" "$R/plot156.json" --plot247 --export-local-checkpoint
node tools/verify-native-battle-123.mjs "$T" "$R/fixed156.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint156.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player156.html"
```

最终发行验证器双阶段均通过，实际战斗2提交P0 type2→0，真实两队员Lv4/EXP23、money378、CP15、33绷带、RNG2584；两个战后checkpoint精确往返。47/47固定连续战斗提交（134 phase1/18 phase11/5 phase15）；145存档11地图/23拒绝/portal回归；原EXE/IDA审计185分派、401登记入口、225依赖、1313函数、394唯一归属/7未解决；独立HTML构建通过。详细语义见docs/validation/natural-plot247-156.json。
