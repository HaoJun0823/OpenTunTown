> V0.34：opcode33实际为普通物品交换（失败跳转），34为独立记录操作；已纠正旧实现，首战链与旧V3仍通过验证。区域、NPC和调查脚本共用事件执行模块。见 `MIGRATION-34.md` / `CAMPAIGN_EVENTS_V34.md`。

> 批次08：原版存档读取、Web存档和区域脚本已部分接入，见 `MIGRATION-08.md`。

# 批次 07：真实 NPC 脚本与实体运行时

## 合入及体验
本 ZIP 为批次 01–07 累计源码覆盖包。请备份或新建 Git 分支后覆盖原工程根目录。
单独交付 OpenTunTown-scene-demo-07.html，用 Chrome/Edge 打开，
选择完整解压 CHS/TunTown 目录。无须网络、服务器、执行 DOS EXE。

1. 选择入口 309（瑞得的家），画面获得焦点后按 E，
   或点击“执行附近对白”。真实 entity8 的脚本引用473启动 CHNA4 index73。
   展开“场景运行时记录”查看 field16 临时变化；继续三段对白提交两个事件标志。
   点击“取消本轮”可放弃未完成状态。
2. 选择入口484（鬼屋走廊），按 E，脚本118把 entity14 的 field08 从16改为3。
   切换至487可见相同修改；这是共享场景头的状态，不是硬编码入口关系。
   “重置金钱与场景状态”清除实验状态与所有编辑。
3. 默认播放可解码 NPC 动画，关闭复选框可比较静态图像。
   原有门口切换、移动、只读剧情检查器、手动鞋店示例保留。

## 新增实现
- SceneWorld.ts：按原场景头保存 sparse 实体草稿与持久的内存编辑。
- SceneCatalog.ts：第三指针表选择器、共享头查找。
- Animation.ts：FE、FD、EFFF/FFFF 图形序列及 loopStart，支持真实 NPC 原版帧序列。
- ChapterScripts/ScriptVM：新增 0A/15/1C/29 场景状态子集、2A/2B 音频配置状态、41 等待事件。
- ScriptLab / demo：E 键真实脚本绑定，动画预览，字段差异查看与事务提交/撤销。
- tests/sceneRuntime.test.ts：11 个新增测试。
- tools/scan-scene-scripts.mjs、verify-scene-vm.mjs：原版资源扫描与真实场景案例。

## 验证
- 全部迁移模块、原始/新增测试通过严格 TypeScript 编译。
- 88/88 Node test + strict assert 适配测试通过；未运行正式 Vitest 或原 Vite 完整构建。
- 621 个不同场景头，2985 个非零 NPC/物体实体记录（排除前5队伍槽）。
- 1149 个具备非零动作且四方向符合的记录中，
  906 个图形序列及其 WSK 帧通过验证；243 个尚未支持。
- 424 个可筛选的初始实体脚本引用：9 空脚本、221 正常结束、194 停止。
  其中191 个正常结束且有对白，148 个正常结束并执行了可跟踪的场景/玩家动作更新。
  此处使用每个头的一个代表入口、固定初始状态和首选项，手动确认等待；
  不代表所有任务、条件分支或游戏流程已完成。
- 无场景上下文的旧脚本扫描仍为 348/1469 正常结束。
  角色指令需要真实场景；不为了提高覆盖率而伪造角色上下文。
- 真实场景案例断言通过，17 个原鞋店脚本分支回归全部通过。
- Chromium 实测瑞得对话、动作画面变化、取消、提交、场景别名共享状态、
  重置、6→7→6 门口、鞋店交易；零 JS 错误、零网络请求。
  测试使用交付 HTML 内容注入（未直接验证系统 file:// 启动）。
- 未做 DOS 原版运行内存或逐像素对照。原版游戏数据均未打包。
  仍缺正式主角队伍、AI、动态碰撞、完整动画指令、音频播放、原版存档、
  以及 194 个停止引用中的未知指令或参数。内存状态刷新页面即清除。

## 本地复现
在原工程根目录安装依赖后运行：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-scene-vm.mjs "/path/to/CHS/TunTown"
node tools/scan-scene-scripts.mjs "/path/to/CHS/TunTown"
node tools/scan-vm.mjs "/path/to/CHS/TunTown"
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
```
详见 docs/formats/SCENE_RUNTIME.md 及 docs/validation/*-07.json。

## 下一阶段
优先处理真实场景扫描中 27 等未实现的剧情分支，
进一步研究原版队伍初始化、场景事件调度和存档读写。
将 MAPZ 普通物品描述与原版库存、装备关联，再逐步进入战斗逻辑。
