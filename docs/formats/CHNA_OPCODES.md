# CHNA 操作码目录（Batch 79）

原 TunTown.EXE `@1EF67..1EFB6` 从 `0x00..0x76` 的119项分派表取处理器；文件偏移 `0x4F3C0`（LE object2 +0x25C0），由工具逐项比对实际u32值加10000h。`0x4040` 为独立脚本终止符，不在119项中。表中布局为操作码后的word数或可变格式；名称是便于逆向的描述，未完全证明的寄存器含义不作为正式语义。

`ChnaGraph` 按活动章、场景章和字节地址跟踪静态可达节点；条件两侧、菜单、原随机目标、普通/特殊战斗的两个返回方向及GO后场景章均保留。非返回的0x6E无后继。目录审计使用入口所在章作为初始场景章；地图引用另用实际headerByte14。未验证动态程序修改、实际游戏状态可达性和全部地址重叠；静态图完整不等于完整执行。

| Opcode | 原处理器 | 操作数布局 | 说明 | 当前状态 |
|---|---|---|---|---|
| `0x00` | `0x1F0A6` | inline dialogue | Current-entity dialogue | 合作式事件（非完整呈现/结算） |
| `0x01` | `0x1F210` | 1 / 2 (selector high bit) | Set entity type | 有界/上下文执行或暂停 |
| `0x02` | `0x1F244` | 3 | Palette subtract | 有界/上下文执行或暂停 |
| `0x03` | `0x1F26E` | 3 | Palette add | 布局已解码，执行待补 |
| `0x04` | `0x1F29F` | 3 | Palette restore upward | 布局已解码，执行待补 |
| `0x05` | `0x1F2D4` | 3 | Palette restore downward | 布局已解码，执行待补 |
| `0x06` | `0x1F30F` | 0 | Apply palette | 布局已解码，执行待补 |
| `0x07` | `0x1F317` | 1 | Set runtime value 575F1 | 有界/上下文执行或暂停 |
| `0x08` | `0x1F322` | 3 | Set runtime values 57601/57605/5760D | 布局已解码，执行待补 |
| `0x09` | `0x1F343` | 2 / 3 (selector high bit) | Set independent screen-base registers | 有界战斗动作 |
| `0x0A` | `0x1F380` | 1 / 2 (selector high bit) | Set entity conversation script | 有界/上下文执行或暂停 |
| `0x0B` | `0x1F3A8` | 2 | Set event flag | 状态/分支（需相应种子） |
| `0x0C` | `0x1F3E8` | 2 | Jump if event flag set | 状态/分支（需相应种子） |
| `0x0D` | `0x1F406` | count + N references | Original RNG branch | 状态/分支（需相应种子） |
| `0x0E` | `0x1F41F` | 2 | Relative camera offset | 有界/上下文执行或暂停 |
| `0x0F` | `0x1F4E0` | 0 | Draw current frame | 有界/上下文执行或暂停 |
| `0x10` | `0x1F414` | 1 | Unconditional CHNA reference | 状态/分支（需相应种子） |
| `0x11` | `0x1F4F7` | 3 | Jump if variable equals value | 状态/分支（需相应种子） |
| `0x12` | `0x1F573` | 1 | Queue camera Y target | 有界/上下文执行或暂停 |
| `0x13` | `0x1F5A6` | 1 | Queue camera X target | 有界/上下文执行或暂停 |
| `0x14` | `0x1F5D9` | 1 | Original presentation delay | 有界/上下文执行或暂停 |
| `0x15` | `0x1F5E3` | 4 / 5 | Record write, FFFF dword / 270F header field | 有界/上下文执行或暂停 |
| `0x16` | `0x1F8FC` | 3 | Jump if world time reached | 状态/分支（需相应种子） |
| `0x17` | `0x1F937` | 4 | Transfer entity between map headers | 布局已解码，执行待补 |
| `0x18` | `0x1F940` | 1 | Increment variable | 状态/分支（需相应种子） |
| `0x19` | `0x1F94E` | 1 | Decrement variable | 状态/分支（需相应种子） |
| `0x1A` | `0x1F95C` | 2 | Assign variable | 状态/分支（需相应种子） |
| `0x1B` | `0x1F96F` | inline dialogue | Player dialogue | 合作式事件（非完整呈现/结算） |
| `0x1C` | `0x1F9B1` | 2 | Set entity animation | 有界/上下文执行或暂停 |
| `0x1D` | `0x1FA68` | selector + dialogue | Selected entity dialogue | 合作式事件（非完整呈现/结算） |
| `0x1E` | `0x1FA94` | 0 | Advance scene and camera frame | 有界/上下文执行或暂停 |
| `0x1F` | `0x1FAC9` | 2 / 3 (TS) | Enter battle and resolve outcome script | 合作式事件（非完整呈现/结算） |
| `0x20` | `0x1FB52` | count + N references | Menu branches | 状态/分支（需相应种子） |
| `0x21` | `0x1FDF5` | 2 | Jump if NPC reaches path target | 有界/上下文执行或暂停 |
| `0x22` | `0x1FE1A` | 1 | Restore palette target parameters | 布局已解码，执行待补 |
| `0x23` | `0x1FE46` | selector + XY + raw text | Caption | 有界/上下文执行或暂停 |
| `0x24` | `0x1FEEC` | 1 | Clear entity caption | 有界/上下文执行或暂停 |
| `0x25` | `0x1FF62` | 0 | Restore battle/map state | 有界/上下文执行或暂停 |
| `0x26` | `0x1FF7E` | 0 | Fade / reload display | 布局已解码，执行待补 |
| `0x27` | `0x1FF86` | 1 / 2 / 3 / 5 | Scene transition and optional BN/TS/GO/MT suffix | 有界/上下文执行或暂停 |
| `0x28` | `0x20047` | 3 | Transfer one stackable item; jump on success | 状态/分支（需相应种子） |
| `0x29` | `0x20154` | 1 | Set party direction | 有界/上下文执行或暂停 |
| `0x2A` | `0x20166` | 10 | Save and replace audio configuration | 有界/上下文执行或暂停 |
| `0x2B` | `0x201B4` | 0 | Restore audio configuration | 有界/上下文执行或暂停 |
| `0x2C` | `0x201D7` | 0 | Conditional music release | 有界/上下文执行或暂停 |
| `0x2D` | `0x201E4` | 4 | Load and play direct sample | 有界/上下文执行或暂停 |
| `0x2E` | `0x2025E` | 1 | Stop direct sample channel | 有界/上下文执行或暂停 |
| `0x2F` | `0x2026B` | 0 | Reset elapsed task clock | 有界/上下文执行或暂停 |
| `0x30` | `0x2028A` | 3 | Jump if elapsed task clock at least threshold | 有界/上下文执行或暂停 |
| `0x31` | `0x202C5` | 2 | Spend money or jump | 状态/分支（需相应种子） |
| `0x32` | `0x202E8` | 1 | Add money | 状态/分支（需相应种子） |
| `0x33` | `0x2030E` | 3 | Exchange counted inventory item; jump on failure | 状态/分支（需相应种子） |
| `0x34` | `0x20331` | 3 | Replace unique record ID without branching | 状态/分支（需相应种子） |
| `0x35` | `0x203EF` | XY + dialogue | Screen dialogue | 合作式事件（非完整呈现/结算） |
| `0x36` | `0x20429` | 2 | Set camera/scroll bounds and clear mode bit | 布局已解码，执行待补 |
| `0x37` | `0x20448` | 0 | Set camera mode bit | 布局已解码，执行待补 |
| `0x38` | `0x20450` | 2 | Prepare temporary lead actor path | 有界/上下文执行或暂停 |
| `0x39` | `0x204D2` | 0 | Advance temporary lead actor | 有界/上下文执行或暂停 |
| `0x3A` | `0x20546` | 0 | Restore controllable lead actor | 有界/上下文执行或暂停 |
| `0x3B` | `0x205AD` | 0 | Place temporary lead at path target | 有界/上下文执行或暂停 |
| `0x3C` | `0x20600` | 0 | Set dialogue mode flag | 有界/上下文执行或暂停 |
| `0x3D` | `0x2060B` | 0 | Save and set party mode bits | 布局已解码，执行待补 |
| `0x3E` | `0x2061D` | 0 | Restore party mode bits | 有界/上下文执行或暂停 |
| `0x3F` | `0x20635` | 2 + N | Jump if all flags set | 状态/分支（需相应种子） |
| `0x40` | `0x2067A` | 2 + N | Jump if any flag set | 状态/分支（需相应种子） |
| `0x41` | `0x206A7` | 1 | Wait for timer/input | 合作式事件（非完整呈现/结算） |
| `0x42` | `0x2074A` | 1 | Configure dialogue timer | 有界/上下文执行或暂停 |
| `0x43` | `0x20772` | 2 | Recruit scene actor into party | 有界/上下文执行或暂停 |
| `0x44` | `0x209AF` | 3 | Set immediate palette parameters | 布局已解码，执行待补 |
| `0x45` | `0x209E1` | 4 | Set palette target and transition | 布局已解码，执行待补 |
| `0x46` | `0x20A01` | 0 | Collect battle rewards and postbattle entities | 有界/上下文执行或暂停 |
| `0x47` | `0x20A09` | 0 | Prepare defeated party for restoration | 有界/上下文执行或暂停 |
| `0x48` | `0x20A11` | 0 | Apply battle rewards and restore map | 有界/上下文执行或暂停 |
| `0x49` | `0x20A19` | 2 | Play sample on available channel | 有界/上下文执行或暂停 |
| `0x4A` | `0x20ACB` | 1 | Load map image archive | 布局已解码，执行待补 |
| `0x4B` | `0x20B25` | 1 | Draw consecutive map images | 布局已解码，执行待补 |
| `0x4C` | `0x20B8A` | 1 | Set map image cursor | 布局已解码，执行待补 |
| `0x4D` | `0x20B95` | 0 | Restore prepared display | 有界/上下文执行或暂停 |
| `0x4E` | `0x20BB1` | 0 | Prepare display palette | 布局已解码，执行待补 |
| `0x4F` | `0x20BCD` | XY + delay + optional FF + dialogue | Movie dialogue | 有界/上下文执行或暂停 |
| `0x50` | `0x20C5E` | 0 | Set display control bit 1 | 布局已解码，执行待补 |
| `0x51` | `0x20C66` | 0 | Set display control bit 2 and reset entities | 布局已解码，执行待补 |
| `0x52` | `0x20C7F` | 3 | Initialize scripted NPC path | 有界/上下文执行或暂停 |
| `0x53` | `0x20CF2` | 1 | Advance scripted NPC path | 有界/上下文执行或暂停 |
| `0x54` | `0x20D74` | 1 | Remove party member | 布局已解码，执行待补 |
| `0x55` | `0x20E80` | 2 | Face entity horizontally | 有界/上下文执行或暂停 |
| `0x56` | `0x20F5B` | 1 | Advance selected entity animation once | 有界/上下文执行或暂停 |
| `0x57` | `0x20F8F` | 3 / 4 (MT) | Play original movie archive | 布局已解码，执行待补 |
| `0x58` | `0x20FD5` | 0 | Save movie palette | 布局已解码，执行待补 |
| `0x59` | `0x20FF3` | 0 | Restore movie palette | 有界/上下文执行或暂停 |
| `0x5A` | `0x348FC` | 1 | Battle actor relative move | 布局已解码，执行待补 |
| `0x5B` | `0x34949` | 0 | Battle actor action loop | 布局已解码，执行待补 |
| `0x5C` | `0x34998` | 0 | Battle frame update | 布局已解码，执行待补 |
| `0x5D` | `0x349A5` | 0 | Battle actor movement loop | 布局已解码，执行待补 |
| `0x5E` | `0x2100C` | XY + raw glyph text | Direct positioned text | 有界原字形绘制（Batch 102） |
| `0x5F` | `0x2103C` | 1 | Stop sample by original ID | 布局已解码，执行待补 |
| `0x60` | `0x21068` | 0 | Frame delta | 布局已解码，执行待补 |
| `0x61` | `0x2106E` | 4 | Replace matching equipped item or jump | 有界/上下文执行或暂停 |
| `0x62` | `0x349D3` | 1 | Battle actor target approach | 布局已解码，执行待补 |
| `0x63` | `0x34A30` | 2 | Battle actor position relative to target | 布局已解码，执行待补 |
| `0x64` | `0x20179` | 10 | Replace audio configuration without saving | 布局已解码，执行待补 |
| `0x65` | `0x210E8` | 1 | Set saved direction register | 布局已解码，执行待补 |
| `0x66` | `0x210F3` | 1 | Increment original creative point register | 布局已解码，执行待补 |
| `0x67` | `0x210FF` | 0 | Set input mode bit | 布局已解码，执行待补 |
| `0x68` | `0x21111` | 0 | Clear input mode bit | 布局已解码，执行待补 |
| `0x69` | `0x21126` | 1 | Jump on original runtime input state | 布局已解码，执行待补 |
| `0x6A` | `0x2114C` | 2 | Insert skill into first empty actor slot | 有界/上下文执行或暂停 |
| `0x6B` | `0x2117B` | 0 | Copy party combat registers | 布局已解码，执行待补 |
| `0x6C` | `0x211A0` | XYWH + raw text | Menu panel text | 有界面板/原字形绘制（Batch 102） |
| `0x6D` | `0x34A88` | 0 | Set battle actor status bit | 布局已解码，执行待补 |
| `0x6E` | `0x2121C` | 0 | Exit script stack to main loop | 布局已解码，执行待补 |
| `0x6F` | `0x15CD0` | 0 | Display demo image sequence | 布局已解码，执行待补 |
| `0x70` | `0x21221` | 4 / 5 (TS) | Enter battle with two extra registers | 布局已解码，执行待补 |
| `0x71` | `0x2123A` | 0 | Copy indexed framebuffer and present | 有界field绘制/刷新 |
| `0x72` | `0x21256` | 1 | Load numbered movie image | 布局已解码，执行待补 |
| `0x73` | `0x212AD` | 2 | Remove actor skill | 布局已解码，执行待补 |
| `0x74` | `0x212F5` | 2 | Validate original CD audio TOC track count or jump (Batch145 correction) | 布局已解码，执行待补 |
| `0x75` | `0x21348` | 1 | Jump on original mode byte | 布局已解码，执行待补 |
| `0x76` | `0x21360` | 2 | Conditional original mode return selection | 布局已解码，执行待补 |

## 本轮重点原证据

- 0x0D @1F406..1F41E：读取N，调用原RNG，余数乘2后跳过该数量的word；**顺序落入1F414** 的LODSW及1EFD7解析器。选中的是脚本引用而非操作码位置。真实CHNA9的0x1220随机表有6项、2个不同目标；六个余数均使用真实原RNG种子单步核对。无随机流/游标明确阻塞。
- 0x16 @1F8FC..1F936：比较6CA23/6CA27绝对世界时间；达到小时/分钟阈值时以第三word解析目标，否则消费三个word。不同于累计任务时间0x30。原17处不同指令地址、25种场景章上下文的75次边界探针验证（前一刻/相等/之后）。
- 0x55 @20E80..20F5A：原1FA1B先查队伍，后查地图ID；原X锚点+像素偏移，unsigned>=8FFFFFFFh归零；大于目标面向4，否则6。通用预览显式提供player ID/GF/pose、原leader offset和viewportX；非队伍槽按原记录读取。方向变化使用原动画资源。完整多队伍、查找未命中临时槽、tile-shift/链接状态、party刷新副作用及正式提交仍待迁移。
- 0x1E @1FA94：原调用全实体更新@1CEA2、game state machine、画面刷新；因此不能仅当成无副作用等待。本轮提供显式requiresWorldUpdate事件，普通advance不允许跳过；尚未实现完整恢复和实际世界渲染更新。
- 0x70 @21221：先两个word写5901B/5901F，再转1FADD的战斗入口，依TS标记可变长度。仅布局和静态分支，额外战斗寄存器未执行。
- 0x5E @2100C 调用2DF85直接字形输出，XY后按单字节空格/双字节字形读到$$；不消费**。Batch 102 的共享呈现服务使用 CHAIN.DSK 原字形、原坐标与 C/M 颜色字节；边界严格验证，背景、阴影及计时仍为 Web 投影。
- 0x36 @20429：两个word写5AC05/5AC0D并清6CA22 bit5；0x37置bit5；尚无完整相机含义证明。
- 0x64 @20179：五个原音频ID先remap，再读五个参数；不保存旧配置。仅布局。0x6E @2121C重置原栈并跳回主循环。
- 新增布局中其余固定宽度由各处理器LODSW序列、调用的参数推进及返回核对；原处理器内部效果不因长度解析成功而自动实现。

## 实际覆盖

15章各1700个目录项（25,500），按章内偏移去重后1469入口，
1469/1469完整静态图、58006不同指令地址（含@@），可见115种
分派操作码；0x09/0x3F/0x40/0x64本版静态图未遇到。
原地图可解析963个 distinct(sceneChapter, reference, kind) 语境均完整扫描；
另scene203原区域8反向矩形不能读，单列诊断，不虚构脚本引用。
固定seed（1000钱、空旗标/变量/物品、10:00、原RNG5052、第一菜单、
无live场景）1469次独立执行：355到@@、85战斗请求、1029停止；
停止包含缺上下文/资源、未执行语义，并非1029条原脚本有错。
详细见 validation/chna-audit-79.json 和 chna-execution-79.json。

## Batch 80 共享世界服务

01/0A/15/17/1C/56/29/55/0E/12/13/0F/1E已接入ChnaWorldSession有界世界服务；0x11支持FFFF/FFFE常量相机比较。实际415原实体引用对照310结束、307提交、44战斗请求。1E只支持显式phase的非队伍槽序更新，25轮回调/嵌套/完整渲染仍阻塞。详细证据见 MIGRATION-80.md。

## Batch 81 通用剧情路径

38/39/3A/3B/52/53接入共享世界草稿，21按原目标/anchor比较分支。原路径搜索、40槽池、脚本mode碰撞、屏外步进及临时slot4/lead恢复；原失败位置设置另记place，不计步行。实际415引用312结束、308提交、45战斗请求；原156/109两条完整路径及原78/130到战斗20实测。临时slot4恢复和路径lease回收仍为有界投影；完整party、25轮回调、地图生命周期待迁移。详见 MIGRATION-81.md。

## Batch 82 通用地图生命周期

0x27接入共享世界服务，支持普通/GO/BN/TS和MT有界寄存器投影。原147ED先pack源实体；BN/隐藏地图仅抑制离场表现，不抑制pack。原出生/方向/相机、路径槽重建、动态场景章解析，415同组引用22旧转场阻塞全部提交。GO/BN/TS原指令隔离验证，MT仅合成；原fade、完整队伍、跨图调用栈和DOS渲染仍未迁移。详见 MIGRATION-82.md。

## Batch 83 辅助指令与离屏调度

02–06/58/59原VGA缓冲运算、14定时等待、2F/30共享任务计时、36/37 HUD、3C/3D/3E/42控制与对话元数据、75/76原媒体状态分支。18种有界语义；原25轮1E80A离屏MAPW独立33入口已迁移，非时钟tick。415引用342结束、338提交、45战斗请求，114回调37085离屏指令。原233 palette地址、121控制地址、12媒体单步探针。详见 MIGRATION-83.md。

## Batch 84 队伍与辅助服务

43通用招募、61装备分支、66创意点、6A技能、6B五槽恢复；07/08帧延迟/原timing、44/45色调、4D/4E光标HUD、26淡出最终缓冲、2A/2B/2C/2E音频配置及释放请求。33原招募数值行、13原43地址实际执行、场景552原四槽序列。415引用343结束及提交、47战斗请求。完整队伍调度和实际呈现/音频仍缺，详见 MIGRATION-84.md。

## Batch 85 原队伍离队与跨图

54 @20D74..20E7F写回原招募等级/经验，四次2006A装备回包，清live ID/type，300E8交换66列live数组并按25列数值槽压缩；现投影已知字段和技能数组。1CD03对party直接返回，不存在已证实的路径释放，活动lease离队拒绝。27 @148F0..14971按resident roster load words重建目的地图active followers。详见 MIGRATION-85.md。

## Batch 86 时钟与临时主角

60 @21068→11C57 原绝对/累计时间及五槽恢复，16查询共享当前时钟；1E @1FAA4直接进入11B0D跳过clock。38/39/3B/3A支持已绑定跟随者共存，真实原场景4及10分别10/28步。mainFrameClock只投影普通帧的时钟半部。原slot190 fallback仍缺。详见 MIGRATION-86.md。

## Batch 87
1F实际owned battle结果，46/48有界胜利奖励与恢复，战斗1C/56独立GF请求。47/25明确未迁移；三次原胜利@@验证。 详见 MIGRATION-87.md。

## Batch 88
47/25原败北路径与有界restore；2D原四word WAV采样请求，46/48混合幸存者，原40败北与2混合胜利@@。 详见 MIGRATION-88.md。

## Batch 90
1C/56支持静态非战斗演员原GF及已知cursor；1C FFFF为current slot，56普通ID查找。原513最后失败分支@@。 详见 MIGRATION-90.md。

## Batch 94 自主MAPW/显式GF统一
原1C写全GF字清帧PC，56沿现有方向和游标；共享mapDraft不另建overlay，原行为PC/delay/path/target保持。原200/300共25槽、45显式操作、3路径恢复后继续，58006地址未见六ID直接引用，故为独立探针。629核心测试、883依赖，原415引用及历史战斗回归通过。详见 MIGRATION-94.md。


## Batch 116 CHNA 通用指令扩展

22/64/65/67/68/69/6E/73 新增正式执行入口；106/119 CHNA 有route，
13仅解码。输入寄存器独立、真实canvas采样；6E nonreturning主循环
退出与@@不同；73按原map技能行移除。23实际地址40独立诊断场景，
736核心测试、967依赖零违规；固定415组仍344提交48battle21停止2预算，
47固定战斗结算通过，最新Chromium组合通过。无剧情进度、无DOS差分，
原输入菜单/时序、音频/技能指针/特殊栈上下文仍部分支持。
详见 MIGRATION-116.md 与三本台账。


## Batch 117 原战斗 phase15 动作 owner

新增 `OriginalBattleActionRuntime`、`BattleActionScriptSession` 和
combat GF FC/FB/FA/relative cursor，5A/5B/5C/5D/62/63/6D
进入独立可续接动作上下文。原ORC 72 phase15记录均定位并启动，
68 frame-required /4 stopped；340原操作数首步338合法暂停/2前进，
真实GF到FA暂停。745核心测试、977依赖零违规。113 P包括106既有
正式route及7 scoped route，6 D，非正式数值战斗集成；
2FC56/2FBC1、332B8、33B3F特殊分支及F6/1A仍待迁移。
详见 MIGRATION-117.md，不虚报完整动作或战斗完成。


## Batch 118 战斗动作真实回调

2FC56其他live槽GF sweep、332B8有序stock命中与RNG、
33B3F普通锁清理、F6/F5/F3/F2、palette/WAV，原72个
phase15动作体63到@@，58数值命中，2711续接3610GF帧。
StockHitSequence已被正式共享party stock数值服务复用，
但动作时序owner仍隔离，2FBC1/335B6完整闭包未完成。
754核心测试、990依赖零违规、47固定战斗结算通过。
8数值效果及1诊断actor绑定阻塞。无DOS差分，不宣称63场
战斗胜利或正式播放器已经使用新动作时序。详见 MIGRATION-118.md。


## Batch 119 正式 phase15 战斗动作接入

原GF映射表/正式交换槽与数值bank、原FA真实命中、暂存MAPW/RNG、
33B3F bit28锁语义修正、335B6有界screen restore/variant reset，
显式scriptedStock与Web实验入口。11正式原技能动作、16命中独立
复核、422回调803 GF帧、3真实CHNA战斗胜利并提交。757核心、
1009依赖零违规、47固定普通战斗通过。仍为bounded positive-power
stock，旧物理/敌方/普通stock保持原数值路径；无完整2FBC1/30D6F、
状态池并发及浏览器逐帧战斗，6 D不变。详见 MIGRATION-119.md。


## Batch 120 战斗数值位与共享持续效果

3238A通用stock flags、35CBE有界共享20槽效果分配、
FA草稿与正式pool唯一提交、35A40 selector3 gauge及phase、
2DB6A显式logical timer。72真实phase15脚本体71结束/1缺槽，
2786回调3748 GF帧、66命中回调；正式原phase11闪避/加速
期间17个原phase15动作、34目标回调23实际削减，原状态到期恢复。
762核心、1015依赖零违规，47固定战斗及89/95/96状态回归通过。
完整type7/31C75并发、物理与敌方动作及MP数值、帧时序仍未统一；
无完整自然通关或DOS差分。详见 MIGRATION-120.md。


## Batch 121 敌方原动作与实际槽登记

原AI stock决策/ABCD、35592规范化、phase15玩家/敌方共用
FA数值及效果提交、五队伍/实际MAPA槽/20效果预约登记、
CHNA15 type写+GF；36/38真实资源遭遇108动作，定向24+12
动作；原119实际4次type0->7->0，72动作体跨上下文均有
成功见证（双槽仍71/72）。766核心、1021依赖零违规、
47固定战斗提交。49/62特殊状态、完整31C75/phase1/11、
type7 GF/occupancy和未投影槽依然未闭合。详见 MIGRATION-121.md。


## Batch 122 phase11 临时槽与MP恢复

330D1/33296 type12临时GF与FA、同20槽type7分配排除、
3209F MP恢复、ABCD全队HP恢复、正式0/17类型提交。
72phase11中67/68有普通引用定义完成，4无引用；
104实际资源遭遇310敌方phase11动作；4双成员全体恢复
通过。772核心、1021依赖零违规，47固定战斗提交，
原phase15 11动作/3胜利回归恢复。完整31C75/phase1、
原type7画面与真实帧时序、特殊高word/满池覆盖仍待迁移。
详见 MIGRATION-122.md。


## Batch 123 原物理攻击

31001/356AB准备与FA数值分离、310CB原接近位、31EC3/
31FBD/326E9 phase1/2/3及home/锁、1CBD9扩展GF边界。
正式native mode 31+35物理动作及6次胜利；47固定请求
131 phase1/16 phase11/5 phase15均提交(全败北)，0旧
数值动作。777核心、1021依赖零违规，47旧固定回归。
额外自然开场复验已到scene202/ref239，CHNA5 0x720A
位置编辑因原path槽仍分配而停止；尚未自然首战。下一
步按共享path/实体服务闭合，不追剧情白名单。完整
31C75/30D6F、physical stock、并发/渲染未完成。
详见 MIGRATION-123.md。


## Batch 124 原位置编辑与完成度

live FFFF/1F774->1CBC9共用placement，保留原目标、
F479/PC及raw buffer/cursor/busy，4新增核心；
781核心、1021依赖零违规；415两策略不退化，
47原动作/47旧固定战果提交。自然202/ref239恢复，
ref242原ORC1 10次phase1实际胜利、265更新690帧，
战后续行至1532普通帧/187脚本提交，112逻辑断言
一致；两历史RGBA哈希不同，严格验收仍失败。
179/185部分执行、6仅解码，252原入口/63关系，
非完整函数数或全游戏完成率。详见 MIGRATION-124.md
及 engine/COMPLETION_STATUS.md。
