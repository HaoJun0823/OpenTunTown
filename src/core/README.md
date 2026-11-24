# core — 游戏规则层（Model）

**依赖铁律**：本目录不允许 import `pixi.js`、DOM API 或 Node API。只写纯 TypeScript。

这里放从 IDA 逆出来的规则语义：对话状态机、战斗行动力、道具组合、IP 科技点数、剧情触发条件等。
每个规则单元都应能单独 new 出来喂固定输入做断言——这是保证"AI 没把公式理解反"的关键。

建议命名：一个规则一个文件，`XxxRule.ts` / `XxxState.ts`，用 class 或纯函数，显式类型，不用框架。
