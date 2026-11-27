# platform — 平台适配层

隔离浏览器/宿主差异：键盘、鼠标、触屏、手柄（Gamepad API）、音频（Web Audio）、存档（localStorage / IndexedDB）、计时器。

`core` 不直接调用这些 API——由 main 把输入转成 intent 喂给 core，core 的状态变化再由 render/ui 消费。
这样以后套 Tauri / Capacitor 只改这一层。
