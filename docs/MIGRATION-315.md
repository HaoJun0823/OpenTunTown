# OpenTunTown Batch315 — ORC21 北区战役结算及队伍逆向绑定验证

## 1. 当前范围
从Batch314真实冻结存档scene412/frame10242继续，种子SHA-256 `ec2f24c108badd7aa7e00c1821e6c4c6d5fcec6d9a18c583ffab9330c4c595fa`，原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。本轮新增当前自然路线、战斗结果阶段只读观察、原指令/CHNA图核对、冻结及实测证据。生产src/、已有tests/、HTML模板、依赖锁及存档格式1均未变；源码基线315，播放器仍Build314。本轮没有重新执行既往118份自然检查点的冷启动链，也没有注入旗标、位置、人物、数值、道具、战斗请求或战果。自动输入及快速确认不等于人工正常速度游玩。

## 2. 实际自然推进
| 阶段 | 起始帧 | 结束场景 | 结束帧 | 普通调用 | 完成脚本 | 检查点 |
|---|---:|---:|---:|---:|---:|---:|
| approach | 10242 | 420 | 10281 | 47 | 8 | 2 |
| orc21 | 10281 | 399 | 10348 | 68 | 1 | 1 |

累计115普通输入/等待调用、9条完成脚本、106普通地图帧差。通过真实门户420抵达(1,28)，再经原区域134于(68,28)/frame10347触发特殊ORC21（原request.special=true，returnScript45698）。原脚本实际43对白、294等待、1战斗请求。完成正式恢复后原剧情离队与记录92提交，下一次稳定普通地图更新实际切换scene399(167,26)/frame10348。
初次验证在尚未完成稳定更新的scene420要求scene399，错误断言，保留诊断报告；真实战斗已经获胜。之后使用稳定保存确认真实后续地图更新，不新增传送或引擎例外。初次与修正后的全部95行动记录、战斗报告完全一致。曾尝试为出口另建阶段，但真实稳定检查点已经是399，入口断言拒绝该多余阶段，未发送新输入。正式路线只保留两个有效阶段。

## 3. ORC21 实际战斗
95行动、3031主战斗帧、362金钱、74总经验、每幸存者18经验、10创意点。临时加入551后五人参战，四人幸存；562在战斗结束HP0。71普通攻击、20敌方行动、4合法绷带使用（85 damage、6 miss、4 heal）。实际治疗132HP，四次治疗前后HP差与返回值相同，原item331库存20→16，均完成phase11临时对象单次命中及释放。
一次正式恢复确认，20次后续恢复，RNG6368→6368；无撤离槽，访问/分派/位移/绘制/声音均0，是实际空扫描，未宣称活跃返位或新的静态GF修复。特殊战斗原请求及奖励真实保留，与历史177的107行动/3117扫描、五人幸存不同，不强求历史数值。

## 4. 结果期原始指令与逆向绑定
`audit-result-followers-315.mjs`核对真实EXE三个最小指令窗口及scene420/ref134原CHNA1入口40356的静态图（521节点）。原battle @41236，operands [21,21332,45698]；实际三次当前地图单ID field12写入：
| CHNA地址 | 选择器 | 原角色 | 行为程序 | 战斗物理槽 | 恢复源槽 |
|---:|---:|---:|---:|---:|---:|
| 41420 | 8000h | 435 | 0 | 0 | 0 |
| 41430 | 8000h | 562 | 0 | 1 | 1 |
| 41440 | 8000h | 563 | 0 | 3 | 2 |

随后原0x48位于41450。静态图还含其他前置/后续field12写入，不将其计作本次结果期实际事件。EXE @1F824/@1F82D写D219，@1F833/@1F83D清E4D9/FAB9，@1F847..1F865按非零F479描述符高字节释放原busy位。@34587部分保存范围与@348B6/348C1调用字节匹配历史恢复证据。此次只做静态最小范围核对，不声称重新完成整个原恢复函数。
实际生产result owner只读快照记录battle source-slot映射 `[0,1,4,2,3]`，对应435/562/1/563/551。三条结果事件的原源槽为0/1/2；三角色的native pathPcDelta=0、target=0，当前均无活动pathSlot，因此未实测busy释放的正分支，不能把原指令的静态语义当作此次动态释放。事件只读观测一次捕获三条已完成写入，不声称三次独立中间暂停。此时committed party仍为原四人435/562/563/1，检查点不可用。
实际恢复确认前的staged roster为435/562/563/551/1（原槽0..4，count=4指四个跟随者）；三个对应packed记录field12=0、field20=0、pathSlot/target清除。551行为445未被误清；主角位于slot4。外层CHNA正常提交后只留大米435与乐乐1，原始离队及地图变更由正常脚本执行，无driver修改。验证器将同一原资源图、实际result owner、恢复草稿与完成事件关联，并核对冻结报告哈希。生产实现保持历史177及后续通用所有权实现不变。

## 5. 最终自然存档
scene399(167,26)、frame10348、RNG6368、记录92、regionConversation324，1763元、132CP、16绷带、124×1、155×1，装备155/218/6/6/0。
| 角色 | 等级 | HP | MP |
|---|---:|---:|---:|
| 大米435 | 13 | 72/72 | 28/28 |
| 乐乐1 | 12 | 57/80 | 37/37 |

SHA-256 `a5f3ac1f7d03d1facbc1005f26c8d87e87a979d1207e95008937c18a7ac5b4cb`。三份新检查点标签对应两份不同字节状态（两份scene420同一稳定边界）。自然存档单独交付，需用户匹配原资源。

## 6. 实际回归
- 从相同冻结种子完整独立重放最终2阶段，2报告/3检查点全部字节一致；冻结校验器单独复核。错误种子、非空输出目录、篡改检查点实际拒绝。
- 3检查点两次核心回载，初始RGBA、事件、各8普通帧逐帧导出一致（24帧比较）。实际Chromium导入用户CHS.zip，scene420及scene399两份检查点重复导入/实际下载字节一致/暂停稳定，页面错误0、外部网络请求0。未在浏览器重打ORC21。
- 核心TypeScript编译、1321/1321离线核心测试、15/15原台账测试、真实EXE台账审计通过；架构1361导入零违规。临时本机TypeScript5.8.3链接，非锁定5.9.x。标准typecheck及Vite build缺vite/client退出2，Vitest不可执行退出127。
- 两次独立HTML构建与Batch314字节一致，SHA-256 `3cf767f4dc7cdd36d9e39f337f045a64aee52bd5759b744309b48d82fc9cd960`。未为审计更新伪造新的播放器版本。
- 185原分派仍partial，完整IDA导出不可用。604项全量发行合同、393项历史冷启动闭包、189历史检查点、DOS实机差分、完整自然通关、双盘BIN、移动真机均未重新验收或完成。遗留mode1 BF59/AA01、活动快速路径、0x1F嵌套剧情所有权仍未新闭合。无原商业资源、生成检查点、编译缓存或依赖目录进入源码包。

## 7. 复现
```sh
npm ci
npm run build:core
npm run test:core
npm run audit:architecture
node tools/replay-natural-current-315.mjs <TunTown目录> validation-runs/current315 <Batch314-natural-checkpoint.json>
node tools/verify-natural-current-315.mjs validation-runs/current315
node tools/audit-result-followers-315.mjs <TunTown目录> validation-runs/current315 result315.json
node tools/verify-natural-continuation-checkpoints-305.mjs <TunTown目录> validation-runs/current315 reload315.json docs/validation/natural-current-continuation-315.json
npm run build:player -- OpenTunTown-Batch315-player.html
python tools/verify-player-natural-continuation-305.py OpenTunTown-Batch315-player.html <CHS.zip> validation-runs/current315 browser315.json docs/release-evidence/315/browser-index.json
```
实测报告见docs/release-evidence/315/。下一阶段从scene399/frame10348推进原Batch178路径413→78→100→122→367→365→513，白眉阵营归队剧情、记录93/94、原过场与角色553招募。
