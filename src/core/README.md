# core — 通用引擎语义

本目录只容纳可复用的原资源解析、运行语义与状态规则；禁止依赖 `src/compat`、UI、Node 或 Pixi。Batch 74 已迁出 64 个专用模块，但现有 SceneWorld、ScriptVM、BattleRuntime、WebBattleProgress 等仍是待通用化的混合模块，见 `docs/ENGINE_INVENTORY.md`。

按原始数据和原 EXE 的已验证规则实现机制；缺失语义时显式报告，禁止为新剧情添加临时角色或场景白名单。回归用例放 tests/tools，旧 V3/V4 兼容在 `src/compat/campaign`。
