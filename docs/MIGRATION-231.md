# OpenTunTown Beta 231 — 角色状态与已学技能

## 使用
替换独立 HTML，保留原来的 OpenTunTown 存档及自备合法游戏资源。
完整目录包含 CHNA1.EXE、CHNA2.EXE 等及 MENU.WSK、MENU2.WSK、CHAIN.DSK。
正版购买：https://store.steampowered.com/app/1512710/TunTown/
公开源码和发行包不含原版资源、私人存档及实际原版画面截图。

## 实现边界
原版第二栏目 @25C28，状态页 @25D74..261FB，
技能子页 @261FC..264EF。使用真实 MENU2 49/6 状态面板，
原版头像、数值图元、四装备槽名称以及原字体。原版角色名称表
52C68：33条16字节记录及FFFF终止，直接读取玩家EXE。
未知名字回退原ID。活跃槽位4、0..count-1按主角优先排列；
不显示休眠槽位。属性、HP、MP、等级和经验直接来自真实当前队伍。
下一等级经验来自ORC成长表，缺失阈值/原大于等于20000的特殊边界不猜数值。
技能按原零终止和已知6空标记规则读取，保留实际顺序。
原版七行技能列表使用本地点阵文字，选择后显示原物品定义说明。
角色/技能选择、分页、底部文字摘要及返回按钮为现代可访问交互；
不是原DOS完整菜单输入寄存器或首次教学的移植。
首次打开角色栏目的原48旗标/512教学未接入，不能冒充已完成。
当前是既有PDA所有者内的只读子页，不新增解锁规则、不改技能效果。
保留原版核心存档及交易语义。关闭后保存payload应完全相同。
初始技能叠层遮住部分HP/属性数字，视觉复核后不绘制被遮挡的旧数字，
改成紧凑完整HP/MP/等级摘要；此为现代呈现修正而非原版逐像素等价。

## 实测
真实 natural-215-07 任务161，场景519，3名队员。
乐乐26级、HP130/130、MP72/72、经验1111，距下一等级89；
11项技能、7+4真实翻页，神圣治疗术说明真实读取。
天狼星30级、HP154/154、MP50/50、经验1514，距升级136，
一项精神鬥氣；走狗空技能列表。
真实 natural-217-13 最终战前5名队员，全部逐一核对原寄存器；
390px窄屏、返回背包及经典界面回退通过。两份真实存档浏览前后完全一致。
离线核心1116/1116，新增4项布局/技能边界断言；
协调器32/32，发布检查5/5，原生注册表7/7，1271项架构导入零违规。
新增 browser-party-231 依赖两个真实自然存档输出，清单538项。
本轮未执行完整538项、正式锁定Vite/Vitest、DOS逐像素差分、
冷启动全剧情或移动真机验收。
地图内主动使用物品/技能、原教学与完整战斗UI、特殊物品栏、
地图及记录仍待迁移。状态页不开放未验证的数值操作。

## Implementation boundary
Read-only OriginalPartyUi projection of native party registers, names and skills. No edits to scene, battle, item transaction or checkpoint owners. Host subpage of the previously available item menu. Original flag48/help512 intentionally not committed by browsing. Native skill overlay geometry retained, obscured status digits replaced by explicit compact values.

最终HTML四项实际浏览器专项（角色状态技能、PDA背包研发制造、装备、组合）以及原519种组合规则均通过；无页面异常、外部请求。生产名称解析器实际读取33个唯一名称，角色状态与技能页最终构建截图已复核。全538项未重跑。
