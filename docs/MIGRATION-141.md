# Batch 141：原技能/道具选择器、目标资格与复活入口

基线 `18161f1`（Batch140）。迁移31370共享列表、
31BA6/31BC8滚动缓存、319B1确认及32BEF目标
资格的有界子集。接入既有原动作续接owner，
不新增按剧情/角色/物品ID的运行特判。

## 原证据与写集

- 31370先调用31BC8恢复91C3/91C7，31375
  用6填充200个dword；31386按原source ID
  列表顺序读到0。23E94解MAPZ，4833为
  item.fields[3]，先test80h入8B40，再test40h
  入8C08；其余排除2000h/100h/8000h，入
  8CD0。31B91查第一个6写入。每category间隔
  200字节=50 DWORD。本轮保留49有效项及终止6
  的有界容量，超界显式停止，不重现内存越界。
  6空值不占有效条目，原0终止后不读。
- 31632..317B2读六行。91C3为byte offset，
  91C7为0..5行；31887..31933上下键到边缘
  时移动4字节，非整页6条。31BA6/31BC8
  保存/恢复3组cursor pair；原333D4按当前
  party物理slot复制6dword缓存，334A6回映
  原技能行，334D6用共用道具缓存。
  ChnaBattleSession使用现有sourceSlot映射后
  的skills，按真实选中actor key独立缓存，
  道具用同一cache；删除物品后将过期滚动
  偏移钳到当前有效范围，空白行确认拒绝。
  原全局跨战斗缓存生命周期尚未闭合。
- 319DA/319DD/319EE重新读选中ID与ORC
  定义；319F3..31A18先比较flags.low16与
  MP，再test bit31，失败回列表。原3356A
  在道具确认后清low word。本轮
  originalStockConfirmReason同时服务原菜单
  和native prepareSharedStock，不增加另一
  套库存/MP owner。列表显示未支持或无目标
  的实际条目，不假装所有数值可用项都完成GF。
  已有支持的物品消耗仍走exchangeInventory；
  33574的bit4000保留道具分支等尚未全迁移。
- 32BEF..32C6E: bit31必需，bit19禁止，
  type3禁止，defeat bit2需action bit20，
  其余活行self需action bit29。直接选择原
  谓词返回EAX=0合格，不以HP>0代替。
  共享native stock prepare和列表发现接通
  此谓词，保留已有动作形状、side和退出
  守卫。旧phase15StockChoices过滤alive
  丢失可复活对象；现native候选包含实际
  active/type非3败北行，再由同一prepare
  资格检查，普通绷带不准复活。
  原GF-only flags、顶部头像目标、完整area/
  特殊消耗等分支仍不宣称闭合。
- 31421..31446原panel(96,44,128,128)；
  0x592FB三palette上界从用户EXE读。
  2EC34对现有indexed framebuffer逐pixel
  取VGA R+2G+B>>5，AL SUB、unsigned上界
  钳位，非浏览器alpha近似。35812用实际
  MENU.WSK 296..303八像素边框；58B34三
  category图标基值、92D3/92E7初始tab均读
  用户EXE。31449颜色和3165B..317B2原名、
  数量/MP位置及色字节，24F64用52+digit
  和8px advance，2384F/238B9原滚动条；
  31851 cursor 47在x96,y63+16*row。
  实际原名用CHAIN.DSK mask和既有文字服务，
  先背景/边框/数字/名称，再scroll/cursor。
  描述通过可访问host控件显示；原31BE8
  底部原字体框、全部原按键/鼠标状态和
  展开帧时钟仍待迁移。空白行不绘制假内容。
- 31AFE同一行再次点击确认，y-68>>4。
  host画布点击、键盘或可访问控件进入
  同一stock menu；确认只保留owner与
  actual ID，实时重新读取targets。用户
  点击GF矩形或目标按钮时产生原stock意图。
  持续战斗期间敌方续接隐藏选择并保留
  合法owner；换人/自身行动完成/失效清除
  意图但不抹掉该battle的滚动cache。未
  确认时不写HP、MP、RNG、MAPW、path/GF。
  非法/无效目标返回列表，不执行虚构命中。
  原四方向菜单、直接攻击/防御/休息控件
  及原入口均保留。

## 验证

882/882核心（+8），1136静态依赖无违规。
8组真实ORC108资源诊断（四游标、两种列表），
68张列表绘制快照/逐次重复hash相同，
16个MP不足拒绝，技能10条、道具7条逐DWORD
滚动，两分类/关闭重开缓存保持。8次实际画面
目标确认及动作执行，136续接；4次道具各扣1。
另真实ORC2双人2组技能cache独立、道具cache
共享且敌方动作后保持；大米P0实际skill8扣
10MP、39续接；非战斗装备不能确认。实际531
MAPZ定义扫描未发现非空名称解析或ORC action
访问失败，空名不绘制。诊断学习/HP/MP/物品
种子经过显式调整，非自然成长数据。

复用verify-hp-revival-131 --menu-141，
真实ORC2六种复活物品，经新列表发现实际
defeat actor、确认、137逐步接口命中及库存
扣除，6/6复活并最终胜利；原绷带/空槽拒绝。
两组连续战斗对照也通过（其中历史诊断含
一败北，不把所有诊断战斗算胜利）。完整
证据仅保留六组复活要点，原巨大帧日志留本地。

初次专项测试将skill8人为塞给hero而非其原
正常角色，真实CHNA GF target-not-bound
显式停止。保留为未支持诊断边界，不放宽
运行限制。正式滚动测试用已验证的phase11，
另以真实大米P0完成skill8正MP消耗。
离线runner缺toHaveLength/toContainEqual
matcher，改用等价断言后882全部通过。
未将初始探针失败隐瞒为已修复语义。

47/47固定原战斗（134 phase1/18 phase11/
5 phase15），6实际续接动作对照及20动作
693续接、取消/故障回归通过。27状态诊断
22完成、5原选择器未分配、24周期命中。
最终core及实际菜单cache/cost、独立HTML
采用最终源码；固定/续接/复活/状态/自然
探针早于末尾blank name和绘制顺序整理，
这些末尾改动仅为呈现层。最终浏览器正常
ZIP导入、标题、开场、音乐、地图、设置、
返回标题和移动布局通过，零page errors
和HTTP请求；未验证完整浏览器内战斗列表。
无DOS逐帧/设备裁判、全量IDA导出。
Vite缺vite/client、Vitest权限拒绝，离线
core、standalone build和架构审计通过。

自然开场、招募、首战及战后剧情回归通过。
默认等待及既有普通攻击意图，10动作、
259续接、269快照、20声音请求；
RNG164、20金钱/4XP/3创意奖励、战后
520金钱、187脚本/1532帧保持。历史两处
RGBA差异保留，未改历史裁判。自然链不是
新浏览器菜单全链测试。

## 剩余边界

原modal phase13/14/4完整调度、原鼠标拖动、
8B26/91CB等原跨战斗寄存器、教程调用、部分
原动作与道具特殊flag、顶部头像/area资格、
底部描述面板/原机节拍及多角色并发phase
尚未闭合。已登记350原入口与159核验关系，
不等同完整函数，185分派成熟度不提升。
开场红发表情问题仍记录待用户确认。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-stock-menu-141.mjs "$T" "$R/stock141.json"
node tools/verify-hp-revival-131.mjs "$T" "$R/revival141.json" --menu-141
node tools/verify-native-battle-123.mjs "$T" "$R/fixed141.json" --continuous
node tools/verify-resumable-battle-137.mjs "$T" "$R/stream141.json"
node tools/verify-impact-pool-133.mjs "$T" "$R/status141.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural141.json" --continuous --visual-134 --resumable
npm run build:player -- "$R/player141.html"
python tools/verify-player-visual-141.py "$R/player141.html" "$CHS" "$R/browser141.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

验证 `docs/validation/stock-menu-141.json`。
发布仅自研源码/最小验证数据，不含原商业素材、
截图、逆向清单及IDA数据库。
