> 批次 02 更新：原版资源和 EXE 已补齐。LSK/YJ_2 现状以 [MIGRATION-02.md](MIGRATION-02.md) 为准。下方旧结论如有冲突，视为历史记录。

# 批次 01：从反汇编转成可读 TypeScript

## 合入方式

此 ZIP 是增量覆盖包，不是完整项目。解压到 OpenTunTown 根目录，
允许覆盖 `src/core/YjDecode.ts` 与更新的文档，保留原有 package.json、
package-lock.json 和其他源码。没有原版素材、反汇编导出、`.git`、
`node_modules` 或构建产物。建议先创建分支或备份。

```
npm ci
npm run typecheck
npm test
npm run build
```

原版 zip 包里的依赖是 Windows 版本；在不同平台从锁文件重新安装。

## 落地模块

| 模块 | 原版锚点 | 进度 |
|---|---|---|
| `core/YjDecode.ts` | 0x1002C–0x10109 | 块头、直通、RLE；安全边界 |
| `core/resource/LskArchive.ts` | LSK.md §1 | 容器读取、块分流 |
| `core/resource/Yj2Decode.ts` | 0x1010E–0x1050A | 实验性，不自动启用 |
| `core/scene/EntityRecords.ts` | 0x14FC1、0x151A5 | 静态双向互证，真实地图待验证 |
| `core/time/GameClock.ts` | 0x16C51 | 百分秒进位与最大值饱和 |
| `tests/readableCore.test.ts` | 上述模块 | 18 个新合成用例 |

代码不依赖 DOS 内存地址、浏览器、Pixi 或 Node API。
仅在注释中保留原版地址用于证据回查。
安全策略：LSK 严格偏移、输出最大 64 MiB（可配置）、
截断及越界报错、未验证算法需显式开启。
不修改 Pixi 入口，不虚构剧情、战斗、地图或精灵的逻辑。
`block()` 返回零拷贝视图，调用者应把原资源视为只读；
`decode()` 返回独立输出。

## 浏览器使用示例

```ts
import { LskArchive } from './core/resource/LskArchive.js';

const response = await fetch('/local-resources/example.LSK');
if (!response.ok) throw new Error(`HTTP ${response.status}`);
const bytes = new Uint8Array(await response.arrayBuffer());
const archive = new LskArchive(bytes);

console.log('block count:', archive.count);
console.log('header:', archive.header(0));
// 仅对已实现、允许的块类型解码；实验 YJ_2 默认报错。
const data = archive.decode(0);
```

示例路径只是本地资源服务的占位，不是仓库中自带的文件。

## 证据复核

- 127 个函数并不是已证实的全部游戏函数。
  `functions_full.json` 中 0x213A0、0x23D8E、0x28307 都有游戏资源路径，
  但 `all_categorized.json` 将它们放进 `ail_internal_unreached`。
  不能把地址范围或从 AIL 根不可达的函数直接当作第三方库。
- `docs/RE_MAP.md` 的完整函数导出计数为 1312，
  `asm_full.json` 实际 1313 项（含 0x10000 的 INT3 自循环）。
  这是不同导出范围，不应强行将计数解释为相同。
- YJ_2 旧文档的“canonical Huffman/错误回调”表述与实际回拷汇编不符。
  修订见 `formats/YJ2.md`。
- 实体布局的前置表及尾部字段数修订见 `formats/ENTITY.md`。
- YJ_3 ctrl=3 的计数从 escape+2 开始（不是 +1）。

## 验证记录

2026-11-25：
- 合并原项目后使用原项目 TypeScript 执行 `tsc --noEmit`：通过。
- 正式 Vitest 未运行成功：ZIP 中 Rollup native 依赖仅适用于 Windows，
  本环境缺少 `@rollup/rollup-linux-x64-gnu`。
- 替代验证：同一组 TS 测试转译后使用 Node 22 的 `node:test` 和 strict assert 执行，
  原 10 + 新 18 = 28 个用例全部通过。
- 新增测试全部是合成数据；旧的未压缩真实字节测试也通过。
- 未运行完整 Web build、未做 DOSBox 对照，不视为可玩里程碑。

## 下一批

1. 从 IDA 提取 `off_10020` 的四项地址及真实 YJ_2 块的输入输出。
2. 固定 selector 映射并验证完整 LSK 解包。
3. 实体、地图及脚本数据格式验证；根据真实数据补全业务语义。
4. 重新按调用图、游戏字符串、全局状态筛选真正的游戏函数。
5. 先实现单地图、单角色、单对话的垂直切片，不在空白画面里编造原版玩法。
