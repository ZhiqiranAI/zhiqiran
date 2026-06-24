# 共享迁移脚本操作手册

本文档用于说明 `zhiqiranai` 根仓库如何直接调用 `@zhiqiran/db-schema` 的数据库迁移脚本，适用于 CloudBase PostgreSQL 统一底座初始化、状态检查与变更发布。

## 1. 前置准备

1. 复制环境变量模板：

```bash
cp .env.example .env
```

2. 至少补齐以下变量：

- `DATABASE_URL`
- `DIRECT_DATABASE_URL`（可与 `DATABASE_URL` 相同）
- `CLOUDBASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_CLOUDBASE_URL`
- `NEXT_PUBLIC_CLOUDBASE_ANON_KEY`

3. 安装依赖：

```bash
pnpm install
```

## 2. 根仓库命令

### 2.1 查看迁移状态

```bash
pnpm db-schema:migrations:status
```

默认会读取共享仓中的：

- `../zhiqiran-shared/packages/db-schema/migrations`
- 环境变量 `DATABASE_URL`

### 2.2 预演迁移执行

```bash
pnpm db-schema:migrations:apply -- --dry-run
```

该命令只输出待执行 SQL 文件，不会真正写入数据库。

### 2.3 正式执行迁移

```bash
pnpm db-schema:migrations:apply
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
pnpm db-schema:migrations:status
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
```

## 5. 注意事项

- 迁移脚本默认只处理 `../zhiqiran-shared/packages/db-schema/migrations` 下的 `.sql` 文件
- 迁移记录以 `namespace:fileName` 写入 `public.schema_migrations`
- 多业务工程共享同一底座时，建议保持 `namespace` 固定，避免记录重复
- 正式环境执行前，先使用 `--dry-run` 检查变更列表
