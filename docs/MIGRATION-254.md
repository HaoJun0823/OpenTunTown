# OpenTunTown Batch 254 — 发行验收收敛（播放器保留253）

## 使用与范围
本轮只修改发行验收工具、清单和文档，不修改游戏生产 TypeScript、
原画播放器模板、数值规则或存档格式。manifest.baselineBatch=254
与显式 playerBuild=253 分开。旧清单未声明 playerBuild 时仍要求
播放器与 baselineBatch 一致。253播放器独立重建与原发行字节一致。
继续使用合法完整原版资源及现有存档。原商业资源、原始SM/MA、
原画截图、IDA数据及私人存档不进入公开发行包。

## 已定位的253存档差异
实际252完整计数/跳过历史存档帧62726，253跳过存档帧62725。
逐字段对比394处叶子差异（含校验值），主要地图全局演员行为/位置，
另有相机帧及两个世界子计时、两个演员delay。原奖励、经验、等级
及脚本数值无差异。用实际253引擎读帧62725保存，执行一次
tick(undefined,true)，真实生成62726完整存档，与252历史文件
SHA256完全一致。测试文件末尾原导出换行照旧保留，不修改任何
payload或校验值。首次断言未包含文件写入器尾换行，发现后修正
严格文件比较；不是放宽状态对比。结论：此次跨版差异可以由
一帧正常地图更新完整解释，不需要修改战斗结算。

新增浏览器验证可选 --first-field-save，在原真实渲染启用保存并
显示普通地图控制的DOM变化时，通过普通暂停按钮冻结首个可保存
地图帧。未直接调用会话、修改引擎数值或阻止正常剧情。原完整/跳过
两条清单用例启用此验收方式，新增 first-field-save-pair-254
对两实际报告、输出存档哈希、捕获帧和全文件逐字节检查。
实际253版浏览器ORC55完整及跳过均到场景307、帧62725、
leader13632、已提交脚本8925；250ms暂停复测状态不变，
两份保存/重载/再次导出均精确，彼此SHA256一致：
816d8db6a88ec6c16ae65bd57fcde8b486fef686b3fbdf48347c5bafb5cbb716。
两次均无页面错误及外部请求。新增工具
verify-checkpoint-frame-difference-254.mjs 可独立复核历史两份保存。

## 发行工具修复
旧 validate-local.py 仅识别源码 const BUILD=数字，而实际播放器
读取 #build-version[data-build]，导致32个使用{build-number}的
浏览器合同可能收到unknown。修正为实际HTML标签解析及旧字面量
兼容，拒绝非法/重复/不一致/超安全整数版本；清单显式playerBuild
仍由构建器和协调器验证。初次正则转义有误，单测纠正；初次把
验收修订254直接当作播放器编号，构建器正确拒绝，现分离二者并
保留身份校验。最终实际协调器的browser-main参数为253，通过。
release-check.py 原先仅允许浏览器报告，错误拒绝13个声明
checkpoint输出的用例。现核对清单精确声明的报告/附加文件、
所有实际哈希、文件路径及重新求值。缺失、篡改、额外文件仍拒绝；
新增合成测试验证存在、缺失、篡改三种输出库存。
未将任何实际未执行的用例标为通过。

## 实际回归
49项基线协调器：37 PASS、2 INFO、7 BLOCKED、3 UNVERIFIED。
缺SM0使三个合同阻塞；从此前用户原始CHS压缩包找到真实
SAVE/SM0.SAV、MA0.SAV（实际EXE哈希与已有资源相同），
隔离到本地验收目录，不改变原资源及公开包。
最终9项补充协调器：8 PASS、1 PARTIAL；指令菜单、物品菜单、
原开场/输入/音频/保存/窄屏和后期存档浏览器均实际通过。
完整原地图资源1495条、621地图头、327网格键；无解码错误、
无无效传送；172普通战斗、150动作定义、748实体绑定。
隔离区域探针仍有4个缺角色上下文的stopped，保持PARTIAL。
真实原上下文补充场景143（2例）、979、989各实际运行，
4例全部提交；原302区域探针聚合为296 end、6 battle，
该聚合INFO不等同自然全分支验收。实际自然217-14重新从
钉扎217-13开始，两场ORC62/63胜利26/27行动，73段对话、
612等待、3535电影事件、终局0x6E主循环退出；最终历史SHA
96028189834de5ae77663f149900ce5cd9d489b9f517ed73d120053aac2f0ee8
完全一致。不是从冷启动完整重走全程。
另实际完整/跳过两个浏览器合同、配对保存合同、终局、三个
上下文及上下文聚合共8个直接求值。合并不同来源的最新状态，
59个不同合同：48 PASS、3 INFO、4 BLOCKED、1 PARTIAL、
3 UNVERIFIED（不是一次完整协调器运行）。报告保留每项来源，
基线49在253原版工具上执行；最终9在254清单/构建号修复后、
仅发行审阅器后续修正及打包前执行。运行时字节始终一致。
1201/1201离线核心、35/35协调器、6/6发行审阅、7/7注册表、
1336架构导入零违规。源代码与253一致，无原台账语义升级。

## 尚未完成
正式 npm ci --offline 实测 ENOTCACHED，锁定包缺失；
TypeScript锁定5.9.3、当前离线5.8.3，pixi.js 8.23.0、
Vite 7.3.8、Vitest 3.2.7未安装。未改锁文件或伪造依赖。
最初用Python -S执行preflight会隐藏Playwright，普通Python
复测及真实Chromium证明浏览器可用。正式typecheck/vitest/
vite-build仍阻塞。IDA全导出、DOS对照和对话控制语义手工
项未验证，完整冷启动自然链仍须实际full --generated-seeds
及发行审阅。原253的完整返位GF及20次复合回调仍未迁移。
本轮清单591项，未全量执行；不声明正式最终版完成。
若本地具备锁定依赖及合法原版目录，下一步使用普通Python：
  npm ci
  python tools/release-check.py preflight --game-dir <原版目录>
  python tools/validate-local.py --profile full --generated-seeds --game-dir <原版目录> --out <新目录>
  python tools/release-check.py review <新目录>
命令需实际运行并保留报告；不建议覆盖旧报告。

## Validation-only boundary
No production runtime change. The build identity is explicitly decoupled from the validation revision, first-field capture uses only actual host controls, and release review verifies declared browser artifacts rather than rejecting valid extra outputs.
