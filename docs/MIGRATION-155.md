# Batch 155 — 正常玩家PDA、装备与自然街道胜利

基线 Batch154。真实基地511 checkpoint由自然首战和原197正常@@产生；未修改任何原数据或增强队伍。

## 原所有权与实现

- 原26573..26589检查flag52才调用开发；265DD..26608首次flag53、ref0202；271A6..271D1首次制造flag54、ref0203；24A91..24ABC装备flag46、ref01FE。实际CHNA5三个教程均为原6C/14(600)/41(55555)/@@，原文本/字体由用户资源解释。复用已有presentation-only owner，暂停外层普通field及RNG，正常@@才发布flag/style。菜单不是原DOS布局或时钟。正常Web菜单本轮统一限制在原52已解锁的稳定field，装备独立更早开放条件与其他原菜单尚待迁移。
- 读取原6E111十二个dword（stage高word、progress低word）及6E0F5七个MSB-first历史dword（2788D位地址），真实EXE此初始bank均为零。`readInitialDevelopment`从原LE读取，旧v1 checkpoint无扩展时不制造已开发状态。
- `OriginalGameSession`增加明确field item menu owner；研究通过原PdaDevelopmentCatalog已有26704/26862门槛计算，消费实际6CA1A创意点；制造沿用原27491/27507/27536/27541/2758B及277FB高位重复费用规则，原子消费背包/金额/历史。所有产品按原表和已研究阶段列出，首次命中优先；不再使用compat剧情/物品白名单。批量制造为Web单次等价确认，现有repeat history cap保留。
- 装备只接受实际活跃原槽及24DB4兼容/类别筛选，2006A式库存交换、24CAB计算属性/effectMask/actionId；保留第五装备字段。禁用无效物品、空槽、跨owner操作。未开放组合、商店、野外消耗品、完整原DOS菜单。菜单占有期间普通移动、对话、保存、其他事务不能抢占；关闭后继续正常地图。
- `EngineCheckpoint` v1可选development扩展，旧文件未使用功能时精确往返不新增字段；研究/制造后validate阶段/进度/历史及原教程标志，正常世界/战斗/地图load不丢host bank。属于现代自研存档，不读写DOS SM/MA，不是防作弊认证。

## 真实资源验收

`verify-field-items-155.mjs` 以实际自然基地1637帧checkpoint测试三原教程（各两个等待边界），读取原12组门槛/96产品；原CP3分配第一组1点，解锁原151/218/331，首次331花200元，原raw高位允许10个免费重复，最终331×11、money320、CP2。装备原雨伞卸下再装：属性9/8/25→8/7/25→9/8/25，原action13→1→13，原库存守恒。帧/RNG164保持。旧新checkpoint精确往返，额外5类带重新计算checksum的非法development拒绝。原Tutorial旗标正常结束后才提交。实际Chromium独立HTML导入原CHS和真实本地base存档，完成三教程、开发、制造/免费补充、卸装、保存；0 pageerror/HTTP(S)请求。浏览器采用6个绷带路径，与Node11个见证区分。

`verify-natural-supply-battle-155.mjs` 从上述合法制造存档继续真实方向输入，511→481→479→477→202，西行遭遇ORC14。未到剧情247。实际56动作/3062主扫描，7次治疗消耗331×7，剩4个，双幸存正常胜利（money19、EXP总11/每幸存5、CP4）和原结果脚本提交，1939帧202(173,24)。研究/制造bank正常继承。初次无PDA探索同样触发14；未注入战果。后续独立本地探针合法补充20绷带，真实继续至2030帧202(82,23)，原MAPW proximity ref903进入ORC13；仅验收到成功进入战斗，未结算该场或到原247/ORC2。不把遇到的第二场自然战斗误称第二场主线固定战斗。

## 回归与限制

955/955离线核心(+1)，1203静态依赖零违规，47/47固定连续战斗提交（134 phase1/18 phase11/5 phase15），145 checkpoint 11地图/23拒绝/portal通过，独立HTML构建、实际浏览器PDA通过。标准typecheck/build缺vite/client，Vitest执行权限拒绝；离线适配器不替代完整标准工具链。未重跑开场前缀及DOS/CD差分，185P/0D不是完成率。所有原存档、截图、原始资源留本地。下阶段继续原街道实际战斗及剧情247，不改原难度，不增加故事白名单。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
# BASE为Batch154自然验证器 --export-local-checkpoint 的本地输出
node tools/verify-field-items-155.mjs "$T" "$BASE" "$R/items155.json" --export-local-checkpoint
node tools/verify-natural-supply-battle-155.mjs "$T" "$R/items155.json.checkpoint" "$R/supply155.json" --export-local-checkpoint
node tools/verify-native-battle-123.mjs "$T" "$R/fixed155.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint155.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player155.html"
python tools/verify-player-field-items-155.py "$R/player155.html" "$CHS" "$BASE" "$R/browser155.json"
```

最终发布验证器重跑通过：实际ORC14胜利、研究bank跨图与战斗保持、战后checkpoint精确往返。原EXE/IDA台账185分派、401登记入口、225依赖、1313函数、394唯一归属/7未解决。浏览器三教程与实际操作通过；开场及后续ORC13未做本轮完整浏览器链。
