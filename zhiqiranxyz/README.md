# zhiqiranxyz

平台需求、技术方案、实施计划及 FDE 线下教学规则统一见[文档导航](./docs/README.md)。

`zhiqiranxyz` 是接入当前 Workspace 的二级 Monorepo 工程，目录结构与现有子工程保持一致：

- `packages/*` 放置可复用基础能力包
- `apps/*` 放置面向运行态或演示态的应用

当前提供了一个最小接入闭环：

- `@zhiqiranxyz/core`：基础模块包
- `@zhiqiranxyz/www`：基于 TanStack Start 的前端应用入口

规划新增`apps/learn`（学习应用）及`apps/tool`（统一AI工具应用）。提示词工作坊优先于资料问答；工具页面和执行由tool承担，www调整为平台/课程入口与导航。此项目前仅完成[设计文档](./docs/ZhiqiranXYZ提示词工作坊与工具应用设计.md)，未创建应用或改变现有运行入口。

常用命令：

```bash
pnpm --dir zhiqiranxyz build
pnpm --dir zhiqiranxyz check
pnpm --dir zhiqiranxyz test
```
