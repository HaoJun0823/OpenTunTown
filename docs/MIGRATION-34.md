> V0.35：新增原装备交换、教学510及发现程序只读识别；见 `MIGRATION-35.md` / `CAMPAIGN_EQUIPMENT_V35.md`。

# 批次34：统一事件执行与首个可保存的原版物品发现

累计01–34源码覆盖包，覆盖原工程前备份。
独立HTML与实际浏览器导出的两个V3存档另交付。
不包含原版EXE/LSK/SAV/音频。

## 本轮实现
- 校正原指令33：@2030E -> @2006A，普通物品交换，
  失败跳转；34 @20331 才是独立记录交换。
- 原商店CHNA1/71的17例重新验证：普通物品39–43，
  重复购买数量正确增加，任务记录不被误写。
- 新共享CampaignScriptSession用于区域脚本、
  NPC对白、调查发现；保留各原事件后置校验及事务边界。
- 新原发现点slot75/type7/引用8368 ->872，
  CHNA8真实对白及33加物品152、01隐藏原发现点、@@。
  调查成功后物品栏鐵刷子×1，避免重复拾取。
- 旧V30–33 V3兼容，新discoveryVersion:1保存
  精确原物品及地图隐藏修改；跨图保持NPC状态和战后数值。

## 体验
1. 打开 OpenTunTown-scene-demo-34.html，
   加载自己的正版 CHS.zip 或原资源目录。
2. 读取 `OpenTunTown-campaign-v3-before-brush-34.json`，
   玩家已在真实街道(193,24)原发现点，按F或调查按钮。
   继续原对白及等待，完成后物品栏获得鐵刷子×1。
3. 或读取 `OpenTunTown-campaign-v3-brush-34.json`，
   已完成调查并返回圓圈路(2,30)，可直接检查物品栏。
4. 继续探索、交谈、导出V3 JSON。重开后只需原资源
   与Web存档，不需要SM/MA。未导出进度不会自动保存。

## 验证
- 严格TypeScript编译、294/294累计Node test + strict
  assert适配测试（新增4，修正3个旧33测试）。
- 32/32真实资源验证工具，包括纠正后商店17例；
  旧首战、路径、地图、四名NPC及旧V3全部回归通过。
- 从实际完整任务链到V33，再31格、32次稳定JSON往返，
  原铁刷子对白及等待、取消重试、真实物品及隐藏、拒绝重复。
  13类互斥/错误范围/错误存档测试，保持战斗数值和记录。
- 真实Chromium无SM/MA载入旧V33，31格、关闭浏览器
  恢复，静止canvas像素一致，非法数量拒绝、跨图保留
  物品及最后往返，0 JS异常、0 HTTP(S)请求。
- 最终累计205格战后移动、7次换图、63654次受控381更新。

## 决策与局限
本轮逆向查明33旧实现错误，修正真实商店/调查期望；
旧实验存档可能含误归类记录，不进行不可靠自动转换。
目前明确调查/F是Web受控触发方案，仅原锚点(193,24)，
并未完成DOS原type7触发逻辑。其他物品发现点在当前
支持区域外，暂不开放；不会通过手动发物品冒充脚本。
共享执行器尚非通用实时事件队列；区域仍同步结束，
NPC/调查合作式推进。任意物品存档、消耗、创意合成、
装备变更、持久商店、后续战斗等继续迁移。
正式Vitest、完整Vite构建、DOS差分、Firefox/Safari
与移动真机测试仍未完成。下一批优先扩大真正可获取
原物品及道具交互，进一步统一游戏事件和持久状态。

## 复现
```
npm run typecheck
npm test
node tools/build-scene-demo.mjs
npx tsc -p tools/tsconfig.lsk.json
node tools/verify-campaign-discovery.mjs "/path/to/CHS/TunTown"
node tools/verify-shop-vm.mjs "/path/to/CHS/TunTown"
```
