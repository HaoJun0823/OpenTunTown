# Bringup 日志

格式（每堵墙一条，跨会话记忆）：

```
## 编号：简短标题
- 症状：
- 证据：
- 根因：
- 修复：
- 验证：
- 日期：
```

---

## 1：ida-pro-mcp worker 反复失联

- 症状：连续调用 `func_query`/`analyze_batch` 时报 `Worker for session 'X' is not reachable`，`idb_list` 返回空 sessions。
- 证据：worker 进程随 MCP 会话空闲被回收；`idle_ttl_sec` 设为 3600 仍被回收（实际由 CodeBuddy 会话层管理，非 TTL 参数）。
- 根因：stdio MCP worker 生命周期短，跨 turn 调用易失联。
- 修复：发现 worker 在存活期间会注册 HTTP JSON-RPC 端点（`C:\Users\haojun0823\AppData\Roaming\Hex-Rays\IDA Pro\mcp\instances\instance_*.json` 记录端口）。写 `.analysis/bulk_export.py` 直接 POST 到 `http://127.0.0.1:<port>/mcp` 调用 `analyze_batch`（每次 10 个），11 秒导出全部 1,312 函数。注意：worker 提供的工具不接受 `database` 参数（传了会报 unexpected parameters）。
- 验证：导出 1,312 条记录（1,311 有伪代码），命名 1,312 个唯一地址；`.analysis` 已加入 `.gitignore`。
- 日期：2026-11-24

## 2：批量导出时 analyze_batch 只返回部分结果

- 症状：请求 40 个地址，每批只返回 10 条，330 条后停止。
- 证据：`ok=10/10` 重复打印，日志显示批次跨度 40 但每批仅 10 项。
- 根因：`analyze_batch` 单次上限 10 个 queries（文档未写明）。
- 修复：批次大小改为 10，共 132 次调用。
- 验证：得到完整 1,312 条。
- 日期：2026-11-24

## 3：大函数伪代码在 analyze_batch 中被截断

- 症状：`sub_11E84`（1,572 字节）的伪代码以 `/*... [8443 chars total] */` 截断。
- 证据：批量导出的 decompile 字段长度受限；`decompile` 单函数工具可返回完整 6,511 字符。
- 根因：`analyze_batch` 对单函数输出设有字符上限。
- 修复：对需要深挖的函数用 `decompile(addr, include_addresses=false)` 单独取完整伪代码（`.analysis/deep_dive.py`）。
- 验证：拿到完整 6,511 字符伪代码，逐分支梳理出 HUD 状态机语义。
- 日期：2026-11-24

## 4：YJ 块头字段含义误判

- 症状：初判 `+4=解压后大小`、`+8=压缩后大小`，但统计发现 11 块出现 `raw < packed`（与"压缩"矛盾）。
- 证据：WSK 前 6 块的 `packed_size` 恰等于块长（`offsets[i+1]-offsets[i]`），且 `magic=YJ_2`、`fill` 字节位置吻合；汇编 `0x1006c jnb` 表明 `raw >= packed` 才走解压。
- 根因：字段语义搞反了——`+8` 是**整块长度**（含 12 字节头），不是压缩后载荷长。
- 修复：重写 `docs/formats/LSK.md`：明确 `raw < packed` 表示未压缩直通，`raw >= packed` 才解压。
- 验证：未压缩块（WSK#238，raw=42 packed=54）的 payload 前 42 字节与预期完全一致，写成 Vitest 测试通过。
- 日期：2026-11-24

## 5：YJ_3 RLE 合成测试向量构造错误

- 症状：测试期望 `[0x77×4]` 实得 `[0x04,0x77,0,0]`。
- 证据：汇编 `10090 add esi,0Dh; 10093 mov dl,[esi-1]` 表明首字节是 fill、扫描从第二字节起；我的向量 `[AA][04][77]` 把 ctrl 放在了扫描字节位置。
- 根因：向量构造时控制字节位置放错（应在"命中 fill"之后）。
- 修复：向量改为 `[fill=AA][命中=AA][ctrl=04][fill2=77]`。
- 验证：`npm test` 10/10 通过。
- 日期：2026-11-24
