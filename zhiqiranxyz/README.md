# ZhiqiranXYZ

平台提供线上自学、认证备考、个人实践与 AI 工具。 [平台文档与阶段状态](./docs/README.md)

| 应用 | 职责 |
| --- | --- |
| `apps/www` | 公开站点、课程目录与工具导航 |
| `apps/api` | 统一账号与会话 |
| `apps/learn` | 课程、获准原件下载、测评、导师、成果与复测 |
| `apps/tool` | 提示词工作坊、资料问答、独立 Worker 与共享执行 |

在仓库根目录运行：

```sh
pnpm --dir zhiqiranxyz check
pnpm --dir zhiqiranxyz test
pnpm --dir zhiqiranxyz build
```

使用 [工程环境模板](./.env.example) 准备本机配置。API/www 的非 fixture Vite 配置在工程根读取环境文件。Learn 和 Tool 从各自进程的环境变量读取服务配置。同一模板包含数据库、Learn OSS 和 API/www 的共享存储配置，按运行身份分别注入。配置与运行说明见 [Learn](./apps/learn/README.md) 和 [Tool](./apps/tool/README.md)。
