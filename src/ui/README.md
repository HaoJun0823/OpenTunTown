# ui — HTML/CSS 界面层

对话框、菜单、HUD、设置面板都用 DOM 写，覆盖在 Pixi canvas 之上。

理由：原作是点阵字，重制要用 TTF；HTML 文本渲染 + CSS 排版比在 Pixi 里手搓文字省十倍功夫，
而且简繁中文/英文本地化就是换 JSON 字典，不用碰渲染代码。
