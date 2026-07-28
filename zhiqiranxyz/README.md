# zhiqiranxyz

`zhiqiranxyz` 是接入当前 Workspace 的二级 Monorepo 工程，目录结构与现有子工程保持一致：

- `packages/*` 放置可复用基础能力包
- `apps/*` 放置面向运行态或演示态的应用

当前提供了一个最小接入闭环：

- `@zhiqiranxyz/core`：基础模块包
- `@zhiqiranxyz/sandbox`：依赖 `@zhiqiranxyz/core` 的示例应用

常用命令：

```bash
pnpm --dir zhiqiranxyz build
pnpm --dir zhiqiranxyz check
pnpm --dir zhiqiranxyz test
```
