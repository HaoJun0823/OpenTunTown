> 批次 05：CHAIN.DSK 已证实为位图字体；CHNA 剧情 VM 的 119 项跳转表、MAPA 区域格式见 `formats/CHNA.md` 和 `formats/SCENE_TRIGGERS.md`。

> 批次 02 更新：原版资源和 EXE 已补齐。LSK/YJ_2 现状以 [MIGRATION-02.md](MIGRATION-02.md) 为准。下方旧结论如有冲突，视为历史记录。

# TunTown.EXE 函数语义地图

生成日期：2026-11-24
方法：ida-pro-mcp headless（Hex-Rays），批量导出全部 1,312 函数的伪代码 + 调用关系 + 字符串 + 常量
证据存放：`.analysis/raw/`（本地忽略，不入库）
命名置信度：`确定`（调试字符串/唯一语义）/ `高`（调用图+行为一致）/ `中`（推测，待验证）/ `低`（仅模式）

---

## 0. 最重要的结构发现（待复核）

> **迁移批次 01 更正**：以下地址区段分类仅能作为初筛，不能作为已确认的库边界。
> 实际导出中，`0x213A0`、`0x23D8E`、`0x28307` 均被归入 `ail_internal_unreached`，
> 但分别有 `C:MVE\\V0001.LSK`、`C:MVE\\ITEM.LSK`、`C:WSK\\WSK.LSK` 的资源字符串，
> 而且均调用游戏的解压器。因此地址大于 `0x16CFF` 不代表第三方代码。
> 127 个函数是第一批候选，不是已确认的完整游戏函数总数。详见 `MIGRATION-01.md`。

`TunTown.EXE` 的 1,312 个函数**不是同一性质的代码**，实际由三部分拼接：

| 区段 | 函数数 | 性质 | 重制价值 |
|---|---:|---|---|
| `0x10000–0x16cff` | **127** | 游戏本体逻辑（入口、状态机、资源装载、渲染、音频封装、输入） | **核心，必须逐个搞清** |
| `0x16d63–0x3e4b1` | **968** | 静态链接的 **AIL 3.x 音频库**（ Miles Audio Interface Library），含完整 API | 不需要重实现；用 Web Audio 替代。98 个 API 入口可按调试字符串精确命名 |
| `0x3e4b2–0x42d3f` | **217** | AIL 库的后续部分 + DOS4GW/DPMI 运行时 | 同上 |

**修订结论**：先处理已识别的 127 个候选函数；其余函数必须按字符串、调用关系、全局变量和行为重新筛查。
已确认的 AIL API 可以由 Web Audio 替代，但 `ail_internal_unreached` 标签不证明库归属。

调用图验证：游戏函数 → AIL/库 201 条边；AIL/库 → 游戏函数 232 条边（多为回调注册），符合"游戏调用库、库回调游戏"的边界。

---

## 1. 资源解压器（`0x1002C`，静态结构已梳理，YJ_2 待对照）

### `sub_1002C` = `resource_decompress` — 确定

**签名**：`__fastcall resource_decompress(YJBlock *src, char *dst)`
**证据**：magic `0x325F4A59`（`YJ_2`）出现在 `0x1564f` 等 4 处；调用者 5 个（`sub_1562C`/`sub_15936`/`sub_213A0`/`sub_23D8E`/`sub_28307`）；块头字段与真实 LSK 字节吻合。

块头（12 字节）：
```c
magic[4] = "YJ_?";      // 第 4 字节为算法版本
u32 decompressed_size;  // +4
u32 compressed_size;    // +8
u8  payload[];          // +12
```

三种路径：

1. **`decompressed_size < compressed_size`（未压缩）**：`qmemcpy(dst, src+12, decompressed_size)`，直接返回。
2. **`YJ_3`（`src[3]=='3'`，简单 RLE）**（`0x1008a–0x100ac`）：
   - `src[12]` 是填充字节 `v6`；
   - 循环：先逐字节复制直到遇到 `v6`（literal run）；随后读控制字节 `i = p[1]`：
     - `i==0` → 结束
     - `i==1` → 输出 1 个 `v6`，`p += 2`
     - `i==2` → 4 字节计数（`*(u32*)(p+2)`）+ 1 字节填充（`p[6]`），`p += 7`
     - `i==3` → 2 字节计数（`*(u16*)(p+2)`）+ 1 字节填充（`p[4]`），`p += 5`
     - `i>=4` → 计数=`i`，填充=`p[2]`，`p += 3`
   - 重复输出：`memset32(dst, fill, count>>2)` + `memset(dst, count&3)`。
3. **`YJ_2`（Huffman + 历史窗口回拷）**（`0x1010E–0x1050A`）：
   - 七组控制参数表（字节/word）由一个 u32 控制字确定各组读入项数。
   - 之后是组数、控制字节及显式叶子符号，组成二叉树（内部节点连续编号）。
   - 原版建立 8-bit 快速查找表，码流按小端 dword 装载、从高位读。
   - 每轮先输出 Huffman 字面量，然后在尚未达到 raw_size 时由 `off_10020[selector]` 选择回拷计数模式。
   - 回拷长度和距离由后续表及位流确定；`0x103F5–0x1050A` 执行历史窗口复制。
   - `off_10020` 四项的真实内容、完整真实块及原版输出未包含在此次压缩包中；
     `src/core/resource/Yj2Decode.ts` 只作为显式开启的实验实现。

辅助函数：
- `sub_10518` / `sub_10538`（`0x10518`/`0x10538`，31/33 字节）：位流读取器，全局位缓冲 + 移位，F5 显示为空函数但常量 `0x3` 暴露其按 3 bit 分组读取。
- `nullsub_1@0x15f86`：分配器钩子（a2==NULL 时用于申请目标缓冲）。

### 装载入口

| 地址 | 语义名 | 职责 | 置信度 |
|---|---|---|---|
| `0x1562C` | `resource_load_current` | 读 `dword_55BEF` 当前块，按 magic 决定解压还是 memcpy | 确定 |
| `0x15936` | `resource_load_smmap` | 加载 `C:MAP\SMMAP.LSK`（字符串偏移 `aMapSmmapLsk+1`）后解压 | 高 |
| `0x213A0` | `resource_load_v0001` | `C:MVE\V0001.LSK` | 高 |
| `0x23D8E` | `resource_load_item` | `C:MVE\ITEM.LSK` | 高 |
| `0x28307` | `resource_load_wsk` | `C:WSK\WSK.LSK` | 高 |
| `0x15627` | `format_time_and_load` | 先 `sub_15683` 格式化时间字符串，再 `resource_load_current` | 中 |
| `0x15683` | `format_time_4digit` | 把毫秒数格式化为 4 位十进制 ASCII（`a2[7..10]`） | 确定 |

---

## 2. 音频封装层（`0x10559–0x10d10`）

这一层是游戏对 AIL 的薄封装，全部带 `if (!byte_5176D)` / `if (!byte_5176C)` 守卫（分别表示 MDI/DIG 是否禁用）。AIL API 名来自 `ail_names.json`，调用链一一对应。

| 地址 | 语义名 | 调用的 AIL API / 证据 | 置信度 |
|---|---|---|---|
| `0x10559` | `audio_init` | `AIL_startup`, `AIL_set_preference`, `AIL_install_DIG_INI`, `AIL_install_MDI_INI`, `chdir("drivers")` | 确定 |
| `0x105E0` | `audio_shutdown` | `AIL_shutdown` | 确定 |
| `0x105EC` | `music_play` | `AIL_allocate_sequence_handle`→`AIL_init_sequence`→`AIL_start_sequence` | 确定 |
| `0x1066F` | `music_init_sequence` | `AIL_allocate_sequence_handle` + `AIL_init_sequence` | 确定 |
| `0x106AE` | `music_start_loop` | `AIL_start_sequence` + `AIL_set_sequence_loop_count` | 确定 |
| `0x106E6` | `music_end_release` | `AIL_end_sequence` + `AIL_release_sequence_handle` | 确定 |
| `0x10793` | `music_stop_current` | 同上 + `dword_51776` 状态翻转 | 高 |
| `0x10858` | `music_stop_all` | `AIL_active_sequence_count` → end/release | 确定 |
| `0x108C1` | `music_get_volume` | `AIL_sequence_volume` | 确定 |
| `0x108E7` | `audio_set_XMIDI_volume` | `AIL_set_XMIDI_master_volume` | 确定 |
| `0x10907` | `audio_get_XMIDI_volume` | `AIL_XMIDI_master_volume` | 确定 |
| `0x1092C` | `music_active_count` | `AIL_active_sequence_count` | 确定 |
| `0x10951` | `sfx_alloc` | `AIL_allocate_sample_handle` + `AIL_init_sample` 路径 | 高 |
| `0x109B4` | `sfx_set_file` | 写 `dword_6F458[handle]` / `dword_6F318[handle]` | 高 |
| `0x109CC` | `sfx_play` | `AIL_allocate_file_sample`→`AIL_set_sample_loop_count`→`AIL_start_sample` | 确定 |
| `0x10A1C` | `sfx_end` | `AIL_end_sample` | 确定 |
| `0x10A3C` | `sfx_stop` | `AIL_stop_sample` | 确定 |
| `0x10A6E` | `sfx_is_stopped` | `AIL_sample_status == 4` | 确定 |
| `0x10AA2` | `sfx_stop_release` | `AIL_stop_sample` + `AIL_release_sample_handle` | 确定 |
| `0x10AD7` | `sfx_stop_release_all` | 同上 + `off_5178C` 回调 | 高 |
| `0x10B2C` | `sfx_set_volume` | `AIL_set_sample_volume` | 确定 |
| `0x10B4B` | `sfx_get_volume` | `AIL_sample_volume` | 确定 |
| `0x10B71` | `music_timer_tick` | 递增 `dword_5177E`，轮询 `sub_1092C()` 切曲 | 高 |
| `0x10C34` | `timer_release` | `AIL_release_timer_handle` | 确定 |
| `0x10E4F` | `mem_add` | `sub_10DC1(a1, a2+a1)` | 中 |
| `0x10DC1` | `mem_clamp` | `min/max` 合一体 | 中 |
| `0x10CAE` / `0x10CBE` | `callback_swap1/2` | 交换全局函数指针 | 确定 |
| `0x10CCE` / `0x10CEF` | `callback_call1/2` | 通过全局函数指针调用 | 确定 |
| `0x10C67` | `callback_dispatch` | 按 `a3&1` 在 `sub_1C003`/`sub_1C028`/`sub_1C069` 间分发 | 中 |

`0x10E7D`/`0x10FAC`（含字符串 `"LX"`）与 `0x1143A`/`0x11486` 走 `sub_1C197`/`sub_1C491` 等库函数，疑似文件 I/O 封装（含"打开/读取"语义），待进一步确认。

---

## 3. 游戏核心（0x11600–0x16cff）

### 启动与主循环

| 地址 | 语义名 | 职责 | 置信度 |
|---|---|---|---|
| `0x168DC` | `start` | 程序入口；`_enable()`、设 DPMI 返回地址、初始化 DOS 中断向量，调用 `sub_35DB0`/`sub_35D61` | 确定 |
| `0x11600` | `game_init` | 26 个 callee：申请 4 个 64KB 内存块（`sub_15F2B(20480)`、`sub_15EE4(0x400000)`）、`chdir`、`sub_143F0`（载数据）、`sub_12783`（载 PCX）、`sub_11831`（进主循环） | 高 |
| `0x11831` | `game_main_loop` | `while(1)`：翻转 `byte_6CA22` 双缓冲标志 → `sub_1CEA2()` 读输入 → `sub_11B08()` 帧调度 → `sub_21AD0()` 等 | 高 |
| `0x11B08` | `frame_step` | `sub_11C57()` 算帧参数 → `sub_11B27()` 推进 → 同步 `dword_5A735/5A739` | 中 |
| `0x11C57` | `frame_timing` | 依据 `dword_6CA23` 返回 1/3/6 等时基值 | 中 |
| `0x11E84` | `game_state_machine` | 1,572 字节、10 callee、14 xref；按 `byte_5234D` 位标志分派到 `sub_137AA`/`sub_12934`/`sub_1FEC2` 等——**核心状态机，需重点攻** | 中 |
| `0x16CBD` | `debug_log` | 111 xref，格式化 `[时:分:秒.百分秒] ` 前缀（`[%.02u:%.02u:%.02u.%.02u] `）写日志 | 确定 |
| `0x16BA9` | `timer_init` | 计算代码/数据段范围，注册 `sub_10DC1`/`sub_10E4F` 回调，初始化 4 个 dword | 中 |
| `0x16C51` | `clock_tick` | `dword_704B4/704C0/704C4/704C8` 做 100/60 进制进位（时:分:秒） | 确定 |

### 资源与画面

| 地址 | 语义名 | 职责 | 置信度 |
|---|---|---|---|
| `0x12783` | `load_pcx_asset` | 50 xref，`C:PCX\P0000.PCX`，按 `dword_5210C&1`、`byte_56423` 切换资源，调用 7 个子函数 | 高 |
| `0x1374C` | `load_fig_tex` | 30 xref，`C:PCX\FIG.TEX`，初始化 `dword_55BF3=655360`(=0xA0000 VGA 段)、`dword_55BE3/7=100` | 确定 |
| `0x143F0` | `load_game_data` | 加载 `C:CHAIN.DSK`/`C:NAME.DSK`/`C:MAPA.EXE`，`dword_55BEF+1572864` 起为数据区 | 高 |
| `0x1424E` | `load_setup_sav` | `C:DRIVERS\MDI.INI`/`DIG.INI`/`C:SETUP.SAV`，设 `byte_52217/52218` | 高 |
| `0x14562` | `game_board_init` | 15 callee，`sub_147ED` 取场景索引，初始化 `byte_57679`/`dword_5AC11` | 中 |
| `0x147ED` | `get_scene_index` | 从 `dword_51EFD` 表按 `dword_5AC11` 索引 | 中 |
| `0x1497A` | `scene_load` | 11 callee，`dword_55BEB=120`，调用 `load_fig_tex`/`sub_2CB32`(XMI)/`sub_14A92` | 高 |
| `0x14EC0` | `load_wsk_sprite` | `C:WSK\WSK.LSK`，写 `dword_51F43[a2]`/`dword_5200F[a1]` | 高 |
| `0x156C5` | `load_and_decompress` | `sub_2ED40` 后走 `resource_load_current` | 高 |
| `0x15A4D` | `show_demo_st17` | `C:DEMO\ST17.PCX`/`32STA.PCX`，演示画面 | 高 |
| `0x15CD0` | `show_demo_word` | `C:DEMO\WORD13.PCX` | 高 |
| `0x15D79` | `pcx_decode` | 读 PCX 头 `a1+8`(+1)/`a1+10`(+1) 为宽/高，解到 `dword_55BF3`（VGA A0000） | 确定 |
| `0x15EA8` | `pcx_skip_marker` | 扫描字节直到 `0x0C` | 确定 |
| `0x15FE8` | `vga_mode_init` | `qmemcpy` 0x44 字节到 `dword_55BF7`，`*(_DWORD*)(+66)=320` | 中 |
| `0x160DB` | `vga_check_bounds` | `a2+1 > 0x140` 时 `++byte_521D8` | 中 |

### 场景/角色状态（位域操作密集）

| 地址 | 语义名 | 证据 | 置信度 |
|---|---|---|---|
| `0x12D1D` | `input_axis_update` | 读 `dword_520D5` 位 `0x800/0x1000/0x400`，改 `dword_55BDB/55BDF`（坐标） | 高 |
| `0x12E38` | `input_set_target` | `dword_520D5 & 0x8000` 决定调 `sub_2B27C`/`sub_2B25C` | 中 |
| `0x12F27` | `entity_update` | 按 `*(dword_5FDD9+a1) & 8/0x10` 更新坐标 | 中 |
| `0x1340C` | `entity_calc_ratio` | `30*a1 / *(dword_62999+a2)` | 中 |
| `0x1343F` / `0x13561` | `entity_apply_state` | 写 `dword_55BF7/55BCB/55BDF/55BDB` | 中 |
| `0x137AA` / `0x13AE1` | `render_tile_range` | `4*(dword_5AC6D-dword_5AC65)` 为跨度，循环 25/42 次 | 中 |
| `0x13D7C` / `0x13E4B` | `render_tile_row` | 同上，dest=`dword_51EE5+dword_5AC4C+a1` | 中 |
| `0x13FB9` | `render_tile_blit` | 从 `dword_55DD2[8*(a2-word_5AC87)]+dword_55BF3+8*(a1-word_5AC85)` 取源 | 中 |
| `0x1525C` | `screen_to_tile` | `(a2-dword_5AC3A-dword_51EE5)/dword_5AC71` → 行列 | 高 |
| `0x154A9` | `scene_reset_flags` | `memset(byte_6C909,0,...)`，`dword_575F1=12` | 中 |
| `0x156E0` | `scene_prepare` | `dword_51ED9 = dword_55BEF+1572864`，写 `*(_WORD*)(v0+759)=0` | 中 |
| `0x15992` | `scroll_params` | 依 `dword_5AC25`/`dword_5AC3F` 算 `dword_5AC48`/`dword_5AC4C` | 中 |

### 未定性的游戏函数（待逐个攻）

`0x10858`–`0x10B71` 段中除上表已命名者外，剩余为音频/回调薄封装；
`0x11B27`、`0x11C57`、`0x124A8`、`0x12532`、`0x1290E`、`0x12934`、`0x129BA`、`0x12A86`、`0x12C37`、`0x12C74`、`0x12E83`、`0x132EA`、`0x13307`、`0x13A45`、`0x13F1D`、`0x141B2`、`0x14A92`、`0x14C16`、`0x14C27`、`0x14EFA`、`0x14FC1`、`0x150DC`、`0x1511B`、`0x151A5`、`0x1621B`、`0x16459`、`0x164C8`、`0x166C0`、`0x16B66`、`0x16BA0`。

---

## 4. AIL 库 API 入口（98 个，确定）

`ail_names.json` 列出全部 98 个 `AIL_*` 函数。这些是第三方库入口，**重制时用 Web Audio API 替代，不移植**。
分组：

- 系统：`AIL_startup`、`AIL_shutdown`、`AIL_set_preference`、`AIL_delay`、`AIL_call_driver`、`AIL_install_driver`
- 定时器：`AIL_register_timer`、`AIL_set_timer_period/frequency`、`AIL_start/stop_timer`、`AIL_release_all_timers`
- 数字音频：`AIL_allocate_sample_handle`、`AIL_set_sample_file/address/type`、`AIL_start/stop/end_sample`、`AIL_set_sample_volume/pan/loop_count`、`AIL_sample_status`
- XMIDI：`AIL_allocate_sequence_handle`、`AIL_init_sequence`、`AIL_start/stop/end_sequence`、`AIL_set_sequence_tempo/volume/loop_count`、`AIL_XMIDI_master_volume`
- 回调：`AIL_register_SOB/EOB/EOS/EOF_callback`、`AIL_register_beat/event/timbre_callback`

库内部另有 870 个未命名函数（错误处理、波形合成、MIDI 解析、文件 I/O），均属第三方，**不列为逆向目标**。

---

## 5. 命名与分类覆盖（2026-11-24 完成）

| 类别 | 函数数 | 处理方式 |
|---|---:|---|
| 游戏逻辑（`0x10000–0x16cff`） | **127** | **全部 127 个已在 IDA 中重命名**（语义名写回 `.i64`，不入库）；语义见 §2/§3 |
| AIL API 入口 | 98 | 按调试字符串精确命名为 `AIL_*` |
| AIL 库内部（调用图可达） | 289 | 按子系统分类：system 131 / driver_mgmt 50 / xmidi_music 50 / digital_audio 46 / callback 7 / timer 2 / misc 3 |
| AIL 库内部（间接调用不可达） | 801 | 归类 `ail_internal_unreached`；第三方库，不移植 |
| DOS4GW/DPMI 运行时 | 158 | 归类 `dos4gw_runtime`；平台层替代 |

**合计：1,312 条导出记录均有分类标签，其中 225 个有语义名。分类标签不是已验证的代码归属，特别是 `ail_internal_unreached`。**

命名映射存于 `.analysis/raw/all_names.json`（本地忽略）。分类明细存于 `.analysis/raw/all_categorized.json`。
调用图传播方法：从 98 个已命名 AIL API 出发 BFS 遍历 callees，首个到达的子系统类别赋给目标函数，证据为到达它的 API 根地址。

### 5.1 新确认的游戏函数语义（第二轮深挖）

| 地址 | 语义名 | 职责（证据） |
|---|---|---|
| `0x11E84` | `game_state_machine` | 每帧 HUD + 实体调度：按 `byte_5234D&1` 选 `render_tile_range`；`byte_6CA22&0x10/0x20/4` 分别控制三组 HUD 元素；`sub_1F3CC(42/40)` 按键检测；末尾以 `dword_55BE7`=0/10/20/.../120 为 Y 坐标、`dword_55BEB` 为数值连续调用 `sub_2B1C0` 绘制 13 项状态栏 |
| `0x12F27` | `entity_update` | 按 `dword_5FDD9[a1]&8/0x10` 更新实体坐标，调用 `entity_speed_ratio` 算比例 |
| `0x1343F`/`0x13561` | `entity_draw0`/`entity_draw1` | 从并行数组（`dword_5AC99/5B2D9/5C8B9/5C599/…`）取实体字段，经 `sub_281AB` 做精灵 ID 映射后绘制 |
| `0x1525C` | `hit_test_entity` | `(a2-base)/tile_width` 求行列，遍历 `dword_51F05` 三元组（起止+标志），遇 `0xF000` 结束 |
| `0x14FC1` | `entity_array_unpack` | 从 map 块按记录解包到并行数组：`u16,u16,i8,i8,u16,u8,u8,u8,u8,u16×5`，每记录 22 字节，前置独立的 N 个 u32（推导，待字节验证） |
| `0x151A5` | `entity_array_pack` | 上述逆操作，写回源文件 |
| `0x150DC` | `sprite_id_remap` | 查 `dword_56976`/`dword_56992` 表，命中返回 `value+0xC000` |
| `0x14EFA` | `scene_parse_header` | 从 `dword_51F01` 解析场景头：`+2` 场景参数、`+8/+10` 标志、`+12` 类型、`+16` 起为实体记录 |
| `0x156E0` | `scene_load_map` | 3 次调用 `res_load_smmap`，读 `dword_51EE5` 处的 tile 布局参数（`byte_5AC43/dword_5AC44/byte_5AC3E/dword_5AC3F`） |
| `0x12532` | `scroll_viewport` | 视口平滑滚动：比较 `dword_5AC7D<<byte_5AC3E` 与 `dword_5AC48`，整 8 格时 `qmemcpy` 搬移 0x10670 字节 |
| `0x2818A` | `sign_extend_i8` | `if (v>=0x80) v|=0xFFFFFF00`（库区，但被实体代码频繁调用） |
| `0x2819B` | `sign_extend_i16` | `if ((u16)v>=0x8000) v|=0xFFFF0000` |
| `0x281AB` | `sprite_id_lookup` | 精灵 ID → 资源索引，查 `dword_51F43`/`dword_5200B` 表，未命中则 `res_load_wsk` |

### 5.2 实体记录格式（静态读写互证，未做真实字节验证）

来自 `entity_array_unpack` (0x14FC1) 与 `entity_array_pack` (0x151A5)：

```
u32 prefixValues[N];       // 单独的数组，先读完 N 项
EntityRecord records[N];  // 然后 N 条 22-byte 记录
```

每条记录依次为 `u16,u16,i8,i8,u16,u8,u8,u8,u8,u16,u16,u16,u16,u16`。
`+11` 的 byte 在原版运行时复制成 `byte | (byte << 8)`。写回前非零覆盖值
替换对应前置 u32。字段真实业务含义尚未完全确认，代码用偏移命名，不臆测为角色坐标、精灵或战斗数值。
详见 `formats/ENTITY.md`。

## 6. 后续动作（按优先级）

已完成（2026-11-24）：
- [x] 全部 1,312 函数批量导出伪代码 + 调用图 + 字符串（`.analysis/raw/functions_full.json`）
- [x] 127 个游戏函数全部重命名（§5）
- [x] 98 个 AIL API 入口按调试字符串命名
- [x] 1,312 函数全部归类到子系统（§5）
- [x] `res_decompress`  decompression 算法逆向 + LSK 格式字节验证（`docs/formats/LSK.md`）
- [x] 核心状态机 `game_state_machine` 逐分支梳理（§5.1）

待办：
1. **验证 Huffman 解压路径**：用真实 `YJ_2` 块跑解码器，比对输出长度/内容（§4 待办）。这是解包器的最后一道门。
2. **攻输入映射**：`input_axis_update`(0x12D1D) / `input_set_target_dir`(0x12E38) 与 `dword_520D5` 位域 → 键盘/鼠标按键码。
3. **实体记录字节验证**：解包 MAPA.EXE 的 map 块后验证 §5.2 的 22 字节结构。
4. **运行时全局量语义表**：`dword_5AC71`（tile 宽）、`dword_5AC3A`、`dword_51EE5` 等，写成 `docs/formats/RUNTIME_STATE.md`。
5. 每条确认的语义转成 `src/core` 纯函数 + Vitest 测试（按 RE_PLAN.md §3 Phase 3 的垂直切片范围）。
6. `docs/formats/CHNA.md`、`DSK.md`、`SAV.md`：章节脚本、对话链、存档格式（数据壳，待解包后写）。
