# OpenTunTown Batch295 — 正式返位候选选择与音频事务

## 范围与设计
从已交付Batch294继续。生产代码修改限ChnaWorldSession.ts、OriginalGame.ts、player/main.ts，新增2项离线核心测试及原资源/浏览器验证器。沿用291名义计时、293的34587恢复所有权和294的20步原子事务。
- 正式presentRestore路线同时覆盖直接结算与奖励演出；保留私有候选及完整返位音频请求，不依赖可被调用者修改的公开预览。
- 正常OriginalGameSession恢复确认自动尝试合格候选；第20步等验证失败且仍拥有原等待点时，改以旧恢复基线重试20步。若已经发布状态或失去等待所有权则不重试。旧基线也失败时仍保留原兼容恢复。
- 对F9/F8请求校验轮次、归属槽位、原16位操作数及同轮GF先于MAPW的顺序。返位音频作为事件前缀，与20步事件在整个事务验证后一起发布，失败不留下部分音频。预览不发布音频，存档不重播旧请求。
- 原战后20帧演出只转移逐帧更新音频；返位音频前缀仍在事务确认时集中进入宿主队列，不冒充原版逐帧时序。未建立完整返位动画的正式播放时钟。
- 合法鼠标按键采样仅同步候选与旧基线的输入寄存器并维持所有权，不放宽其他过期状态检查。玩家界面显示候选成功/兼容回退结果。
- 存档格式1、战斗结算、原始资源、依赖锁、591项历史合同定义保持不变。候选自动选择是本批次的工程决策，仍非DOS精确复刻。

## 真实资源及原会话验证
原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`，重新核对34587复制/路径清理、34734随机数恢复及返位计时合同。
重新运行294显式候选专项：81轮返位、14个保留演员、20步恢复、RNG5624→5632→5640、金钱1010，存档与294完全相同；8帧续行及5类损坏存档拒绝均通过。
新增实际OriginalGameSession恢复确认专项：使用原场景300/ORC16及隔离接触诊断镜头，分别执行四场27行动、2229战斗帧的数值胜利。诊断挂接真实战斗对象，使用实际resumeBattle/advance/beginPostRestorePlayback入口。
- 直接结算、奖励演出、20帧更新演出：自动选择候选，最终RNG5640，金钱1010，三份检查点完全相同，且与294显式候选一致。检查点SHA-256 `1d6bd96a252593f1985b82e12e3ee8e68954e6c38e99603e01afb4a89935790f`。
- 第20步注入未知presentation效果：候选整链拒绝，回退旧基线并完成20步，RNG5624、金钱1010、0条返位音频。旧恢复检查点 `d46bf05f21f6aa907976e831b86e6d2d7887949963cea174bc6ef8c8ed2bc8df`。
- GF1057真实解码三条请求：第2轮F9 play140 loops1、第7轮F9 play138 loops1及F8 stop140，对应真实WAV资源存在。原ORC16混合样本没有自然产生这些请求，本次将真实解码的请求注入隔离候选捕获边界，验证正式事件前缀。三个成功路线按序且仅一次出队；第20步故障路线无残留音频。未在浏览器中实际打完ORC16，未实测这三条返位声音的扬声器输出或DOS时钟。
- 20帧更新演出的RGBA哈希全部与294候选投影一致；演出保留原脚本等待，完成后仅一次继续。四条路线均回载成功，回载不重播旧音频；鼠标按下/释放不会使候选过期。

## 测试、浏览器与未完成项
核心TypeScript编译通过；1294/1294离线核心测试（新增2项），原有候选拒绝及回退断言随正式选择语义更新；1360个架构导入零违规。原函数台账审计通过，两张台账各74处源码行号按实际锚点更新，原partial覆盖状态不升级，IDA完整导出仍不可用。
实际Chromium加载最终独立HTML、导入用户原CHS.zip；原标题RGBA与294一致。正式宿主诊断生成的ORC16存档通过实际文件读取、下载、重复回载和暂停稳定；候选存档RGBA与294一致。用正确重算校验值的损坏活动路径（游标越过FF）测试拒绝，当前存档和画面保持不变。页面错误0，外部网络请求0。
独立HTML两次构建逐字节一致：
`a507c5a1cd245296ad8eab094003a945131a80344f0c276658d474c3adbdeeb4`。
本轮自然首战验证执行至场景202、已观测地图帧882后因执行时限中断，未生成最终报告和检查点；不计为本轮通过，不以294历史首战成绩代替本轮验收。
正式Vite typecheck/build因缺vite/client失败（退出2），Vitest未安装（退出127）。正常速度对白遗留问题、完整返位正式逐帧音频/画面时序、591项发行合同、393项自然冷启动合同、DOS精确硬件计时、双盘CD BIN及移动真机仍未闭合。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch295-player.html
OTT_RETURN_CHECKPOINT=diagnostic.checkpoint node tools/verify-return-continuation-294.mjs <TunTown目录> diagnostic295.json
OTT_RETURN_CHECKPOINT=host.checkpoint node tools/verify-return-selection-295.mjs <TunTown目录> host295.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural295.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
```
损坏路径浏览器样本在项目目录本地生成：
```js
// node --input-type=module (stdin)
import fs from 'node:fs';
import {encodeEngineCheckpoint} from './.lsk-check/src/core/save/EngineCheckpoint.js';
const c=JSON.parse(fs.readFileSync('host.checkpoint','utf8'));
const b=c.payload.state.pathPool[0];b.cursor=b.bytes.indexOf(255)+1;
fs.writeFileSync('host.bad',encodeEngineCheckpoint(c.payload,c.source));
```
```sh
python tools/verify-player-return-checkpoint-295.py OpenTunTown-Batch295-player.html <CHS.zip> host.checkpoint host.bad browser295.json
```
报告见docs/validation/return-selection-*-295.json。本地原游戏资源、生成存档和诊断fixture不随发行包发布。下一批优先重跑自然首战、建立正式返位演出与音频时钟，再进行跨章节恢复回归。
