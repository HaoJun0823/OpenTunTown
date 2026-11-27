> V0.34：opcode33实际为普通物品交换（失败跳转），34为独立记录操作；已纠正旧实现，首战链与旧V3仍通过验证。区域、NPC和调查脚本共用事件执行模块。见 `MIGRATION-34.md` / `CAMPAIGN_EVENTS_V34.md`。

> 批次09：道具定义、装备属性对照与剧情跨场景已部分实现，见 `MIGRATION-09.md`。

# 批次08：原版存档部分恢复、Web存档与剧情区域调度

累计源码覆盖包，包含批次01–07及本次代码。备份原工程或建立Git分支后覆盖根目录。
不附原版素材、EXE、LSK、DSK、SAV、光盘或依赖。独立HTML另外交付。

## 体验
Chrome/Edge 打开 OpenTunTown-scene-demo-08.html，选择完整 CHS/TunTown。
完整目录中如含 SAVE/SM0.SAV 与 MA0.SAV，会自动检测并展示原数据，
不自动更改当前地图；也可在存档面板手动选择同编号文件。
多组配对时选择编号最小的一组，界面显示文件名。
点击“从 DOS 存档部分恢复”，实际样本恢复入口498、玩家(185,26)、金钱500、
flag54、A150/B39、记录62及12个原始道具槽。
“返回原始实验地图”恢复 MAPA 初始基线及默认1000元实验状态。
任何已结束脚本的状态可“导出 Web 存档 JSON”，再选该文件恢复。
DOS基线的Web存档需要先恢复同一DOS基线。原始DOS文件始终只读。

“自动运行进入的剧情区域（实验）”默认关闭：
选择入口238，开启后向右按四步，实际进入 script359 区域，
执行两个实体字段赋值并结束。字段值已相同，无净状态差异。
原有E键NPC对白、鞋店示例、门口切换仍保留。

## 新增
- src/core/save/DosSave.ts：原版SM/MA边界、状态、队伍/随行/实体读取。
- src/core/save/WebCheckpoint.ts：版本化Web快照及资源一致性校验。
- SceneWorld：持久化实体编辑导出/恢复，复用原二进制字段宽度校验。
- ScriptVM：真实零数量/重复物品槽语义，01/3F/40执行。
- ChapterScripts：27跳转及特殊后缀的只读解析，尚不执行。
- ScriptLab/main/scene-demo：原版存档检查与部分恢复，JSON导入导出，
  原版区域脚本自动执行入口（实验）。
- tests/saveRuntime.test.ts：10个新增合成测试。
- tools/verify-save.mjs、find-region-example.mjs：实际资源验证。

## 验证
- 严格TypeScript编译迁移源码及原始/新增测试通过。
- 98/98 Node test + strict assert适配测试通过。未运行正式Vitest及原Vite完整构建。
- SM0/MA0实际解析：80,429/323,828 bytes；1,495个目录入口兼容校验；
  863个入口引用的实体区有差异（包含共享头重复）。
- 真实存档数据断言、Web checkpoint round trip及3个错误输入拒绝通过。
- 实际Chromium：检测配对文件、恢复入口498/坐标/余额/flag、
  浏览器JSON下载后重新导入、拒绝不兼容基线、恢复已提交的跨入口共享头编辑；
  旧NPC、商店、门口回归；零JS异常和网络请求。
  使用交付HTML内容注入测试，未直接验证系统file://双击。
- 区域238的script359实际自动执行至@@；未声称有净字段改变。
- 17个交易分支回归及两个真实场景VM案例通过。
- 同批次07固定策略：424个初始实体脚本引用中9个空脚本、226个正常结束、
  189个停止；旧扫描为221/194。正常结束含对白191个，
  正常结束含可跟踪场景/玩家动作更新153个（不是净字段改变数）。
  无场景上下文的1469入口扫描仍348个结束、1121个停止。
- 未完成完整SM运行时导入、其它版本存档、完整队伍/AI、角色属性、装备、
  原版存档写回、27执行、战斗、原版逐像素/运行内存对照。
  当前Web存档不是DOS SAV；不应覆盖原存档。

## 复现
原工程根目录按lockfile安装依赖后：
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-save.mjs "/path/to/CHS/TunTown"
node tools/find-region-example.mjs "/path/to/CHS/TunTown"
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
node tools/verify-scene-vm.mjs "/path/to/CHS/TunTown"
node tools/scan-scene-scripts.mjs "/path/to/CHS/TunTown"
```
详细证据见 docs/formats/DOS_SAVE.md、REGION_RUNTIME.md 及
docs/validation/*-08.json。

## 后续
按 SM 已识别数组还原真实队伍与随行实体初始化，优先支持剧情驱动跨场景27；
接着解析MAPZ普通物品定义、装备与角色属性，再做战斗和原版恢复对照。
