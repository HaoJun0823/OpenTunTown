> V0.19：恢复原版保存动画游标及战前演出，区域242预览推进到+34F8的0x52路径初始化，详见 `MIGRATION-19.md`。

# 批次18：原版保存场景接续与真实地图事件

累计01–18源码覆盖包，覆盖前请备份或建立Git分支。
独立HTML另行交付；不包含原版EXE、LSK、SM/MA、字体或音频。
使用用户自己合法拥有的原版数据，不运行DOS程序。

## 新成果

- 原版MAPA入口200/498共享header 58358，region17引用CHNA2
  index242（+31DEh），同一脚本含战斗1的+384Ah。
  纠正此前场景78人工绑定不是原版自然剧情入口的问题。
- 保存场景498的两个原版敌方ID465/466，从真实SM0读取帧、
  坐标、像素偏移、朝向、占地和类型，安全投影到独立Web世界。
- `BattleOneScope.ts` / `SavedEncounterActors.ts`：集中验证
  新保存场景入口与旧实验入口；原版普通胜利可保存子集扩展至
  正确的配对存档基线。V17旧存档保留兼容，禁止重复结算。
- ChapterScripts / ScriptVM / SceneWorld：原版0x23/24场景文字
  解码、目标选择、清除与面板文字预览。
- 实际移动触发region242，真实保存条件下正常结束。
- 完整自然战前剧情仍有未支持活动动画游标、移动和时序。
  315置位的独立向量在+322C安全停止，不提交。

## 体验新版

1. 现代Chrome/Edge打开 OpenTunTown-scene-demo-18.html。
2. 载入原版CHS.zip或TunTown文件夹（包含SM0/MA0）。
3. 点击原版存档恢复按钮，当前提供的配对存档进入场景498。
   两个原版敌方演员从SM姿势/类型恢复（可关闭NPC循环预览
   查看静态保存帧）。
4. 点击「从保存场景接续战斗1（可保存）」；这是明确的原始
   字节码接续入口，不是完整自然战前剧情。
5. 默认原版AI/游标0，初始化；逐次推进就绪、攻击首个存活敌方
   或执行敌方AI，完成行动。已验证十次行动、结果2。
6. 点击继续原版战后剧情，完成三段对白，@@后状态提交。
   金钱500->520、经验各+2、创意点+3、RNG156；
   两个猫角色类型2->3退出场景。
7. 导出Web V2 JSON。重新打开新版，加载相同原始资源，
   先恢复匹配的SM0/MA0基线，再导入Web JSON。
   不会改写原版存档；旧V17 78/1和V1存档仍兼容。

## 验证及限制

207/207累计Node test + strict assert适配测试通过（新增6项）。
严格TypeScript编译通过；17个实际资源验证/扫描工具通过。
指定424个NPC初始引用扫描仍289正常结束、43战斗暂停、
83其它停止、9空脚本；区域242验证独立于该NPC统计。
实际浏览器两次独立页面验证：原版ZIP载入、恢复两演员、
战后提交、V2导出/恢复、旧V17存档兼容、后一战HP/RNG继承、
取消保持状态、真实区域移动与文本。0 JS异常、0 HTTP请求。
真实画面截图在交付环境单独提供，未打包游戏资产。
未运行正式Vitest或完整Vite build；未做DOS逐帧对照、
多平台实体设备/Safari/Firefox验证。
本批恢复的是两个指定演员的保存姿势及一种普通胜利结果，
不宣称完整SM恢复、任意战斗结算、战败/复苏、技能插入、
音乐或完整通关已实现。当前采用Web事务重建与面板文字预览，
并非原版内存或渲染时序的完全等价实现。

## 复现

```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-saved-battle-one.mjs "/path/to/CHS/TunTown"
node tools/verify-web-victory.mjs "/path/to/CHS/TunTown"
node tools/scan-scene-scripts.mjs "/path/to/CHS/TunTown"
```

下一步从实际315分支的0x56游标与战前运动控制继续，
同时逐步扩展已提交的角色状态、技能、战败恢复与战斗范围。
