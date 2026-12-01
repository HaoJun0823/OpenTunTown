# Batch 140：原版战斗命令菜单与目标检测

基线 `8dd5931`（Batch139）。使用实际EXE表、
MENU.WSK、GF演员及同一战斗数值owner，恢复
四方向原版命令图标和普通攻击的鼠标目标选取。
不把现代界面或未迁移原modal phase写成已闭合
原函数；无角色/剧情ID专用运行逻辑。

## 原始证据

- 3077A..30863：原8B26命令菜单开启分支；
  3079F..307F5将鼠标坐标钳在x24..268、
  y16..163。30806..3083F写90B7/90CB
  五组坐标：上(x,y-16)、左(x-24,y)、
  右(x+24,y)、下(x,y+16)、中心(x,y)。
  30885..308C1按0..3原命令顺序检测
  inclusive x+24/y+24。原8B26 bit3在
  34F63..34F77展开期间关闭。这里通过
  原展开帧<=5拒绝提前点击。
- A69F表四入口31001、31271、312C6、
  3131B，分别普通攻击准备、phase13技能、
  phase14道具、phase17防御/休息。命令
  序号对应原方向；不把原phase8中间态或
  205..209一过性教程脚本冒充已经执行。
- 34EC9..350B3读取MENU.WSK，中心角色
  图像来自原队员field6D871（使用现有
  sourceSlot映射处理物理槽交换）。原91BB
  在34C2D由实际角色图像字段写入。34F17
  按队伍方向分别x-1/镜像和x-6/正向。
  从用户EXE 59187读取五帧基值；59107
  读取3组40-byte signed dword展开记录
  （每组五X偏移+五Y偏移），590DF读取
  10 dword摆动记录。0..5帧按frame>>1
  选展开，6..8静止，9..11摆动；35096
  自增，达到12回6。选中帧+1，最后再
  绘制一次选中图标。原MENU的四组图标
  实际为24x24，包含raw/MT两种格式。
  原中心第5行是1x1帧。鼠标hover映射
  到highlight是host操作适配，不声称
  已迁移3064B点击toggle/919B寄存器。
- 32852/3285E：原9023为源演员，原物理
  槽扫描使用当前sprite frame目录的宽/
  高，C279/C8B9与BF59/C599相加后经
  28363（仅FFFF FFEB..FFFF FFFF钳零）；
  frameWord 1000h/800h分别减128再做
  unsigned屏幕边界判断。原7691/7695+12
  是鼠标中心。host传入画布像素中心，
  保留inclusive矩形/物理slot顺序，
  不用alpha命中替代。只接普通敌方攻击
  的已支持目标范围；32BEF action-aware
  revive/self/特殊标志、顶部头像、区域
  选择及原8B10/8B14闪烁暂不迁移。
- ChnaBattleSession持有独立menu owner，
  未确认菜单不消耗行动槽、HP、MP、RNG、
  MAPW或GF帧。可读菜单状态与实际选择锁存
  匹配；敌方续接期间隐藏，完成后同一合法
  选择恢复。切换队员、已选中角色失效或
  自身行动提交即清除，不能跨选择泄漏。
  画布渲染仅消费快照，不推进展开帧；
  单独host presentation tick（60ms）
  在等待模式下也可展开动画，不冒充真实
  2FC27节拍，不额外推进战斗主扫描。
- 标准播放器：准备就绪后右键/原版战斗
  菜单按钮打开；左键图标选择攻击/技能/
  道具/防御休息类别；攻击可直接点击
  画面敌人，原native action仍统一走
  Batch137续接owner；技能、道具、防御/
  休息继续用已有host控件。Esc或再次
  右键关闭。保留原有可访问现代控件、
  等待/持续模式、音乐、文字、报告等。
  未将完整原菜单phase栈接入主调度器。

## 验收

874/874离线核心（+6），1129静态依赖零违规。
原SM0双人队伍、原scene202 encounter1/2及
四个真实随机游标，共8组，显式诊断调整
队伍HP/速度/防御。原MENU帧和EXE实际
布局表驱动渲染，288张快照均区别于无菜单
画面，24组边缘/中心anchor，32次四方向
命令选择，8次实际敌方矩形选取并发动原
普通攻击，209次动作续接。每次菜单开启、
展开、点选、取消均不变更正式numeric、
GF、MAPW或path pool；重复绘制hash一致，
展开phase不跳步。4组敌方动作等待前后
菜单owner保持，换人后菜单清除。该验证
不是完整原版技能/道具子菜单或自然通关。
合成测试覆盖钳位、展开循环、点击顺序/
inclusive边界、选中绘制、实际目标矩形及
packed flags/窄负值原规则。

47/47固定原战斗（134 phase1、18 phase11、
5 phase15）；Batch139双人选择、1334已
选中期间扫描、16敌方行动、24换人及6个
选中致死释放回归通过。独立HTML实际ZIP
导入、标题、新游戏、开场、音乐、地图、
暂停、设置、问题报告、诊断、回标题及
移动布局通过，零page error/HTTP请求。
完整浏览器战斗菜单链仍未验收；实际菜单
渲染、命令及目标点击语义由core资源测试。
标准Vite缺vite/client、Vitest权限拒绝，
离线core、独立HTML及架构审计通过。
无DOS实际逐帧/设备差异裁判、完整IDA导出。

自然开场、伙伴招募、首战胜利与战后剧情
回归通过（默认等待、既有攻击意图；不声称
经过新增浏览器菜单）。10动作、259续接、
269快照、20声音请求；RNG164、奖励
20金钱/4XP/3创意，战后520金钱、187脚本、
1532场景帧保持。历史战后RGBA差异不改裁判。

## 剩余

已登记335原入口/处理点及144条核验调用关系，
不等同完整函数。分派成熟度不提升。原
phase8/4/13/14/17完整菜单生命周期、原
鼠标按键状态、技能/道具页缓存、教程调用、
选人头像与面积目标、菜单与主扫描原时钟
交错，以及多角色并发phase仍待迁移。
原机节拍、历史画面差异、存读档和已记录
开场表情问题继续保留。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-command-menu-140.mjs "$T" "$R/menu140.json"
node tools/verify-turn-selection-139.mjs "$T" "$R/selection140.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed140.json" --continuous
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural140.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player140.html"
python tools/verify-player-visual-140.py "$R/player140.html" "$CHS" "$R/browser140.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证证据 `docs/validation/command-menu-140.json`。
仅发布自研源码及最小语义验证数据，不含原商业
素材、截图、音频、完整逆向清单或IDA数据库。
