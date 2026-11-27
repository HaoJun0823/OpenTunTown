> 批次10：ORC战斗定义与局部行动算法已接入，见 `MIGRATION-10.md`。

# 批次09：原版道具/装备定义与剧情跨场景

累计源码覆盖包，含批次01–08及新增代码。备份原工程或建立Git分支后覆盖根目录。
不含原版资源、DOS EXE、光盘、字体、原始存档或依赖。独立HTML另外交付。

## 体验
Chrome/Edge打开 OpenTunTown-scene-demo-09.html，选择完整CHS/TunTown。
1. 道具与装备面板：输入151（雨傘）、150（竹子槍）或102（金屬板），
   查看原版说明及opcode字段；输入95/96查看分类标题和空白占位。
   有配对SM0/MA0时显示5组保存槽及原版计算对照。
2. 选择入口478，打开“自动运行进入的剧情区域（实验）”，向左3格，
   真实script110按当前flag状态进入479。
3. 选择入口599，向上1格，真实script784跨章进入591。
4. 可手动选择CHNA6 index23，再点击“在当前场景执行所选脚本（实验）”，
   由27进入189。手动模式仅用于调试，不等同已确认的NPC事件。
5. 原有鞋店、NPC对白、DOS部分恢复、Web JSON存档与门口保留。

## 新增
- src/core/item/ItemCatalog.ts：13项定义指令布局、目录、原版装备属性计算。
- DosSave.ts：5组角色保存槽、20个装备位置及属性、效果位。
- SceneWorld / ScriptVM：27普通及GO子集，目的地上下文与旧PC继续执行。
- ScriptLab/main：跨场景草稿预览、回滚、提交，原版道具说明与存档属性对照。
- 4个道具合成测试、4个跨场景VM合成测试。
- tools/verify-items.mjs、find-transition-example.mjs。
- docs/formats/ITEM_DEFINITIONS.md、SCRIPT_TRANSITIONS.md。

## 验证
- 迁移源码、原始与累计测试严格TypeScript编译通过。
- 106/106 Node test + strict assert适配测试通过；未运行正式Vitest及完整Vite构建。
- 531个定义目录项、418个不同地址均可按指令解析。
  148空白、6分类、377非空非分类项（包括战斗招式及别名）。
- 5/5真实SM0属性槽：3个结果数值、效果位和6D885选择值重算一致。
- Chromium：真实区域478→479、599→591，手动CHNA6/23→189，
  道具及分类、5组装备结果，原有NPC提交/取消、DOS恢复、Web JSON恢复、
  鞋店和6→7→6门口回归；无JS异常、无网络请求。
- 合成跨场景等待脚本实测取消和未知opcode后恢复原地图与位置。
  浏览器测试用交付HTML内容注入，并非系统file://双击测试。
- 原版交易17个案例、真实场景VM及存档断言全部通过。
- 旧固定策略424个实体脚本引用仍226正常结束、189停止、9空脚本；
  无场景上下文1469入口仍348正常结束、1121停止。
  27的新覆盖来自区域触发及手动场景脚本，不虚增旧覆盖率。
- 尚未完成BN/TS/MT、特殊场景初始化、DOS完整恢复、完整队伍与随行AI、
  背包分类排序、穿脱装备、物品图标、真实战斗及DOS执行对照。
  GO只有合成验证，三属性字段和6D885保留原始含义，未认定攻击/防御/速度等名称。

## 复现
在原工程根目录安装锁定依赖后：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-items.mjs "/path/to/CHS/TunTown"
node tools/find-transition-example.mjs "/path/to/CHS/TunTown"
node tools/verify-save.mjs "/path/to/CHS/TunTown"
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
node tools/verify-scene-vm.mjs "/path/to/CHS/TunTown"
```
详细验证结果见 docs/validation/*-09.json。
下一步优先读取战斗初始化中的角色属性数组、招式定义和战斗状态机，
做战斗初始化/单步行动的可验证垂直切片，再迁移完整规则。
