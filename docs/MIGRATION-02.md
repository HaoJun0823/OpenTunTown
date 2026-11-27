> 批次 03：新增图形解析、离线查看器和真实资源验证，详见 [MIGRATION-03.md](MIGRATION-03.md)。

# 批次 02：真实资源解包

这是累计源码覆盖包，包含批次 01 与本次修改。解压到原 OpenTunTown 工程根目录，
建议先创建 Git 分支或备份。不含原版游戏数据、音频、镜像、IDA 数据库及 node_modules。

## 本次实现

- LSK EOF 偏移、空块及单字节 padding。
- YJ_2 三种真实 selector 默认解码；保留批次 01 兼容入口。
- 修正测试容器构造器，新增空块、padding、三种回拷模式覆盖。
- 全资源扫描工具和 JSON 回归记录。
- CD 两盘轨道索引与运行环境说明。

## 验证

- 原项目 TypeScript 全量类型检查通过。
- 31/31 测试断言经 Node test 严格断言适配运行通过，未正式运行 Vitest（原 ZIP 内依赖平台不匹配）。
- 60 个 LSK 容器，24,191 块，23,172 压缩 YJ_2，231 直通 YJ，
  108 空块，680 其他块；所有 YJ 解码无错误，共 302,795,594 字节。
- 没有完成 DOS 原版逐字节比较。原始 i386 解码函数的本地运行尝试因环境不支持 32 位 ELF 失败。
- 没有实现地图渲染、精灵解析、完整游戏画面或 Web build 验证。
- 批次 01 的时钟与实体模块继续保留，未进行真实地图字段验证。

## 本地复现

在工程根目录（已经按原 lockfile 安装本机依赖）：

```sh
npm run typecheck
npm test
npx tsc -p tools/tsconfig.lsk.json
node tools/scan-lsk.mjs /path/to/CHS > lsk-scan-local.json
```

扫描器递归读取本地 LSK 文件，不修改原文件，输出每个容器的解码数量及顺序输出的 SHA-256。
输出哈希是本实现的回归记录，不是 DOS 原版参考哈希。`.lsk-check` 为临时编译目录，可删除。
Windows 可替换为本机 CHS 路径，包含空格时加引号。

下一步：原版输出对照、解析 WSK 精灵和 SMMAP 地图；优先输出资源查看器，再建立可运行场景。
