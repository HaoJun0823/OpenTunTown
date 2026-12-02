# Batch 148：定时战斗嵌套脚本所有权

基线：用户提供的 Batch147 源码。继续原 EXE 通用语义迁移，不使用剧情/角色 ID 白名单。CD BIN 不要求上传。

## 原版证据和实现

- 0x70 @21221 正倒计时仍由真实战斗外层持有。@30305 OR byte [5898A],2；3030C/30312 保存 dword [52317]/[57684]；30318 写 [52317]=8（物理槽2的字节偏移）；30322 取回调引用；30328 调用 1EF71；3032E/30334 逆序恢复；30339 AND byte [5898A],FD；30343 起扫描清除仍活跃槽的 bit26，3036D 清计数。实际 EXE LE 字节和本地 IDA 元数据核对。模式字节不是整字恢复。
- OriginalInterludeSession 在显式提供的外层边界上复用计数和冻结扫描，保留推迟前缀写入；冻结成功才创建独立 CHNA VM。正常 @@ 才允许恢复。内层5C、对话均不消耗外层倒计时。未知操作和非正常返回不假装完成。
- ScriptVM 的帧恢复服务可返回 flags、variables、randomCursor，先验证后更新；原 phase15 字符串服务仍兼容。服务必须提供事务性原生内层帧，不用普通 field sweep 替代。
- MapwWorldRuntime 新增受控的 battleInterludeMapCommand/PathReached：同一 battle map draft 与路径池上进行 15 位置/有界类型、1C/56 GF、52绝对目标、53路径步、到达判断。拒绝战斗槽、自治MAPW槽、未知槽及不支持选择器。正式战斗构造仍拒绝正计数70，尚未接通这两个诊断组件。

## 原资源见证与下一阻塞

实际 CHNA1/40000 (600,1013,ORC9,40278)，scene274。显式诊断扫描银行（零flags，继承flags=0，并非真实战斗冻结状态），599次外层边界到回调。CHNAA/4162 的原始15命令成功将实体552/槽45位置写为20632。下一条 CHNAA/4174 要写类型字0x0305，现有 packed byte 投影拒绝。1F814附近原始指令写 CEF9 dword；不能静默截断为05。必须迁移独立的 live type dword 和相应分派/渲染/碰撞语义。实体546为真实ORC9敌方槽28，不能交给非战斗地图服务；内层5C、实际外层调度及继承EBX来源仍未完成。验证脚本明确断言此阻塞、未到@@不可完成以及拒绝战斗槽。非真实完整战斗、非自然剧情验收。

## 本批验收

- core TypeScript编译成功；离线严格断言适配器930/930（新增7）。
- 架构扫描1168 imports，零违规；使用全局TypeScript临时链接。
- 原EXE分派/入口台账审计通过：185项、401已登记入口、225依赖；184P/1D不变。未重新跑全量IDA导出审计。
- 真实回调前缀诊断通过，见 docs/validation/interlude-148.json。
- 独立HTML编译成功；未进行本轮全套固定战斗、存档、自然主线或浏览器回归。无 DOS 运行对照。
- 标准typecheck/build缺vite/client，npm test的vitest无执行权限。离线适配器及独立编译不替代完整Vite/Vitest。
- 不发布游戏素材、IDA导出、EXE、测试存档或node_modules。播放器仍保留正计数70的正式入口防护。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-interlude-148.mjs "$T" "$R/interlude148.json"
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player148.html"
```

优先迁移 live type dword/实际战斗actor统一列与5C帧所有权，再接真实外层调度和回调恢复。不能以诊断600计数或第一条原始命令成功登记70正式完成。
