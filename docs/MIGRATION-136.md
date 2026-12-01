# Batch 136：原命中血条、状态图标与逐行位移

基线 `5c77796`（Batch135）。继续沿用原战斗数值
owner、GF动画、MAPW回调及单一HP display时钟。
新增绘制消费端，不改变伤害公式、AI或剧情分派。

## 原语义证据

- `13173..13234`：原配置1CA22 bit40启用
  血条时，普通伤害采用83h/84h外框（计时>=7
  且偶数步闪烁）；恢复/闪避仍走数字分支。
  y为BF59/C279相关基址中的C279+GF y偏移+
  13F79低字有符号值。内层82h为previousHp，
  81h为当前HP，坐标+1/+1。`1340C`计算
  low32(30*HP)/maxHP，零除数取零；原右界
  无符号检查<=320。使用原始图像及独占右裁剪，
  不缩放。已有13264/132BB时间和HP提交不改。
- `12203`：按物理slot顺序在实际global
  display边界取得递增前的寄存器，再由已有
  advanceOriginalHitDisplay提交。数字与血条
  互斥。动作和idle均消费同一HP状态，不从
  两次HP差重新推断伤害。
- `12B34..12BB0`：普通演员扫描绘制原EB19
  状态位图标，基础坐标BF59+GF x+20、
  C279+GF y。MENU.WSK 184h+bit，逐位升序，
  只有实际置位才移动8像素。原bank 400帧，
  位0..11的12图元存在，其他越界显式诊断。
  type12/17/20/21延后演员不冒用普通图标pass。
  原扫描与遮挡仍是134有界投影，并非精确DOS。
- `2B23C`通过MT dispatch进入`2B97E`，
  DS:5B31/5B49/5B61为DS:5375表偏移。
  初始化0x108..0x18c，34个有符号dword，
  原22808..22824写回同一组值。直接读取用户
  EXE，未内嵌原表或生成正弦近似。
  可见MT绘制以当前共享相位开始，每行+4，
  local>=limit回到start；全sprite完成后全局
  +4，global>limit才回绕（保留两种不同边界）。
  顶部裁剪不先推进波表；完全裁剪不推进。
  逐行位移在原未偏移裁剪后按线性VGA地址写入，
  宿主越界写显式记录。重复FD在此模式为实际
  填色，重复FE仍透明。raw dispatch为2B52E
  不透明复制，不推进MT相位。
- `12D55..12D82`：4000h模式接入现有battle
  renderer；仍尊重0400h优先。row相位在
  已有idle/global action callback计算，浏览器
  重绘不推进；最终清理快照也不额外推进。
  局部预览入口按原初始化种子重置，未声称
  已贯通原菜单及field的全部共享时钟。
  原31878、336FD等调用2B23C使用MENU帧
  2Fh；当前菜单仍为host控件，未复刻原选择器。
- 播放器新增“命中：数字/血条”选项，默认
  原EXE bit40，当前战斗期间禁用；只影响下场
  战斗，未改变原存档或资源。

## 验收

851/851核心（+9）；1112静态依赖无违规。
实际原ORC108、技能192/293/304/201各自
运行numbers及bars两模式，共8组/192视觉快照。
每组capture开启/关闭的numeric、GF、MAPW、
音效及RNG一致；36血条图元（12帧）、72状态
图元（70帧）；70帧去除HUD后的RGBA确实不同，
重复render结果一致，零partial诊断。

实际原row表34相位，原MENU47（native
31878/336FD所用）及WSK237/frame0两素材，
8种边缘/可见/完全裁剪位置共544独立光栅用例，
34816000个输出索引逐像素独立核对，340用例
区别于普通绘制。后者WSK为显式诊断种子。
381个实际MAPA/GF绑定、1480不同WSK帧，
未见原4000h绑定或游标帧；不能据此声称自然
战斗已经触发扭曲，直接菜单服务仍待接通。

47/47固定原战斗（134 phase1、18 phase11、
5 phase15）提交；状态27组诊断22完成，5组
原选择器不分配，24周期命中。自然开场6处FE
保留，首战10动作、269快照，RNG164，奖励
20金钱/4XP/3创意，战后520金钱/187脚本/
1532帧。数字默认模式保持109命中数字图元。
历史两处战后RGBA差异保持记录，不替换裁判。
最终浏览器标题、新游戏、原确认面板、29个
音效、自由移动、显示模式切换/恢复、暂停、
问题报告、诊断分离、返回标题及移动视口通过，
零页面错误/HTTP请求。未做完整浏览器战斗链。

固定/自然/状态探针早于最终小范围事务提交顺序、
低32乘法及透明越界守卫整理启动；整理后重新
通过核心、双模式HUD、row raster和最终独立
HTML浏览器。无DOS逐帧对照。Vite缺vite/client，
Vitest权限拒绝，离线核心及HTML独立构建通过。

## 剩余

311已知原入口、126核验关系，不是已实现函数数。
分派成熟度维持CHNA113 partial/6 decoded、
两MAPW各33 partial。完整原HUD/菜单、原窗口
交错扫描、全局row时钟、VGA fill持续时间、
并发调度、存读档及原机节拍仍未闭合。
OPENING-EXPRESSION-001待用户确认，
AUDIO-CLOCK-001继续保留。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-battle-hud-136.mjs "$T" "$R/hud136.json"
node tools/scan-original-row-mode-136.mjs "$T" "$R/rowScan136.json"
node tools/verify-row-raster-136.mjs "$T" "$R/rowRaster136.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed136.json" --continuous
node tools/verify-impact-pool-133.mjs "$T" "$R/status136.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural136.json" --continuous --visual-134
npm run build:player -- "$R/player136.html"
python tools/verify-player-visual-136.py "$R/player136.html" "$CHS" "$R/browser136.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

证据 `docs/validation/hud-136.json`。发布只含自研代码、
最小语义验证数据，不包含商业素材或截图。
