> 批次13：新增限定行动flags的非物理单目标库存效果及恢复分支。见 `ENEMY_AI.md`。

> 批次12：独立命中函数已接入多角色普通行动实验，见 `BATTLE_RUNTIME.md`；本篇保留批次11的单次攻击实验。

# 原版随机流与普通物理攻击（批次11）

## 1. 随机流及可执行文件重定位

@21867:
  EDI = @1C6B0 + dword_6D7C9
  EAX = [EDI]
  cursor += 4
  if cursor >= 0x2000: cursor = 0x1000
  EDX = unsigned EAX % ECX
读取的是已加载的程序代码，而不是固定磁盘数据或现代PRNG。
SM 文件中 6D7C9-SM_BASE 是原版保存的游标；样本SM0为0。
@34587/@34734在一个保存/恢复流程中也保留该游标。

原版 TunTown.EXE 长442647字节，MZ +3C 指向 LE 头0x2998。
LE对象表两个对象：代码声明base10000h（51页），数据base50000h
（32页）；页长1000h，物理页数据起点19E00h。
需要的代码对象相对范围 C6B0h..E6AFh。
LE页表项为24-bit big-endian页号+flags；原版此范围flags=0。
从 fixup page table 定位相关3页的 fixup records：
source type07，target flags00/10，分别为16/32位目标偏移，
source offset为有符号16位；在目标位置写入对象声明基址+targetOffset。
这3页共有754条可解析记录，其中636条写入与所需流相交。
`readRandomStream` 按结构读取并应用重定位，校验首部代码签名。
它不是通用LE加载器，不执行原版程序。
8192字节结果SHA256：
  625f50dbb0242b8209729b6d999919891b7ca5495eb9f821d852ece427b5b4d3
与已提供asm_full.json中7702个可取得的指令字节完全一致；
其余490字节没有该导出的逐字节对照。
这是LE声明基址/IDA平坦地址布局的重建结果。DOS extender实际
运行时的重定位基址、可能的动态代码变化和实际随机序列仍待内存对照。
不应宣称任意DOS环境的随机结果均相同。
代码流不嵌入发布包，必须从用户的原版程序本地重建。

`OriginalRandom` 提供fork、draw及cursor；使用uint32取余，
4字节步进和原版回绕。divisor=0等无效输入拒绝。
每次实验输出真实读取值、divisor、remainder和游标。
旧行动槽面板仍用手动提供的余数；未把实验随机流接进全局调度。

## 2. 真实保存属性与独立参战模型

DosSave.combatProfiles读取五组保存属性槽：
  61D19 current HP / 62999 max HP / 62039 display target HP
  632F9 action gauge / 63619 gauge cap
  64F19 action parameter / 65879 high byte used by evasion
加上批次09装备计算字段，供HitLab建立独立人物。
SM0的槽0为HP19/19，存档62039字段为21。实验以真实current HP
初始化显示和previous HP，而不恢复明显属于旧运行时的显示字段。
原版存档的五组属性槽并不是当前五位参战队员；
本实验只用选定的属性槽与选定的ORC敌人组成一对独立演员。
两者状态位初始化为active(80000000h)，不复制未知状态。
这是一种明确的实验选择，不是完整原版战斗初始化。

## 3. 普通攻击准备

PhysicalHit.ts只支持 action.flags == 84000000h 的普通物理攻击。
@356AB..356CE路径：读取行动定义并加攻击属性低word。
@31001..310A2路径还会先消耗一次mod10随机数。
threshold=(followers+1)*4；当58FF8>=threshold，
且roll>7或58FF8>=threshold+5时，攻击属性低word翻倍，
58FF8归零，设置67179的10000000h位。
UI实验初始计数器为0。核心可传入计数器验证翻倍分支。
@32F10在行动流程的另一阶段递增58FF8；本批没有迁移
该阶段的自动推进，因此不会在重复点击时自动累积翻倍计数。
未复刻@31001设置剧情标志/提示、完整行动准备及动画流程。

## 4. 普通物理数值与命中子集

在已选定攻击、已满足原版回调条件的假定下：
@32064检测攻击数值非零；否则跳过效果计算。
@323AA扣减目标防御，结果最高位为1则归零。
@325C5按高6位效果组顺序选择第一匹配：
  80000000 -> amount=0, suppressRandom latch=true
  40000000 -> amount>>1
  20000000 -> amount*3
  10000000 -> amount+(amount>>1)
  08000000 -> recovery bit
  04000000 -> amount>>1 and recovery bit
@323D2抽mod10，取目标65879最高byte作为闪避参数。
参数>=10必定进入miss分支；否则roll<参数且5900D偶数时miss，
roll<参数且5900D奇数时清零该计数器并继续。
miss时5900D按byte递增，目标标记67179|=20000000h，数值0，
原版设置58FF4恢复位1并提前返回。
@3258B未被5901A抑制时：mod((actionParameter低word>>1)+2)+1
加到数值，再于325BA清除5901A。
特别保留免疫分支与提前闪避返回叠加时5901A的遗留行为。
本批状态严格限制为clean active及自己产生的4/8/10h位；
未处理特殊站位、保护、异常状态、其他行动标志/效果组、
原版全局控制字节59A1A的特殊分支和特效回调。

## 5. HP实际更新不是立即减current HP

@32239: 如果状态bit3已设置，先将62039复制到61D19及62359，
清除bit3；另外原版有计时器清理，本实验只迁移HP相关字段。
@32105..321A1恢复路径（包括miss的0恢复）：
  flags |= 18h；effectMarker |= 80000000h；
  HP加amount，限制max HP，同时更新62039/62359。
@321CC..322F3普通伤害路径：
  先执行32239；设置bit3。
  若当前HP<=amount：62039=0，632F9=0，设置bit2击倒；
  否则62359=当前HP，62039=当前HP-amount。
  注意这时61D19仍为旧HP！
实验通过明确的“提交待更新HP”按钮调用settleHit(32239)，
不猜测原版显示时钟、动画、反应动作和胜负检查。
这两个独立角色及随机游标、计数器均存于实验对象，不写入
ScriptVM、SceneWorld、原版SAV或Web checkpoint。
取消原版战斗请求会清除实验变化；不能用实验结果跳过剧情战斗。

## 6. 真实数据与浏览器验证

使用ORC119主唱、SM0槽0，从原版保存游标0分别初始化两个实验：
主唱攻击存档槽：攻40-防4=36；原版布局的第一/第二随机余数3、5，
随机附加6，amount42。HP19、显示目标0、击倒位置位；
settle后HP0。随机游标8。
存档槽攻击主唱：攻6-防25归零；party准备消耗mod10=3，
闪避mod10=7，附加mod2=0+1，amount1。
HP92、显示目标91；settle后HP91。随机游标12。
两个方向均独立重置，不是连续交换攻击。
与真实DOS交战过程尚未进行运行对照。
真实Chromium已验证入口672 E→原版119请求、攻击和提交、
击倒后禁止继续攻击、重置、取消后状态恢复及旧功能回归。
详细实际数据、随机数和trace见docs/validation/physical-hit-11.json。
复现：
  npx tsc -p tools/tsconfig.lsk.json
  node tools/verify-hits.mjs "/path/to/CHS/TunTown" "/path/to/asm_full.json"
第二参数可选；提供时执行7702个字节对照，否则验证流hash与真实数据向量。

> 批次56：原大米滾蛋8/ORC5 flags A008000A，32EAB..32ED6低16位MP消耗10；单次原非物理HP回调复用已有stock数值核。明确隔离Lv5试验，实际V4 Lv3 MP7不允许施放，未迁移完整战斗动画或胜败提交。见 `../MIGRATION-56.md`。

> 批次57：原白眉流星雨23/ORC31 flags B0080008；@356DA ABCD全体目标无需mod5，@332B8..33343逐槽命中；一次库存消耗及行动计数。只开放222/4/558与真实签名；其余仍拒绝。见 `../MIGRATION-57.md`。

> 批次58：原已学11/ORC9及9/ORC7，低word MP成本5，基础威力8；222/4限定技能journal重放，原双存活胜利及成长结算。真实动画/召唤表现未完整迁移，详见 `../MIGRATION-58.md`。


## Batch 60: 阵型
@324CF..32533、@32645：存在存活前排时，后排攻击者和目标各自减半；08000000动作例外；在@3258B随机加成之前。仅在已核验的ORC15阵型中启用。见 MIGRATION-60.md。


## Batch 61: 非命中敌方动作
@35426..35509及@33091/@3362A：退却、50次更新延时不调用伤害回调；退却率低于10的主动撤离清零奖励低字。参见 MIGRATION-61.md。
