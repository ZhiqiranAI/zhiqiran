# 共享迁移脚本操作手册

本文档用于说明 `zhiqiranai` 根仓库如何直接调用 `@zhiqiran/db-schema` 的数据库迁移脚本，适用于 PostgreSQL 兼容统一底座初始化、状态检查与变更发布。

## 1. 前置准备

1. 复制环境变量模板：

```bash
cp .env.example .env.local
```

迁移脚本统一读取 `zhiqiranai` 根目录下的 `.env` / `.env.local` / `.env.{NODE_ENV}` / `.env.{NODE_ENV}.local`，不再依赖 `apps/zhiqishu` 子目录内的独立环境文件。

2. 至少补齐以下变量：

- `DATABASE_URL`
- `DIRECT_DATABASE_URL`（可与 `DATABASE_URL` 相同）
- `DB_PROVIDER`
- `DB_SCHEMA`

3. 安装依赖：

```bash
pnpm install
```

## 2. 根仓库命令

### 2.1 查看迁移状态

```bash
pnpm db-schema:migrations:status
pnpm migrations:status:zhiqishu
```

默认会读取共享仓中的：

- `../zhiqiran-shared/packages/db-schema/migrations`
- 环境变量 `DATABASE_URL`

根级应用迁移命令采用统一注册表转发机制。当前 `pnpm migrations:*:zhiqishu` 会直接转发到 `apps/zhiqishu` 的业务私有迁移脚本，默认处理：

- `apps/zhiqishu/migrations`
- `apps/zhiqishu/migrations/compensations`
- 命名空间 `@zhiqiranai/zhiqishu` 与 `@zhiqiranai/zhiqishu-compensation`

同时已预留 `pnpm migrations:*:zhiqiwen` 命令名；待 `apps/zhiqiwen` 补齐 `package.json` 与迁移脚本后，只需在根级应用注册表中启用即可复用同一套转发逻辑。

### 2.2 预演迁移执行

```bash
pnpm db-schema:migrations:apply -- --dry-run
pnpm migrations:apply:zhiqishu -- --dry-run
```

该命令会先连接数据库读取迁移状态，再输出待执行 SQL 文件，不会真正写入数据库。
如果本地暂时没有可用 PostgreSQL，可先使用 `pnpm migrations:status:zhiqishu` 或 `pnpm migrations:drill:zhiqishu` 查看待执行列表。

### 2.3 正式执行迁移

```bash
pnpm db-schema:migrations:apply
pnpm migrations:apply:zhiqishu
```

执行逻辑：

- 自动创建 `public.schema_migrations`
- 按文件名升序执行 `.sql`
- 成功后写入迁移记录
- 已执行过的迁移会自动跳过

## 3. 高级参数

迁移脚本支持覆盖默认参数：

```bash
pnpm db-schema:migrations:status -- --database-url postgresql://... --dir ./packages/db-schema/migrations --namespace @zhiqiran/db-schema
```

可选参数包括：

- `--database-url`
- `--dir`
- `--namespace`
- `--dry-run`（仅 apply 命令支持）

## 4. 推荐操作流程

### 本地开发

```bash
pnpm check
pnpm test
pnpm db-schema:migrations:apply -- --dry-run
pnpm migrations:apply:zhiqishu -- --dry-run
pnpm db-schema:migrations:status
pnpm migrations:status:zhiqishu
```

### 发版前

```bash
pnpm db-schema:migrations:apply -- --dry-run
pnpm build
```

### 正式环境发布

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply
pnpm db-schema:migrations:status
pnpm migrations:status:zhiqishu
pnpm migrations:apply:zhiqishu
pnpm migrations:status:zhiqishu
```

## 5. 注意事项

- 迁移脚本默认只处理 `../zhiqiran-shared/packages/db-schema/migrations` 下的 `.sql` 文件
- 迁移记录以 `namespace:fileName` 写入 `public.schema_migrations`
- 多业务工程共享同一底座时，建议保持 `namespace` 固定，避免记录重复
- 正式环境执行前，先使用 `--dry-run` 检查变更列表
- 底层数据库可以是 `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`，但迁移口径统一通过 PostgreSQL 兼容连接串执行
