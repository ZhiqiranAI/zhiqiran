# zhiqiranai

一个基于 Monorepo 组织方式的工程骨架，当前聚焦共享基座能力建设，使用：

- pnpm workspace 进行多包管理
- Turborepo 负责任务编排
- TypeScript 统一类型配置
- 通用能力直接依赖 `@zhiqiran/*`，不再保留 `core` 中转层

## 目录结构

```text
zhiqiranai/
  apps/
    zhiqishu/          # 当前业务应用
  packages/
    ui/               # 共享 UI 组件包
```

## 快速开始

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

应用统一读取 `zhiqiranai` 根目录环境文件，不再在 `apps/*` 下维护独立 `.env.example` 模板。

`pnpm dev` 在启动前会自动执行根环境检查；如果缺少根目录 `.env.local`，命令会直接提示并中止。

数据库使用 `apps/api` 的 `db:init` 初始化入口，默认只列出文件，不登记迁移历史。

## Monorepo 开发启动

推荐始终在 `zhiqiranai` 根目录执行开发命令，而不是切到各个 app 子目录。

```bash
pnpm env:check
pnpm dev
pnpm dev:api
pnpm dev:zhiqishu
pnpm dev:www
pnpm build:api
pnpm check:api
pnpm test:api
```

含义如下：

- `pnpm env:check`：检查根目录 `.env.local` 是否存在，并提示是否仍有 `apps/*/.env.local`
- `pnpm dev`：并行启动 `apps/api`、`apps/zhiqishu`、`apps/www`
- `pnpm dev:api`：只启动 `apps/api`
- `pnpm dev:zhiqishu`：只启动 `apps/zhiqishu`
- `pnpm dev:www`：只启动 `apps/www`
- `pnpm build`：按顺序执行 `packages/ui`、`apps/api`、`apps/zhiqishu`、`apps/www` 的 `build`
- `pnpm build:api` / `pnpm build:zhiqishu` / `pnpm build:www`：只执行对应 app 的 `build`
- `pnpm check`：按顺序执行上述工作区的 `check`
- `pnpm check:api` / `pnpm check:zhiqishu` / `pnpm check:www`：只执行对应 app 的 `check`
- `pnpm test`：按顺序执行定义了 `test` 脚本的工作区测试
- `pnpm test:api` / `pnpm test:zhiqishu` / `pnpm test:www`：只执行对应 app 的 `test`
- `pnpm clean`：统一清理根目录 `.turbo`、各 app 的 `.output` / `.turbo` / `node_modules/.nitro` / `node_modules/.vite`，以及 `packages/ui/dist`
- 数据库初始化：`pnpm --dir apps/api db:init --plan`；配置 RDS 后显式 `--execute`。

## 常用命令

```bash
pnpm env:check
pnpm dev
pnpm dev:api
pnpm dev:zhiqishu
pnpm dev:www
pnpm build
pnpm build:api
pnpm check
pnpm check:api
pnpm test
pnpm test:api
pnpm clean
```

## 文档

- 核心业务基座总结：`docs/core-foundation-summary.md`
- 数据库初始化说明：`docs/core-migrations.md`
- 开发阶段结构管理规范：`docs/database-migration-governance.md`
