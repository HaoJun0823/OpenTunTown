# OpenTunTown Batch290 — 返位复合回调与共享路径池

## 范围及设计
基于 Batch289。生产改动限于 MapwWorldRuntime、ChnaBattleSession、player/main；新增4项离线核心测试和3个专项验证器。原版 EXE SHA-256：`1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。依据原版 2FCB3、2FD01、2FD2F、2FE7D、2FE8F、2FEA4、2FEB9、2FEE0 字节合同，构建只读的返位复合投影：
- 初始化共享40槽路径池及路径载体/目标描述符，保持已释放缓冲残余数据。
- 按原返位注册次序重建寻路字节，处理逐格移动、FF释放及GF绘制。
- 每轮先移动返位角色、更新镜头，再执行既有2FBCC地图行为子集，最后检查全池忙标志。其他演员仍有路径时可以继续更新。最终坐标写入不增加回调。
- 对非重映射直接GF流，缺少FD时使用真实地图初始化WSK及几何数据；不放宽未知GF副作用。
- 检测路径/演员别名和不支持的事件，拒绝不完整复合结果，保留独立GF阶段及原因。场景有保留演员才尝试复合投影。
- 复合状态、RNG与副作用不写回正式世界，使用既有预览跟随镜头；不改变战斗结算、存档格式1、原版资源、依赖锁及591项历史合同定义。

原版2FEA9使用0x4b0（1200）硬件计时阈值。目前未迁移此计时器，也未完整移植2FBC1显示/音频时序。501轮为现代安全上限，超过即拒绝，不把它冒充原版1200计时单位。跨角色动态占用、GF副作用和完整战斗场景绘制仍有边界。

## 真实资源混合投影
场景300/ORC16，调整诊断镜头至(0,0)，预先执行5次真实行为更新。三个撤离角色槽27/28/29，id438，直接GF231。路径42+83+31=156格。14个保留行为演员；83次返位与复合循环、1162槽访问、320 MAPW指令、432次地图位移、309次GF绘制、RNG5148不变。渲染85帧，73种不同RGBA；与同一返位姿态但保留演员冻结的投影相比81帧不同。所有核心光栅分支受支持，重复投影确定、原状态不变。独立编译的289对直接GF初始化拒绝“Explicit animation has no WSK resource”。此处是原资源隔离投影，非完整自然战斗或DOS差分；其他战斗角色并未全部参与画面。

## 实际诊断胜利：发现未闭合的路径池终止问题
另用真实ORC16数值战斗、调整镜头的原接触模板完成27次行动、2229战斗帧，实际进入48恢复等待。此时保留演员的寻路持续占用池，501轮安全预算内未清空；290拒绝复合投影并保留85个独立GF阶段。数值诊断战斗没有native visual bank，实际预览图像帧数为0，不能计为完整混合胜利演出成功。源状态不变，原剧情提交通过，金钱1010、RNG5624。首次验证器因重复变量声明失败，仅修复验证器后重新运行成功；此处成功是验证了安全回退，不是复合演出成功。后续须优先核实原版计时退出分支。

## 单元测试、自然首战及浏览器
新增4项离线测试：共享池延长循环（返位结束后其他演员继续3轮）、晚期MAPW17拒绝且回滚、GF阶段绑定不符拒绝、旧路径/目标描述符清零。初次合成断言将marked寻路的移动步数和拒绝消息预设错误；根据实际路径/既有调度守卫修正预期，没有为匹配预期而改生产代码。最终1277/1277通过；核心编译通过，1359导入零架构违规；原函数台账审计通过，IDA完整导出仍不可用，不升级partial覆盖声明。

自然原标题→序章→ORC1首战胜利，10次行动、828战斗帧、259回调，使用289正式战后20步演出确认，220槽访问、46次MAPW、51次位移；金钱520、RNG164，存档回载成功。与289正式首战检查点逐字节一致：
`074cc234fd70f141635bf69604b0a19fa088377ea7e4bb2d65ec5a6d53be357b`。
该自然路线未触发本轮混合返位，不能算作新机制自然验收。

实际Chromium分别加载289及290独立HTML，导入用户真实CHS.zip及本轮自然首战检查点。原标题、回载RGBA、实际文件下载及重复导入一致，暂停画面稳定，页面错误0、外部网络请求0。未验证混合返位演出在浏览器中的完整播放。

## 构建及限制
独立HTML两次构建逐字节一致：
`767dc04a2d05608e779cf14d8d312678f6a07d45c7ead7d8c587c0c422f1d3f6`。
正式Vite typecheck/build缺vite/client，Vitest未安装；不能将离线测试视为标准工具链全量通过。未重跑591项发行合同、393项自然冷启动合同。原版硬件超时、返位副作用、正常速度对白遗留问题、DOS双盘CD BIN及移动真机验收未完成。源ZIP不含原版游戏资源、诊断fixture或存档。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch290-player.html
node tools/verify-return-compound-290.mjs <TunTown目录> compound290.json <独立编译289/.lsk-check/src/core/scene/MapwWorldRuntime.js>
node tools/verify-return-compound-victory-290.mjs <TunTown目录> victory290.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural290.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
python tools/verify-player-checkpoint-290.py <Batch289-player.html> <Batch290-player.html> <CHS.zip> natural290.json.checkpoint browser290.json
```
专项报告位于docs/validation/return-compound-*-290.json。下一轮优先核对硬件计时及返位循环退出条件，随后处理副作用事务与状态提交；不在缺乏证据时直接写回推演状态。
