# tests — 单元测试

用 Vitest。每个从 IDA 逆出来的规则函数都要有对应测试，把"这段汇编到底什么意思"固化成断言。

测试文件与 `src/core` 的模块一一对应，例如 `src/core/BattleRule.ts` → `tests/BattleRule.test.ts`。
命名建议直接写中文语义的 it 描述，便于日后回看意图。
