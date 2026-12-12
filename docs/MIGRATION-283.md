# OpenTunTown Batch283 — 战后20次地图更新只读预览

## 范围及使用
从Batch282候选版继续。实际胜利并使用原版战果演出、完成奖励及原48地图恢复后，在具有活动mask2地图行为演员的恢复等待界面新增「播放战后地图更新预览」。20个步骤在独立世界草稿上计算并经现有地图渲染器绘制，支持暂停、恢复、跳过及加速，返回原恢复画面后再按继续才推进CHNA。未更改默认战斗结算、原脚本、存档格式、随机数算法或591项合同定义（仅更新baselineBatch/playerBuild为283）。不把预览草稿提交为真实战后状态，不将其冒充完整原版复合回调。

## 原版证据及实现
本地TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。直接核对8处真实字节合同及反汇编：@341C5以ECX=20循环@2FBC1；@2FBC1依次调用2FC27/2FC46；@2FC27先11B0D镜头，再2FBCC地图演员，再11E84及战斗HUD等。@345B1清898A运行位（非战斗）；@3466D另写场景模式5BEB=2。两个寄存器不可混同；@1DBD9检查898A bit0，只有该位为1才令占地参数EDX=0。因此恢复后的地图行为不能沿用战斗禁用占地碰撞路径。2FBCC扫描AC95物理槽，mask2且D219行为非零才进入倒计数；AH非零减1，否则AH=AL并调1CFB5。无类型过滤或普通探索帧自动准备。

`MapwWorldRuntime.projectPostRestoreUpdates`要求实际恢复边界所需的悬挂脚本、RNG、镜头；逐次复制当前状态，使用已有11B0D镜头投影和受限MAPW分派，保留原剩余延迟、GF及PC。非战斗碰撞/字段GF路径，原有battleMapSweep分支不变；受限操作码门同时保护预览。无已拥有实时态的演员、跨所有权类型写入、未知指令或嵌套脚本均失败，丢弃全20步。ChnaWorldSession/OriginalGame仅在原48恢复wait提供可选预览，播放器先生成全部帧，拒绝不支持光栅结果，再使用已有独立播放控制；不提交相应地图编辑、随机消耗、音效、旗标或脚本。无活动演员时不出现新按钮。宿主显示节拍非DOS硬件时间。当前不还原2FC46实际VGA/音频/硬件刷新、真实占用全量或其他复合状态，不引入20次普通探索/世界钟/跨图扫帧代替。原281返位预览保留；本轮未单独重跑其浏览器隔离合同。

## 实际验收
- 核心编译及独立HTML构建通过；离线同步核心1250/1250（新增3项，分别覆盖20步倒计数及不进世界钟、硬格碰撞与战斗对照、后期失败及无所有权原子回滚）。架构1350导入零违规。原生注册表185分发表、401已知入口、492+778源引用、225依赖通过；51处源码行号随代码迁移，无审计状态提升。未运行完整IDA或DOSBox。
- 实际原资源场景300 ORC16胜利：沿用91的原MAPW9隔离激活，27行动/2229次战斗更新、原48奖励及恢复wait。14个保留行为演员，20次更新280次槽访问、202次延迟、78次MAPW12、114次move事件、78次GF frame事件。20实际地图RGBA，12种不同画面，0已报告光栅partial/拒绝。RNG5624不变、父脚本、队伍、时钟及源状态未改变。确认后正常@@，该场报告行与282历史同场完全一致。第一次尝试同时测场景200 ORC14，原诊断实际败北，不存在胜利48等待点；改为仅测真实胜利300，原200保留双场回归，未冒称两个胜利样本。真实测试仅MAPW12自然调度，其他操作及碰撞门由合成测试覆盖。
- 真原资源91双场重新执行，ORC14败北20行动、ORC16胜利27行动，完整报告与282逐字节一致，SHA-256 `4fc542b6b2584609d76616a3cf22d20fb14ac433663031bd79b4f033eb83f1fd`。原始自然开局123合同完整通过，10行动/828战斗帧/259回调，金钱520、RNG164、场景202(184,25)、普通帧1532、187次脚本提交。报告/检查点SHA分别 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa` / `44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`，与282一致。自然开局并未自然触发新的战后预览；非全战役通关。
- 独立HTML两次构建SHA-256 `97902ed3ebb6881a00d2722e2fb399341ccf29019565f440a10ae4d4058a4cc6` 完全相同。Chromium实际导入CHS.zip，将真实核心ORC16恢复状态及等待点作为本地测试fixture注入，浏览器重新运行真正的新核心方法而非回放预制帧；暂停中一帧RGBA哈希与离线核心一致。播放、暂停、恢复、画布点击无状态改变、跳过及加速后原地图一致，只有继续才调用确认。0页面错误、0外部网络请求。首轮像素比较用了默认legacy/native，与实际播放器enhanced/subtle偏好不同导致失败；测试改用相同显示设置后通过，未更改引擎迎合测试。非自然浏览器打完ORC16、非全部20帧逐像素对照、非DOS硬件差分。

## 阻塞及后续
标准npm typecheck/build缺vite/client (TS2688)，Vitest未安装；离线编译/断言不能替代锁定工具链。591项发行合同、393项自然冷启动合同未全量重跑；Batch280正常速度逐字浏览器问题、自然战后预览浏览器流程、原20次更新的真实状态提交与完整2FC27/2FC46、原返位GF实时整合、DOS精确时序、移动真机及缺失CD BIN音轨均未闭合。下一步优先校验真实恢复态旗标/RNG所有权和画面/时序边界，再考虑从只读投影迁移到真实事务，避免破坏已有存档兼容性。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch283-player.html
OTT_POST_RESTORE_FIXTURE=/tmp/restore283.json node tools/verify-post-restore-283.mjs <TunTown目录> post.json
python tools/verify-player-post-restore-283.py OpenTunTown-Batch283-player.html <CHS.zip> /tmp/restore283.json browser.json
node tools/verify-chna-battle-mapw-91.mjs <TunTown目录> mapw91.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> battle.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
```
原版安装文件、测试fixture及本地检查点均不随发行。验证摘要见 `docs/validation/post-restore-*-283.json`。
