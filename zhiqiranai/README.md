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

所有应用与脚本统一读取 `zhiqiranai` 根目录环境文件，不再在 `apps/*` 下维护独立 `.env.example` 模板。

`pnpm dev` 在启动前会自动执行根环境检查；如果缺少根目录 `.env.local`，命令会直接提示并中止。

根级 `dev / build / check / test / clean` 统一通过仓库根命令协调执行；数据库迁移统一收口为 shared 层 `db-schema:migrations:*` 与应用层 `db:migrations:*:api` 两套入口。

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
- `pnpm db-schema:migrations:status` / `pnpm db-schema:migrations:apply`：执行 shared 底座迁移
- `pnpm db:migrations:status:api` / `pnpm db:migrations:apply:api`：执行 `apps/api` 持有的应用层迁移
- `pnpm db:migrations:compensate:api` / `pnpm db:migrations:drill:api`：执行 `apps/api` 的补偿迁移与演练检查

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
pnpm db:migrations:status:api -- --scope zhiqishu
pnpm db:migrations:apply:api -- --scope zhiqishu --dry-run
pnpm db:migrations:status:api -- --scope zhiqiwen
pnpm db:migrations:drill:api -- --scope all
pnpm db:migrations:compensate:api -- --scope zhiqishu --dry-run
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply -- --dry-run
```

## 文档

- 核心业务基座总结：`docs/core-foundation-summary.md`
- 迁移脚本操作手册：`docs/core-migrations.md`
- 迁移治理规范：`docs/database-migration-governance.md`
