# tools — 离线资源工具（Python）

**只读用户提供的正版游戏文件；解包产物放 `unpacked/`（已 gitignore），不进仓库。**

计划中的工具（按优先级）：

1. `lsk_unpack.py` — LSK 是 32 位小端偏移表 + 连续数据块，无压缩；导出 PCX/WAV/MVE/WSK 等条目
2. `dsk_extract.py` — CHAIN.DSK 为 Big5 文本 + 控制码，导出可翻译的剧情词条表
3. `pcx_convert.py` — PCX → PNG（调色板处理）
4. `cda_extract.py` — 从 BIN/CUE 提取 CDDA 音轨转 OGG（音轨部分后做）

要求：每个工具都要能用真实文件跑出可检查的产物；格式结论写进 `docs/formats/` 并附 hex 证据。
