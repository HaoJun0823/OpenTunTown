# render — Pixi.js 渲染层（View）

职责：把 `core` 的状态画出来；接收上层传来的 intent，不自己修改规则状态。

规划中的管线：

```
core 状态 → 原生分辨率 RenderTexture → 后处理 Filter 链 → 屏幕
```

后处理链必须可切换：`pixel-perfect`（最近邻整数缩放）/ `xBR-HQx` / `FSR 1.0 EASU+RCAS` / CRT。
画质方案对比见 `docs/DECISIONS.md` 的 ADR-004。

文字不在这里画——对话框和菜单走 `src/ui` 的 HTML/CSS。
