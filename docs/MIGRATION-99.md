# Batch 99：原 MAPA 区域事件与本地安装包入口

基于 engine 1b68bc8（Batch 98）；legacy/batch84 保持冻结。
遵循原文件驱动原则，不添加场景专用剧情或分支条件。

## 原语义范围

- 已有侦察 `formats/SCENE_TRIGGERS.md`、`MIGRATION-53.md`：
  @21DDB..21E2B 原足迹 bit28 检查，@1528C..15382 原 MAPA
  区域分派；@1CE19 原类型10/11/13也会标记bit28。
  `firstRegionCell` 按完整足迹行优先选择首格，
  以原raw byte offset匹配MAPA包含边界矩形。
- 只处理有界四方向移动中通过已有碰撞检查的区域。
  保留区域原列表顺序，cameraY使用现有目标相机投影，
  CHNA引用作为region-root slot0请求（非伪造NPC）。
  仅支持末尾普通门户；使用共享原地图pack/load、
  出生点、队伍、镜头、palette和目标地图音乐参数。
  直接门户不创建虚假的CHNA请求/@@。
- `fieldRegion` 记录原场景、事件格及下一记录索引，
  事务@@提交后继续剩余区域，不重做玩家输入。
  原输入先于普通sweep，故换图后从slot0开始；
  原普通帧完成时只推进一次时钟。
  普通actor sweep中跨图的旧后继slot仍拒绝。
- 未知bit28无匹配、bit30实体交互、>=0x898直接偏移
  未知章节、门户后续源记录、未验证特殊姿态/碰撞
  继续明确停止。没有假设所有区域均兼容，未证明
  原生碰撞/输入重复/sidestep/跟随者/相机时序等价。

## 本地资源入口

`engine-player.html` / `src/player/main.ts`：
新增用户自备ZIP入口，复用既有大小、解压、CRC校验；
目录与ZIP走相同选择规则（allMovies、excludeSaves）。
不导入SM/MA存档，不内置资源，不发资源到服务端。
导入时清空旧状态并禁用入口；失败后可重新选择文件。
已有兼容入口默认参数未改变。CHT路径尚未用实物验证。
`npm run build:player -- OpenTunTown-engine-player.html`
独立构建不依赖Vite服务器，保留原启动/独立诊断区别。

## 验收

- 654/654 Node核心断言（Batch98为648）；核心TS编译通过；
  架构审计927 imports、0违规；离线独立HTML构建通过。
- 实际CHS ZIP 179747881 bytes；80个选中原文件、
  177390021 bytes、55个影片归档、0存档；
  与目录独立读取逐字节一致；原启动解码V0056第一帧。
- 原202由出生点右移，原区域序列先CHNA264/@@，
  再普通门户到201；从slot0完成原普通帧并只推进一次时钟。
  原1132左移到1133、紧接右移返回1132，原出生点及续帧通过。
  原238右移两次，由足迹右边缘命中原ref359并@@，
  不要求锚点本身进入区域。原7上移进入6，保留hidden lead。
- 原boot V0056 95帧/128次推进，仍在原ref2 opcode 0x50
  停止；5个独立房间各30帧；原82 MAPW自然触发ORC20，
  实际败北、@@及第二普通帧续演。均非自然开场战役。
- 标准npm typecheck/build缺vite/client；npm test缺可执行
  Vitest。未宣称完整Vite/Vitest测试通过。未重跑所有历史
  审计/4924操作流程。本轮无IDA或DOSBox原机对照；
  证据来自仓库现有逆向记录与实际CHS原字节。

## 后续

原title 0x50及相关呈现、菜单和原ref1/500新游戏；
直接交互/未迁移region分支、完整GF与输入/时钟、
战斗呈现/技能道具、音频设备及世界快照。
CUE仅为光盘索引，未提供对应BIN，未验证CD音轨/内容。
未实现完整通关，不应把本轮标记为完整Alpha。

## 浏览器执行补充
Chromium headless + Playwright 以 set_content 注入独立构建的原HTML，
真实文件选择器先拒绝损坏ZIP再成功导入CHS.zip，
实际按钮完成202→201/续帧、1132↔1133及开场连续播放至0x50。
0 pageerror、0 HTTP/HTTPS请求。该测试不等同于本地file://导航
或全部浏览器兼容验证；复现工具 `tools/verify-engine-browser-99.py`
需安装Python Playwright和Chromium（CHROMIUM_PATH可覆盖）。
