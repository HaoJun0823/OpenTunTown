> 批次 04：场景交互原型和完整场景入口解析已加入，见 [MIGRATION-04.md](MIGRATION-04.md)。

# 批次 03：图形资源与可运行查看器

本 ZIP 是累积源码覆盖包，包含批次 01、02 和本次新增模块，
请在备份或 Git 分支后覆盖 OpenTunTown 原工程根目录。
不包含原版游戏素材、解包数据、IDA 数据库、光盘、node_modules。
批次 01/02 的格式结论保留历史记录；以最新格式文档为准。

## 快速体验
独立的 `OpenTunTown-resource-viewer-03.html` 可在普通现代浏览器中直接打开，
选择自己解压后的 `WSK/WSK.LSK` 和 `MAP/SMMAP.LSK`。
选择 block 11 后可切帧、循环播放、导出 PNG；也可加载 `MVE/ITEM.LSK`。
地图模式、候选组 0、网格 0 可查看完整静态街道。
无需服务器，文件由 File API 读入浏览器，无网络请求。
选中其他组后重新选择精灵颜色；未加载调色板时使用灰度。
独立查看器作为单独交付文件，不随源码 ZIP 重复打包。

## 源码
- `src/core/graphics/SpriteArchive.ts`：帧表、MT/RLE、背景索引查表、裁剪、翻转。
- `src/core/graphics/MapGraphics.ts`：8×8 tiles、6-bit VGA 调色板、网格预览。
- `src/viewer/main.ts`、`resource-viewer.html`：本地文件查看器。
- `tools/build-resource-viewer.mjs`：通过原工程 TypeScript 编译器生成单文件 HTML；
  固定无循环依赖的同步模块加载器，不引入外部库。
- `tests/graphics.test.ts`：10 个新增合成测试。
- `tools/scan-graphics.mjs`：本地真实资源扫描器。
- `docs/validation/graphics-scan-03.json`：全量验证结果。

## 复现
安装原项目依赖（npm ci），再运行：

```
npm run typecheck
npm test
node tools/build-resource-viewer.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/scan-graphics.mjs "/path/to/CHS/TunTown"
```

开发时可 npm run dev 后访问 /resource-viewer.html。
目前原项目 Vite build 仍以原游戏入口为默认，未配置多页面构建；
离线 HTML 由上述独立构建脚本生成。图形解析核心不依赖 DOM、Pixi 或 Node。

## 验证边界
原工程 typecheck 通过，41 个测试用例通过 Node test/strict assert 适配，
正式 Vitest 未运行（原 zip 内依赖平台不匹配）。
独立 HTML 构建脚本通过；Chromium 测试真实 WSK/SMMAP 文件载入、
单帧切换、循环播放、PNG 下载、静态地图显示，无 JS 异常。
本环境限制 file:// 导航，浏览器测试使用相同 HTML 内容注入页面，
未直接测试操作系统双击启动。正常本地浏览器支持此无网络单文件结构。
真实帧索引全部解码无报错，但尚未与 DOS 输出逐像素对照。
61 个地图候选组尚未通过完整结构校验，地图场景 ID 和组关系也尚未证实。
原版动画时序、FD 阴影的场景 LUT 来源、图层组合、角色碰撞尚未完成。
下一步优先解析地图组例外、叠加图层、实体位置和摄像机。
