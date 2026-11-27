# 游戏目录清单与文件生态

本文记录原始游戏目录 `I:/LocalGames/TunTown/` 的实际内容，作为重制工程的资源地图。
所有结论均来自 2026-11-25 对该目录的实测（文件树遍历、MD5、hex dump、文本解码），不是推测。

## 1. 顶层结构

```
I:/LocalGames/TunTown/
├── CHS/                    简体中文版游戏目录（工作副本，已被 IDA 分析）
├── CHT/                    繁体中文版游戏目录（原始副本）
├── TUNTOWNA.BIN / .CUE     光盘镜像 A（753 MB）
├── TUNTOWNB.BIN / .CUE     光盘镜像 B（780 MB）
├── TunTown.conf            DOSBox 0.74-3 配置（含启动链）
├── DOSBox.exe              DOSBox 0.74-3（3.7 MB）
├── DOS Game Launch.exe     .NET Framework 4.8 启动器（373 KB）
├── SDL.dll / SDL_net.dll   启动器附带的 SDL 库
├── setting.txt             简繁用语对照表（翻译线索）
├── stdout.txt              DOSBox 运行日志
├── dosbox/                 DOSBox 文档（6 个 txt）
└── docs/                   侦察报告 RECON.md
```

**总磁盘占用约 1.5 GB**（两张 BIN 镜像占 1.43 GB，游戏文件约 194 MB + 176 MB）。

## 2. CHS 与 CHT 的关系（关键结论）

对两个目录下所有同名文件做 MD5 全量比对：

| 结果 | 数量 | 文件 |
|---|---:|---|
| 同名且内容完全相同 | 28 | 包括 `TunTown.EXE`、所有 LSK/PCX/XMI/驱动 |
| 同名但内容不同 | **1** | **`CHAIN.DSK`**（简繁剧情文本） |
| 仅 CHS 有 | 13 | 全是 IDA 分析产物：`.i64` ×1、`.id0/.id1/.nam/.til` ×3 组 |
| 仅 CHT 有 | 0 | — |

**结论：引擎与语言彻底分离。** 主程序 `TunTown.EXE` 两个版本 MD5 完全一致
（`6b3f44c0abdf064257c606786e427b8d`），只有剧情文本容器 `CHAIN.DSK` 不同。
这意味着重制时一套引擎代码可同时服务简繁两种语言，i18n 只需替换文本数据。

CHS 多出的 13 个文件是本项目的逆向产物，不是游戏自带文件：
`TunTown.EXE.i64`（13.6 MB，已重命名的 IDA 数据库）、
`CHNA1/MAPA/MAPZ.EXE` 各自的 `.id0/.id1/.nam/.til`。
它们留在本地游戏目录，**不进 Git 仓库**。

## 3. 启动链（怎么跑起来的）

`TunTown.conf` 的 `[autoexec]` 段是真正的启动脚本：

```
mount c "CHS" -freesize 1024
imgmount e "TUNTOWNA.CUE" "TUNTOWNB.CUE" -t iso
c:
cd TunTown
TunTown.EXE
```

要点：
- 把 `CHS` 目录挂载为 C 盘，两张 BIN/CUE 镜像挂载为 E 盘（CDDA 音轨来源）。
- 关键配置：`machine=svga_s3`、`memsize=32`、`cycles=15000`、`sbtype=sbpro2`、
  `midi device=default`、`aspect=true`、`scaler=none`。
- 目录里的 `PLAY.BAT` 是**失效的遗留脚本**：它调用 `SM.EXE`，但游戏目录里根本没有这个文件
  （实际主程序叫 `TunTown.EXE`）。不要根据它判断启动方式。
- `DOS Game Launch.exe` 是 .NET Framework 4.8 写的图形启动器，负责拉起 DOSBox 并套用 conf，
  与游戏逻辑无关。
- `setting.txt` 是简繁用语对照表（阿貓阿狗→阿猫阿狗、開始→开始、解析度→分辨率…），
  是本作本地化术语的现成线索。

## 4. 游戏文件分类（以 CHS 为准，222 个文件 / 194.57 MB）

### 4.1 程序（*.exe，31 个）

| 文件 | 大小 | 性质 | 逆向价值 |
|---|---:|---|---|
| `TunTown.EXE` | 442,647 | 主引擎，Watcom C + DOS4GW，1,313 个函数 | **唯一核心目标** |
| `MAPA.EXE` / `MAPZ.EXE` | 378 KB / 490 KB | 地图数据壳，代码段仅 4 KB，11 个函数 | 提取数据即可 |
| `CHNA1`～`CHNAG`（15 个） | 6～76 KB | 章节脚本数据壳，各 1 个函数 | 提取数据即可 |
| `MAPW.EXE` / `MAPWA.EXE` | 63 KB / 5.8 KB | 地图编辑工具 | 非游戏逻辑 |
| `ORC.EXE` | 50 KB | 辅助工具 | 非游戏逻辑 |
| `SETSND.EXE` | 441 KB | 音效设置工具 | 非游戏逻辑 |
| `setup.exe` | 170 KB | 16 位安装程序 | 不逆 |
| `DOS4GW.EXE` | 265 KB | 32 位保护模式扩展器 | 不逆 |

`drivers/` 下另有 7 个 EXE（`DIGPLAY`、`XMIPLAY`、`SETSOUND`、`DBTEST`、
`SSTEST`、`XDIGPLAY` 等），都是 Miles AIL 的驱动测试/配置工具，不是游戏逻辑。

### 4.2 资源容器（*.LSK，60 个 / 约 167 MB）

全部是同一结构：**32 位小端偏移表 + 连续数据块**，无加密，部分块用 YJ 算法压缩。
`offsets[0] / 4` = 条目数，块 `i` = `offsets[i] .. offsets[i+1]`（末块延伸到 EOF）。

| 文件 | 大小 | 条目数 | 内容 |
|---|---:|---:|---|
| `MAP/SMMAP.LSK` | 47.8 MB | 1,524 | 地图数据（最大单文件） |
| `MVE/*.LSK`（56 个） | 合计 101.5 MB | — | 剧情动画/过场视频 |
| `WSK/WSK.LSK` | 11.9 MB | 2,786 | 字体/字形（YJ_2/YJ_3 压缩） |
| `WAV/WAV.LSK` | 8.9 MB | 581 | 数字音效 |
| `XMI/XMI.LSK` | 454 KB | 100 | MIDI 音乐 |

条目数由 `offsets[0] / 4` 实测得出。`MVE/ITEM.LSK`（195 KB，601 项）存界面图标资源；
MVE 目录还有 12 个 `S*.PCX` 单帧图。
_block 头 magic 为 `YJ_?`（`MENU.WSK` 首字节为 `59 4a 5f 32` = `YJ_2`）。

### 4.3 文本（`CHAIN.DSK` / `NAME.DSK`）

- `CHAIN.DSK`：CHS 86,850 / CHT 86,858 字节，**Big5 编码文本 + 控制码**，无压缩。
  头部 2 字节 `9a 0a` 是控制码，从第 2 字节起直接解码即得剧情词条：
  "【大米滾蛋】開發強化傘…"、"木桶小隊成立"、"尋寶北區戰" 等。
  两版前 5,431 字节完全相同，之后分叉（内容从纯文本转为二进制跳转表），
  共 59,146 个字节不同。这是简繁唯一不同的游戏文件，做 i18n 时按版本分别提取即可。
- `NAME.DSK`：仅 4 字节 `41 0d 0a 1a`，空占位文件。

### 4.4 图片（`*.PCX`，41 个）

- `DEMO/` 29 个 PCX（1.76 MB）：`H01`～`H08`、`W01`～`W07`、`WORD13`～`WORD17`、
  `MAP.PCX`、`PIG.PCX`、`SEC.PCX`、`SOON.PCX`、`ST17.PCX`、`32STA.PCX` 等，
  是开场演示/字卡/界面素材。
- `MVE/` 12 个 `S*.PCX`（过场动画单帧）。
- 标准 PCX 头：`0a 05 01 08`（版本 5、8 bpp）、`3f 01 c7 00`（尺寸 319×199）。
  **原始分辨率确认为约 320×200**，这是渲染管线里 RenderTexture 的基准分辨率。
- 注意：`PCX/` 子目录是**空的**，主程序字符串里的 `C:PCX\P0000.PCX` 路径指向的是
  LSK 解包后的目标目录，不是现成文件。

### 4.5 字体（`WSK/`，11.36 MB）

- `WSK.LSK` 11.9 MB（见上）。
- `MENU.WSK` 34.6 KB、`MENU2.WSK` 24.2 KB：独立菜单字体文件，YJ_2 块格式。

### 4.6 音乐与音效

- `XMI/m0001.xmi`（4.9 KB）：Miles XMI 格式，头部 `FORM ... XDIRINFO ... CAT ... XMID`。
- `XMI.LSK` 含 100 首 XMIDI 曲目。
- `WAV.LSK` 含 580 个数字音效。
- `drivers/` 下 24 个 `.MDI` + 10 个 `.DIG` 是 Miles AIL 的硬件驱动描述文件
  （ADLIB/SBLASTER/SBPRO/ULTRA/MPU401 等），`.RAW` 是各种音色库样例。
- **两张 BIN 镜像共 124 条 CDDA 音轨**（A 盘 55 轨、B 盘 69 轨），
  是游戏配乐的主要来源。重制时可提取转 OGG；当前计划是"登记不实现"。

### 4.7 存档（`SAVE/`）

- `MA0.SAV` 323,828 字节、`SM0.SAV` 80,429 字节。
- `MA0.SAV` 头部含 `DOMO` 标记与偏移表，是结构化二进制存档。
- `setting.txt` 明确提示"不同语言的存档互不共用"——简繁存档不兼容。

### 4.8 配置与驱动（`drivers/`、`ini/`）

- `drivers/DIG.INI`、`drivers/MDI.INI`：Miles AIL 3.03 音频配置（版本日期 1995-06-18）。
- `ini/` 下 11 个小文件（`1.dig`～`7.mdi`）：声卡预设配置。
- `drivers/*.MAK`、`*.INC`：Watcom/Borland 构建脚本与头文件，属于第三方驱动开发包残留。

## 5. 对重制的直接意义

| 目录事实 | 对 OpenTunTown 的影响 |
|---|---|
| 主程序简繁 MD5 相同，仅 CHAIN.DSK 不同 | 一套引擎 + 可替换文本 = 天然 i18n 架构 |
| 所有 LSK 同构、无加密 | 一个通用解包器即可覆盖 167 MB 资源 |
| PCX 头确认 320×200 | RenderTexture 基准分辨率确定，放大走后处理链 |
| CHAIN.DSK 是 Big5 纯文本 | 剧情提取/翻译是低难度任务，直接产出词条表 |
| 1,313 函数里约 1,185 个是 AIL/DOS4GW | 真正要逆的只有 128 个游戏函数 |
| XMI + CDDA  formats 冷门 | 音频转换放到后期，先占位 |
| PLAY.BAT 失效 | 不要用它做行为对照；用 TunTown.conf 的真实启动链 |

相关文档：[RECON.md](RECON.md)（二进制侦察）、[RE_MAP.md](RE_MAP.md)（函数语义地图）、
[formats/LSK.md](formats/LSK.md)（资源格式）、[AGENTS.md](../AGENTS.md)（协作规则）。
