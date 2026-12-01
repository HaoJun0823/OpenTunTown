# Batch 135：原索引色战斗光栅与命中数字

基线 `7cbe213`（Batch134）。本轮补齐已有 GF 与
HP display owner 的绘制消费端，不新增伤害计算或剧情特判。

## 原始证据与实现边界

- `12D55..12E82` 读取原始帧字/绘制标志，优先
  0400h（remap1），再4000h（逐行位移，尚未
  接入）、2000h（双索引混合）、20000h（F5
  特效色带）、10000h（remap5），否则根据脚底
  footprint 中央地图格选择色表。保留独立屏幕
  基址及Batch134已实现的帧位置减128标志。
- `157EA..15817` 读取mapBlock+3到2F000h；
  `12E38` 查表基址3F000h。实际327种地图块中，
  324种 LUT 长69632（64K双索引表+16个256字节
  单索引表），3种长65536。缺后缀时记录绘制
  缺口，绝不虚构色表。原地面探针掩码1E00000h，
  bit24未置且非零时先减200000h，再右移21。
- `2BAC8/2BC1C` MT source remap；repeat FD
  查背景色，repeat FE跳过。literal FD/FE仍是
  真实像素；`2BE2D` 双索引查表source*256+dst，
  repeat FD也作为source索引。原普通raw分支
  使用FE透明色键；特殊raw分支尚未闭合。
- `2BFC8/2C211 -> 2C17F` F5按F6三个上界和
  三个因子，对E0..F7三组八级色带执行背景
  VGA亮度R+2G+B，右移5后的AL减加和两次
  无符号夹限。不是RGBA alpha混合。初始F6
  从本地EXE 55BB8的3 byte+3 dword读取。
  动态F6继续沿已有原GF owner传入绘制快照。
- `14551 -> 1562C` 从实际安装目录读取
  WSK/MENU.WSK，原文件是独立YJ2块，解压
  后400张图元，不是LSK目录。导入器识别同根
  MENU.WSK；兼容旧资源列表时该文件可缺，
  此时显式省略数字，不使用伪造字体。
- `32093` 的12679显示值在HP/MP上限裁剪前
  写入。现有HitActor只在native display状态下
  保留该数值，原HP公式、RNG、道具/技能消耗
  不改变；状态only的完整原寄存器语义仍partial。
- `12F27..13116` 原数字分支依据命中标志，
  选择MENU.WSK伤害/HP恢复/MP恢复数字组
  104h/10Eh/118h，闪避125h，空白23h。
  消费13F79递增前的timer、原独立BF59/C279
  和GF x偏移；三位数字按8像素间距错开，
  `132EA` 读取5211F原15个有符号高度偏移。
  使用真实图元和索引色合成，不再推进HP时间。
  大于999的特殊数值不伪造三位数；原HP条
  光栅、状态图标及完整HUD仍未实现。

## 验收

- 842/842核心测试（新增9）；1100静态依赖
  无违规。原始资源39种命中特效GF四方向，
  156组单循环、4160实际帧（与133的额外释放
  绘制计数不同），4112 F5帧/48普通帧。
  3780帧与旧普通blit输出不同。三张原始地图
  调色板+明确的诊断背景色 ramp，独立逐像素
  oracle验证10966680次查表像素操作；另有
  156次remap及156次双索引blend独立核对。
  真实MENU.WSK 1680次图元选择/23种不同图元。
- 47/47固定原战斗提交；134 phase1、18
  phase11、5 phase15。10场死亡/复活诊断
  163动作全部提交。27组状态诊断22完成、
  5原选择器不分配；24次周期命中，101/96
  命中特效分配/释放，5仍活动（诊断停止边界）。
- 原ORC108的四组phase11/15技能演出96张
  快照、13个命中数字图元；打开/关闭capture的
  numeric、GF、音频、MAPW与随机流保持一致。
- 自然首战10动作269快照，326347次
  实际场景查表像素操作，109次非空命中数字
  图元，全部动作存在可见命中数字，无绘制降级
  诊断。实际色彩分支normal 6406、
  blend 269、remap 50、tint 80次
  演员绘制。非空图元计数不是独立伤害次数。
- 自然开场保留134的6处附加层，首战结算
  RNG164，奖励20金钱/4XP/3创意，最终520
  金钱，187个已提交脚本/1532普通帧。
  577 idle/259 action全局更新，828动作GF
  绘制，20个声音请求。MAPW独立重放与恢复
  匹配。历史两处战后RGBA哈希仍不匹配，
  558 idle-only历史对照仍通过；非DOS oracle。
- 最终独立HTML浏览器验收：本地ZIP导入、
  标题、新游戏、60次剧情确认、29个原WAV
  请求、自动/手动地图、暂停、问题报告及
  返回标题、移动端布局；零页面错误/HTTP请求。
  未进行完整浏览器战斗操作链或实际人耳试听。

## 未闭合

原逐行位移表/共享循环游标、原窗口裁剪与交错
扫描、VGA填充真实持续时间、特殊raw blitter、
原HP条/状态图标、完整并发动作和DOS节拍。
3种地图块无remap后缀，明确保留降级诊断。
精确DOS逐帧对照、完整IDA导出仍不可用。
已知304入口、121核验直调关系，不是已实现函数
数，不提高185分派成熟度。Vite缺vite/client，
Vitest权限拒绝；离线核心和独立HTML构建通过。
OPENING-EXPRESSION-001修复待用户确认；
AUDIO-CLOCK-001保留。无需额外下载原游戏素材。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-original-raster-135.mjs "$T" "$R/raster135.json"
node tools/verify-battle-visual-134.mjs "$T" "$R/stock135.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed135.json" --continuous
node tools/verify-impact-battles-133.mjs "$T" "$R/revival135.json"
node tools/verify-impact-pool-133.mjs "$T" "$R/status135.json"
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural135.json" --continuous --visual-134
npm run build:player -- "$R/player135.html"
python tools/verify-player-visual-135.py "$R/player135.html" "$CHS" "$R/browser135.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

完整简化证据 `docs/validation/raster-135.json`。
发布仅自研代码及验证数据，不含原商业资源、截图。
