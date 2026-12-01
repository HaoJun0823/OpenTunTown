> 批次11：新增原版随机游标6D7C9与五组保存战斗属性槽，见 `PHYSICAL_HIT.md`。

> 批次09：新增5组装备/属性保存槽解析与重算；实际零数量槽是分类标题与空白分隔，见 `ITEM_DEFINITIONS.md`。

# 原版 DOS 存档读取（批次 08）

## SM/MA 配对与文件边界

@0x28C68 写入 SM 文件：EDI=0x5A71C，长度为
`(0x6E141-0x5A71C)+8 = 0x13A2D = 80429`。
@0x28CBD 两次将 SM 读入同一地址，中间读取 MA、解析场景头、加载资源。
文件偏移 = 原版数据段地址 - 0x5A71C。
地址 0x6E141 对应 ASCII `$$$$`，后面还有一个 dword。
该 build 的 SM0 实际长度/标记完全吻合。不要把原版内存指针当作文件偏移。

@0x28C81 写入 MA：EDI=dword_51EFD，长度=[EDI]。
MA0 是 MAPA DOMO 数据基址开始的 323828 字节，文件本身没有最后的
FFFF sentinel dword，因为写入长度恰好到 sentinel 的起始位置。
`readDosMap` 仅在私有副本尾部补 4 字节 sentinel，交给 SceneCatalog 解析；
不修改原文件，不生成 DOS 存档。
对比已加载 MAPA 的目录 ID、入口地址、头地址、地图块/网格及实体数量，
验证 SM 的场景名称及运行时实体数量与 MA 对应入口相符。
此兼容校验偏保守，未宣称支持其他游戏版本或全部 DOS 存档。

## 已确认的 SM 字段

| 原版地址 | Web 读取 |
|---|---|
| 5AC11 | 场景目录字节偏移 /4 |
| 5AC15 | 14 字节 Big5 场景名称 |
| 5AC79 / 5AC7D | 摄像机图块坐标（只读） |
| 5A73D | 可控队伍槽数量 |
| 5A741 | 队伍 ID 数组（与实体 ID 不同） |
| 5A8C1 | 队伍图块位置字节偏移 |
| 5A801 | 朝向 |
| 5AB81 | 动作 ID |
| 5A7C1 | 当前帧 word |
| 5A9C1 高 word | WSK 素材 ID |
| 5AA81 / 5AAC1 | 有符号 X/Y 绘制偏移 |
| 5AB01 | footprint |
| 5AC95 | 场景运行时实体数量 |
| 6CA1E | 金钱 |
| 6CA55 / 6CEED | 有序道具 ID/数量槽 |
| 6D38D | 50 dword 的标志位表（1600 位） |
| 6D455 | 15 dword 变量 |
| 6D491 | 独立记录 ID |
| 6D7CD / 6D7D1 | 随行实体数量/roster 字节偏移 |
| 6D7E5..6D85D | 随行实体脚本、动作、类型等保存字段 |

@0x1F3CC 位测试以 dword MSB-first 为序，故 flag0 对应 80000000，
flag31 对应 1，flag32 是下一 dword 的 80000000。
@0x148D0–0x14971 从随行 roster 恢复若干实体数组；
@0x14FC1 原始场景记录读取用于识别 SM 的实体数组。
DosSave.entities 读取 ID、位置、动作、方向、类型、脚本、frameWord
和 resourceWord，尚未把整个 SM 运行时数组映射为可执行 Web 状态。

## 实际存档证据与背包修正

CHS/TunTown/SAVE/SM0.SAV：
scene directory offset=1992 -> entry498（不是約翰的路），SMMAP300/grid0。
可控 party count=1，ID1，位置 offset25096 -> (185,26)，方向6，
动作23，WSK1 / frame 0x800E，绘制偏移(-6,-53)，footprint=769。
另有一个随行 roster，entity ID435、animation247；未恢复其 AI。
场景运行时实体数88。金钱500、54个 flag、variables A=150/B=39、
独立记录62（真实 MAPZ 记录文字）。库存 ID 列表前12个非零槽：
95,96,97,96,101,96,98,96,99,96,100,96；所有对应数量都是0。
实际 sentinel 位于 inventory index293、record index204。
原版 @0x20125 按 ID 查首个匹配，@0x200AA / 200B5 对数量<=1删除；
因此不能把 DOS 存档中的非零 ID 当作必然存在正数库存，
也不能合并重复 ID。批次08修正 ScriptState 保留重复及零数量槽，
0x28 仅删除第一个匹配项。未把这些零数量槽解释为已购买装备。
原版删除/压缩的所有边界和装备/堆叠副作用仍待还原。

MA0 与原始 MAPA 的入口目录相同；1495个入口中863个入口的实体区
与原始资源不同（包括别名重复统计，不是863个独立地图）。
恢复时使用 MA0 的地图数据而非重置成 MAPA.EXE 初始记录。
Web 仅支持 ID1、单个可控队伍槽的部分恢复：恢复 leader 起始位置、
朝向、原版保存帧与动作、金钱、变量、flag、独立记录、原始物品槽。
摄像机采用 Web 跟随公式，后续移动仍用实验动作集1/14。
当前 NPC 主要由 MA0 的场景记录初始化，未恢复完整 SM NPC 内存、
随行 AI、角色属性、战斗、音频、活动章节、全部存档时序及指针缓存。
这是实际存档数据驱动的部分恢复，不是完整 DOS 恢复执行。

## Web JSON checkpoint v1

`WebCheckpoint.ts` / `SceneWorld.exportEdits/fromEdits`：
格式标识 OpenTunTown-checkpoint，version=1，保存资源 fingerprint、
场景 ID、player x/y/direction/animation、已提交 ScriptState、
以 headerOffset 为键的实体记录及位置编辑。
FNV-1a 32-bit + byte length 用于资源匹配而非密码学认证；
包括已加载 MAPA/MAPZ/SMMAP/WSK、可选 CHNA/CHAIN，以及 DOS MA 基线指纹。
从 DOS 基线产生的 Web checkpoint，导入前须先载入同一 MA 基线。
不含原图、音频、DOS EXE、DOS 存档原始内存块。
读取时校验版本、资源指纹、场景 ID、位置方向、记录数量及原二进制字段宽度。
大小上限12MiB；不执行 JSON 中的文本。脚本未结束时不保存或恢复。
无跨版本迁移、完整运行时或未提交的 VM 程序计数器。
浏览器下载/重新选择 JSON 文件已通过实测；不是 DOS 格式。

## Batch145 正式引擎 JSON 进度

`src/core/save/EngineCheckpoint.ts` 与历史 WebCheckpoint
V1/V2、兼容层V4、原SM/MA文件均不同。format
`OpenTunTown-engine-checkpoint`、version1。
以已选择原安装资源的完整文件名+字节指纹清单绑定资源，
对canonical payload加FNV/长度校验（非密码学认证）。
保存完整已提交MapwWorldState（SceneWorld实例拆为
header edits及first music words），ScriptState、host
mode、普通帧计数、已提交脚本引用。恢复时重接同一
SceneCatalog与资源，不seedRoom、不重跑CHNA/MAPW、
不前进GF、不抽随机数、不重播旧音效。浏览器仅恢复
当前音乐配置，不保存硬件/WebAudio播放相位。
仅ordinary field且无待续扫掠、脚本、战斗、隐藏/临时
lead、整屏图或持有鼠标样本，禁止未提交owner保存。
大小上限16MiB（core文本长度，浏览器另查文件字节），
自研schema未承诺跨版本迁移或DOS指针恢复。旧格式
显式拒绝，资源不符/损坏/状态校验失败不替换会话。
进度文件为玩家本地数据，不纳入代码发布。

原CHNA74的旧标签“save selection”经145核查有误：
212F5调用2F194(0)，后者MSCDEX TOC IOCTL
(INT2F AX1510)，比较8268首dword的音轨数，
与原28C68/28CBD SM/MA保存恢复无关。
未建立实际CD设备服务，74仍保留decoded-only；
原标题继续旅程现在打开现代JSON，不冒充DOS菜单。
