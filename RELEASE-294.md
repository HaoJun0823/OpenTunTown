# OpenTunTown Batch294 — 返位候选恢复的20步续行与存档

## 范围与设计
从已交付Batch293继续，生产代码仅改ChnaBattleSession.ts、ChnaWorldSession.ts。沿用293验证过的34587所有权规则和291名义计时。将通过验证的候选世界经内部回调留在原48恢复等待点，独立于公开的只读预览摘要；以实际旧恢复对象的身份作为新候选的所有权基线。候选在新战斗或成功发布时失效；缺失、过期、已应用及含未处理返位音频的候选拒绝。新增显式诊断 `projectReturnRestoreContinuation` / `applyReturnRestoreContinuation`，不接受调用者提供的世界或寄存器数据。后者复用既有ScriptVM的20步事务，以候选RNG为起点，整链验证后才原子发布地图、共享寄存器及20步事件，仍由原脚本正常结束提交。20步内合法GF声音仍使用已有事件队列；返位阶段声音尚未拥有正式发布入口，因此拒绝带此类请求的候选，不静默丢弃。普通玩家确认、原无声预览和兼容回退仍选择旧正式恢复，不修改玩家按钮。现阶段仍只从原有奖励演出候选入口建立候选，未完成直接跳过战果路线的候选构建。原存档版本1、依赖锁、战斗结算和591项历史合同定义不变。

## 真原资源诊断
原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`，实际核对34587重载、复制66列、路径清理/PC+2、34734随机数恢复，以及291名义计时等原版字节合同。真实场景300/ORC16，使用与293相同的隔离接触及诊断镜头，完成27次行动、2229战斗帧。81轮返位投影继承14个mask2演员，清除1个战斗路径描述符，3个撤离演员回到地图基线，候选恢复时无忙路径，无返位音频请求。正式旧恢复仍为RNG5624，候选为5632。显式诊断选择候选后20步：280槽访问、79次MAPW指令、95次位移、77次GF绘制、20帧/10种RGBA，光栅拒绝0，最终RNG5640，镜头20，金钱1010，普通地图重新产生1个活动路径。不是将战斗路径池导入场景。候选只读投影、事务收据与实际发布的逐帧摘要、RGBA一致；修改公开投影和收据的变量、倒计数不会污染实际状态。第20步注入未知presentation效果（且第1步有声音）整链拒绝，旧世界、脚本、历史和等待不变；随后重试成功。重复候选及普通事务拒绝，原脚本结束后生成存档，未重复结算。

实际新检查点 SHA-256 `1d6bd96a252593f1985b82e12e3ee8e68954e6c38e99603e01afb4a89935790f`（43155字节）。真实OriginalGameSession文件序列化、重新加载、完整世界/脚本/画面一致；回载不重播旧声音。未回载和回载路线连续8个普通地图帧及8次再次导出逐字节一致，事件和音频队列也一致。5种损坏检查点（等待所有者、RNG、倒计数、共享变量、路径游标）拒绝。独立重跑293原恢复诊断工具，报告与293逐字节一致。此次新候选是实际资源数值诊断，不是自然到达ORC16的DOS/浏览器全流程，也不代表已完成原版逐帧返位时序。

## 单元及自然路线
新增3项离线测试，以已有恢复等待点的受控候选注入检查寄存器链、缺失/过期/有声候选拒绝、重复提交及旧正式确认隔离；真资源验证器实际调用生产候选捕获路径，不注入候选。1292/1292离线核心通过，核心TypeScript编译通过，架构1359导入零违规。两张原函数台账76处源码行号随代码调整，原函数注册表审计通过，IDA完整导出不可用，partial覆盖不升级。
真实原标题→序章→自然ORC1胜利，10行动、828帧、259回调，289正式20步恢复演出确认，金钱520、RNG164，存档回载成功。新检查点与293逐字节一致：`074cc234fd70f141635bf69604b0a19fa088377ea7e4bb2d65ec5a6d53be357b`。此路线未触发新增候选事务，作为原玩家流程回归。

## 浏览器及构建
实际Chromium加载最终HTML、导入用户原CHS.zip，原标题RGBA与历史一致。真实新候选存档和首战存档通过实际文件导入/下载、重复回载、暂停稳定；新候选画面与核心最后一帧一致，首战画面与293一致。使用正确重算校验值的损坏活动路径（游标移过FF）测试拒绝，当前存档和画面保留。无页面错误或外网请求。未注入浏览器会话，也未从浏览器实际打完ORC16。独立HTML两次构建逐字节一致：`d20c097954a7ef49776e52e9f71318ccd57fb11cf149421c9e643c45e4c1f680`。
正式Vite typecheck/build缺vite/client，Vitest未安装；不宣称正式锁定工具链或全量发行通过。原版实际硬件计时、返位有声事务、直接跳过战果候选构建、正式玩家自动选择、正常速度对白遗留问题、591项发行及393项自然冷启动合同、DOS双盘CD BIN和移动真机仍未闭合。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch294-player.html
OTT_RETURN_CHECKPOINT=candidate.checkpoint node tools/verify-return-continuation-294.mjs <TunTown目录> candidate294.json
node tools/verify-return-restore-293.mjs <TunTown目录> legacy294.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural294.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
```
浏览器复现的损坏样本生成（在项目目录）：
```js
// node --input-type=module (stdin)
import fs from 'node:fs';
import {encodeEngineCheckpoint} from './.lsk-check/src/core/save/EngineCheckpoint.js';
const c=JSON.parse(fs.readFileSync('candidate.checkpoint','utf8'));
const b=c.payload.state.pathPool[0];b.cursor=b.bytes.indexOf(255)+1;
fs.writeFileSync('candidate.bad',encodeEngineCheckpoint(c.payload,c.source));
```
```sh
python tools/verify-player-return-checkpoint-294.py OpenTunTown-Batch294-player.html <CHS.zip> candidate.checkpoint natural294.json.checkpoint candidate.bad browser294.json
```
报告见docs/validation/return-continuation-*-294.json。所有原始游戏、生成存档和诊断数据均在本地使用，不随源包发行。下一批优先建立正式候选选择与有声音频发布的所有权和安全回退；不得直接将预览状态无条件写入玩家世界。
