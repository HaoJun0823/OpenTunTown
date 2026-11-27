> V0.34：opcode33实际为普通物品交换（失败跳转），34为独立记录操作；已纠正旧实现，首战链与旧V3仍通过验证。区域、NPC和调查脚本共用事件执行模块。见 `MIGRATION-34.md` / `CAMPAIGN_EVENTS_V34.md`。

> 批次 07：真实 NPC 场景脚本已部分执行，见 `MIGRATION-07.md`。

# 批次 06：执行原版剧情字节码

累计源码覆盖包（含批次 01–05）。请备份工程或建立 Git 分支后覆盖根目录。
不含原版资源、DOS EXE、字体、光盘、解包图像或依赖。

## 快速体验
打开另行交付的 `OpenTunTown-scene-demo-06.html`，选择完整解压的 CHS/TunTown。
页面下方“剧情执行实验室”点击“运行鞋店示例 · 1/71”，两次继续进入菜单。
默认实验余额 1000；选择皮鞋，继续两段对白至 @@，余额 550、独立记录 ID 39。
输入不同实验初始余额并重置，可验证失败分支；也可以执行上方手动选择的章节与索引。
重置实验状态不修改原版存档。取消本轮、切换场景会放弃未提交草稿。
原地图、门口、只读脚本检查器仍然保留；E 键仍是静态脚本检查，不自动执行。
鞋店示例不是与当前地图 NPC 已确认绑定的游戏事件。

## 新增文件
- `src/core/script/ScriptVM.ts`：执行、暂停、选择、状态与追踪。
- `src/core/script/JournalCatalog.ts`：MAPZ 独立记录文字目录。
- `src/demo/ScriptLab.ts`：隔离实验宿主。
- `tests/scriptVM.test.ts`：16 个新增合成单元测试。
- `tools/verify-shop-vm.mjs`：17 个真实脚本分支案例。
- `tools/scan-vm.mjs`：全章节固定策略执行覆盖扫描。
- `docs/formats/SCRIPT_VM.md`：汇编依据与实现边界。
- `docs/validation/*-06.json`：实际脚本、扫描、浏览器测试结果。

## 本地复现
在原工程根目录 npm ci 后：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
node tools/scan-vm.mjs "/path/to/CHS/TunTown"
```
独立 HTML 构建脚本优先使用项目的 TypeScript，
无项目依赖时可使用 PATH 中的 tsc 或 TSC 环境变量指定的编译器。

## 验证
- 严格编译累计迁移模块（含场景/资源查看器）及原始/新增测试通过。
- 77/77 测试使用 Node test + strict assert 适配器通过；正式 Vitest 和原项目 Vite
  完整构建未执行，当前只验证独立 HTML 和迁移源代码，并非原项目整体验收。
- 17 个真实脚本交易案例全部通过；15 章节均可读。
- 1469 个不同脚本入口在固定实验策略下，348 个正常结束，1121 个停止。
- Chromium 实测原版文件夹、菜单、两次购买、余额不足、取消、草稿回滚、
  场景 6→7→6，零 JS 错误，零网络请求。使用独立 HTML 内容注入，
  未直接验证 file:// 双击启动；未对照 DOS 原版运行内存。
- 仍未完成场景与 VM 状态联动、真实 NPC 交谈触发、原版主角/队伍初始化、
  角色动画 opcode 1C、其它剧情/战斗/存档系统。

## 下一阶段
根据覆盖扫描，先还原 1C、15（实体动作/状态相关）及 2A、41。
然后接入实体运行时状态和真实 NPC 脚本调度，验证场景内可执行对白。
