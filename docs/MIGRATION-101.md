# Batch 101：原始标题输入与新游戏长片

基于 Batch100 `533a1f1`，legacy/batch84 保持冻结。正式入口仍以原资源驱动，
未从旧剧情兼容层导入任何状态、场景白名单或硬编码结果。

## 原始启动证据与宿主边界
- 原 EXE @145DC/145F5 调用 ref4/ref2；@14680..1477C 在原ref2
  返回后处理外部标题输入。@14698..146DF 命中 x99..212、y77..117，
  y97 分两行；@14760 写6DF8D=37h，再调用 ref1、ref500。
  35 文字不是 CHNA 20 选项。仅在该原启动阶段捕获实际35原文本，
  走完51/3E/@@才进入menu。Web按钮与上方原坐标命中选择第一行；
  第二行存档加载明确禁用，核心拒绝且不修改状态。未迁移原键鼠
  debounce、存档UI或退出。
- @20C66 设置5234D bit1，向资源使用表写FFFF，并调用14C27。
  后者是资源表标记与查找/加载路径，不应简单理解成清除剧情演员。
  有界图像显示的Web实现刷新不可变地图、sprite、图像缓存；
  51不伪造实体重置。50/51同步现有palette.renderControl bit0/1，
  当前图像在51后保留，完成原世界draw或下个实际全覆盖影片首帧
  才释放；4A新bank清除release许可。未覆盖的51或转场明确拒绝。
  这是资源缓存与呈现所有权投影，不是原内存表逐项仿真。
- 新游戏76沿用 Batch83 原语义，LE初始化原56661=0、58268=0、
  6DF8D=37h。接受码由原新游戏入口写37h。mode=0为本地安装入口；
  不伪造CD探测，非0启动拒绝。ref1 @@后开始真实ref500。
  启动脚本instructionLimit由默认4096扩至20000有界预算，
  普通脚本默认不变。待原500完成才允许field。

## 通用服务
- 原270F @1F611：显式header selector、字段9999、byte offset、
  word value。仅支持有证据的header+16第一音乐word，使用按
  header共享的SceneWorld override，fork保持，其他offset/当前槽
  selector8000保持拒绝。原188/16/2在ref500自然运行，别名523/
  526/578共享原header284412。合成不同数值验证原子性/别名。
  老setHuntMusic范围守卫未变；通用世界存档还未实现。
- @213D4/213E0按原57请求直接加载指定index，@21456..2152D
  在当前帧缓冲覆盖/保留像素，原214DB推进请求范围而不是补解
  跳过的帧。MovieArchive严格next不变；新增明确applyRequested，
  初始化palette后允许非零后退/重复/向前缺口。未经验证的跨bank
  非零起始或首帧部分覆盖明确拒绝；首帧要求实际64000位置写入。
  真实V0007/398回放、V0005/6重复区间自然执行；所有原剧情帧
  的索引色摘要由本地验证工具生成，不随发行物分发原帧。
- 4F @20BCD/1F106 在已实际拥有影片帧、屏幕范围内、无头像
  的条件下提供合作式对白事件，保留原位置/宽高/延迟和文本，
  Web为近似DOM字幕，非原字体、气泡、逐字或计时。
- 5F @2103C附近扫描六个样本ID：验证WAV ID后发布sample-release
  请求，不声称声道选择或物理播放。原音频播放仍缺。
- 原世界0x60/1E循环按真实数值更新，不快进/设定目标时间；
  实际首次电影开始为10:31。原场景演出状态及普通帧调度仍是
  已有有界投影，不保证DOS逐帧等价。

## 验收
- 663→666核心测试全部通过，新增回放保留像素及270F两项；
  核心TS编译、930模块依赖零违规、独立HTML构建通过。
  标准npm typecheck/build缺vite/client；npm test vitest权限错误。
- 同一CHS原安装、无存档。原95帧/163步到标题，ref4/2提交，
  原画面SHA256与100一致；拒绝读档后真实点击新游戏，
  ref1正常@@。ref500共3157个合作式推进：715 waits、
  2380 movie requests、59 dialogues（48个4F）、3 map images。
  原V0007=450、V0005=359、V0006=446、V0015=1125帧请求；
  214原影片区间，SMMAP864两帧、868一帧；非唯一帧数。
  真实剧情草稿进到scene8，原CHNA5 offset2B23 0x6C（288×176
  menu panel）明确停止。ref500未@@，commit仍scene5/5:00；
  draft为scene8/10:31。不能把草稿位置宣称为可保存/已完成剧情。
- 保留99真实回归：五房间150帧、202→264→201、1132↔1133、
  238足迹、7→6、独立ORC20实际败北及两帧续演。
- Chromium实际独立HTML set_content：坏ZIP拒绝/CHS导入，
  202区域、双向门户、标题像素hash、两按钮状态、点击冒险展開，
  经实际UI按钮驱动原时钟并到V0007首帧，返回诊断清除overlay。
  0 pageerror、0 HTTP/HTTPS。完整3157步为Node真实资源测试，
  非浏览器完整播放，未测file://导航或其他浏览器。
- 无IDA服务或原DOSBox逐帧/逐声对照；CUE缺BIN。
  所有原始文件只读，发行不包含商业素材、缓存或反编译清单。

## 重现
npm run build:core
node tools/verify-original-game-101.mjs /path/to/CHS /tmp/verify101.json
npm run test:core
npm run audit:architecture
npm run build:player -- /path/to/player.html
python tools/verify-engine-browser-101.py /path/to/player.html /path/to/CHS.zip

下一步：0x6C通用面板/0x5E定位文本及原后续输入，
接通ref500完整@@和真正field首次控制；再做原战斗交互、音频及快照。
