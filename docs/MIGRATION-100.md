# Batch 100：原始标题图像与显示服务

基于 Batch 99 engine。原文件驱动，无剧情/角色白名单；legacy/batch84 不变。
- 0x50 @20C5E 设置5234D bit0，0x4A @20ACB 加载原 SMMAP 图像组并清原游标，
  0x4B @20B25 按图像表依次 draw/++cursor，0x4C 设置游标。
  本阶段只接受已验证 40×25、无flags、非零且有效的原tile索引；
  MapImageArchive 使用已存在的图块/网格解码，输出320×200 indexed pixels。
  原696/700/704/708组分别127/91/1/51帧；边界拒绝越界。
- 新有界4B owner产生逐帧事件，宿主确认实际帧后才推进VM；
  VGA current/reference/fadeBase 与原调色板2/4等指令共享。
  0x35保留原屏幕位置及文字；DOM文字是近似预览，不是原字体渲染。
  0x51、模式释放、新游戏输入、完整音画仍不支持。
- 原ref4实际95帧，原ref2 SMMAP704/0及32轮渐显，
  163次advance到原(145,120)菜单文字。仅手动探针确认后停0x51；
  正式页面只读显示，不伪造选择。原图像canvas SHA256
  164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362。
- 663/663核心测试、930 imports零违反、core及独立构建通过；
  原99区域/门户、150普通帧及ORC20独立败北恢复一致。
  Chromium实际ZIP选择、坏ZIP拒绝、202→201、1132↔1133、
  影片及原标题图像SHA256一致、离开标题清除DOM；0 pageerror，
  0 HTTP/HTTPS请求。以set_content加载，不代表file://全平台验证。
- 标准Vite类型入口缺vite/client，npm test vitest权限错误。
  本轮无IDA或DOSBox原机对照，证据来自原文件及既有逆向资料；
  不宣称M1完成或能够通关。
- 重现：npm run build:core；node tools/verify-original-game-100.mjs /path/to/CHS；
  npm run test:core；npm run audit:architecture；npm run build:player -- /path/to/player.html；
  python tools/verify-engine-browser-100.py /path/to/player.html /path/to/CHS.zip。
