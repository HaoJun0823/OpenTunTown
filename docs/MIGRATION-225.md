# OpenTunTown Beta 225 — 224 紧急修订版

## 玩家更新
替换独立播放器 HTML 即可继续使用原来的 OpenTunTown 存档；使用相同原版资源。
没有原版副本可前往 https://store.steampowered.com/app/1512710/TunTown/ 购买。
完整资源要求和 Beta 的既有边界见 RELEASE-224.md。

### 修复场景481交互崩溃
玩家报告：224、场景481、区域113结束、左键121,126、错误
`Original interaction requires idle independent lead`。
原报告不是完整存档，故采用真实开局另一合法走法独立复现。
真实流程从504进481，在5356处空闲更新，向左到5352触发113，
完成两段对话并四次空闲更新，仍为合法GF14。此时点击空地
121,126，旧224实际停止。旧223与224相关检查一致；报告缓存淘汰为0，
无证据证明224缓存改动引入此缺陷。
原版21C21/27F48/1EDD0及225AB/1EC2A没有GF1/22/23白名单。
仅移除两个无依据的交互动画白名单，保留独立可见主角、剧情/区域
及交互所有权检查。不是跳过原脚本或重写存档。
修复后空地点击字节不变、键盘扫描无故障，实际开关11在133,163触发
114并提交26个事件。真实浏览器同一再生成存档在224失败、225通过。
用户报告帧614，专项自然复现帧434：并非声称恢复用户完整状态。

### 加速时有限音效
现代可选策略，在画面与游玩辅助中选择跟随加速或保持原速。
加速演出开启时，跟随模式使有限样本播放率为8，切换时根据已播放
的媒体时间更新剩余时间与有限循环停止期限。有限样本音高也会变化。
关闭加速时回到1。音乐及无限循环保持原速；明确停止指令仍立即释放。
原版自动播放从5至0选空闲通道，按样本释放从0至5找第一个匹配项；
播放器保留当前有界活动通道语义，不宣称原版AIL完整时序等价。
清理过期声音，防止旧onended移除复用通道；保留正常存读档。
真实原版PCM #9约2.528秒，Chromium真实WebAudio验证加速结束、途中
切换、按ID/通道释放、无限循环原速、复用及重置。新增100条有界音效
事件记录、加速状态及主角GF/游标字段，便于下一次定位。
原报告未提供长音效具体ID/停止事件，不能认定所有听感异常已经解决。
此策略随加速开关而生效，不宣称每个游戏回调与真实声卡时间完全同步。

## 回归与测试改进
- 原始自然开局另一走法专项及真实浏览器专项加入正式清单。
- 增加2项交互守卫测试及4项音效时钟/通道测试（后者使用假时钟，
  真实WebAudio另行验证）。保留全部旧测试。
- 恢复旧224守卫做反向检查，新交互测试准确失败（1089通过/1失败）；
  恢复修复后1090/1090通过。实际旧版HTML同一存档负向复现通过。
- 默认自然开局及最终两场战斗/结局的输出存档均精确复现历史哈希。
- 本轮5项实际合同回归通过（新路径、默认开局、自然终局、两个
  浏览器专项）。零浏览器页面异常和外部请求。
- 32协调器、5发布审阅、7注册表测试及原生注册表/架构检查通过。
- 当前530项清单，未重跑全530项、正式锁定工具链、完整冷启动链、
  DOS差分或全设备测试。仍为Beta，不能保证不存在其他路线缺口。
- 用户问题报告与真实原版安装文件不公开打包，原历史存档保持不变。

## Implementation ledger
Two native guard conditions only; line anchors unchanged. New host audio option and bounded cue trace; no reward, cache, checkpoint schema or battle semantics changes. Original first victory and terminal checkpoints byte-identical. New test contracts retain their own real execution inputs, and previous assertions are unchanged. The browser harness uses an independent actual WebAudio service with original WAV data; it does not add a shipping diagnostic hook. All test-only source or resource bytes stay outside the player.
