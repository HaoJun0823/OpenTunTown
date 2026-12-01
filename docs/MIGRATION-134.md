# Batch 134：FE 人物附加层与原资源战斗画面

基线 `d57e384`（Batch133）。继续使用唯一的原指令和
战斗数值owner；此次增加绘制消费端，而非复制一套战斗。

## 原始证据

- `13561` 读取当前WSK/帧字及BF59/C279屏幕基址，
  加C599/C8B9有符号像素偏移。
- `13670..136D0` 在非战斗模式，读取当前GF PC
  的连续FE四字节记录；第二字节低7位为帧号、
  bit7为水平翻转，第三/四字节为有符号坐标。
  使用同一WSK和独立屏幕基址；不推进GF PC。
  旧stepper正确跳过FE，但绘制端从未消费FE。
  新fieldOverlays只读游标并复用原索引色blit。
- `12934` 调用`12A86`及`12C37`，普通演员扫描
  跳过type3/7/8/9/13，12/17/20进入后置绘制；
  type17在第一个后置扫描消耗。预览采用普通
  map offset/slot排序与两个后置pass，不伪造
  原窗口扫描所有遮挡细节，也不修改实体type。
- `12D1D` 解析帧字800h/1000h为x/y减128。
  绘制战斗使用独立屏幕基址而不是把战斗演员
  再按探索地图坐标绘制。真实GF帧/相机/调色板、
  当前非战斗地图pose、type12/20共享同一视图。
- action frame观察器只在原有global callback上
  捕获视觉寄存器，阶段结束捕获清理后最终状态。
  phase15 observer在完成续接检查后记录此前的
  global frame，音效按原有journal前缀差分，
  确保声音只消费一次。最终commit之后才移交
  visual snapshots，不提交失败动作的画面。
- 普通播放器在60ms预览时钟播放已提交动作的
  snapshots，暂停时冻结，演出完毕才开放后续
  操作，音效按相应快照发出。XMI音乐时钟不改。
  这是有界串行动作的演出桥接，不是实际异步
  并发DOS调度。原type7状态sprite由原扫描排除，
  F4/VGA、F5、tint等仍保留记录但未完整光栅实现。

## 玩家反馈 OPENING-EXPRESSION-001

实际从标题开始的3159开场回调中，scene8第
3105、3109、3118、3119、3120、3121个边界，
同一slot6/id26使用WSK745基础帧13，原GF
110/111的FE附加帧14/19/15/17/18/17。
六次附加层之前均未画出，新旧RGBA相差327..335
像素，坐标(-8,-53)。确认为实际开场的附加层
遗漏；仍请用户确认是否完全对应红发伙伴问题。
未修改原MVE解码器，不声称已经定位所有表情缺失。

独立实际MAPA绑定扫描381种，最多128 cursor/绑定，
12个附加层记录、7种WSK附加帧，未遇阻塞。
scene7和200的原资源绘制探针分别改变314/97像素。
这些是显式诊断相机，不是自然剧情执行证明。

## 回归

833/833核心（+4），1084依赖边零违规。
自然首战10动作捕获269张视觉快照，204次type20
出现于快照，20音效请求与原action journal完全
一致。每次动作都有多个不同RGBA及位置变化。
原自然首战结果不变：RNG164、奖励20金钱/4XP/
3创意、战后520金钱，后续1532帧/187脚本。
两处历史战后像素hash仍不匹配；保留独立MAPW
重放及原558 idle-only历史对照，非DOS裁判。
ORC108实际技能192/293/304/201四次动作
(三phase11、一phase15)捕获96张快照；打开/
关闭捕获的numeric、GF、声音、MAPW状态完全
一致。快照仅呈现，不重复扣血或消耗技能。

最终独立HTML Chromium实测标题、自然开场、
原确认面板、29个音效请求、自由移动、暂停、
报告下载、诊断分离、返回标题与移动视口通过，
零页面错误及HTTP请求。浏览器未执行全自然战斗；
战斗视觉与声音前缀验收通过core真实资源探针，
不冒充浏览器战斗全链或实际人耳同步测试。

294已知原入口、115核验直调关系，非完整IDA
函数数或已实现函数数。原185分派成熟度不提升。
标准Vite缺vite/client、Vitest权限拒绝，离线
核心与独立HTML构建通过。没有DOS逐帧对照。
原机扫描遮挡、LUT/色彩、伤害文字/状态图标、
VGA fill精确持续时间、完整战斗HUD、并发调度、
存读档与CD音轨仍待实现。音频节拍问题保留。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-field-overlays-134.mjs "$T" "$R/overlays134.json"
node tools/verify-overlay-pixels-134.mjs "$T" "$R/overlays134.json" "$R/overlayPixels134.json"
node tools/verify-opening-overlays-134.mjs "$T" "$R/opening134.json"
node tools/verify-battle-visual-134.mjs "$T" "$R/stockVisual134.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural134.json" --continuous --visual-134
npm run build:player -- "$R/player134.html"
python tools/verify-player-visual-134.py "$R/player134.html" "$CHS" "$R/browser134.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

完整证据 `docs/validation/visual-134.json`。
发布不包含原版图像、音频或截图。
