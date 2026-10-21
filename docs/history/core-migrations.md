> 历史记录：2026-10-21 起不再作为执行规范。旧命令、数据平台和验收结果只代表当时状态；当前使用 RDS 全新初始化，不登记迁移历史。

# 数据库迁移操作手册

本文档用于说明 `zhiqiranai` 根仓库如何执行两层数据库迁移：

- shared 底座迁移：`@zhiqiran/db-schema`
- 应用层业务迁移：`apps/api`

## 1. 前置准备

1. 复制环境变量模板：

```bash
cp .env.example .env.local
```

迁移脚本统一读取 `zhiqiranai` 根目录下的 `.env` / `.env.local` / `.env.{NODE_ENV}` / `.env.{NODE_ENV}.local`。

2. 至少补齐以下变量：

- 以下变量仅用于 shared / `apps/api` 迁移 CLI 通过 PostgreSQL 兼容连接串执行迁移，不对应 CloudBase PostgreSQL SDK 的 `cloudbase.init(...).rdb()` 访问链路。
- `DATABASE_URL`
- `DIRECT_DATABASE_URL`（可与 `DATABASE_URL` 相同）
- `DB_PROVIDER`
- `DB_SCHEMA`

3. 安装依赖：

```bash
pnpm install
```

## 2. 根仓库命令

### 2.1 查看 shared 迁移状态

```bash
pnpm db-schema:migrations:status
```

默认会读取共享仓中的：

- `../zhiqiran-shared/packages/db-schema/migrations`
- 环境变量 `DATABASE_URL`，用于迁移 CLI 直连 PostgreSQL

### 2.2 查看应用层迁移状态

```bash
pnpm db:migrations:status:api -- --scope zhiqishu
pnpm db:migrations:status:api -- --scope zhiqiwen
pnpm db:migrations:drill:api -- --scope all
```

应用层脚本统一由 `apps/api` 持有，默认处理：

- `apps/api/migrations/apps/zhiqishu`
- `apps/api/migrations/apps/zhiqiwen`
- `apps/api/migrations/compensations/zhiqishu`
- `apps/api/migrations/compensations/zhiqiwen`

### 2.3 预演迁移执行

```bash
pnpm db-schema:migrations:apply -- --dry-run
pnpm db:migrations:apply:api -- --scope zhiqishu --dry-run
pnpm db:migrations:apply:api -- --scope zhiqiwen --dry-run
```

该命令会先连接数据库读取迁移状态，再输出待执行 SQL 文件，不会真正写入数据库。若本地暂时没有可用 PostgreSQL，可先使用 `status` 或 `drill` 查看待执行列表。

### 2.4 正式执行迁移

```bash
pnpm db-schema:migrations:apply
pnpm db:migrations:apply:api -- --scope zhiqishu
pnpm db:migrations:apply:api -- --scope zhiqiwen
```

执行逻辑：

- 自动创建或复用 `public.schema_migrations`
- 按文件名升序执行 `.sql`
- 成功后写入迁移记录
- 已执行过的迁移会自动跳过

## 3. 高级参数

不同层级脚本支持的参数不同：

- shared 层 `db-schema:migrations:*` 支持 `--database-url`、`--dir`、`--namespace`、`--dry-run`
- 应用层 `db:migrations:*:api` 支持 `--database-url`、`--scope`、`--dry-run`
- 应用层目录与 namespace 由 `apps/api/scripts/migrations/config.ts` 固定解析，不通过 CLI 暴露 `--dir`、`--namespace`
- 其中 `--database-url` 仅覆盖迁移 CLI 的直连 PostgreSQL 数据源，不是 CloudBase PostgreSQL SDK 的必需参数

## 4. 推荐操作流程

### 本地开发

```bash
pnpm check
pnpm test
pnpm db-schema:migrations:apply -- --dry-run
pnpm db:migrations:apply:api -- --scope zhiqishu --dry-run
pnpm db-schema:migrations:status
pnpm db:migrations:status:api -- --scope zhiqishu
```

### 发版前

```bash
pnpm db-schema:migrations:apply -- --dry-run
pnpm db:migrations:apply:api -- --scope zhiqishu --dry-run
pnpm build
```

### 正式环境发布

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply
pnpm db-schema:migrations:status
pnpm db:migrations:status:api -- --scope zhiqishu
pnpm db:migrations:apply:api -- --scope zhiqishu
pnpm db:migrations:status:api -- --scope zhiqishu
```

## 5. 注意事项

- shared 迁移默认处理 `../zhiqiran-shared/packages/db-schema/migrations` 下的 `.sql` 文件
- 应用层迁移默认处理 `apps/api/migrations/apps/<scope>` 下的 `.sql` 文件
- 补偿脚本默认处理 `apps/api/migrations/compensations/<scope>` 下的 `.sql` 文件
- 迁移记录以 `namespace:fileName` 写入 `public.schema_migrations`
- 多业务工程共享同一底座时，建议保持 `namespace` 固定，避免记录重复
- 正式环境执行前，先使用 `--dry-run` 检查变更列表
- 底层数据库可以是 `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`，但本手册描述的是迁移 CLI 通过 PostgreSQL 兼容连接串执行的链路，不等同于 CloudBase PostgreSQL SDK 的 `rdb()` 接入方式
