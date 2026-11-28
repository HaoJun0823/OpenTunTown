# Batch 106：鬼屋大厅区域剧情与原图像释放换图

基于 Batch105 `2e46178`；不改原始数据、不增加场景/人物/剧情
白名单，不使用历史compat剧情入口。所有进展从原新游戏开始。
本阶段主攻真实 `0x51 → 0x27 TS` 呈现资源边界。

## 症状、证据、根因及修复

- Batch105完成ref504/395招募。自然scene502继续向东，原
  type13标记与3格主角足迹触发region6/ref111；未置145/146
  时原条件判断直接@@。至region5/ref108，原角色路径、对话、
  临时主角移动、34记录与11旗标实际执行。ref108在
  CHNA1+5A57 @@，flag142、146和记录60由原数据产生。
- 向西返回region6，原111依据146进入6B0D分支，
  再跳112；原6C71/50、6C73/4A bank712、6C77/4B 1、
  6C7B/41 4800、6C7F/51、6C81/27 1008 TS。
  旧世界会话在27错误拒绝仍在显示的、已释放的图像。
- 原EXE @20C66 OR 5234D bit1、向资源使用表写FFFF，
  调14C27；既有Batch101已验证不可变资源缓存重置，不应
  把51解释成清空剧情数据。@1FF86解析原27，TS在1FFC7
  附近写52358=1，调用1537A加载目标。既有transitionRoom
  按原数据打包场景、重建目标palette/镜头/队伍、TS保持
  音乐寄存器。合法51之后的27是第三种全覆盖呈现交接，
  与原有51→world draw和51→movie first frame同类，
  不应永久阻断。TS是音频标记，不是旧图像的保留标记。
- 修复ChnaWorldSession：未释放图像仍拒绝转场；已释放
  才交给原通用场景服务，在其成功后清除旧bank/index/
  next/release及旧影片/文字层；不改动原palette.renderControl、
  mapImageControl、世界旗标、路径或音频配置。4B每次新
  图像绘制建立新的拥有关系，清掉此前释放许可；不可借旧51
  跳过当前图像所有权。
- 三项合成回归：真实MapImageArchive两帧，50/4A/4B/
  41/51/27 TS正常结束、图像层释放并使用目标palette，
  原音频数组不变；无51失败、旧图释放后新4B再27失败。
  两种失败均不可提交。继续维持原输入/事务安全边界。
- 原105实际路径复现后，502→504（共享header266174）
  的ref111完整@@，不是诊断入口或外部传送；主角17824
  = (38,18)，队员395继续由原MAPW445管理，flag145、147
  实际设置。原52次输入意图（含续扫）增加38个主循环帧，
  从351→389。有效ref108有28次外部推进、ref111有27次。
  场景504是大厅同头别名，不称作另一张新地图。
- 689/689核心Node测试（105=686），946条静态依赖零违规。
  核心TS及独立HTML构建通过。标准typecheck/build缺
  vite/client，npm test vitest权限错误，离线回退不声称
  原Vite/Vitest成功。无可用IDA服务或DOSBox逐帧原机对照；
  依据已存IDA证据及原EXE/CHNA字节。原CD BIN缺失，未
  验证音频播放。自然首战仍待验证。

## 重现

npm run build:core
node tools/verify-original-game-106.mjs /path/to/CHS /tmp/verify106.json
npm run test:core
npm run audit:architecture
npm run build:player -- /path/to/player.html
python tools/verify-engine-browser-106.py /path/to/player.html /path/to/CHS.zip

## 最终整合验收

- 真实原图像 bank712/index0 RGBA SHA256：
  5a214032c0a4967c845d5553daf11c4aa0367c41ae6236d0b8655a1e441c3a66。
  保留原41/4800等待，成功51后TS装载；目的palette和
  地图渲染接管，原音频十word配置保持一致。
- 自然场景504提交时10:52、offset17824；随后实际输入
  idle/下/下/下及向西，50输入意图增加40普通帧。
  通过原region6/7条件事件，最终region1/ref758 @@，
  紧接region2普通portal 504→481（鬼屋中庭），
  原spawn5356=(55,16)，10:55。队员395的原持久
  GF33344/MAPW445仍在队伍内。无外部场景或状态注入。
  自然累计33个已提交脚本（含原条件无动作返回的重复
  区域事件），429个普通帧，不等于33段不同主线剧情。
- 最终完整Node真实资源回归exit0，保留独立3自动碰撞、
  5房间150帧、202→264→201、1132↔1133、
  238足迹、7→6及独立ORC20败北恢复。
  验收脚本最后修复了报告数组共享引用并固化实测中庭
  检查点；未重新运行这份仅报告/断言微调后的脚本，
  实测JSON用于核验其固定值。
- 最终Chromium整合入口回归exit0：真实ZIP、完整ref500、
  三鼠标会话、实际Space及独立碰撞756、原门户与标题，
  0 pageerror、0 HTTP(S)。新的ref504/108/111及走到
  中庭为Node实际资源和RGBA渲染验收，未在浏览器重放。
- 尚未自然触发第一场战斗；下一轮从481实际队伍和剧情
  状态继续中庭/吊桥/街道任务，而非使用独立ORC预览冒充。
