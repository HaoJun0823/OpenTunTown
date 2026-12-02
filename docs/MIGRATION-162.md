# Batch 162 — 原训练、白眉决斗及战果演出事务

基线 Batch161 的真实再战 checkpoint frame5345 / scene202(56,24)。本批未人工修改角色属性、背包、位置、旗标或战果。

## 自然流程
- 202→201→476，正常指针交互 ID10 / ref196。23 对白、23 wait、V0004 的280 movie frame 事件，原版场景切换至481，frame5616；大米新学技能8（大米滚蛋），原变量0=13，旗标521仍未置位。原桥上 slot8 隐藏；实际存档往返。
- 481→479→477→202→222，实际 ORC11/14/13 双幸存胜利，分别9/21/32动作、453/1083/1532主扫描；frame6108，双Lv6，508元/40CP/50绷带。
- 普通输入至222(75,22)，frame6348。继续触发原250/ORC4：35动作、2055主扫描，双幸存。真实技能8 P0→E2，MP13→3，伤害16。旧核心在原CHNA2 0x768C（30348）遇到52，因 battle restoration guard 停止，虽有数值战果但未提交521。
- 同一自然近战 checkpoint 重跑，修复后原250完整@@提交，flag521、record63，scene222(63,24) frame6356，双Lv7（大米52HP/15MP，乐乐60HP/24MP），543元/50CP/47绷带；强化伞155仍装备。复验结果存档逐字节相同。19个战果画面事件，至少一个真实320×200 RGBA画面由实际资源渲染；slot34 screenX逐次72→-72。
- 实际经原217/347及门户进入300，frame6419(196,19)，checkpoint往返通过。原type22演员已经激活。随后探索性西行至frame6600(39,20)，bit28 cell16168 无匹配MAPA区域的保护停止。未完成ORC15；下一批从6419原始自然存档研究未匹配区域的真实处理。

## 根因及通用修复

原EXE 1FAC9..1FB51：1F调用2F2C0，结果返回后仍执行原战果脚本。2FA10逆换队伍槽，2FA8B..2FAA8清除 saved GF/target lock；2FAE9及34587之后才清理恢复地图。20C7F 的52使用1FEC2物理槽首匹配查找、1F833清路径、1DCF6绝对目标寻路；20CF2..20D73 的53使用1D10F及离屏循环；1FDF5 的21比较BC39与FAB9。1F4E0 的0F调用11E84/12783/2C9B4/2DB45，仅原画面/等待边界，非正常场景或战斗主扫描。

旧引擎把这段52/53全部阻止在地图恢复前，1C也只有战果演员GF元数据。新结果事务：
- 复用 timed interlude 原绝对路径服务，区分冻结与已结算结果两种 owner；后者必须来自实际已完成战斗，不捏造 freeze 位。保留phase0、锁、逃离、非队伍、绝对目标、GF无位移与共享40路径池保护。
- 在完成战斗的隔离native bank及mapDraft中执行绑定的居民敌方1C/56、52/53、21；结果阶段首次进入清理已结算saved GF和lock，事务内更新动画、目标、位置。数值结算、奖励和正常恢复仍由原脚本46/48负责。
- 0F结果画面由现有native视图和行扫描投影提供，不额外推进战斗计时或地图帧；player显示结果视图。未知操作仍拒绝。非精确完整DOS槽交换/全分支实现。
- 合成新增2项：无冻结位的HP0演员路径及原始输入不变；非法phase/lock/flags/目标原子拒绝。历史冻结路径保护保持。没有核心剧情ID特例；测试策略选择技能8是实际玩家意图。

## 验收与限制
修复后964/964核心测试、1204依赖零违规、47/47固定原战斗提交（phase1 134/phase11 18/phase15 5）、11地图存档及23拒绝项、185 native dispatch/401登记入口/225依赖/1313 IDA函数审计、独立HTML构建通过。矩阵仍185P/0D，不等于完整语义。更新了移动的源锚点行号而非抬升审计状态。标准typecheck缺vite/client，Vitest执行权限不可用；未重跑标准Vite build、全浏览器交互或DOS差分。训练/返程/接近前缀使用修复前实际推进存档；最终核心未从boot全量重跑。结果draw一次实际栅格渲染，并非逐帧与DOS对照。完整逆换队伍槽的演出、其它相对路径和未拥有的结果phase仍待核验。

## 复现
```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-natural-training-162.mjs "$T" "$R/rematch161.json.rematch-victory.checkpoint" "$R/training.json" --stage=training
node tools/verify-natural-training-162.mjs "$T" "$R/training.json.trained.checkpoint" "$R/road.json" --stage=road
node tools/verify-natural-training-162.mjs "$T" "$R/road.json.scene222.checkpoint" "$R/approach.json" --stage=approach
node tools/verify-natural-training-162.mjs "$T" "$R/approach.json.near-duel.checkpoint" "$R/duel162.json" --stage=duel
node tools/verify-natural-training-162.mjs "$T" "$R/duel162.json.duel-victory.checkpoint" "$R/field.json" --stage=field-entry
```
`--stage=field` 为本轮实际探索失败复现，非通过验收。最后拆出的field-entry分支仅语法核验，入口行为已通过field探索前半段。原素材、实际checkpoint与IDA全量导出不附发行。详见`docs/validation/natural-training-162.json`。
