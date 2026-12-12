# OpenTunTown Beta 252 — 原341D4经验与逐级成长草稿

## 使用
用252独立HTML替换251，继续使用合法完整原版安装资源及原存档。
正版购买：https://store.steampowered.com/app/1512710/TunTown/
选择播放原版战果演出，真实46准备及48金钱、CP计数之后，
实际经验和逐级成长写入隔离世界草稿；跳过时补齐原计划。
最终仍由原地图恢复与@@提交，不改变存档格式。
公开发行仅含自研代码、工具和文档，不含商业原始素材或私人存档。

## 原版语义证据及所有者
原341DE/341EE/341FE按flags 4、200000及type3排除经验资格，
3420B读低字经验并加原分配值。第一轮五个槽全部处理后，
34225从slot0重新开始；3423B查成长目录，34253比较下一
成长行阈值（AX及20000边界沿用GrowthCatalog已有规则）。
34330实际等级INC，34394..343AA根据相邻原成长行写首个
0/6技能槽（学习值6跳过、0允许写入）；343EC/34409分别
更新HP/MP最大值及当前值，34426/34432/34448增加基础
属性，34464回到同一槽成长查询。实际核对12处本地EXE
字节及自然ORC60实际成长表，不是DOS执行或全量IDA导出。
新增VictoryGrowthProgress纯函数从实际已结束的战斗、
原party和原46 settlement构造XP首轮、按原物理槽顺序
的逐级相邻ORC行及最终清理。保留既有普通战斗资格、
低字清理、技能0/6语义、装备重算。复制的每个级别步骤
只含该槽下一行，所有可见步骤在应用前以原postParty
最终计划逐字段匹配；不一致显式停止，不放宽旧数值。
当前仍只处理既有受支持的ordinary eligibility，未扩展
原34225可能涉及的其他非普通/休眠角色成长分支。
真实48保留growthPlan及growthCursor（初始-1），
CP完整后beginVictoryGrowth一次性写所有符合资格的XP，
同时同步实际战后HP/MP，等级尚未改变。advanceVictoryGrowth
每次只应用一条邻接行，检查原slot/id/level/experience；
末尾继续请求拒绝。enterVictoryGrowthPage以原页
slot/id/from/to定位已验证步骤，按原顺序补齐被过滤的前页；
已应用的页不能重新申请。finishVictoryGrowth仅完成剩余，
可幂等完成。跳过计数及升级使用相同原计划；未显示的升级
页不额外触发音乐。实际装备calculated/actionId/effectMask
仍在最终已有清理/恢复计划应用，不宣称在每级原页内重算。
原46/47/25接口、默认无暂停路径、48暂停次数、原@@正式
提交和checkpoint格式不变。原最终恢复所有者不改；本轮
未迁移34128..341D3地图恢复20次原绘制/精确硬件时序。

## 实际验收
同一真实自然输入，ORC60（215-07）与ORC55（211-08）
分别以--reward-application --growth-stages运行，真实48
先拒绝未完成CP时启动成长（ORC55），实际全部CP后
一次性经验分配，重复begin不再加XP。ORC60先在slot0/1/4
各加14点XP，经验1500→1514、570→584、1097→1111，
所有等级仍未改变，然后slot4 Lv25→26。实际原相邻
成长阈值1100，HP+4 MP+2 攻+2 防+2 速+0；
HP130 MP72、基础属性[60,41,27]，技能无新增。
ORC55的slot0/1/2/4各XP+8，未升级。两个休眠槽经验
不变。超额请求拒绝，最终阶段数值与原准备计划一致
（装备重算留最终恢复），正式钱/队伍/trace/RNG等保持。
两条新自然路线最终存档与历史SHA256字节一致，
原251暂停事件次数不变。旧249的46和旧250的47/25
自然路线亦复跑同历史哈希。两实际入口报告与251一致。

实际浏览器ORC60胜利1场（5动作）及ORC55胜利2场
（各15动作），真实48阶段报告确认XP及等级草稿完成，
存档禁止中途导出。ORC60实际升级音乐及胜利音效通过，
最终场景519。ORC55完整CP557→567及跳过559→567
都完整应用XP，原临时同伴按剧情离队；场景307。
三个真实浏览器保存/重载/再导出字节一致，且各自
最终存档SHA均与251同名浏览器历史记录字节一致。
两份ORC55完全/跳过存档彼此字节一致。页面异常及
外部网络请求0，既有相关窄屏验证通过。
新增3个合成单元测试，包括两槽各三级成长的六步顺序、
败北队员无XP、技能18/0/21插入及HP/MP变化、源不可变，
错误槽/演员/成长表/不一致最终计划拒绝。合成向量不冒充
原版真实多级成长或新技能学习；本轮实际战斗只观察到
单级Lv25→26及无等级变化。未实际验收成长页中途跳过、
所有倍率及被过滤的成长页分支。计数中途跳过实际通过。
本轮不增加自然主线里程碑。

## 测试及限制
初次核心编译暴露RuntimeActor.sourceSlot类型为可选，
新纯函数接收类型修正为可选，仍要求5个物理槽完整匹配；
修正后核心编译及独立播放器构建通过。离线核心1199/1199
（新增3），验收协调器32/32、发行5/5、注册表7/7、
架构1335导入零违规。234处台账源码锚点精确迁移，
原partial语义状态不变。原EXE审计通过，IDA全导出不可用。
实际10专项均通过（1原指令/成长表、2实际入口、
2新阶段自然、2历史46/47/25自然及3实际浏览器）。
独立播放器重建字节一致。正式typecheck和Vite build
缺vite/client，Vitest权限拒绝；离线适配器不是正式工具链。
新增3项至587，未全量运行。未重新跑败北/旅行浏览器、
真实多级及新技能学习、全部中断/倍率/特殊战斗、完整
冷启动自然通关、DOS逐帧/硬件音频及移动真机。
下一阶段聚焦原48结束画面释放、角色返位与地图恢复衔接；
完成后以全量发行回归及正式工具链为主要目标。

## Owner boundary
The actual 48 draft advances all reviewed survivor experience before the original physical-slot growth sequence. Each adjacent ORC row is validated against the independent historical final plan. Host pages request the corresponding already planned level; the original final cleanup/restore and @@ remain authoritative. Exact DOS frame timing and additional native growth branches remain partial.
