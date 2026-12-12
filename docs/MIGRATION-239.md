# OpenTunTown Beta 239 — 原版恢复音效与首次栏目说明

## 使用
替换独立HTML，继续使用合法原版资源和既有 OpenTunTown 存档。
完整目录应包含 CHNA1.EXE、CHNA2.EXE 等、MAPA.EXE、MAPZ.EXE、
WSK/MENU.WSK、WSK/MENU2.WSK、CHAIN.DSK、WAV.LSK 等资源。
正版购买：https://store.steampowered.com/app/1512710/TunTown/
公开包只包含自研代码、工具和文档，不包含原商业资源、私有
存档或原版实测截图。存档格式不变。

## 原版恢复音效
23C8E检查末次恢复回调的EBP；23C98将DS:4D29（LE数据地址
54D29）交给20A19。20A19读取两个WORD并在六个通道中由高至
低寻找空闲通道。实际两词106、1；本轮从原LE读取，不将音效
内容写入代码。实际WAV106为8-bit PCM、11025 Hz、单声道、
24374数据字节，时长2.21079365秒。
在现有FieldRecovery事务完成后，captureAudio开启时才提交
单次播放事件。复用现有独立音乐/音效增益、六通道分配、
有限音效倍速与释放所有者；不增加存档字段或重算恢复量。
单体成功和群体末槽成功触发；原群体末槽满值早退保持无声。
取消、无效确认、无受益的现代保护均不触发恢复事件。
原23CEC/23CF1为背包刷新；原23CF6随后调用300计时单位的
等待206AC。现有菜单在成功后立即刷新，尚未复现该原等待、
完整输入循环或DOS声卡时钟，不冒充完整使用演出。

## 原版首次栏目说明
读取实际五个原入口的flag及CHNA引用：
- 背包22DB1，flag43 / ref507。
- 角色25C32，flag48 / ref512。
- 记录23FC5，flag47 / ref511。
- 地图2948B，flag1596 / ref531。
- 系统29839，flag62 / ref522。
复用已迁移的OriginalBattlePresentation及现有原字段所有者，
只接受确证的五种栏目，而非任意宿主脚本ID。各次真实
CHNA执行包含600和55555两次等待；正常@@后才提交旗标、
原历史记录及文本样式。教学期间禁止并行交易与存档；确认
结束后回到所选栏目。重新载入已完成存档不重复教学。
默认启用这五个新增栏目说明；系统设置或外部玩家设置可关闭。
该选项是设备侧兼容策略，不等同原210C全局说明控制位；
跳过时不写原已读旗标，不影响早已实现的交易类教学。
六个历史浏览器合同显式选择跳过新增栏目，继续验证旧只读
及数值语义；新增专项专门验证默认开启、保存、重载和跳过。
原教学文字来自玩家原资源，其中描述的DOS快捷键、右键丢弃、
自动整理等不保证都已迁移；以现有浏览器可见按钮为准。
教学原点阵面板在现有世界帧上显示，并非完全还原原PDA底图。
首次截图复核发现宿主确认框覆盖长说明末行。最终将全部
字段教学的确认控件移至画面下方，保留触屏和键盘确认。
最终实际五面板几何验证均不遮挡，地图/系统在390px窄屏通过。

## 实测
- 原资源契约：5项flag/ref、原播放指令前置分支和音效两词
  与原EXE匹配。实际WAV资源可解码。
- Batch181真实存档：五项原面板实际执行，共10次等待，
  134/105/117/56/45个字形（分别对应背包/角色/记录/地图/系统）。
  每次在@@前不发布旗标，禁止导出；完成后仅改变教学旗标、
  原完成历史和文本样式，HP、MP、库存、任务、坐标、世界帧、
  随机游标不变。独立重跑报告和新存档字节一致。
- 六次实际恢复事务的核心音效队列：自然绷带/提神丸各1次；
  诊断主角满血红药水0次；诊断主角受伤红/紫药水各1次；
  诊断休眠槽紫药水1次。合计五个音效请求；取消、非法目标、
  重复drain及不捕获音频的会话无额外请求。
  三份群体治疗仍使用238明确诊断库存，并非自然获得。
  四份历史数值输出均与238/232原结果字节一致。
- 实际浏览器：五个新教学确认与重载、跳过不写旗标、正常
  有限音效rate1、加速有限音效rate8、音效结束后无残留106
  通道、治疗取消无音效、群体末槽满值静音；实际导出与
  独立核心输出一致。真实WebAudio调度验收，不是声卡试听
  或DOS音频差分。窄屏和原面板无遮挡通过。
- 初次整合浏览器通过后，截图发现长说明被确认框遮挡，
  修正宿主控件摆放并重新构建/复测。不是数值核心错误。

## 验收范围
新增3项LE解码合成单测，离线核心1143/1143；
协调器32/32、发行检查5/5、原生注册表7/7；
架构1300项导入零违规。17处旧原生台账行号精确迁移，
原地址与语义状态不变，原EXE审计通过。
核心编译通过，最终独立HTML重建字节一致。
新增2项正式专项，清单556项；未跑完整清单。实际重试
npm run typecheck、npm run build均缺vite/client，
npm test仍为vitest Permission denied。离线核心不等同
锁定正式Vite/Vitest。完整冷启动自然通关、DOS差分、
移动真机、声卡硬件均未重跑。Python子进程电子表格初始化
警告与游戏页面无关。
全部历史私人存档逐字节保留；新增教学验收存档是自然历史
输入上的真实PDA教学操作，不是新的剧情里程碑。
原300计时单位的恢复等待、完整原背包操作、地图快速旅行、
其余原设置、地图主动施法及完整战果演出仍未完成。

## Owner boundary
Recovery sample parameters come from the original LE data object. The committed field transaction publishes a single host audio cue only on the native successful callback branch; checkpoint numeric data is unchanged. Five fixed native first-use references reuse the existing staged presentation owner. The device-side introduction option does not emulate the whole DOS help flag. Confirmation controls move outside the canvas, preserving bitmap readability. No claim of DOS input timing or audio hardware parity.


最终同一HTML正式清单专项10/10，其中浏览器7/7；229旧PDA
最终并发运行在开始游戏入口等待120秒超时，具体根因未确定，
使用相同HTML单独重跑通过（实际购买151、金钱100、库存0→1）。
前四项只读/系统/角色/PDA回归以及两项恢复回归均显式选用
跳过新增首次说明模式；默认开启由新239专项独立验收。
