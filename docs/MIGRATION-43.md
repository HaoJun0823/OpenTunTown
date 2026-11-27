# 批次43：战败坐标来源、镜头、足迹和装备重算

累计01–43源码覆盖包。以上一批42为基线；V3格式未改变，不引入原版素材。真实247仍是隔离事务，未正式提交战败。

## 关键新证据
- 原47 @33C61..33C90 对每个非type3角色取原始字节位置的行宽余数，替换为ORC撤退锚点余数，保留所在行。@33DEE 在路径目标非零且flags&2未置时将目标写回位置；@1C6B0等还会执行原动画位移与场景更新。不是简单把所有人移至同一格。
- 原25 @1FF68 读取5BC49（逆槽序主角槽4），写5A8C1并调用14A92，不是读取589DC的五个锚点。@34752随后恢复这个值。47给五锚点赋值，25另写四随行槽，主角与随行位置来源不同。
- 本轮实际数值战斗的原ORC入场位置：大米原槽0 (55,20)、乐乐原槽4 (56,24)，ORC锚点(77,25)。条件性撤退目标分别(77,20)/(77,24)，主角候选字节偏移22792。Web BattleRuntime未模拟DOS战斗中的位移/路径/动画；不把候选当作真实DOS结束坐标。
- @14A92..14BC2 镜头40×25格，中心参考18/12，向右21/向下12的搜索加上边界修正；得到普通网格上的x clamp(leadX-18,0,width-40)、y clamp(leadY-12,0,height-25)。@28372 根据恢复的scroll原点得到屏幕像素坐标。候选主角镜头(59,5)，scrollOffset4936，屏幕(144,152)。
- @27EDD 仅清原记录位置的矩形bit29；@27E8E 在当前位置记录并置bit29。不是NPC标记/静态碰撞的全图重建。27F48读取动作及方向帧，并依据前后位移调整坐标；本轮仅开放零旧/新位移的动作23独立投影，未模拟完整DOS调用顺序和帧时序。
- @348B6调用24CAB：使用现有calculateEquipment重算五槽的三属性、效果掩码、普通行动。基础属性与四装备列不变，无回血；21A7D运行时动画映射另待迁移。

## 代码
- `BattleRestoreMap.ts`：原字节余数撤退目标、镜头与屏幕坐标、原bit29矩形清理/标记、动作23独立足迹投影、从显式post47 SM形状读取槽4并投影lead与scroll数值字段。非完整DOS恢复。
- `RestoreEquipment.ts`：从SM形状读取四装备列和基础三属性，使用原MAPZ定义重算五槽对应字段；原输入不变。
- BattleSettlement只在202/2真实数值战败中额外携带战前47的五槽几何；DefeatRestorePlan在有这些字段时追加条件目标/镜头，旧调用无几何仍支持。UI追加43坐标审计，不改正式V3。
- 真实CHNA2 4FAF之后依次是2A音频配置、0B 507=1、@@。已静态核验这些原指令，不假装已执行。仍停在25并可取消。

## 验证
- TypeScript 5.9.3 strict及独立HTML编译成功。356项Node test + strict assert适配器测试全部通过（新增9）。正式Vitest/Vite仍受上批Windows依赖在Linux缺少原生Rollup包限制，本轮未重新执行正式启动。
- 原场景202的234×30共7020格，逐格用原前/后搜索循环独立对照clamp结果；全部一致。
- 原ORC位置、真实MAPZ/WSK四方向动作23帧及3×1足迹解码；候选3×1静态地图探测通过，原tile除bit29外均未改变。
- 原SM0（实际场景498）仅作为真实布局基线，明确构造合成post47槽位、坐标与HP测试向量；经过坐标投影、42批字段清理和装备重算，验证位置、scroll、方向、HP0保留、原输入不变。不能导出为DOS存档。
- 使用真实CHS和用户上传的第41批两份V3重建PDA、装备与247：88事件、9行动、RNG168→320；候选坐标与镜头通过断言；25停止、取消后旧V3精确一致。
- 真实DOS战斗路径、先于SM重载的calc_scroll_offset中的动画调用、重载后的旧位移、相机全状态、NPC占用恢复、世界时钟、战败V3状态、507提交仍未完成。

## 复现
将覆盖包合并到原11-25工程，保留原始资料，备份旧代码。
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs OpenTunTown-scene-demo-43.html
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-battle-restore-map.mjs "/path/to/CHS/TunTown"
node tools/verify-pda-development.mjs "/path/to/CHS/TunTown" before-pda-41.json pda-equipped-41.json
```

Chromium回归通过：用独立HTML内容加载真实CHS.zip与旧装备V3，88剧情事件、9行动、原25停止、43新增坐标审计、事务内保存拒绝、取消后V3精确一致。0 JS异常、0 HTTP(S)请求。受环境file://限制使用新页面内容注入，未做DOS差分。
