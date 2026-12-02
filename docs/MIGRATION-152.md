# Batch 152 — 首战原教程的正式播放器接续与连续图像释放

基线 Batch151。没有重写原教程、原剧情、队伍数据或原资源，不增加场景/角色白名单。

## 1. 原教程语义

- 原30153/1F3CC测试flag56，30169置位，3016F加载引用0205h（十进制517），30174写52317=0，3017E调用1EF71，30183写57684=22h。实际引用经原resolver为CHNA5索引17/offset32808。原脚本顺序：6C、14(600)、41(55555)、0F、6C、41(55555)、正常@@(33238)。不把教程内容复制进源码。
- 1F4E0调用11E84/12783/2C9B4/2DB45，是绘制/呈现路径而非31C75主派发或2FC56内GF扫描。1F5D9尾跳2DB6A为独立timer等待；206A7清输入计时寄存器并等待输入/超时；211A0读原矩形和原字体串。当前Web继续沿用逻辑timer、用户确认和原CHAIN.DSK glyph投影，面板纹理、DOS硬件中断与完整绘制副作用不是精确复刻。
- OriginalBattlePresentation在有限presentation-only脚本service内解释原指令，独立面板style/layers；14和41暂停，0F由draw-only continuation清当前层，不调用地图或战斗扫描；禁止actor/world/flag等未拥有写入。正常@@且原script/RNG不变才能提交。flag56作为嵌套调用前的暂存已置位，完成后才向上发布，避免失败却记录已读。
- ChnaBattleSession post-commit扫描边界接入该owner；首次普通原动作战斗完成第一主扫描即暂停，阻止advance/action/stance/result/菜单选择。保留GF/path/数值/状态效果/RNG。OriginalGameSession.event/screenText/advance接续nested owner，正常玩家的beginBattle提供当前原screen style；玩家确认和自动等待走已有wait事件。原字体panel在战斗rgba层合成，而不是写新教程文本。完成后flag/style回到battle/world结果；后来flag56已置不重复弹出。显式数值兼容与历史直接headless探针仍不启用此UI owner。
- 正计数70入口仍保护，教程与timed diagnostic混合明确拒绝：原30183及后续modal/timer继承寄存器不能用普通教程owner猜测。

## 2. 连续图像释放的根因修复

自然开场回归在旧Batch151同样停在“Original 51 outside owned image display not migrated”。实际20C66直接 OR byte[5234D],2，写资源usage FFFF并调用14C27，无bit0测试。Batch147加入156E0在bit1置位时清bits0/1的正确语义后，后续4A加载新bank使旧51额外bit0准入条件错误。修复去掉bit0要求，仍要求真实已呈现mapImageIndex及缓存刷新owner；不绕过未释放图像或无owner状态。增加连续两bank 50/4A/4B/51/4A/4B/51/TS合成回归。实际开场新验证已越过旧停止位置，到scene8普通field；不更改旧开场哈希/断言。

## 3. 已执行原资源回归

`tools/verify-battle-tutorial-152.mjs`：scene56/ORC32及scene78/ORC34的实际普通battle请求，未改变原队伍HP/防御/RNG。两组真实教程第1扫描触发；原首面板(16,12,288,176)105glyph，后面板(16,32,288,128)52glyph；4个暂停边界/1次draw-only，原battle numeric/GF/pool/MAPW快照不变，真实RGBA变化并检查面板外像素不变。正常@@恢复，继续原战斗各5动作并败北结算，原脚本@@提交flag56；第三组已置flag56，13主扫描到选择，不重复教程。输入原world未被改写。见 `docs/validation/battle-tutorial-152.json`。测试hash仅Web回归，不是DOS裁判。

949/949离线核心测试(+5)，1195静态依赖零违规，核心TS编译通过。47/47固定原战斗及提交（134 phase1/18 phase11/5 phase15），151完整600诊断、145地图存档(11地图/23拒绝)、146媒体回归通过。标准typecheck/build仍缺vite/client，Vitest执行权限拒绝；离线适配器不是完整标准工具链。

## 4. 边界

184P/1D不变。实际正计数70生产入口、原并发主扫描/动作时序、教程后真实8B2A/secondary、modal/延期freeze与最终自然定时胜利仍未完成。UI计时和面板纹理为Web投影。没有DOS/CD差分。发布仅自研源码及最小证据，不分发原始商业数据、全量IDA、截图、真实存档。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-battle-tutorial-152.mjs "$T" "$R/battle-tutorial-152.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed152.json" --continuous
node tools/verify-timed-battle-151.mjs "$T" "$R/timed152.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural152.json" --continuous --visual-134 --resumable --checkpoint-145
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint152.json"
node tools/verify-media-interlude-146.mjs "$T" "$R/media152.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player152.html"
python tools/verify-player-visual-146.py "$R/player152.html" "$CHS" "$R/browser152.json" 152
```

## 最终集成验收

自然原始启动（非房间注入、非增强队伍）经完整开场、跨图、伙伴招募、首战教程到首胜及战后地图1532帧，原10动作/原奖励/随机游标164/金钱520/187提交脚本均通过，flag56写回；4个自然checkpoint及追加重放通过。两处已有历史RGBA差异继续明确记录为不匹配，未修改旧裁判。实际Chromium播放器本地导入CHS、标题/完整开场、自动与手动地图、音频、存档/继续及移动布局回归通过，零pageerror/网络请求；浏览器测试本身不覆盖首战教程点击，教程真实host接续由自然核心验收和两实际battle回归覆盖。原EXE/IDA审计185分派、401登记入口、225登记依赖、1313函数、394唯一归属/7未解决通过。独立HTML编译通过。详见 docs/validation/integration-152.json。完整日志、存档及截图仅保留本地。
