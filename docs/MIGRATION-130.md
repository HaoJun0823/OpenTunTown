# Batch 130：公开演示的本地声音与文字修正

基线 `d07ae64`。用户试玩反馈：129正常启动与剧情
流畅，但没有声音、文字大小需要调整。此次优先可
演示的玩家体验，原战斗函数成熟度不变。

- 导入同一安装根下的WAV/WAV.LSK与XMI/XMI.LSK；
  原WAV PCM直接播放，XMI原音乐事件用自研
  WebAudio程序音色合成。保持原编号和播放顺序；
  音效支持六路、原循环参数、ID/指定通道停止。
  不将商业音乐/样本/字体内嵌HTML或ZIP。
- 原CHNA/MAPW/GF音频request增量读取，只在
  正常player会话捕获；避免把一次脚本的完整
  history重复播放。快进仍执行所有逻辑回调；
  声音时钟独立于加速演出。导出报告附音频状态、
  曲目、通道、播放计数和最近错误。
- 用户导入/标题点击尝试WebAudio授权；若浏览器
  限制，显式开启声音。音量滑块、静音及暂停；
  切换资源/返回标题停止旧播放并重新配置。
- 标题交互区固定原x99..212、y77..117，
  两行独立；CSS按320×200原坐标缩放。
  文字小/标准/大为画面内11/13/15原像素，
  画面外14/17/20 CSS px。影片字幕限定原
  位置和盒子；溢出时回退下方对话，不同时隐藏。
  原CHAIN屏幕panel仍原像素，不缩放其局部内容。
- 启动页显示完整链接
  https://github.com/HaoJun0823/OpenTunTown
  ，游戏中header保留GitHub入口。

## 验证

`verify-original-audio-130.mjs` 实际原99 XMI
目录项全部解码，87460音符、96299通道事件；
原ref4/2/1/500及3159开场回调保持，49个开场
音频cue，29次sample-play、9次release、2次
music-release；17种含boot的实际WAV验证。
drain两次不重复，原音乐配置顺序匹配。

`verify-player-audio-130.py` 实际CHS.zip和最终HTML：
原标题8号音乐的真实WebAudio analyser输出非零；
实际开场29次WAV请求全部进入播放，零丢弃、
零音频警告。加速演出至场景8，音乐配置切换
至2号。合成音符调度331次（测试时实际经过的
音符，不是原全部音符）。原标题和panel hash
与129一致，全部三档标题文字在原114×40区域内；
启动地址、暂停、静音、报告下载、诊断分离、重返
标题及390px手机视口通过。零pageerror/网络请求。
最终浏览器验证是实际音频图和PCM非零检查，
不是人耳试听、不是99项完整播放或声卡差分。
810核心(+6)、1052静态依赖零违规；独立HTML
构建通过。标准Vite缺vite/client及Vitest执行权限
限制仍在；完整自然战斗/全部音效未重跑。

## 尚未实现

XMI音色为合成预览，非DOS原音色；原CD音轨、
外部/数字音乐flag、动态持续音控制、原AIL全部
driver状态及精确声画同步仍未迁移。原存档选择、
全战斗渲染和自然通关仍待完成。发布仅自研代码；
用户自行导入合法取得的游戏资源。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-original-audio-130.mjs "$T" "$R/audio130.json"
npm run build:player -- "$R/player130.html"
python tools/verify-player-audio-130.py "$R/player130.html" "$CHS" "$R/browser130.json"
npm run audit:architecture
```

详见 `docs/formats/XMI_AUDIO.md` 与
`docs/validation/player-audio-130.json`。
