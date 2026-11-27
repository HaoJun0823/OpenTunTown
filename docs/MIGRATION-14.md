> 批次15：战后结算、成长表与结果剧情预览，见 `MIGRATION-15.md`。

# 批次14：正版资源直接加载、显示适配与action67

本ZIP为批次01–14累计源码覆盖包；覆盖原工程前请备份
或建立Git分支。独立HTML单独交付。无原版游戏资产或程序。
目标是使用合法持有的游戏数据，以现代浏览器独立驱动
原版内容，非DOSBox包装。仍为部分原版规则的实验引擎。

## 体验

使用现代Chrome/Edge打开 OpenTunTown-scene-demo-14.html。
选择原版TunTown文件夹（也可选择其上一级目录，只能含一个
完整安装），或直接选择包含该目录的CHS.zip。
所有读取、解压、原版游戏逻辑和渲染都在本地浏览器执行。
当前支持常规ZIP32；不支持raw DEFLATE时先解压再选择文件夹。
可以在适应屏幕/1/2/3/4/6倍缩放间切换，选择锐利像素/
平滑插值、进入大屏，或导出1280x800的4倍原始像素截图。
这些是显示缩放，不改变原版320x200逻辑或素材。

## 战斗继续推进

V0.13在真实入口692右移两格/E启动141战斗，SM0原始
游标0时停于ID141「捕狗隊員絕招」，ORC行动67。
@355CA..355D4 清除行动flags低16位，再OR 80000h；
@32E3A将此位用于行动调度，@32CE3..32D9D的调度逻辑
与实际群体目标标志不同。@3238A..325C4普通状态下
不将80000h当作独立伤害/异常状态效果位。
`supportsStockHit`在已清空低16位的限定数值子集中忽略
80000h调度位，并加入80000000h直接数值类别。
原flags80080000h的action67现在可以走已确认的非物理HP
数值流程；实际调度和命中动画仍以串行实验边界代替。
74条非零库存记录中41条的flags符合新数值子集（此前23）。
这只是flags层面的支持统计，不代表41条都完整可用。

原始保存游标0的真实141请求不需要改实验游标即可完成：
四次行动、75实验ticks、RNG92，状态码1。AI自主选
「捕狗隊員絕招」，库存4->3，对P0伤害22、待提交HP0。
V0.13游标4对照与战斗1实验仍通过。
真实场景306手动绑定战斗6在4次行动后选择ID126/行动49
flags8848000Ah，因其他效果/状态未迁移而明确停止；
原库存99和RNG88保留，候选值98/100不提交。
仍不支持将实验结果提交到正式剧情。
详见docs/validation/enemy-ai-14.json。

## 新增源码与测试

- src/core/resource/OriginalInstall.ts：同一安装根目录选择。
- src/core/resource/InstallZip.ts：有界ZIP32、DEFLATE、CRC32。
- main.ts/scene-demo.html：预检并替换资源、加载提示、
  适屏、移动端画面按钮、大屏、整数4倍PNG。
- PhysicalHit.ts：库存/道具调度位归一及直接HP数值子集扩展。
- tests/originalInstall.test.ts：9项路径/ZIP/CRC/拒绝测试。
- tests/enemyAI.test.ts：新增1项调度位等价数值测试。
- tools/verify-install-zip.mjs：真实ZIP逐字节验证。
- tools/verify-enemy-ai.mjs：更新真实141结束向量及另一个安全停止案例。
- docs/formats/ORIGINAL_INSTALL.md：实现边界、使用方式和证据。

## 验证

严格TypeScript编译通过；166/166累计Node test + strict assert
适配测试通过。未运行正式Vitest或完整Vite构建。
真实CHS.zip中当前24个选定文件全部逐字节一致；62,253,008
解压字节，报告记录全部SHA256。浏览器验证ZIP/文件夹及失败路径，
重载清理旧资源，桌面与移动尺寸布局、大屏、方向按键、
1280x800导出全部像素一致。真实141原保存游标0战斗实验、
NPC、跨场景、DOS部分恢复、Web存档及交易回归通过。
旧原版ORC、装备、17交易、7702随机流可对照字节、原版场景及
脚本扫描工具全部通过。424个实体引用仍226结束、43战斗暂停、
146其它停止、9空脚本；战斗实验不算完成剧情。
Chromium无JS异常/HTTP(S)网络请求，以交付HTML内容注入验证。
真实系统file://、真机移动设备、Safari/Firefox、多平台性能、
DOS原版实战对照仍未验证。

## 后续

重点转向特殊行动/异常状态、群体效果、正式参战队伍及结束恢复，
打通真实剧情->战斗->结算->后续剧情。跨平台方面逐步统一
输入、音频、存档持久化及渲染输出，可选高清显示与原版美术分离。
暂无完整通关或高清素材重绘能力；不需要用户额外提供文件。

## 复现
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-install-zip.mjs "/path/to/CHS.zip" "/path/to/CHS/TunTown"
node tools/verify-enemy-ai.mjs "/path/to/CHS/TunTown"
node tools/verify-battle-runtime.mjs "/path/to/CHS/TunTown"
node tools/verify-hits.mjs "/path/to/CHS/TunTown" "/path/to/asm_full.json"
```
参见docs/validation/*-14.json；verify-hits反汇编参数可选。
