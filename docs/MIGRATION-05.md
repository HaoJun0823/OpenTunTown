> 批次 06：剧情执行实验室已实现，详见 `MIGRATION-06.md`。

# 批次 05：场景连接、剧情检查器和原版字体

## 合入及体验
本 ZIP 是累计源码覆盖包，包含批次 01–04 和本次修改。
备份原工程或创建 Git 分支，覆盖 OpenTunTown 根目录。
单独交付 `OpenTunTown-scene-demo-05.html`，使用 Chrome/Edge 打开。
选择完整解压后的 `CHS/TunTown` 目录（含 15 个 CHNA*.EXE、CHAIN.DSK、
MAPA.EXE、MAPZ.EXE、SMMAP.LSK、WSK.LSK）。
不需要上传数据、运行 DOS EXE 或安装依赖。
只选之前四个文件仍可使用地图、移动和普通门口；剧情检查器需章节文件，
字体样本需 CHAIN.DSK。可选文件也可单独多选。

推荐验证：
1. 选择场景入口 6，珠宝店，按左走出门口，进入街道入口 7。
2. 再按上，返回入口 6。打开“显示原版触发区域”查看门口坐标。
3. 在剧情检查器选 CHNA1.EXE、索引 71，点击读取。
   可以看到实际鞋店对话与六个选项；此手动示例不绑定当前场景。
   点击第一分支查看 0x49FB 条件指令处的安全停止。
4. E 键或检查附近按钮查看静态 NPC 脚本引用或最近进入的脚本区域，
   不运行对话副作用。

## 本次代码
- SceneCatalog.regionWords + SceneTriggers.ts：真实触发区域与跳转目标。
- ChapterScripts.ts：章节目录、原版脚本寻址、有限指令解码、文本与选项。
- ChainFont.ts：15×16 原版字形解析。
- demo/main.ts、scene-demo.html：门口切换、区域调试层、脚本/字形检查器。
- tests/scripts.test.ts：12 个新增合成回归测试。
- tools/scan-story.mjs、docs/validation/*-05.json：真实数据复现和报告。
- docs/formats/SCENE_TRIGGERS.md、CHNA.md：汇编证据及限制。

## 本地复现
按原 lockfile 安装本机依赖后：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/scan-story.mjs "/path/to/CHS/TunTown"
```

## 验证与限制
- 全工程 typecheck 通过；61/61 单元测试使用 Node test/strict assert 适配通过。
  正式 Vitest 仍因原 ZIP 中 Rollup 原生依赖平台不匹配而未运行。
- 1495 个入口区域列表可读取，1465 个通过矩形转换；
  30 个不支持，整个列表停止启用，避免猜测区域。
- 5790 个普通跳转引用，1302 个不同目标全部可在目录中找到；
  不代表所有跳转均已逐个游玩。
- 15 个章节的 25500 个指针项通过边界检查；1469 个不同偏移做有限解析，
  274 个入口读到对白，1160 个入口遇未知指令后停止。
- 2714 个 CHAIN 字形通过文件结构验证。
- 独立 HTML 构建通过。真实 Chromium 测试原版文件夹载入、
  珠宝店 6→街道 7→珠宝店 6、六个分支预览、真实字形像素、移动及关闭自动门口；
  无 JS 异常、无网络请求。环境限制 file://，使用相同 HTML 内容注入测试。
- 原版游戏状态尚未执行：门口进入策略是锚点进入新区域，
  不等同原版 bit28、队伍 footprint 和条件调度。
  没有持久化离场时的实体变化，没有完整主角/队伍、动态 NPC、脚本副作用、战斗。
  文本的格式、颜色、变量及实际选择分支执行未完整还原。
  未完成 DOSBox 逐字节/逐像素比较。
- 发布包不包含原版游戏数据、原版字体、EXE、光盘或解包图片。

## 下一阶段
优先迁移 0x31 条件分支及状态变量访问，完成可测试的脚本 VM；
跟踪场景进入、离开时的实体状态序列化，补齐主角与队伍初始化。
以真实 NPC 对话及一个可执行的商店菜单为垂直切片，
先验证条件、选项、数值变化与存档的一致性，再扩展战斗。
