# Batch 114：原实体选择与路径租约生命周期

基于 `aa44faf`；按函数簇推进，不增加剧情节点。所有行为改动
在通用 core 中，未增加场景、角色、剧情 ID 白名单。

## 原 EXE 证据与实现

- `@1FEC2` 按 live ID dword 从 slot0 顺序查找；`@1FA1B`
  先遍历独立 A73D/A741 表再进入地图查找，后者不是 SM 数值队伍
  表；`@20D90` 调用地图部分。miss 返回 EBX=2F8（slot190），
  调用诊断 helper 21647。新 `OriginalEntityLookup` 保留顺序、重复
  ID、零 ID、两种选择优先级及明确 miss，仍要求合法投影才能修改。
  原 1C/23/24/56 对 miss 有跳过分支；52/53 则会继续访问原列。
- `OriginalLookupScratch` 从同一原 EXE 的七个 slot190 初始 dword
  读取 position/target/screenX/offsetX/direction/prevDirection/GF。
  实际本版七项均零。621 不同原地图头最多136个实体，原加载只覆盖
  live count，所以该 scratch 不加入活动地图和普通 sweep。
  21 比较实际位置/目标 dword，55 使用实际 scratch X，并允许
  零 GF 的方向写入。未种子化不猜测；原诊断演出、52/53 scratch
  路径变更以及非零 GF 仍不支持。槽4临时隐藏态完整生命周期仍待迁移。
- 原 `@1DD7E` 扫描40个 busy bytes 后分配；未先取消的旧 descriptor
  被覆盖时并未释放旧池位。`@1F833` 清 E4D9/FAB9 并释放 busy byte，
  未同时清 F479。`@1D16C` 和 `@1E449` 则释放并清 descriptor。
  `OriginalPathLeases` 区分 active lease / detached busy slot /
  canceled stale slot；保留池占用独立于 actor 的可见性和描述符。
  新搜索统一扫描全部 busy slots，覆盖时不提前释放旧 lease。
  显式 52 初始化、live field12 编辑复用取消服务；map load 重建
  池，已验证的 battle reset 也清池。尚未保存完整500B原路径缓冲
  与原字节指针；stale descriptor 再消费或 alias 到重分配 buffer
  明确阻塞，而非假定空路径。原 39/53 直接位置设置保留描述符的
  精确副作用及相对方向序列也需要下一簇迁移。
- `@20772/20851` 招募不根据当前 path 到达与否筛选。隐藏源保留
  原 descriptor/busy，目标 F479 被清零但不释放其此前占用。
  删除到达/非隐藏及 dormant lease 白名单；支持在途或终止源，
  目标的新 follower 不继承源路径。若覆盖仍占用的旧目标 lease，
  记录为 detached，直到原 map pool 重建，不让新搜索抢占。
- `@20D74/300E8` 离队不释放 party 路径，而交换全部原列直到槽3。
  现有映射随槽交换保留在途和终止 descriptor；不再拒绝在途离队。
  完整66列 live / 25列数值仍未全部映射。
- `@1D3C7`（MAPW13 / CHNA17 共用）传输七列 behavior fields，
  不传位置、target 或路径描述符。live 源隐藏保留原 lease，
  live 目标保留自己的 lease/target/anchor；目标 delay/contact
  以 packed 低位写入。原 GF 立即更新已接入，但不同 GF 之间
  原相对游标和 descriptor remap、当前 actor PC 副作用仍待核对。

## 批量验收

- 5 个真实角色（地图200/552），使用原 CHNA 43/54 操作数，
  真实资源初始化且通过 52 生成独立的在途路径：5 次招募及
  5 次离队都保持 lease0/1。3 个真实地图检查原 scratch 初值、
  21 比较、55 方向写入；无新增可见 actor。
- 历史 lifecycle85（四人入队、跨图、离队、随行、再次招募）、
  path81 原路径脚本均通过。合成覆盖两类选择、重号/零 ID、miss、
  40槽池满、取消与覆盖、重分配 alias 拒绝、live-to-live /
  live-to-packed 传输、旧 destination lease、原状态不变性。
- 固定415组：344提交、48battle、21停止、2事件预算。
  相比113的22停止/1预算，1040/ref1540 已越过分配路径迁移，
  触及事件预算，**没有提交**。可选原 scratch seed 的同组探针
  680/ref1228 越过55，随后停在52的 scratch mutation；
  总体仍344/48/21/2。不能说所有 lookup miss 已消除。
- 正式621地图头探针仍322普通、295隐藏不适用、1合法battle、
  3停止。47固定战斗结算均通过；114 packed callbacks / 37085
  instructions 保持原固定组。715/715核心测试；953静态依赖零违规；
  185分派表/源锚点台账校验通过。
- 标准 typecheck/build 缺 vite/client；Vitest permission denied；
  核心编译与独立 player 构建成功。未运行 IDA/DOSBox；
  不声称原始函数全集或完整语义完成；未重跑112完整首战自然链。
  新增核心模块和测试按本轮函数簇覆盖；最终重建 HTML 的 Chromium 110 组合通过，pageerrors/network 均空；非完整自然首战。

## 复现

```sh
npm run build:core
node tools/verify-native-lifecycle-114.mjs "$CHS" "$R/native-lifecycle-114.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-114.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-114.json" --native-scratch
node tools/verify-chna-party-lifecycle-85.mjs "$T" "$R/party-lifecycle-114.json"
node tools/verify-chna-path-81.mjs "$T" "$R/path-114.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-114.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-114.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-114.json"
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run test:core
npm run audit:architecture
npm run build:player -- "$R/player114.html"
python tools/verify-engine-browser-110.py "$R/player114.html" /path/to/CHS.zip
```

下一优先簇：原500字节池、独立原 descriptor/共享路径游标，
原 slot190 写入路径及直接位置设置，临时 slot4 挂载/隐藏/复用。
这将解决剩余多组相同的 lookup/path 原因；不能通过伪造 actor、
跳过指令或猜测缺省目标来获得脚本通过。

最终源码两种固定415组重新执行均 exit0，结果与上述完全一致。
