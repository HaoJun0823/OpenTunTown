# Batch 116：CHNA 输入、控制流与数值寄存器专项

基于 `92ca09f`，从专项 A 暂时抽出可独立迁移的指令簇。未按剧情
新增角色/场景白名单，也未为 slot190 的未解 DOS 内存制造起点。

## 原处理器取证与核心改动

| Opcode | 原入口 | 本轮实现及边界 |
|---|---|---|
| 22 | 1FE1A | 6CA3F/47/4F 三个 base word 复制至 6CA41/49/51，下一操作数低字节写 6CA3C；不伪装成 VGA buffer 恢复或立即 DAC 输出。 |
| 64 | 20179 | 与 2A 共用写入配置路径，但跳过 20164 的十 dword 保存；保留独立 saved 配置，2B 仍可恢复。当前以十原操作数投影期望配置，音频 ID 转换、mode byte 和播放驱动未认证。 |
| 65 | 210E8 | 零扩展 word 写原 52303。1EEC2 交互进入保存旧朝向，1EF34 回读该寄存器；共享 world 在已绑定接触返回时使用新值，不立即旋转 actor。隐藏角色/未投影调用者仍有边界。 |
| 67/68 | 210FF/21111 | 575FE bit1 置/清；57616 写1/0，保留其它位，不与 6CA22 队伍控制 byte 混合。 |
| 69 | 21126 | 先读 575FD byte、57699 dword；都为零则继续，否则调用 1EFD7 原 CHNA 跳转服务；复用现有 resolveScriptId。 |
| 6E | 2121C | 原相对跳转直达 127EC，恢复保存的 SS:ESP 后进入 117FE 附近主循环；非 @@。VM end 带 returnMode=main-loop，world 不恢复已放弃的接触朝向/后续 proximity/region、普通 return timer/frame delay；正式 host 清旧 sweep cursor，下一次 field input 从新循环开始。 |
| 73 | 212AD | 212B0 CALL 1FEC2 map-first；通过 6D9B1[slot] 的技能指针找第一项匹配，向前移动后续 dword，遇0/6则在最后移出的槽写0。固定长度，未移动 sentinel 后的无关项。 |

09 的原 1F343 并非修改 BC39 地图锚点，而是写 BF59/C279 屏幕坐标，
低字节符号扩展，支持当前槽或显式槽。待共享屏幕寄存器及渲染消费一起
迁移；本轮没有将它误实现为传送。静态图未观察到09/64，64只做合成测试。

新 `OriginalInputRegisters.ts` 从实际 EXE 初始化四个原寄存器（本版均0），
与 world 分开保存并跨图复制。`OriginalGameSession.sampleMouseButtons`
接收显式 BIOS button word 投影，Web canvas pointerdown/move/up/cancel/blur
绑定实际按钮低3位；普通“继续”按钮不是游戏内鼠标按键，不合成点击。
尚未实现原菜单 latch 的全部 owner、原 BIOS 采样节奏、长按/游标演出，
因此69保留P而非宣布完整。孤立VM无 seed 明确拒绝。6E在普通正式 field owner
可用，boot 未结束、active battle 和 mounted slot4 仍拒绝。
73 要求已绑定的原 map 数值槽（含 hidden slot4），不以 ID1 硬替代 miss；
缺ID或无终止符不能越过原技能行访问任意DOS内存。所有指令使用通用参数，
未将真实见证 ID 和操作数嵌入正式处理器。

## 真实资源与回归

- 新 `audit-chna-extension-witnesses.mjs` 遍历全部目录静态图，按
  chapter/offset 去重；从7种新增且实际出现的指令发现23个地址
  （22:1、65:2、67:5、68:4、69:8、6E:2、73:1）。独立验证
  `verify-chna-extensions-116.mjs` 从原文件再次解码；40个场景全部通过，
  其中69八个真实跳转各覆盖0/0、latch、buttons三种情况（核对后继
  chapter/offset），73覆盖挂载/隐藏slot4的显式技能种子。
  这不是完整原脚本可达性、原菜单演出或DOS差分；64无实际地址仅合成。
- 核心736/736（+12），覆盖64 save/restore、输入位/条件和wait间采样、
  22 target不改DAC、65 return方向、73行边界、6E不执行后继及正式 host
  放弃旧sweep cursor。967 imports零架构违规。
- CHNA静态1469/1469、58,006地址、116 observed opcode，原分派表仍匹配。
  固定415组（历史策略及明确原 scratch+input seed 两种）均
  344提交48battle21停止2预算。没有将新增route冒充固定组提升。
  621正式地图头322普通295隐藏不适用1合法battle3停止。
  47固定战斗全部结算并提交；3 direct/2 growth/2 mixed通过；
  Packed固定114 callback/37085 instructions通过。
- 最新独立HTML Chromium110组合exit0，无页面异常和外部网络请求；
  原自然启动、原手动及自动接触回归通过。未重复完整112首战自然链。
- 标准 typecheck/build 缺 vite/client，Vitest permission denied；
  fallback core compile/test、architecture、独立HTML编译通过。
  无可用IDA/DOSBox，尚无1,312真实函数全集和原机差分。

## 台账

CHNA 98 P /21 D -> 106 P /13 D；两MAPW表各33 P。
总172 P、13 D；P 表示有执行路径但未认证原全部闭包，并非完整率。
剩余 CHNA D：09/5A/5B/5C/5D/62/63/6D/6F/70/71/72/74。
新记录127EC及两条原直接边（2121C->127EC、212AD->1FEC2），
193已知原地址、14有证据关系，不等于193独立IDA函数。
`opcode-matrix.json`/`function-registry.json` 更新本轮证据与源锚点，
`resource-coverage.json` 保留113/114/115历史及当前独立报告。

## 重现

```sh
npm run build:core
node tools/audit-chna-extension-witnesses.mjs "$T" "$R/witness-final-116.json"
node tools/verify-chna-extensions-116.mjs "$CHS" "$R/extensions-116.json" "$R/witness-final-116.json"
node tools/audit-chna.mjs "$T" "$R/chna-static-116.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-116.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-116.json" --native-scratch --native-input
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-116.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-116.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-116.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player116.html"
python tools/verify-engine-browser-110.py "$R/player116.html" /path/to/CHS.zip
```

## 下一函数簇

剩余13个无route中，5A/5B/5C/5D/62/63/6D/70 属于战斗动作/演出
与特殊战斗 owner，6F/71/72 属于原显示缓冲与编号图像资源，
09 屏幕坐标，74 原存档选择。优先按战斗动作脚本解释器和显示缓冲
两簇取证，不能用简单等待/忽略来冒充动作完成；继续单独跟踪slot190
raw origin、原控制 scope、movie binding 与原资源边界。
