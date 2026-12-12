# OpenTunTown Batch284 — 战后返位与20次地图更新连续演出

## 范围及使用
从Batch283候选版继续。原版战果演出、奖励及原48地图恢复后，若已有有效GF返位画面，则在原两个独立预览入口之外新增「播放连续战后预览」。顺序为返位GF视图、恢复地图后的20个复合回调投影，显示各自阶段及进度。支持暂停、恢复、跳过、完整播放和加速；只有恢复界面「继续」才确认CHNA等待。无活动mask2演员时也可计算20次回调（画面可能完全相同）。
本轮只整合演出边界、画面快照及状态所有权，不把返回动画或后20步草稿提交为真实游戏状态，不改变剧情、战斗算法、存档格式、RNG算法、依赖锁或591项合同定义（仅更新baselineBatch/playerBuild）。

## 原版证据及实现
本地原TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。沿用并实际核验281/283的GF返位及20回调字节合同。原2FBC1先调用2FC27，再2FC46；2FC27依次调用11B0D镜头、2FBCC演员更新、11E84、34A99、34EC9、350B4。2FC46调用12783、2C9B4、2DB45。原341C5以ECX=20循环2FBC1，位置在原34183返位和34587恢复之后。完整VGA/HUD/音频/硬件刷新仍未还原。
- `OriginalVictorySequence.ts` 将两种已经有所有权的独立投影连接起来，验证20步数量、tick/scene/RNG链、逐帧渲染支持及RGBA尺寸；缓存独立像素副本，所有帧通过后才发布整个播放序列，拒绝后段失败时的部分演出。每个阶段保留独立的index/count。
- `ChnaWorldSession` 在原48恢复wait且无战斗所有者时，若存在有效GF返位帧则也开放20步投影；不要求必须有mask2行为演员。原20步核心保持不变。
- `player/main.ts` 在同一恢复等待点启动两阶段演出，以既有独立播放所有者绑定session/event，按实际阶段切换地图/战斗式画面标记；结束/跳过/加速恢复原恢复画面，不消耗游戏世界时钟或额外确认。新连续入口使用当前地图标记与景深偏好一次性生成画面，GF仍使用281辅助跟随镜头，其他演员冻结及重建初始GF姿态的既有局限保留。使用宿主60ms节拍，并非DOS真实时钟。

## 实际验证
- 核心编译通过；离线同步核心1255/1255，新增5项：阶段次序与索引、像素缓冲独立、缺失/损坏/后段光栅拒绝、旗标/变量/RNG链的局部所有权、已有局部副作用后嵌套脚本失败的原子回滚。合成MAPW14/22/16样本在预览内正确设置旗标42、变量17，RNG5052->5060（两次随机绘制），源世界仍不变，重复投影一致；另一合成样本第4步失败，全部副作用丢弃。上述旗标/RNG测试不是自然剧情样本。架构1356导入零违规；原生注册表185分发表、401已知入口、492+778源引用、225依赖通过，无审计状态提升。
- 实际原资源ORC40(157)、ORC37(274)胜利：沿用281诊断等级30队伍，29/25行动，实际完成原48恢复wait。GF 85/92帧，后接20/20步，共105/112帧，全部177个GF帧与同次独立GF渲染哈希相同。两个场景没有mask2活动行为演员，恢复后20帧各仅一种RGBA，镜头帧计数确实前进20。RNG分别5552/5480不变，旗标、变量、父脚本、源世界及历史事件不变。确认后完成脚本提交。独立重跑Batch283的完整JSON序列化战斗rows和GF preview元数据，与284完全一致。第一次尝试用历史摘要做全量比较，因摘要未保留rows而失败；改为真实重跑283，再将候选rows做与基线JSON相同的undefined字段省略后通过，未忽略实际状态差异。
- 原资源ORC16(300)胜利回归重跑：14个保留演员，20步、280次槽访问、202次延迟、78次MAPW12、114次位移、78次GF、12种RGBA，RNG5624不变。完整报告与已发行283的 `post-restore-updates-283.json` 逐字节一致。该场验证独立地图更新，并非有动态演员的连续GF+地图更新双阶段样本。未重跑ORC14败北诊断。
- 自然开局123合同独立重跑完整通过，10行动/828战斗帧/259回调，金钱520、RNG164、场景202(184,25)、普通帧1532、187次脚本提交。报告/检查点SHA分别 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa` / `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`，与283逐字节一致。首次并行执行在出口附近超时，独立重跑退出0。历史画面差异记录未掩盖。自然开局未触发新增连续预览。
- 独立HTML两次构建SHA-256 `cedaa7a95052b6b5d2cf01c2e6f80a852a19a74a3f0218e6f2b63e5faa88c796` 完全一致。Chromium真实导入CHS.zip，注入实际ORC40恢复状态、GF视图和等待入口，重新计算真正的20步核心投影；先故意删除一帧触发原子拒绝，再验证跨阶段自动切换、两阶段暂停画面与离线核心RGBA哈希一致、继续播放、画布点击不推进、跳过、完整自然播放结束、加速恢复地图、只有继续才确认。ORC16独立预览浏览器回归亦通过。两次0页面错误、0外部网络请求。浏览器并未自然打完两场战斗，也不是全部217帧逐像素浏览器或DOS对照。

## 阻塞及后续
标准npm typecheck/build仍缺vite/client (TS2688)，Vitest未安装；离线编译/断言不能替代锁定工具链。591项发行合同、393项自然冷启动合同、Batch280正常速度逐字浏览器问题、连续双阶段存在动态演员的真实胜利样本、自然战后浏览器流程、原返位GF与后20步真实状态提交、2FC27/2FC46其他分支、DOS精确刷新/音频时序、移动真机及缺失CD BIN音轨均未闭合。下一步考虑在可回滚事务中验证真实返回状态和原模式切换；必须先补足真实GF及脚本/RNG边界证据，不能直接用预览末帧替换正式存档。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch284-player.html
# 在独立Batch283源码目录编译core并执行原281验证脚本生成完整基线JSON
# node tools/verify-victory-return-gf-281.mjs <TunTown目录> /tmp/return283.json
OTT_RETURN_BASELINE=/tmp/return283.json OTT_SEQUENCE_FIXTURE=/tmp/sequence284.json node tools/verify-victory-sequence-284.mjs <TunTown目录> sequence.json
python tools/verify-player-victory-sequence-284.py OpenTunTown-Batch284-player.html <CHS.zip> /tmp/sequence284.json browser.json
OTT_POST_RESTORE_FIXTURE=/tmp/restore284.json node tools/verify-post-restore-283.mjs <TunTown目录> post.json
python tools/verify-player-post-restore-284.py OpenTunTown-Batch284-player.html <CHS.zip> /tmp/restore284.json post-browser.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> battle.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
```
原版安装文件、临时战斗完整报告、浏览器状态fixture及本地检查点不随发行。验证摘要见 `docs/validation/victory-sequence-*-284.json` 和 `docs/validation/victory-sequence-284.json`。
