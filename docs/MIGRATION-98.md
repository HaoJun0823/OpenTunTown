# Batch 98：原始启动与通用游戏运行入口

## 范围与原始证据

从 engine Batch97 转向集成里程碑 M1。legacy/batch84
保持冻结。不是从旧兼容剧情或存档开始新游戏。

- 原 LE 数据对象 5A71C..6E149 是初始化数值区，
  与保存格式的已知数值数组同形，但并非 SM0。
  readOriginalLeData 读取原 span；readOriginalScriptRegisters
  复用原列表/旗标/变量校验。用已验证 DOMO 招募行
  边界校验五个技能列表相对指针，不跟随任意内存指针。
  原金钱500、时间5:00、RNG0、空随行队伍、主角
  ID1/Lv1/HP21/MP5、装备151/218/6/6/0、空包和旗标。
- @14571 设置原 directory byte offset 0x14，
  @1457B get_scene_index；原场景5 spawn12272，
  方向6、GF23，镜头(5,7)。@145DC 原ref4，
  @145F5 原ref2。OriginalGameResources 统一装配
  原 MAPA/MAPZ/SMMAP/WSK/MAPW/MAPWA/ORC、
  CHNA、LE RNG及可选影片/WAV。原boot不读取
  SM/MA，亦不跳过title直接调用ref500。
  房间初始加载仍是已有的有界 packed/live 投影，
  非全原 native init/occupancy/全部GF prepare。
- CHNA 系统调用允许原非地图演员 root slot0；
  当前槽/FFFF scratch 相关写入明确阻塞，@@
  不伪造一个普通NPC的resume。其他既有验证组
  原 actor-root 请求不变。
- @20F8F/@213A0..2152D 影片范围，复用已有
  原 MovieArchive 解码。新 owned movie event
  仅以 advanceMovieFrame 消费实际帧；未安装
  loader 的既有脚本调用保持旧阻塞。帧0写入
  current/reference/fadeBase palette，支持已知
  MT=544Dh 的首帧黑屏投影；后续仅已验证连续
  范围，未知重叠/回放/非连续请求阻塞。
  @20A19 原49自动声道样本指令在新host模式
  验证WAV资源，发布原sample-play请求，不声称
  声道分配、音频播放已实现。
- 原CHNA1/ref4实际播放请求 V0056 0+1/1+94，
  共95帧（archive实际100，不能多播5帧）。
  32次fade计数完成，原@@提交，原变量0=32。
  128次host推进后进入原ref2并明确停在0x50。
  未迁移标题图像、标题输入、菜单选择、ref1/500
  原新游戏长片及电影对白。原CD BIN仍未具备。
  既有fade/timer/cursor是数值投影/预览节拍，
  不是精确 DOS 实时时序或完整音画同步。

## 通用 field owner

- @1186A/1CEA2 按slot顺序共享MAPW sweep，
  @1E80A 的25-sweep packed callback及原
  52334 force-next值；@1186F/11B08 原
  frame clock 每完成一次 ordinary sweep
  只推进一次。fieldFrame保存暂停slot；
  OriginalGameSession在CHNA @@事务提交后从
  后继slot继续，同一帧不重复输入或时钟。
  原 MAPW flags/vars 合并至同一ScriptState，
  不人为重置随机、队伍、金钱或物品。
  跨map load的旧 sweep continuation 暂时明确
  阻塞（已完成的 CHNA 仍保留提交结果），避免
  按错误旧slot继续新地图。
- @21DDB/27DD5 有界四方向意图：实际占用bit
  27/31及严格bit25检查、raw byte offset、
  原GF1/0x16及GF23恢复；镜头使用有限阈值投影。
  不声称原自动sidestep、碰撞拾取/直接交互、
  区域bit28事件链、按键重复中断时序已完成；
  未支持的接触保持明确停止。地图输入失败不提交
  本次部分移动/扫描。原场景202原出生处右移命中
  bit28，安全停止且位置/完成帧数不变。
- 新入口在真实 CHNA battle request 上拥有
  ChnaBattleSession，不接收伪造外部战果；
  只有真实result才能resume，原25/48恢复及@@
  事务仍使用既有引擎。未做新特殊战斗或完整
  动画迁移。

## 实际原资源验证

tools/verify-original-game-98.mjs 只读原安装目录，
排除所有SM/MA，验证LE原数值及startup顺序，
对95个真实影片索引帧记录SHA256。
五个独立诊断房间5/200/506/531/552，各从原
spawn、相同pristine registers执行30帧，合计
150 ordinary frames/150 clock ticks，并经过原
packed callbacks。实际索引色地图和已验证GF
渲染为320x200 RGBA，记录输出摘要。诊断房间
不是新游戏自然剧情位置。

原场景82独立诊断不注入pendingScript、旗标、
坐标、属性强化、RNG或战果：
1. 第一普通帧完成；第二帧原slot29接近条件
   触发ref130。
2. 真实CHNA暂停于ORC20，原数值敌方E1攻击
   主角P2，伤害22，实际HP0败北。
3. 原战果分支及恢复通过@@；金钱500保持，
   主角原恢复位置23372。第二帧仍处于悬挂。
4. 恢复该帧剩余实体并完成1次时钟更新，
   完成帧数由1增至2；该次新输入不重复移动。
这是从原MAPW触发到CHNA、真实战斗、原败北
恢复再回普通调度的集成闭环。不是自然新游戏
的首战，也不是胜利或全剧情通关证据。

## 新浏览器入口

engine-player.html + src/player/main.ts；
独立的前端装配只依赖core，不引用compat/campaign。
用户自行选择原安装目录（非本项目内商业资源）。
原启动和诊断地图明确分开；支持原影片逐帧、
预览连续推进、地图方向键、共享原剧情等待/
对话/选择及普通攻击/实际敌方AI数值界面。
renderOriginalGameFrame 使用原索引色地图pass、
已准备的真实GF姿态、原palette；未准备的可见
演员不猜资源编号，报告计数。战斗尚未并入
完整画面、道具/技能菜单、音频设备及输入状态机。
build-engine-player.mjs 复用离线TS System封装
思路生成无外部网络依赖的独立HTML。
本轮严格TS、核心编译、standalone构建均成功。
Chromium实际导航本地file://及127.0.0.1 HTTP
均被 ERR_BLOCKED_BY_ADMINISTRATOR 拒绝；没有
宣称浏览器端到端验证。Node真实原资源测试及
RGBA渲染验证通过。既有标准Vite/Vitest平台
Rollup限制未重跑；使用现有Node核心适配器。

## 验收与下一阶段

648/648核心测试（新增6项），925模块依赖检查
无架构违反。原415引用审计、固定47次战斗及
97撤退审计逐JSON相同；未重跑所有其他历史报告
或旧4924流程。legacy分支内容不变。本轮重点
是M1装配，未完成M1原生菜单与真正可玩新游戏，
不可标为Alpha或全游戏完成。
下一阶段优先原title 50/4A/4B/41/35等呈现、
菜单及原ref1/500启动长片，原区域事件bit28、
直接接触交互、普通运行时跨图续扫、世界快照；
再从真正开场自然推进到第一场实际胜利。
