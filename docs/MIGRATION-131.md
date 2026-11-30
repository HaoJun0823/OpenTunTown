# Batch 131：原版 HP 显示寄存器与复活回归

基线 `1310c29`（Batch130）。用户实际试听确认音乐正常；
Web/DOS 播放速度不同，原因尚未以原机差分验证。本轮保留
音频实现、标题和 GitHub 入口，继续引擎语义迁移。

## 原始证据与实现

- `121E0` 检查显示开关，原槽循环在 `12203` 调用 `12F27`。
  `12F27` 由 flags bit3 门控；`13116` 数字分支累加
  `13F79` 高字，非恢复路径第10次将 `12039` 写入
  当前 HP `11D19`，原 HP 写入 `12359`；第30次清
  flags 0x18。bit4 恢复/闪避使用数字分支。
- 控制位0x40选择血条分支；`1323E` 累加计数，
  `13264` 读取原表 `5210F`，前七次使用表内低字；
  第7次提交 HP，此后 `132BB` 使用原无符号差值右移3
  再加1收缩尾条。CHS 初始化配置为数字模式。
- `32239` 先提交旧 pending HP；`32262` 无条件重置
  `13F79`。原数值核增加可选寄存器，不污染旧兼容模式。
  连续动作及 idle 的共享回调各推进一次；phase22 周期伤害
  保留 pending，不再提前强制结算。终局 drain 禁止新行动
  直到 pending flags 清除；这是有界宿主桥接，尚非完整
  DOS 调度器。
- `332EE/33374` 实际检查 `0x80000`（bit19），
  非 bit3。修正 `ABCD/FALL` 候选及回调目标掩码为
  `0x280004`（另排除 type3）。旧错误在本轮引入真实
  pending 时使 scene56 ORC19 两次固定用例阻塞；
  修正后全部47/47提交。
- GF `F4`（`1C964` 分支）实际将 VGA aperture
  64000 字节填为 palette index15；不是保存动画命令。
  消费两个命令字节并保留有界、有顺序的填充请求，
  不直接伪造 VGA 最终图。真实弱主角连续战斗因此通过。
  未拥有该副作用的非战斗投影仍显式拒绝。

## 验收

最终核心817/817（+7），1057依赖边零违规。
47固定战斗提交（全部败北诊断；134物理/18 phase11/
5 phase15 原动作）。六种真实复活道具
263/323/325/351/355/381均正常消耗、恢复并胜利提交；
另外两组连续死亡/战斗测试共4场，总10场9胜1负，
163动作、4878次记录的HP显示更新、9个F4请求。
九种状态技能27组中22组分配并完成（25个效果槽），
5组原选择器合法未分配；14748次主扫描，24次周期命中。
先期同批次物理/装备六胜、48撤退/迟滞阶段及三完整撤退
胜利回归通过。

自然主线首战：保持10动作、RNG164、奖励20金钱/4经验/
3创意、战后520金钱。原队友12HP、主角19HP。
新增19次末尾显示更新，idle577次、action259次，
独立MAPW重放与状态恢复通过；随后自然移动至第1532帧、
187脚本提交。两处历史战后像素hash仍不匹配；
前558 idle的历史对照hash一致，不作为DOS像素等价证明。

独立HTML构建通过。标准Vite/Vitest仍有既有环境限制；
使用离线核心回退。未重跑浏览器全链与音频试听。
未实现完整死亡/复活动画变体、321FF保存动画、FFFF恢复、
phase18 hit特效分配及真实VGA填充渲染。
原IDA完整函数清单及DOS差分仍不可用。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-hp-revival-131.mjs "$T" "$R/revival131.json"
node tools/verify-effect-clock-128.mjs "$T" "$R/effect131.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed131.json" --continuous
node tools/verify-original-native-battle-123.mjs "$T" "$R/natural131.json" --continuous
npm run build:player -- "$R/player131.html"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
```

详见 `docs/validation/hit-display-131.json`。没有把本轮
局部实现登记为完整函数闭包。
