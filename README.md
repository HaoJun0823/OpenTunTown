# OpenTunTown

大宇资讯 1998 年 DOS 游戏《阿猫阿狗》（TunTown）的现代跨平台引擎语义重实现。**原始文件驱动游戏内容，不逐个重写剧情。**

> Batch 323 自然续行基线：原齿轮组合、音乐盒305真实ORC45胜利、隐藏居民10恢复type17、766电影帧观察；记录104，scene158/frame27836，11阶段37检查点独立重放一致。播放器仍Build314；剩余主线里程碑及正式验收范围见 [更新说明](RELEASE-323.md)。
>
> Batch 322 自然续行基线：捕狗事件及四场额外遭遇胜利、音乐齿轮523、原学校门槛与ORC43实际败北；13次结果DAC减法、五次恢复事务审计，记录102，scene273/frame23810，16段56检查点独立分段重放一致，播放器仍Build314。见 [更新说明](RELEASE-322.md)。
>
> Batch 321 自然续行基线：鬼屋咨询、原学校入口、ORC42实际败北、47/25恢复与跨bank所有权专项；记录98，scene275/frame18178，10段36检查点独立一致，8普通等待恢复分支通过，播放器仍Build314。见 [更新说明](RELEASE-321.md)。
>
> Batch 320 自然续行基线：北区战役后巡逻、12原地图转换、原记录127/128→129→96；跟随者与独立恢复主角路径所有权专项，scene421/frame14128，8段19检查点独立一致，播放器仍Build314。见 [更新说明](RELEASE-320.md)。
>
> Batch 319 自然续行基线：ORC25/29真实胜利、第二次北区战役结束、非战斗角色392结果期66命令与共享池所有权审计；记录127/128，scene156/frame12154，完整独立重放一致，播放器仍Build314。见 [更新说明](RELEASE-319.md)。
>
> Batch 318 自然续行基线：ORC27/28真实胜利、急救箱两次战斗使用、原结果期方向GF及精确恢复边界独立核对；scene518/frame12095，3段4检查点独立一致，播放器仍Build314。见 [更新说明](RELEASE-318.md)。
>
> Batch 317 自然续行基线：ORC23/39/24实际胜利，PDA研究及累计制造70→119、独立库存上限与急救箱实际使用审计；scene519/frame11923，7段11检查点独立一致，播放器仍Build314。见 [更新说明](RELEASE-317.md)。
>
> Batch 316 自然续行基线：土头归队、记录93/94、998原电影帧与独立命令流逐字节核对、迅猛龙招募；scene154/frame11502，6段15检查点独立一致，播放器仍Build314。见 [更新说明](RELEASE-316.md)。
>
> Batch 315 自然续行基线：ORC21真实特殊战斗胜利，三条结果期field12写入及逆向槽位恢复通过，记录92、scene399/frame10348；2段3检查点独立一致，播放器仍Build314。见 [更新说明](RELEASE-315.md)。
>
> Batch 314 自然续行基线：静态WSK零GF返位修复、ORC36/8/20/9实际胜利、原600计数器回调1013，scene412/frame10242；5段11检查点独立一致，播放器Build314。见 [更新说明](RELEASE-314.md)。
>
> Batch 313 自然续行基线：ORC19/34实际胜利、143行动及7绷带治疗核对、真实路径池隔离验证；scene81/frame9785，3段6检查点独立复现，运行时仍Build307。见 [更新说明](RELEASE-313.md)。
>
> Batch 312 自然续行基线：白眉region258实际GF FA观测、562招募及563归队、ORC7/31真实胜利；scene105/frame9554，7段21检查点独立复现，运行时仍Build307。见 [更新说明](RELEASE-312.md)。
>
> Batch 311 自然续行基线：原actor337碰撞招募三剑客、region322真实写入CHNA0A保留列324、ORC6三人幸存及原剧情离队；scene306/frame7802，8检查点独立重放一致，运行时仍Build307。见 [更新说明](RELEASE-311.md)。
>
> Batch 310 自然续行基线：完成博物馆材料、数字谜题、原配方124合法合成及ORC5自然胜利；独立零威力127见证、24检查点重复一致，scene341/frame6970。运行时仍Build307，见 [更新说明](RELEASE-310.md)。
>
> Batch 309 自然续行基线：三场野猫战斗ORC15/16/17真实胜利、3476次mode1扫描及60次正式恢复，经过西区306/308进入307/frame6656；7份检查点完整重复匹配，运行时仍Build307。见 [更新说明](RELEASE-309.md)。
>
> Batch 308 自然续行基线：重建302六段及305的25份冻结检查点，完成训练、白眉决斗和场景300入口；四场自然胜利、80次正式恢复，10份新存档及两份实际浏览器回载通过。运行时不变，播放器仍Build307。见 [更新说明](RELEASE-308.md)。
>
> Batch 307 候选版：有界MAPW快速路径退出与显式屏幕寄存器朝向、14演员原资源专项及自然首战/原生混合回归通过；1318离线核心，Build307。mode1真实屏幕寄存器仍待接入。见 [更新说明](RELEASE-307.md)。
>
> Batch 306 候选版：122原版滚动对白逐字和四步位移，247稳定窗口历史一致；实际浏览器自然NPC及隔离滚动播放通过，1312离线核心，Build306。见 [更新说明](RELEASE-306.md)。
>
> Batch 305 自然续行基线：重建302六段，捕猪、无线电、实验室升级及ORC2再战，四场自然胜利、80次正式恢复；25检查点重复一致，200次核心及实际浏览器回载，1306离线核心。运行时不变，Build304。见 [更新说明](RELEASE-305.md)。
>
> Batch 304 候选版：MAPW1D共享GF变体有界执行、原E8调用字节核对；14保留演员诊断28分支、1306离线核心、15台账测试，原生ORC16及自然首战回归一致，Build304。尚非完整原生闭包。见 [更新说明](RELEASE-304.md)。
>
> Batch 303 候选版：正常速度单页对白计时覆盖与skipPause调度；原资源浏览器自然NPC、15章静态扫描及自然首战回归通过，1302离线核心，Build303。尚非完整DOS计时。见 [更新说明](RELEASE-303.md)。
>
> Batch 302 自然前缀基线：301真实首战续行基地及ORC14/13/2，60次正式恢复、六份存档与48帧回载对照通过；1299离线核心、6项新增验证器测试。运行时不变，播放器仍299。见 [更新说明](RELEASE-302.md)。
>
> Batch 301 发行验收整合：604项合同，新增13项战斗恢复与浏览器/原资源审计；选定27项 BLOCKED 4 / INFO 1 / PASS 22，旧591合同及393自然依赖不变。生产运行时不变，播放器仍299。见 [更新说明](RELEASE-301.md)。
>
> Batch 300 阶段审计：修正原版统计/证据账本，1299离线核心、14快速验收10 PASS/4 BLOCKED，自然首战与297一致。生产引擎不变，播放器仍为299。见 [更新说明](RELEASE-300.md)。
>
> Batch 299 候选版：主动跳过战后演出不再捕获播放帧，保留停止请求而抑制未显示采样；独立298复现、Chromium四即时模式及普通完整/跳过验证，1299离线核心。原生混合和终章核心报告一致。见 [更新说明](RELEASE-299.md)。
>
> Batch 298 候选版：真实混合演员原生返位与终章双战专项验收；ORC16正式103帧及浏览器完整/跳过、终章ORC62/63正式恢复与存档通过，独立297报告一致，1297离线核心；无生产TS修改。见 [更新说明](RELEASE-298.md)。
>
> Batch 297 候选版：空保留演员集合返位事务修复；49数值+6连续GF路线与296存档一致，37个场景，1297离线核心，自然首战报告与存档一致。见 [更新说明](RELEASE-297.md)。
>
> Batch 296 候选版：完整返位与20帧恢复演出、实际音频绑定及跳过保护，真实资源103帧诊断与浏览器完整/跳过通过；295/296独立自然首战报告、存档一致，1296离线核心。尚非完整原生战斗视觉或DOS时序。见 [更新说明](RELEASE-296.md)。
>
> Batch 295 候选版：正式恢复自动选择返位候选、音频前缀原子发布、晚期失败安全回退；真实ORC16四路诊断，1294离线核心，浏览器存档回载通过。本轮自然首战重跑超时；返位音频尚非逐帧同步。见 [更新说明](RELEASE-295.md)。
>
> Batch 294 候选版：显式返位候选20步事务、RNG连续性、存档和8帧续行，浏览器回载及坏路径拒绝通过；1292离线核心。普通玩家仍用旧恢复，返位有声候选拒绝。见 [更新说明](RELEASE-294.md)。
>
> Batch 293 候选版：34587返位候选恢复所有权检查，ORC16候选14演员及1路径清理验证，其他状态隔离；1289离线核心，首战存档与292一致。未正式提交候选。见 [更新说明](RELEASE-293.md)。
>
> Batch 292 候选版：返位GF/MAPW F9/F8只读音频请求及寄存器证据，真实GF及MAPW诊断解码通过，83帧/81轮与291一致，1285离线核心；未正式提交返位状态。见 [更新说明](RELEASE-292.md)。
>
> Batch 291 候选版：返位名义原计时退出，81轮及忙路径保留，真实混合投影83帧、真实ORC16诊断胜利不再触发旧安全回退；1280离线核心，自然首战及浏览器回载一致。未完成DOS实测时序。见 [更新说明](RELEASE-291.md)。
>
> Batch 290 候选版：返位共享路径池及复合回调只读投影，混合诊断83轮85帧，实际ORC16胜利安全回退，1277离线核心，自然首战及浏览器回载与289一致；原版硬件超时尚未迁移。见 [更新说明](RELEASE-290.md)。
>
> Batch 289 候选版：可选正式战后更新逐帧音频演出，ORC16真实资源20帧及浏览器完整/跳过/失败通过，自然ORC1存档与288一致；1273离线核心。尚非完整DOS时序。见 [更新说明](RELEASE-289.md)。
>
> Batch 288 候选版：正式战后20步事务接入恢复确认，ORC16两路线及回退对照、自然ORC1实际提交、浏览器下载回载通过；1268离线核心。直接结算新增恢复确认，未支持回调安全回退。见 [更新说明](RELEASE-288.md)。
>
> Batch 287 候选版：GF F9/F8 战后音频事务，真实GF三请求诊断发布、失败原子拒绝、1264离线核心，首战存档及浏览器回载与286一致。默认事务仍未开启。见 [更新说明](RELEASE-287.md)。
>
> Batch 286 候选版：战后事务存档回载、活动路径FF终止校验。真实ORC16提交/回载后8帧一致，旧首战活动路径存档兼容，1262离线核心，真实浏览器导入导出通过。默认事务仍未开启。见 [更新说明](RELEASE-286.md)。
>
> Batch 285 候选版：原48恢复wait的20步地图/CHNA/RNG共享诊断事务，真实ORC16的14个演员更新保留至@@，1259离线核心，默认首战及ORC16报告与284一致。暂不启用默认自动提交。见 [更新说明](RELEASE-285.md)。
>
> Batch 284 候选版：返位GF与20次地图更新连续演出；真实ORC40/37共217帧，1255离线核心，独立重跑283战斗报告及自然首战检查点一致。只读双阶段预览，不提交模拟状态。见 [更新说明](RELEASE-284.md)。
>
> Batch 283 候选版：战后20次地图更新只读预览；真实ORC16恢复边界14演员、78指令、114位移、20帧；1250离线核心、原双场和自然首战报告一致。恢复后正常碰撞，草稿不提交。见 [更新说明](RELEASE-283.md)。尚未完整迁移2FBC1或全量验收。
>
> Batch 282 候选版：2FBCC共享实时类型修复，MAPW10/11与CHNA15宽字覆盖、原子回滚；621地图头/25保留演员/15程序、两条真实指令隔离差分、3356原版隔离战斗更新与281报告一致、1247离线断言；见 [更新说明](RELEASE-282.md)。完整复合回调与全量仍未闭合。
>
> Batch 281 候选版：战后撤离角色GF只读返位预览；两个真实隔离战斗172格/177帧，1243离线断言，自然首战与280逐字节一致。可选跟随镜头和原48确认等待分离。完整复合回调、正常速度对白及全量仍未闭合。见 [更新说明](RELEASE-281.md)。
>
> Batch 280 候选版：原版单页对白逐字显示及确认门；8116静态布局、208自然对白投影、1237离线断言，首战与279逐字节一致；加速浏览器回归通过，正常速度自然交互待完整验证。见 [更新说明](RELEASE-280.md)。尚未全量验收。
>
> Batch 279 候选版：原版气泡尾部及边缘定位；219自然对白尾部、29固定坐标修正、1230离线核心测试，首战与278逐字节一致。两段自然对白尾部浏览器像素差分通过。见 [更新说明](RELEASE-279.md)。尚未全量验收。
>
> Batch 278 候选版：原版长对白滚动及分段确认；122新增静态布局、247稳定窗口、1223离线测试，首战与277一致，真实资源隔离浏览器确认门通过。见 [更新说明](RELEASE-278.md)。尚未全量验收。
>
> Batch 277 候选版：单页显式/自动换行、半宽计数和 C/M 颜色控制统一；真实15章静态新增2753布局、自然首战61次新增投影、1216离线核心测试，战后检查点与275一致。见 [更新说明](RELEASE-277.md)。尚未全量验收。
>
> Batch 276 候选版：指定角色气泡锚点；62次真实指定对白中53次可用，两个自然浏览器A/B通过，1212离线核心测试。见 [更新说明](RELEASE-276.md)。尚未全量验收。
>
> Batch 275 候选版：单页全宽字形与半宽空格混合自动换行；真实15章静态对照6改善、9640布局一致，1206离线核心断言及原版首战开局通过。见 [更新说明](RELEASE-275.md)。尚未完成新版全量验收。
>
> Batch 255 冷启动验收：播放器仍为253，实际30/393自然链合同通过，591项清单未全量完成，见 [更新说明](RELEASE-255.md)。项目地址：https://github.com/HaoJun0823/OpenTunTown

项目目标与验收原则见 [docs/PROJECT_GOALS.md](docs/PROJECT_GOALS.md)，协作规范见 [AGENTS.md](AGENTS.md)。

## 源码布局

- `src/core/`：资源读取、渲染数据、脚本语义、场景/战斗/道具/时间/存档规则（仍有待通用化的旧逻辑）。
- `src/compat/campaign/`：历史剧情、专用路径与行为执行器、V3/V4 连续战役兼容；新通用机制不得反向依赖该层。
- `src/player/`：通用引擎入口；`src/demo/`：历史兼容开发验证界面；`src/viewer/`：资源查看器。
- `tests/`：单元及语义回归测试。
- `tools/`：离线审计、构建、真实原资源与浏览器验证。
- `docs/`：架构、原数据格式证据、历次迁移与验证报告。

## 快速开始

完整源码发行包不需要再叠加 11-25 原项目。首次使用需安装当前平台的 Node.js（Vite 7 要求 Node 20.19+ 或 22.12+）及锁定的 npm 依赖：

```bash
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run build:player
```

`npm run dev` 启动开发服务器，打开 `engine-player.html` 进入通用引擎，选择自备 CHS.zip 或 TunTown 安装目录。导入后自动进入原标题；点击开始游戏。若浏览器限制自动声音，点击「开启声音」。XMI采用合成音色，WAV直接播放；CD音轨尚未迁移。`npm run build:player` 生成离线独立 HTML（默认输出见构建工具），不内嵌原素材。`scene-demo.html` / `npm run build:standalone` 是历史兼容入口，不代表通用引擎进度。`resource-viewer.html` 查看原资源；`index.html` 为项目导航入口。

当前离线测试环境的 Rollup/Vitest 原生平台依赖仍不齐备；若标准测试工具链无法启动，可用 `npm run test:core` 执行本项目同步核心测试的严格 Node 断言适配器。该适配器并非完整 Vitest 实现。不要将此回退视为标准 Vite/Vitest 构建已经通过。

## 原文件覆盖审计

```bash
npm run build:core
node tools/audit-mapw.mjs /path/to/TunTown report-mapw.json
node tools/audit-engine-coverage.mjs /path/to/TunTown report-engine.json
```

MAPW 审计覆盖两个原行为文件及全33项布局；383个MAPA静态引用行为全部完整扫描。使用 `node tools/verify-mapw-vm.mjs /path/to/TunTown report-vm.json` 验证通用状态指令与服务请求。静态扫描不表示完整运行。`node tools/verify-mapw-world-78.mjs /path/to/TunTown report-world.json` 进行真实原记录有界运行测试。完整工程目标、混合模块及未解问题见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 与 [docs/ENGINE_INVENTORY.md](docs/ENGINE_INVENTORY.md)。

## 文档索引

- [项目目标](docs/PROJECT_GOALS.md) · [源码架构](docs/ARCHITECTURE.md) · [引擎库存](docs/ENGINE_INVENTORY.md)
- [技术决策](docs/DECISIONS.md) · [原 EXE 侦察](docs/RECON.md) · [问题记录](docs/bringup.md)
- [Batch 74 整理说明](docs/MIGRATION-74.md) · [模块迁移映射](docs/source-moves-74.json)
- [MAPW/MAPWA 原操作码目录](docs/formats/MAPW_OPCODES.md) · [Batch 75](docs/MIGRATION-75.md) · [Batch 76](docs/MIGRATION-76.md) · [Batch 77](docs/MIGRATION-77.md) · [Batch 78](docs/MIGRATION-78.md) · [Batch 79](docs/MIGRATION-79.md) · [Batch 80](docs/MIGRATION-80.md) · [Batch 81](docs/MIGRATION-81.md) · [Batch 82](docs/MIGRATION-82.md) · [Batch 83](docs/MIGRATION-83.md) · [Batch 84](docs/MIGRATION-84.md) · [Batch 85](docs/MIGRATION-85.md) · [Batch 86](docs/MIGRATION-86.md) · [Batch 87](docs/MIGRATION-87.md) · [Batch 88](docs/MIGRATION-88.md) · [Batch 89](docs/MIGRATION-89.md) · [Batch 90](docs/MIGRATION-90.md) · [Batch 91](docs/MIGRATION-91.md) · [Batch 92](docs/MIGRATION-92.md) · [Batch 93](docs/MIGRATION-93.md)
- `docs/formats/`：原格式与汇编语义证据；`docs/validation/`：可复现验证记录；`docs/MIGRATION-*.md`：历史日志（旧路径通过迁移映射定位）。

## 版权

本项目自研代码和工具采用 **GNU General Public License v3.0（GPL-3.0）**，详见 [LICENSE](LICENSE)。

该许可证仅适用于本项目自研代码和工具，不覆盖原游戏程序、美术、文字、音频等资产。原文件由用户自行从合法渠道取得；本项目不附原游戏、解包资产、CD 镜像或 IDA 数据库。

### CHNA 审计（79）

- `node tools/audit-chna.mjs /path/to/TunTown report-chna.json`
- `node tools/verify-chna-79.mjs /path/to/TunTown report-chna.json report-execution.json`
- [原CHNA操作码目录](docs/formats/CHNA_OPCODES.md)

静态图完整不等于全部指令执行或完整游戏兼容。

### 共享世界审计（80）

- `node tools/verify-chna-world-80.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-frame-80.mjs /path/to/TunTown report-frame.json`

详见 [Batch 80](docs/MIGRATION-80.md)。现有HTML仍为历史兼容入口。

### 通用剧情路径审计（81）

- `node tools/verify-chna-world-81.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-path-81.mjs /path/to/TunTown report-path.json`
- `node tools/verify-chna-frame-81.mjs /path/to/TunTown report-frame.json`

原场景156/109完整两条路径及@@提交；场景78/130实际到战斗20。详见 [Batch 81](docs/MIGRATION-81.md)。

### 通用地图生命周期审计（82）

- `node tools/verify-chna-world-82.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-transition-82.mjs /path/to/TunTown report-world.json report-transition.json`

详见 [Batch 82](docs/MIGRATION-82.md)。独立HTML仍为旧兼容入口；通用运行时尚未接通完整原队伍及演出。

### 离屏MAPW及CHNA辅助指令审计（83）

- `node tools/verify-chna-world-83.mjs /path/to/TunTown report-world.json`
- `node tools/verify-packed-mapw-83.mjs /path/to/TunTown report-world.json report-packed.json`
- [原离屏MAPW分派目录](docs/formats/PACKED_MAPW_OPCODES.md)

详见 [Batch 83](docs/MIGRATION-83.md)。回调为离屏实体调度，不是世界时钟tick；独立HTML仍为历史兼容入口。

### Batch 84 队伍审计和全项目复盘

- `node tools/verify-chna-world-84.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-party-84.mjs /path/to/TunTown report-party.json`
- [项目复盘](docs/PROJECT_REVIEW-84.md) · [迁移说明](docs/MIGRATION-84.md)

通用队伍数值和招募已接通，完整队伍移动/转场、战斗返回、实际音频/演出及玩家入口仍待完成。

### Batch 85：独立引擎开发主线

`engine` 是原语义主开发分支；`legacy/batch84` 冻结历史兼容入口和4924操作验证。当前主线仍保留旧源码依赖，旧剧情验收不是每轮守门测试。Git bundle可离线clone并切换两个分支。

- `node tools/verify-chna-world-85.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-party-lifecycle-85.mjs /path/to/TunTown report-party.json`

[Batch 85迁移说明](docs/MIGRATION-85.md)

### Batch 86：原时钟与队伍激活

- `node tools/verify-chna-world-86.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-clock-party-86.mjs /path/to/TunTown report-clock-party.json`

原60及两处真实临时lead路径通过；普通帧时钟半部、队伍激活并非完整玩家入口。参见 [Batch 86迁移说明](docs/MIGRATION-86.md)。

### Batch 87：通用普通战斗与原胜利续演

- `node tools/verify-chna-world-87.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-87.mjs /path/to/TunTown report-battle.json`

原47战斗请求装配、41实际败北6状态停止；原1/2三次独立胜利执行46/48及@@提交。尚缺47/25败北恢复、特殊状态、完整原动画和玩家入口。参见 [Batch 87迁移说明](docs/MIGRATION-87.md)。

### Batch 88：原败北返回与混合幸存者

- `node tools/verify-chna-world-88.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-88.mjs /path/to/TunTown report-battle.json`

原41败北40完成@@、781数值撤退步、2混合胜利；原WAV直接采样请求。参见 [Batch 88迁移说明](docs/MIGRATION-88.md)。

### Batch 89：原战斗状态分派与效果池

- `node tools/verify-chna-world-89.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-89.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-status-89.mjs /path/to/TunTown report-status.json`

原47战斗请求均获数值结果，46原失败脚本提交；原201/253/304持续效果隔离验证。详见 [Batch 89迁移说明](docs/MIGRATION-89.md)。

### Batch 90：原静态非战斗演员与恢复

- `node tools/verify-chna-world-90.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-90.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-map-actors-90.mjs /path/to/TunTown report-actors.json`

原47固定战斗请求全部完成原败北返回@@；原场景307独立验证保存标志及已知GF游标。仍缺自动MAPW、完整战斗演出和路径恢复。参见 [Batch 90迁移说明](docs/MIGRATION-90.md)。

### Batch 91：战斗期间原地图自主行为

- `node tools/verify-chna-world-91.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-91.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-battle-mapw-91.mjs /path/to/TunTown report-battle-mapw.json`

原两个地图25自治槽运行及保存，3活动路径释放并实际继续探索指令，1胜1败均原@@。详见 [Batch 91迁移说明](docs/MIGRATION-91.md)。

### Batch 92：原非战斗演员撤离与返回

- `node tools/verify-chna-world-92.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-92.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-evacuation-92.mjs /path/to/TunTown report-evacuation.json`

原17次撤离登记1414数值步、两原胜利返回并@@。仍非完整DOS入退场并发。详见 [Batch 92迁移说明](docs/MIGRATION-92.md)。

### Batch 93：原零HP入战与复活

- `node tools/verify-chna-world-93.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-93.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-revival-93.mjs /path/to/TunTown report-revival.json`

原两组连续战斗及6个原复活道具验证；实际保留HP0与RNG，无自动HP恢复。详见 [Batch 93迁移说明](docs/MIGRATION-93.md)。

### Batch 94：原自主MAPW与CHNA GF统一

- `node tools/verify-chna-world-94.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-94.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-battle-gf-94.mjs /path/to/TunTown report-gf.json`

[迁移说明](docs/MIGRATION-94.md)：25原槽45显式GF操作，共享状态恢复；非自然剧情引用。629核心测试。

### Batch 95：原状态选择器扩展与解除

- `node tools/verify-chna-world-95.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-95.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-status-95.mjs /path/to/TunTown report-status.json`

[迁移说明](docs/MIGRATION-95.md)：selector5/8/9/10及四种clear掩码，四原技能及两个原实际中毒解除试验，非自然战役进度。

### Batch 96：原麻痹、闪避、加速及免疫

- `node tools/verify-chna-world-96.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-96.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-status-96.mjs /path/to/TunTown report-status.json`

[迁移说明](docs/MIGRATION-96.md)：三个选择器实际数值生命周期，原免疫字段及恢复库存目标；6/7仍待迁移。

### Batch 97：原撤退与装备物理效果

- `node tools/verify-chna-world-97.mjs /path/to/TunTown report-world.json`
- `node tools/verify-chna-battle-97.mjs /path/to/TunTown report-battle.json`
- `node tools/verify-chna-withdrawal-97.mjs /path/to/TunTown report-withdrawal.json`

[迁移说明](docs/MIGRATION-97.md)：selector6等级判定及原撤退结算；装备原selector7实际物理伤害/状态。五次原胜败提交、两装备隔离探针。642核心测试。

### Batch 98：通用原始启动入口

独立浏览器入口 `engine-player.html`，或执行
`node tools/build-engine-player.mjs OpenTunTown-engine-player.html`
生成可离线打开的HTML（须自行选择原 TunTown 安装目录）。
不要用旧兼容场景代替新游戏入口。原启动停在标题0x50，
诊断房间可验证地图及数值战斗，不是自然剧情。

- `node tools/verify-original-game-98.mjs /path/to/TunTown report.json`
- `node tools/run-node-core-tests.cjs`

[迁移说明](docs/MIGRATION-98.md)：原95影片帧、5房间150帧、
真实MAPW触发ORC20及败北后续帧。648核心测试。浏览器E2E
因本地访问策略未通过导航，不能宣称已完成。

### Batch 99：原区域事件与 ZIP 导入

- `npm run build:core`
- `node tools/verify-original-game-99.mjs /path/to/TunTown report.json`
- `node tools/verify-engine-install-99.mjs /path/to/CHS.zip /path/to/TunTown install-report.json`
- `npm run build:player -- OpenTunTown-engine-player.html`

[迁移说明](docs/MIGRATION-99.md)：原202→CHNA264→201、
1132↔1133、238足迹边界及7→6；654项核心测试。
新版区域事件验收取代98的202停止断言。原始启动仍停0x50，
独立诊断不代表从标题自然推进。

可选浏览器验证：`python tools/verify-engine-browser-99.py OpenTunTown-engine-player.html /path/to/CHS.zip`（需 Playwright、Chromium）。本轮通过独立HTML实际执行，不代表所有浏览器或 file:// 导航验证。


### Batch 149：定时战斗的有界完整回调

原live类型/战斗与地图actor/GF和路径池共享诊断，两组真实回调到@@，尚未接通正计数正式战斗。详见 [Batch 149](docs/MIGRATION-149.md)。


### Batch 150：定时战斗的运行时接续

显式诊断真实扫描/嵌套剧情/败北返回及世界提交通过，正式600倒计时及并发外层未完整接通。参见 [Batch 150](docs/MIGRATION-150.md)。


### Batch 151：完整计数的有界定时战斗诊断

原600计数、599真实host scans、被动效果保存与回调后继续战斗通过；正计数生产入口仍保留保护。[迁移记录](docs/MIGRATION-151.md)。


### Batch 151：完整定时战斗诊断

实际600计数、599主扫描、持续效果与嵌套剧情接续及继续战斗通过（显式测试种子，非正式入口）。参见 [Batch 151](docs/MIGRATION-151.md)。


### Batch 152：首次战斗教程与开场图像释放修复

原教程已接入普通原动作播放器、正常返回战斗并写回已读标志；修复第二bank释放。正式正计数70尚未解禁。[迁移记录](docs/MIGRATION-152.md)。


### Batch 153：定时战斗进入正常播放器

原600倒计时与回调/教程/原胜败结算已接入现有串行host，真实FALL恢复修复；仍保留未拥有的原并发和延期等阻塞。[迁移记录](docs/MIGRATION-153.md)。


### Batch 154：自然首胜后返基地

通过真实主线存档继续完成原197电影及基地演出，任务63/flag504和原队伍状态正常提交；修复GF双零足迹与有界连续行访问。[迁移记录](docs/MIGRATION-154.md)。


### Batch 155：正常PDA开发、制造和装备

真实基地存档完成原帮助教程、合法制造与装备交换；实际街道遇敌胜利并继承研究历史。现代操作面板，非DOS原布局。[迁移记录](docs/MIGRATION-155.md)。


### Batch 156：自然主线第二战胜利

真实街道ORC13与原247/ORC2先后胜利，原506提交；通用修复演出随行角色战斗入口及归位类型。[迁移记录](docs/MIGRATION-156.md)。


### Batch 157：原PDA组合与通关Alpha收敛

正式组合入口按原旗标、等级和材料；本轮重跑全资源固定覆盖以明确剩余根因。[迁移记录](docs/MIGRATION-157.md)。


### Batch 158：自动音效独立与集中媒体验收

原55电影归档18604帧全解码，4组真实自动音效阻塞修复，3组缺媒体上下文的旧测试完成。[迁移记录](docs/MIGRATION-158.md)。


## 本地离线验收（189-r1）

见 [本地验收手册](LOCAL-VALIDATION.md) 与 [测试 AI 指令](LOCAL-AI-INSTRUCTIONS.md)。默认运行当前完整验收计划，结果按独立用例记录。


### Batch190 反馈修复版
已有189-r1本地环境可用修复覆盖包，见 [验收指南](LOCAL-VALIDATION.md) 第7节。专项入口 `RUN-RETEST-190.cmd`；全量入口 `RUN-VALIDATION.cmd`。保持原版资源和自然存档不变，使用新报告目录。


### Batch191 本机反馈修复
见 docs/MIGRATION-191.md；可用 RUN-RETEST-191.cmd 专项复测，原历史失败样本继续保留。当前为255项计划，不是完整通关声明。


### Batch192 修复进展
22组特殊ORC实际诊断通过、脚本普通攻击62和738原随从区域剧情通过。262项计划；非最终验收版。详见 docs/MIGRATION-192.md。
