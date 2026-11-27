> V0.26：原27 GO及普通27已经实际执行，实验室198至@@，并经原portal及走廊107至@@；仍为隔离预览。详见 `MIGRATION-26.md`。

# 批次25：原搬运演出与临时主角恢复

累计01–25源码覆盖包，覆盖前备份原工程。
独立HTML另交付，包内无原游戏EXE/LSK/存档/音频/字体。
本地正版资源驱动Web引擎，不执行DOS程序。

## 新成果
- 原区域16搬运分支继续运行；从V0.24实际初识与
  16格地图进入继承309、记录71，不预设310。
- ErrandLeadPath.ts：原无遮挡纵轴优先、异轴相邻步
  合并的寻路子集，实际38/39/3B，临时slot4动态创建。
- 原MAPW439/440的真实搬运目标/停止指令，type5
  调度、继承大米438行为；实际原搬运动画与逐格移动。
- PaletteEffect.ts：原02全VGA色板饱和减法，22次
  淡出为全黑。原14/07节奏参数保留，等待仍手动。
- 原3A恢复主角，原15调整演员及位置；实际执行到
  CHNA5+734A的27 GO198/场景505。目标确认为CHNA1
  index198 +31BD。此次跨场景接续仍停止，不完成310。
- HTML避免临时主角与可控主角重复绘制；实际原精灵、
  VGA色板及调试状态。隔离预览安全回滚。

## 体验
1. 打开 OpenTunTown-scene-demo-25.html，载入原CHS.zip
   或完整目录。初识/搬运本身无需SM/MA。
2. 保持原始地图基线，点击「初识大米 → 区域16搬运演出」。
3. 完成25段初识对白及49次画面请求；可勾自动剧情帧。
4. 选择「逐格前往区域16」，实际16格移动触发原239。
5. 继续3段对白、207次画面请求、9次等待。
   观察临时主角的五个移动更新、两角色搬运及淡出。
6. 原脚本恢复主角后在27 GO198安全停止；
   原始正式地图/坐标/颜色/状态恢复。旧入队、随行、
   胜利存档入口继续可用。

## 验证
255/255累计Node test + strict assert适配测试通过（新增9）。
严格TypeScript编译通过；24项真实资源验证/扫描通过。
指定424条初始NPC引用：296结束、43战斗暂停、
76其它停止、9空脚本。不是整游戏完成度。
Chromium最终HTML实测：74事件初识、16格行走、219事件
搬运、临时slot4、440、全黑Canvas与回滚色彩恢复、
实验中拒绝正式导出、V1回滚、旧入队/381、
旧独立胜利V2保存恢复。0 JS异常、0 HTTP(S)请求。
首次编译缺少offsetToTile导入，已补齐。
首个执行探针在3A前过严地要求两个搬运行为走完；
核对原72FE定位指令后按实际脚本修正，最终到27。
只迁移明确无阻挡路线、已跟踪动画/演员与手动节奏；
未实现完整原寻路、动态占用、地图重载、永久队伍、
正式Vitest/完整Vite build、DOS逐帧及多平台真机。

## 下一阶段
实现明确场景505的原GO接续及原CHNA1 index198
（+31BD），保留309/310草稿和已发生的地图演员改动。
继续该实际剧情直到正常恢复/结束，再验证返回原入队分支，
由原脚本产生311/315，连接V0.22已验证的招募机制。
不把310提前设置或已到GO当作任务完成。

## 复现
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-rice-prelude.mjs "/path/to/CHS/TunTown"
node tools/verify-rice-behavior.mjs "/path/to/CHS/TunTown"
node tools/verify-rice-recruitment.mjs "/path/to/CHS/TunTown"
node tools/verify-cinematic-rehearsal.mjs "/path/to/CHS/TunTown"
```
