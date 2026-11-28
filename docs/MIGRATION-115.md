# Batch 115：原共享路径缓冲池与临时槽生命周期

基于 `ea90272`；专项 A 继续，不按剧情增加特例。没有把 185 指令表项或
192 已知入口地址当成独立函数数；语义矩阵受影响条目仍为 P。

## 原证据与实际核心改动

- `@1DD7E..1DDFD` 先扫 40 个 busy byte，再为分配槽写 F479 AH=slot+1，
  以 500 字节为步长找到路径缓冲（67AE9），6C939 保存每槽相对游标。
  `@1D10F..1D28F` 从共享游标读方向（8/2/4/6），跳过 00；仅合并紧邻的
  正交方向；碰撞成功才保存新游标。FF 由单独调用消费，清 busy 与 F479。
  `@1F833` 只清 busy/行为PC/目标，留下 F479。再次分配时旧 descriptor
  可能继续读同一槽新内容，也可能清掉新持有者的 busy。
  `OriginalPathPool.ts` 以实际 500 字节和共享 cursor 为执行依据；
  `OriginalMarkedPath.ts` 直接提供缩短之后的零字节/方向/FF，
  不从已分组绝对步反向猜测字节。旧 `LeadPath` 只保留诊断计划投影。
  `OriginalPathLeases.ts` 为兼容诊断辅助，非 runtime 分配依据。
  池按需保存缓冲，不分配未访问的 500B；失效搜索后的残余原字节
  尚未确认，读取时明确停止。限制为解码网格和已知方向，不模拟任意DOS内存。
- `@1F774`、`@205AD` 的位置写入不释放 F479。
  39/53 到达判断、3B 显式位置写入保留未消费 FF 与 busy；
  普通步进消费 FF/取消才释放。`@20CBB/2049B` 在全满时不调用
  1DCF6，直接写位置，取消后的目标/PC不被重新赋值。对 live field12
  取消之后的同槽重分配，实际支持共享读/释放，不再阻止 stale alias。
  @1D25F 行为PC减2在碰撞之前；脚本步进也更新已投影PC。
- `@20546` 隐藏 slot4，不清 AC99/BC49/FAC9/F479；
  `@2FFC3` 覆盖 slot4 并清 descriptor，不释放旧 busy。
  `chnaRestoredLead` 保留在途/到达/无路径三类隐藏投影至覆盖/地图加载；
  @@ 不再人为清除；39/3A/3B 和 52/53 能访问已绑定隐藏槽。
  仍未迁移全部独立 lead 屏幕坐标复制、GF游标、66列live状态；
  0x3B 原独立坐标副作用未完全建模。原 map load (150CD) 和
  battle reset (2FD01) 清 busy，而不是整个缓冲内容；新池保留已知字节。
- `OriginalScratchPath.ts` 扩展实际 slot190 初始列，从原 EXE 读取
  16个 dword（本版均0）；确认 GF/type/footprint 均0。53 的零占地
  相对步进及原坐标/目标/方向/PC/descriptor，52 的合法已解码起点
  与池满直接位置设置，可操作同一个真实路径池。没有加入额外可见 actor。
  初始 raw position=0 并非解码地图中的格地址；原搜索包含
  unsigned subtract/divide 和原 map 内存访问。未确定实际DOS
  内存布局时不可把这个起点替换为主角/其他格，或假定寻路失败。
  所以真实初始空闲池的 scratch search 显式拒绝，已归并 14 个固定组
  的此类停止。16列不等于66列全部，21647诊断路径也仍待迁移。

## 验收（本轮实际）

- 新工具 `verify-path-pool-115.mjs` 从621个真实不同地图头出生点
  各生成一个附近1x1探针（允许阻挡起点），以原规划器产生的真实
  字节方向序列驱动新解释器；621/621 重放到目标且分组步与原投影一致。
  共1248步，其中615个正交合并。该组未遇到零化shortcut，另有合成
  detour向量验证零字节和终止符。不是 DOS 独立差分。
- 3 个原资源地图（200/552/680）使用原16列初始化，显式合成40
  槽满测试上下文：52全满分支直接设置合法位置；释放槽3后同一
  scratch可52搜索/53步进、21比较且保留未消费FF；原 actor 数不变。
  原始零位置有空闲槽时明确拒绝。此为独立诊断，不宣称自然可达。
- 724/724 核心测试（+9）；增加共享原游标、零 gap、FF、碰撞/边界、
  重分配读/释放、保留 map-load 缓冲、scratch池满/有效起点测试。
  既有 path81、party85、native-lifecycle114、packed83 通过。
- 最终固定415组（保留无 scratch 种子与明确原 scratch 种子两种
  测试策略）均344提交、48战斗、21停止、2预算；正式621头探针
  322普通、295隐藏不适用、1合法战斗、3停止。47固定战斗结算
  全通过，附加3 direct/2 growth/2 mixed通过。无新剧情。
- 963条架构依赖零违规、185分派原地址及源码锚点校验通过。
  核心编译及独立播放器构建成功。标准 typecheck/build 缺
  vite/client；Vitest permission denied。未运行IDA/DOSBox，
  未重跑完整自然首战112。

## 复现

```sh
npm run build:core
node tools/verify-path-pool-115.mjs "$CHS" "$R/path-pool-115.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-final-115.json"
node tools/verify-chna-world-97.mjs "$T" "$R/scratch-final-115.json" --native-scratch
node tools/verify-chna-path-81.mjs "$T" "$R/path-115.json"
node tools/verify-chna-party-lifecycle-85.mjs "$T" "$R/party-lifecycle-115.json"
node tools/verify-native-lifecycle-114.mjs "$CHS" "$R/native-lifecycle-115.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-final-115.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-115.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-115.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player115.html"
python tools/verify-engine-browser-110.py "$R/player115.html" /path/to/CHS.zip
```

## 后续

路径池读写迁移已有共用基础，但14个固定组现阻塞在未经证明的
原raw origin内存语义。下一步应核查原 `@1DCF6` 原图内存装载边界、
slot190初始/跨图原列及诊断模式，而非给缺失actor伪造有效起点。
并行推进不依赖该不安全地址的原实体/GF占地以及已明确的纯VM缺失指令。

最终 HTML 的 Chromium 110 组合通过，页面错误及外部网络请求均为0；不是完整首战浏览器回归。
