> 批次 05：真实门口连接和剧情只读检查器已加入，详见 `MIGRATION-05.md`。

# 批次 04：原版场景目录与交互原型

本文件为累计源码覆盖包的说明，含批次 01–03 及本次修改。
先备份工程或建立 Git 分支，再解压覆盖原 OpenTunTown 根目录。
无原版素材、解包资源、原版 EXE、IDA 文件、光盘镜像或 node_modules。
独立 HTML 在另外的交付文件中。

## 本次新增
- `core/scene/SceneCatalog.ts`：MAPA DOMO、场景入口、真实实体字段与坐标。
- `core/scene/Animation.ts`：有限 MAPZ 帧序列读取器（动作集 1/14 验证）。
- `core/scene/SceneGraphics.ts`：背景、图块、overlay、精灵层合成与静态碰撞。
- `core/graphics/MapGraphics.ts`：非单调网格索引修正。
- `src/demo/main.ts` + `scene-demo.html`：320×200 可交互场景实验室。
- `tools/build-scene-demo.mjs`：构建独立离线 HTML。
- `tools/scan-scenes.mjs`：扫描所有入口并绘制入口处静态视口。
- `tests/scene.test.ts`：8 个新增回归测试。
- `docs/formats/SCENE.md`、`SCENE_RENDER.md`：汇编锚点及限制。

## 体验
在普通 Chrome/Edge 中打开独立 HTML，选择解压后的 CHS/TunTown 文件夹
（或分别选 MAPA.EXE、MAPZ.EXE、MAP/SMMAP.LSK、WSK/WSK.LSK）。
文件只在浏览器读取，不执行 DOS EXE、不上传。
默认选入口 27（第一張地圖）；方向键或 WASD 移动，R 或按钮重置。
下拉列表切换入口，例如 6 珠寶店地圖、8 圓圈路。
可开启红色碰撞层和绿色足迹矩形。独立预览角色采用原版动作集 1/14，
不等于原版开场；初始实体并非全部经过原版脚本与动画处理。

## 复现
在原项目根目录按 lockfile 安装依赖：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/scan-graphics.mjs "/path/to/CHS/TunTown"
node tools/scan-scenes.mjs "/path/to/CHS/TunTown"
```
开发模式可在 `npm run dev` 后访问 `/scene-demo.html`。
独立构建与原入口分开，不修改原 Vite 默认入口。
旧资源查看器仍保留。

## 验证
- 原项目 tsc --noEmit 通过，49 个单元测试经 Node test/strict assert 适配运行通过；
  正式 Vitest 未运行（上传的 node_modules 原生 Rollup 依赖为 Windows）。
- 381 个 SMMAP 候选组：378 完整结构校验通过，2 空组，1 尺寸标志未解释。
- 1495 个入口全部可解析；621 个不同场景头、327 个 SMMAP 起始块。
  1490 个入口成功定位出生点并输出 320×200 静态视口；
  5 个不支持（3 个特殊网格尺寸、2 个位置偏移），不宣称 1490 个入口可完整游玩。
- 真实 Chromium 测试：文件夹选择、独立文件加载、移动、相机、
  真实 bit31 障碍阻挡、方向按钮、重置、场景切换与碰撞层，零 JS 错误、零网络请求。
  环境禁止 file:// 直接导航，使用相同独立 HTML 内容注入页面测试。
- 未完成 DOS 原版逐字节/逐像素对照、剧情、动态实体占用及精确原版移动时序。
- 扫描结果：docs/validation/*-04.json。

## 下一步
1. 实现原版主角/队伍初始化，完整跟踪 MAPZ 动画指令与动态实体状态。
2. 解析区域/事件触发表、MAPA 场景跳转、CHAIN.DSK/CHNA 脚本。
3. 先做一个真实的场景进门/出门和 NPC 对话垂直切片，保留原版地图与状态证据。
