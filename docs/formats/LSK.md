# LSK 容器格式（批次 02 实测）

## 1. 偏移表

小端 u32 数组，首值等于表长。若首值为 N×4，则表项数 N、实际块数 N-1。
最后一项是文件长度（EOF），相邻相等表示空块。第 i 块为 offsets[i]..offsets[i+1]。

实测简体版全部 60 个 LSK：24,191 个块，108 个空块，23,403 个 YJ 块，
680 个非 YJ 非空块。所有文件末项均等于 EOF。

## 2. YJ 块

12 字节头：magic[4]、rawSize(u32)、packedSize(u32，包含头部)。
rawSize < packedSize 为未压缩直通；否则 YJ_2 使用 Huffman + 历史窗口回拷，
YJ_3 使用 RLE。真实资源中有 8 个 YJ 块比 packedSize 多 1 个容器填充字节。
解压输入按 packedSize 截取，不包含填充。
其余非 YJ 块原样返回；不能把全部非 YJ 数据视为 WAV 或 XMI。

## 3. 代码和验证

`src/core/resource/LskArchive.ts`、`src/core/resource/Yj2Decode.ts`、`src/core/YjDecode.ts`。
60 个容器全部通过解析，23,172 个压缩 YJ_2 与 231 个直通块成功解码，
总输出 302,795,594 字节。未和 DOS 原版逐字节对照。
每个文件的扫描结果见 `../validation/lsk-scan-02.json`。
