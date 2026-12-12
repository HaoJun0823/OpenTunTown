# OpenTunTown Batch316 — 白眉阵营回归、猫王过场及原电影帧专项核对

## 1. 范围
从Batch315真实冻结存档scene399/frame10348继续，种子SHA-256 `a5f3ac1f7d03d1facbc1005f26c8d87e87a979d1207e95008937c18a7ac5b4cb`，原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。源码基线316，播放器仍Build314。新增自然验证驱动、冻结账本、逐帧哈希和独立电影命令流审计；生产src/、原有tests/、HTML模板、依赖锁、存档格式1不变。直接接续，未重新执行此前121份自然检查点冷启动链。所有地图移动、对白、招募、电影请求与提交均通过生产接口；不注入位置、角色、旗标、物品或战果。自动输入和快速确认不等于人工正常速度游玩。

## 2. 实际自然推进
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| road | 10348 | 122 | 10558 | 265 | 55 | 5 |
| rejoin | 10558 | 513 | 10966 | 441 | 33 | 4 |
| white-brow | 10966 | 513 | 11133 | 173 | 6 | 1 |
| west | 11133 | 514 | 11300 | 173 | 6 | 2 |
| return | 11300 | 364 | 11361 | 71 | 10 | 2 |
| movie | 11361 | 154 | 11502 | 145 | 5 | 1 |

累计1268普通输入/等待调用、115条完成脚本、1154普通地图帧差，15份检查点标签（11种不同字节状态）。调用数不等于地图帧。全程无战斗、金钱1763、CP132、绷带16不变。
- 真实门户413→78→100→122。再经367→365→513，scene367(293,18)/frame10618区域357四对白、11等待；土头562原招募事务提交，正式队伍由两人变三人，实际恢复既有等级9和技能148。
- scene513区域420，10对白、144等待，记录92移除、93提交。经过原西侧门户514和364，不尝试已知历史不稳定的东线；未改变地图碰撞或条件。
- scene364实际可见指针命中actor551/slot12，点击(314,91)，ref428；72对白、30等待、998电影事件。原剧情完成actor553迅猛龙招募，白眉没有被直接加入队伍。记录93移除、94提交；scene154(130,21)/frame11502稳定导出。

## 3. 电影资源专项
`audit-natural-movie-316.mjs` 首先核对真实EXE指纹及原CHNA静态图：scene367/ref357 resolved chapter2 offset62008（39节点）；scene513/ref420 chapter4 offset7742（347节点）；scene364/ref428 chapter4 offset8672（334节点）。每一实际电影0x57请求范围都能在原图中找到。静态图不是动态全分支覆盖。
原宿主 `b.advance()` 处理实际电影请求，字段地图帧在11501保持，存档不可用。实际98个连续请求范围；两部电影归档：
| 原归档 | 总块数 | 实际请求 | 未请求间隙块 | 写入像素 | 保留像素 | 不同图像哈希数 |
|---|---:|---:|---:|---:|---:|---:|
| V0008.LSK | 367 | 342 | 25 | 2633721 | 19254279 | 262 |
| V0009.LSK | 679 | 656 | 23 | 2352289 | 39631711 | 455 |

998个实际请求（非1046个顺序块）；48个原脚本未请求的间隙块未被隐式解码。两个归档各从0开始，后续按原请求顺序增量应用，且各保持1种原DAC palette哈希。写入像素共4986010，保留像素58885990；合计63872000个索引像素位置比较，另逐帧比较768字节调色板。不同图像哈希统计不是电影时长。
- 首次自然驱动从host getter在每次推进后捕获997帧。最后V0009 index678的同次推进已结束外层CHNA并清理电影显示，getter无法再见最后一帧。明确保留`observed:false`，不伪造最后图像。
- 单独从scene364-ready真实检查点再次运行同一自然交互，临时只读包装生产`MovieArchive.applyRequested`。每个原调用只执行一次，观察实际返回的64000索引像素及768 DAC字节；没有推进额外原帧。独立参考解释器读取真实解压块，逐个处理literal/repeat/skip/end，对比全部998个实际返回帧的完整字节、写入/跳过计数和调色板。共享现有LSK/YJ2解压器，因此不是独立压缩算法验收。原方法在finally还原；无更改生产源码。
- 第998帧确由实际owner解码，written=0、skipped=64000，索引哈希`7d42d71ec5b4e8a071a09a2617d3babacde94eb82ca9f0caf523835b241ae316`；可观察到该帧而不阻止正常清理。全部98范围末尾均有实际边界记录且不可导出存档。
- 包装后的movie阶段报告及最终检查点与冻结第一次自然路线逐字节一致。两部电影原数据的SHA-256分别为`00537be685f3845dddbe4c35c6ffe57098d332f7d7d272051e36472ebb026782`、`03b55a39d664e19a3d9a86711170ba572c56e5273d1021867a35f9bb4c9a9188`。源码只含自研解释器和哈希/计数，不含原电影、图片、压缩块或调色板原值。
- 该验证证明当前宿主按实际请求范围解释电影索引帧，不证明原DOS DAC逐时钟淡入淡出、音频同步、真实播放速度或完整浏览器连续电影表现。

## 4. 最终真实存档
scene154(130,21)、frame11502、RNG6368、记录94、区域会话324；1763元、132CP、16绷带，物品124×1及155×1，装备155/218/6/6/0。
| 角色 | Lv | HP | MP |
|---|---:|---:|---:|
| 大米435 | 13 | 42/72 | 28/28 |
| 土头562 | 9 | 49/55 | 16/16 |
| 迅猛龙553 | 10 | 60/60 | 16/16 |
| 乐乐1 | 12 | 51/80 | 37/37 |
角色553实际技能4。未强行恢复其他队员HP。存档SHA-256 `996bf720ed00284579812a2153656c654157b8a1826f0d9e2d2e4b188e4cc453`；独立交付，需匹配用户提供的原版资源。

## 5. 实际回归与限制
- 完整6阶段从冻结种子独立重跑，6报告/15检查点逐字节一致。错误种子、非空输出目录、篡改检查点均实际拒绝。
- 15检查点分别两次核心回载，初始RGBA、事件及每份8普通帧逐帧导出一致，120普通帧比较。Chromium实际导入原CHS.zip，土头归队、记录93、记录94三份存档重复导入/实际下载/暂停稳定，页面错误0、外部网络请求0。浏览器未连续播放本轮998电影帧。
- 核心TypeScript编译、1321/1321离线核心测试、15/15原台账测试、实际EXE台账审计成功；架构1361导入零违规。临时本机TypeScript5.8.3（非锁定5.9.x），标准typecheck/Vite build仍缺vite/client（退出2），Vitest不可执行（127）。
- 两次独立HTML构建与Batch315/Build314逐字节一致，SHA-256 `3cf767f4dc7cdd36d9e39f337f045a64aee52bd5759b744309b48d82fc9cd960`。本轮未发现须修改生产运行时的新阻塞，不为验证器改动伪造新版播放器。
- 185原分派仍partial，完整IDA导出不可用；604项全量发行合同、393历史冷启动闭包、189历史检查点、DOS实机差分、完整自然通关、双盘BIN及移动真机仍未重新验收或完成。遗留mode1 BF59/AA01、活动快速路径及0x1F嵌套剧情所有权未新闭合。未复跑固定战斗全量。原商业资源、生成检查点、编译缓存及依赖目录不进入源码包。

## 6. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-316.mjs <TunTown目录> validation-runs/current316 <Batch315-natural-checkpoint.json>
node tools/verify-natural-current-316.mjs validation-runs/current316
node tools/audit-natural-movie-316.mjs <TunTown目录> validation-runs/current316 validation-runs/movie-owner316
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current316 reload316.json docs/validation/natural-current-continuation-316.json
npm run build:player -- OpenTunTown-Batch316-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch316-player.html <CHS.zip> validation-runs/current316 browser316.json docs/release-evidence/316/browser-index.json
```
实测报告见docs/release-evidence/316/。下一阶段从scene154/frame11502继续actor545/ref429 ORC23、原道路521/523/524、actor337碰撞、actor8000的ORC24及PDA正常研究/制造，重点检查库存上限与累计制造记录的独立语义（已有历史179修正）。
