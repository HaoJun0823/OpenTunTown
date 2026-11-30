# OpenTunTown

大宇资讯 1998 年 DOS 游戏《阿猫阿狗》(TunTown) 的现代 Web 重制项目。

> 状态：**侦察阶段**。工程骨架已就绪，游戏逻辑尚未实现。

## 项目原则

- **数据重制，不是 1:1 复刻**：解包原素材，规则用 IDA 逆语义后以 TypeScript 重写；UI、分辨率、多语言、画质增强全部现代化。
- **只发布工具与代码**：游戏素材受大宇资讯版权保护，仓库不含任何原游戏文件；用户须自备正版素材。详见 [LICENSE](LICENSE) 与 [AGENTS.md](AGENTS.md)。

## 许可证

本项目自研代码与工具采用 **GNU General Public License v3.0（GPL-3.0）**，详见 [LICENSE](LICENSE)。

该许可证仅覆盖本项目自研部分，不覆盖原游戏的程序、美术、文字、音频等资产——那些文件受大宇资讯版权保护，仓库不含也不分发任何原游戏文件，用户须自行从合法渠道取得。
- **机器可验证**：规则层用单元测试固化语义，画面用原版录屏对照。

## 技术栈（当前选型）

| 层 | 选型 |
|---|---|
| 语言 | TypeScript（朴素 class / interface，贴近 Java OOP） |
| 渲染 | Pixi.js v8（WebGL2，预留 WebGPU） |
| UI | HTML/CSS 覆盖层（对话框、菜单直接写 DOM，便于 i18n） |
| 构建 / 测试 | Vite + Vitest |
| 逆向 | IDA Pro + ida-pro-mcp（headless） |
| 离线工具 | Python |

画质增强方案（FSR 等）仍在讨论中，见 [docs/DECISIONS.md](docs/DECISIONS.md)。

## 目录

```
docs/        侦察报告、架构契约、技术决策、踩坑记录
tools/       Python 解包/取证工具（离线运行，只读原素材）
src/core/    纯 TS 游戏规则层（无 DOM / Pixi 依赖）
src/render/  Pixi.js 渲染层
src/ui/      HTML/CSS 界面层
src/platform/ 输入 / 音频 / 存档适配
tests/       单元测试
public/      自研静态资源（不含游戏素材）
```

## 快速开始

```bash
npm install
npm run typecheck
npm test
npm run dev      # 启动开发服务器
```

## 文档索引

- [AGENTS.md](AGENTS.md) — AI 协作规则（改代码前必读）
- [docs/RECON.md](docs/RECON.md) — 二进制侦察报告
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — 分层架构契约
- [docs/DECISIONS.md](docs/DECISIONS.md) — 技术栈决策记录
- [docs/bringup.md](docs/bringup.md) — 问题日志
