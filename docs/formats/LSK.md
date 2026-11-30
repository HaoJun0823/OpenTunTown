# LSK 容器格式（已验证）

验证日期：2026-11-24
证据来源：`I:\LocalGames\TunTown\CHS\TunTown\{WSK, MAP, WAV, MVE, XMI}\*.LSK` 真实字节
关联代码：`sub_1002C`（已重命名为 `res_decompress`，`0x1002C`）

## 1. 文件结构

```
LSK file:
  u32 offsets[N]   // 小端，单调递增，全部 < filesize
  N = offsets[0] / 4
  block[0] @ offsets[0] .. offsets[1]
  block[1] @ offsets[1] .. offsets[2]
  ...
  block[N-1] @ offsets[N-1] .. EOF
```

验证表：

| 文件 | offsets[0] | N=offsets[0]/4 | 单调扫描实测 |
|---|---:|---:|---:|
| `WSK/WSK.LSK` | 0x2b88 | 2786 | 2786 |
| `MAP/SMMAP.LSK` | 0x17d0 | 1524 | 1524 |
| `WAV/WAV.LSK` | 0x914 | 581 | 581 |
| `XMI/XMI.LSK` | 0x190 | 100 | 100 |
| `MVE/V0001.LSK` | 0x6d0 | 436 | 436 |
| `MVE/ITEM.LSK` | 0x964 | 601 | 601 |

## 2. 块类型

块首 4 字节即内部格式 magic，可据此分流：

| magic | 含义 | 处理 |
|---|---|---|
| `RIFF....WAVE` | PCM 音频 | 无需解压，直接切块（WAV.LSK 全部 581 块） |
| `FORM....XDIRINFO` | XMIDI 音乐 | 无需解压，直接切块（XMI.LSK 全部 100 块） |
| `YJ_2` | Huffman 压缩 | 走 `res_decompress` |
| `YJ_3` | RLE 压缩 | 走 `res_decompress` |

## 3. YJ 块头（真实字节验证）

```
offset +0 : char magic[4]      // "YJ_2" / "YJ_3"
offset +4 : u32 raw_size       // 解压后字节数
offset +8 : u32 packed_size    // 整块长度（含 12 字节头），== offsets[i+1]-offsets[i]
offset +12: u8  payload[]
```

实测 `WSK/WSK.LSK`：
```
block0: len=52  magic=YJ_2 raw=57(0x39)   packed=52(0x34)
block1: len=15356 magic=YJ_2 raw=49625    packed=15356
block2: len=23068 magic=YJ_2 raw=743952   packed=23068
```
`packed_size == block length` 全部吻合。

**判定规则（`res_decompress` @0x1006c）**：
- `raw_size < packed_size` → **该块未压缩**，`qmemcpy(dst, src+12, raw_size)`（实测 WSK 有 11 块、SMMAP 有 220 块属于此类）
- `raw_size >= packed_size` → 解压：
  - `src[3] == '3'` → RLE 路径
  - 否则 → Huffman 路径

## 4. Huffman 路径（`YJ_2`）

这是自适应的、基于 3-bit 码长表的 Huffman 编码。关键步骤（来自 `res_decompress` 汇编+伪代码）：

1. **读码长表**：从 payload 起，由 `res_bitread3`/`res_bitread3b` 两个助手读取。
   - `edx` 是位计数器；`shld ebx, edx, 3` 即 `ebx = edx >> 29`，得到本次应读的 **3-bit 组数**。
   - `res_bitread3`（0x10518）：从 `[esi+ecx]` 读 **字节**，写入 `[edi+ecx*4]`（dword 数组），`esi += ebx`。
   - `res_bitread3b`（0x10538）：从 `[esi+ecx*2]` 读 **word**，写入 `[edi+ecx*4]`，`esi += ebx*2`。
   - 两者最后 `edx <<= 3`（`lea edx,[edx*8]`）消费掉这几个 3-bit 组。
   - 在 `res_decompress` 中交替调用 7 次（3b,3,3b,3,3b,3,3）初始化码长表。
2. **重建 Huffman 表**：`0x10237` 处按标准的 canonical Huffman 过程填 `dword_6FCA8[]`（高字节=码长，低字节=符号）和 `dword_6F4A8[]`（符号表）。
3. **解码主循环**（`0x102f4`）：从位流读码 → 查 `dword_6FCA8` → 输出符号字节到 dst，直到 `dst == dst_start + raw_size`。

**待办**：该路径的理解尚未做端到端字节验证。下一步用真实 `YJ_2` 块跑解码器，比对 `raw_size` 与输出长度及内容特征（若是精灵图应能看到 PCX 结构/调色板）。

## 5. RLE 路径（`YJ_3`）

```
p = src + 13; fill = src[12]
loop:
  while (*p != fill) *dst++ = *p++;        // literal run
  ctrl = p[1]
  switch (ctrl):
    0: break
    1: *dst++ = fill; p += 2; continue
    2: count = *(u32*)(p+2); fill2 = p[6]; p += 7
    3: count = *(u16*)(p+1); fill2 = p[4]; p += 5
    >=4: count = ctrl; fill2 = p[2]; p += 3
  memset32(dst, repeat_byte(fill2), count>>2); memset(dst, ..., count&3)
```

`repeat_byte` 把单字节扩展到 dword（`b | b<<8 | b<<16 | b<<24`）。

## 6. 入口调用者

`res_decompress` 的 5 个调用者（资源装载入口）：
- `res_load_current` (0x1562C) — 通用
- `res_load_smmap` (0x15936) — `C:MAP\SMMAP.LSK`
- 0x213A0 / 0x23D8E / 0x28307 — MVE/WSK 相关（位于库区，属 AIL 之后）

## 7. 证据清单

- §1 表格：6 个 LSK 文件的单调 uint32 扫描（Python 实测）
- §2：WAV 块首 `52 49 46 46 ... 57 41 56 45`(RIFF/WAVE)、XMI 块首 `46 4F 52 4D ... 58 44 49 52 49 4E 46 4F`(FORM/XDIRINFO)
- §3：WSK 前 6 块的 magic/raw/packed 三元组与块长
- §4：`res_bitread3`/`res_bitread3b` 的原始汇编（IDA）
