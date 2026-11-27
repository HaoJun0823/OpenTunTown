# 批次40：第二场原版主线战斗及战败分支

累计01–40源码覆盖包，覆盖前备份。
独立HTML与实际浏览器V3体验存档另行交付。
源码包不包含原EXE/LSK/SAV、原音频或原图像素材。

## 本轮完成
- V39实际247触发线(58,26)→原相邻格(57,26)，
  原MAPW381稳定循环及region18条件检查。
- 原CHNA2 247首段完整人物演出至4C61，347条动态trace、
  88可见事件/13对白；大米及临时主角实际33次分组移动。
- 原战斗2：土頭与漢堡走路。实际队伍属性、HP/MP、经验、
  铁刷子装备与RNG继承，原ORC敌人和库存。
- 实际原AI使用小燃燒彈、真实8行动战败；
  同一原游标继续到4FAF的25原数组恢复边界，严格停止。
- 原任务63、504、首战历史及V3稳定检查点不修改；
  506/507未提交，未声称完成第二战。取消整段事务，
  原存档及地图恢复。

## 体验
1. 打开 OpenTunTown-scene-demo-40.html，加载自己的
   原CHS.zip或同根完整资源目录。
2. 导入 OpenTunTown-campaign-v3-before-battle2-40.json；
   这是实际浏览器往返的V39触发线前存档，非第二战后存档。
3. 点击「开始原247剧情／第二战（预览）」或向左走。
   继续原人物演出，出现第二战请求时使用现有战斗面板：
   初始化、推进到就绪、选择敌人、执行我方或原AI行动、
   完成行动。战斗结束可继续原脚本。
4. 战败到达原25恢复边界后，点击取消对白返回正式进度。
   可重新挑战或回到既有可探索区。活动战斗/演出不保存。
   不修改原DOS存档。

## 验证与边界
- 严格TypeScript、独立HTML构建、333/333累计Node
  strict assert适配测试（新增3）。
- 本轮40项真实资源验证工具中32项确认通过；其余8项
  未取得本轮完整结果（累计运行时限/超时），V39旧记录
  保留。具体列表见validation-status-40.json。
- 独立原链重建→247真实完整战前、8行动战败、
  原恢复边界、11类错误拒绝、精确回滚通过。
- 实际Chromium无SM/MA演出、战斗及回滚通过，
  0 JS异常、0 HTTP(S)请求。
- 第二战的胜利及战后恢复未实现；当前队伍普通攻击
  测试战败。PDA实际开发、玩家道具/技能、成长及
  后续剧情需继续迁移。现有UI是数值战斗实验，
  非完整DOS实时战斗/声画调度。正式Vitest、Vite、
  DOS差分和跨平台真机未完成。

## 复现
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-campaign-base-return.mjs "/path/to/CHS/TunTown" base38.json
node tools/verify-campaign-base-exit.mjs "/path/to/CHS/TunTown" base38.json before247.json
node tools/verify-campaign-plot247.mjs "/path/to/CHS/TunTown" before247.json
```
