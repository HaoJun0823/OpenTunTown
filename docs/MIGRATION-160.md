# Batch 160 — 自然任务65、真实七猪巡回、248/250及原独立字幕所有权

基线 Batch159。用原用户资源完整重建自然进度，不使用旧V4兼容层，不手改存档、演员、属性、物品、旗标或战果。

## 自然连续验证

- 从原新游戏开始实际跑完此前六段验证器：原首战胜利1532帧、基地1637帧、真实PDA开发制造、ORC14/13胜利、剧情247/ORC2胜利2068帧；六段均exit0。队伍双Lv4、money378、CP15、绷带33、RNG2584与156一致。原历史两处RGBA摘要差异仍在，不冒充DOS画面等价。
- 新 `verify-natural-road-160.mjs` 只发普通玩家方向输入、真实viewport pointerTarget/点击和原choice；动态BFS读取实际通行格、当前演员占用及原scanOriginalFieldContact/originalContactSlot确定追赶方向。没有按猪ID改引擎，不直接发任务结果。实际小琴236接受任务65（8 dialogue/1 choice），frame2092；西出口正常加载222，frame2171。
- 原MAPW巡回、packed sweep跨图转移及自动碰撞执行捕捉；实际7次库存增长，原变量16=7，特殊猪原788设置，frame2444稳定存档。此时原任务计时0:22。原222东出口→223，小琴237实际9 dialogue/53 wait，正常移除记录65、扣7只猪、给92彩色铁丝、置511/307，frame2659稳定存档，游戏任务计时0:35。正常原队伍数值和金额保持。
- 原248完整31 dialogue/29 wait，509设置。实际原250在222(67,22)/frame2981阻塞 `Original actor caption exceeds native scan window`；旧引擎没有提交250草稿。

## 原生根因与通用修复

原EXE第一LE code object，@12BB5..12BD9：ESI=EB19，ECX=3Ch，每次在EDI读word并比较两个24，未找到即跳12C19（不画，不是剧情失败）；可匹配的起点为0..59，包含4字节XY。@12A36..12A72独立party ABC1指针直接读取有符号XY后调用2DF85，**没有60字节预扫描**。旧ScreenText一概使用含终止符的60字节长度限制，独立主角在逐字打出较长原字幕时错误停止。

`projectActorCaption` 区分 map/independent owner；普通正常解码字幕终止起点>=60返回无glyph并保留指针；独立caption按原字形/颜色/换行投影，沿用有界CHNA文本解析及屏幕裁剪，不发明512px文字框。MapwWorldRuntime验证与OriginalGameFrame绘制按真实选中槽区分独立主角。原未拥有的随行/临时槽保护保留。对于异常原始字节、XY内部嵌入终止标志等非常规组合，不宣称逐字节DOS等价。

实际CHNA2原250七条渐长23记录，终止起点54/56/58/60/62/64/70；独立glyph 21..27均通过，map起点60及以上按原预扫描不画。新增3核心测试（边界、长独立字幕、真实CHNA 23/24事务），保留原短caption裁剪测试，未知drawable控制仍拒绝。真实原资源探针 `verify-caption-owner-160.mjs`。

## 修复后自然验收

从实际wire frame2659 checkpoint恢复修复后引擎，普通步行再次到248、稳定frame2883；再触发250，实际50 dialogue/306 wait，原路径与无线电完整@@，正常提交509/510/524，主角恢复222(153,22)，frame2982稳定checkpoint。记录[64,68]，92×1，33绷带，money378，双Lv4。原远程实验室493 slot7对话199、原大米行为381、临时slot4清除，实际重新载入存档验证。此次新增自然914普通帧（2068→2982，前缀与修复后接续组合），不是全程最终版本重跑，不是完整通关。

## 其他验收

修复后核心编译、961/961离线核心、1204架构依赖零违规、独立HTML构建及原EXE/IDA台账审计通过。47/47固定原战斗提交和145存档11地图/23拒绝/portal在修复前本轮基线重跑通过；修复后自然新checkpoint及原字幕实测通过，未重跑全套固定战斗/存档专项。标准typecheck缺vite/client、Vitest permission denied，未做标准build或浏览器全程及DOS差分。两处历史RGBA摘要差异保持记录。原资源/本地checkpoint及截图不随发行。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-through-160.mjs "$T" "$R"
node tools/verify-caption-owner-160.mjs "$T" "$R/caption160.json"
# 已有合法自然wire checkpoint可独立复验修复后路线：
node tools/verify-natural-road-160.mjs "$T" "$R/road.json.wire.checkpoint" "$R/radio160.json" --stage=radio
npm run build:player -- "$R/player160.html"
```

一键重建器按本轮实际逐段命令编写、语法验证通过，未独立重复整链；最终road新增的终态断言由实际checkpoint独立检查验证。下一阶段优先使用真实radio checkpoint继续实验室199、雨伞改装和后续自然战斗，避免重新跑开场。
