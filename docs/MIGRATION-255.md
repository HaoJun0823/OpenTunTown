# OpenTunTown Batch 255 — 冷启动自然通关回归第一段

## 版本定位
本批为验收修订，生产 TypeScript、播放器模板及锁文件仍与254
完全相同，运行时播放器保留253。独立重建SHA256与原253一致：
22fa16da9bbeb83299b857af8f9ee89b9ecd64fd1b4006d5dd9c6a475a1ce7c1。
清单仍591项。本轮选择393个完整自然链必要合同，不是全591。
正式冷启动自然链/发行版仍未通过最终认证。

## 可续接的真实验收
validate-local.py新增可选--max-new-cases，正整数。
达到本次新记录用例数量后在合同边界停止，原已执行结果完整保存，
尚未运行者仍PENDING；完整运行标志为false，返回码4（分段未完成）。
不在运行中的单个子测试中止并冒充通过。原--resume身份、已保存
产物哈希、核心编译树哈希、前置依赖及各合同求值规则保持。
预算不改变所选计划身份；下一次可设置其他预算。同一计划可以
原有--resume续接；不能将已记录失败自动改成通过。若源码、
输入或环境变更，原严格身份校验仍拒绝续接。
实际两合同小规模测试：首轮1 PASS/1 PENDING，exit4；
续接1项，2 PASS、complete=true、exit0；原先记录逐字段相同。

## 实际自然链
从未加载外部checkpoint的原开场运行（generatedSeeds=true，
fingerprints.seeds={}）；选择natural-217-14及natural-gap-164-181
及所有依赖，393合同、382自然阶段。首轮24/24通过后正常exit4；
第二轮实际--resume新增6/6通过，再exit4。首次24行完全保持，
核心编译缓存及原代码指纹保持。未执行363项PENDING，不存在
把历史报告当成本轮执行结果的处理。实际共29个生成存档、
58项声明产物、28条具体前序文件参数引用，全部核实；
29份实际报告再次经既有求值器PASS，最终生成存档符合
natural-172-orc6历史钉扎SHA256：
5cc3baad30011528ea527708433ac3b6bdee55ddc53578e34ecdb601cbebc29a。
最终场景306，位置36,21，帧7802，任务79，金钱661，CP87。
该场ORC6真实25动作、1060扫描、3存活、奖励40元、经验各12、
CP13；自然原存档提交成功。初次开场首次胜利帧1532，
基地1637，实验室4765，训练5616，决斗6356，草地西6638，
材料6726，捕捉6767，奖励6831，前序172剧情7375。
实际30项用例耗时合计330.7秒，不包括独立构建等。
下一个未执行合同natural-173-whitebrow。下一关键门槛是
natural-181-finale-prefix（序号69）及checkpoint-181（序号70）
从同一自然链生成历史181存档。
本轮不声称达到181或自然终局，终局历史217-14在254另行验证过，
并不代替本次冷启动整链证明。

## 复测和限制
离线核心1201/1201、协调器35/35、发行审阅6/6、注册表7/7，
架构1336导入零违规；独立播放器重建字节一致。
正式preflight实测：锁定TypeScript5.9.3，现5.8.3；
pixi.js8.23.0、Vite7.3.8、Vitest3.2.7尚未安装。
未再次安装或修改锁文件，正式工具链仍阻塞。
实际Python启动有与游戏无关的电子表格运行时预热警告；
协调器、独立测试及本轮两个预算段不受影响。
实际发行审阅对该停止记录identityErrors=[]，
generatedNaturalChain.verified=false，strictFullAcceptance=false，
如实列363未完成合同。全591回归、DOS差分、IDA全量导出、
253原返位GF/20复合回调和真机均未完成。
本轮没有生产语义修改、无新引擎故障、无预期值调整。
下一轮优先保留同一255不可变源码及自然验收目录，
续接已生成的存档；避免为了改批号破坏严格sourceSha256。

## 本轮私有续接
冷启动私有归档含真实运行结果、日志、报告、生成的存档、
核心编译缓存及RESUME-255.json。不要公开发布原剧情存档及日志。
不含原版商业安装文件、原始SM0/MA0或原始资源包。
现执行目录/mnt/data/batch255-work，验收目录
/mnt/data/batch255-natural-run。当前环境继续用原命令并添加
--resume --max-new-cases 24。另一个预算值也合法。
需要保持同一源文件、工具链路径、资源及运行目录；跨平台移动
不是本轮验证过的resume合同。若环境被清除，恢复这些原路径、
源码、合法原版安装及原工具链后才可续接；不能伪造身份或哈希。

## Owner boundary
The optional budget is a coordinator-only control at recorded case boundaries. It preserves evidence identity, hash validation, and actual dependency execution. The unchanged runtime stays build 253. The cold generated plan remains incomplete and must be resumed without source-fingerprint changes.
