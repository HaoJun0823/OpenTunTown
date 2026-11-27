# Batch 74：目标重置、通用引擎边界与完整源码整理

## 项目目标
用户确认改为“重写引擎，不重写游戏；迁移语义，不迁移剧情”。
新增 PROJECT_GOALS.md，重写 README、AGENTS、ARCHITECTURE；
新增 ENGINE_INVENTORY，更新 ADR 与历史 RECON 的数据边界。
本批不推进专用剧情，不写入任何新增旗标、物品或世界状态。

## 实际代码变更
将64个历史专用 TypeScript 模块从 core 迁至 compat/campaign：
save 43、scene 18、battle 3，共7665行；更新468处相对导入、
45个历史验证工具的编译输出路径及核心编译配置。
原模块导出名称和主体逻辑保留；旧路径映射 source-moves-74.json。
不提供 core→compat 反向转发模块。AST 检查817处引用，
core→compat 0，compat→前端0，缺失路径0。剩余混合模块
继续列在 ENGINE_INVENTORY，不能把物理移动当作语义已通用化。

新增 core/scene/MapwArchive.ts：从原 MZ+512 读取实际目录，
支持非单调起始地址和共享程序；由实际最小前向代码地址界定表尾。
原699个目录项中 ID200 指回目录8，报告无效目标，不把目录
当作行为代码；保留其原值。按20种有原证据的操作数布局遍历
可达指令边界、原绝对分支和共享尾部；未知布局、越界、重叠、
预算耗尽显式报告。新增4项合成测试、audit-mapw.mjs。
实际699项、504不同起点（含一个无效目录回指）；509项静态
扫描完整，190项不完整；原621地图头引用357种范围内MAPW，
其中222种完整静态扫描。未知布局首先是9/14/4；异常字440
尚待核查，不直接声明为真实操作码。未覆盖MAPWA、动态执行、
原时间调度及真实分支结果。下一步先补操作码及通用VM，不增加
按住宅/角色/任务的执行器。旧MAPW执行器仍在兼容层。

## 构建与发行
新增 test:core、build:core、build:standalone、
audit:architecture、audit:mapw 脚本；保留原依赖版本和lockfile。
index.html 改为真实项目导航；Vite配置包含三个HTML入口。
原 Pixi 启动骨架仍保留在 src/main.ts，不作为默认入口。
完整源码发行包含原项目配置、许可证、源码、历史文档、工具及测试；
不再需要叠加11-25项目。不含node_modules、.git、.analysis、dist、
编译缓存、原游戏EXE/LSK/BIN等。并不拥有原厂C源代码；
原IDA导出保留用户本地，未复制进发行包。

## 验证
严格TypeScript、核心编译、独立HTML构建通过。
离线严格Node适配器487/487（原483 + 新4项静态MAPW测试）。
实际运行标准Vitest及Vite build，均被本地缺失Rollup Linux
平台可选依赖阻塞；未宣称标准工具链已通过。依赖版本未改变。
重新执行Batch73原始资源验证工具，所有realCampaign字段
与73报告逐项完全相等（含14项非法拒绝、三份存档、最终4924
操作及世界状态）。真实Chromium运行新版独立HTML，加载CHS，
从72重放到73，5门户、8正式菜单、真实奖励与合成、导出/再导入
全部一致；页面JS异常0、HTTP请求0。独立Python启动的电子表格
预热告警不是游戏页面异常。
本批正式游戏进度不变，继续使用73的grass-road存档。
